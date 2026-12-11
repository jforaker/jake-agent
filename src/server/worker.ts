import type { AgentStatus } from '../shared/api';
import { runAgent } from './agent/run';
import { describeModel, resolveConfig, type Env } from './config';
import {
  HttpError,
  assertSameOrigin,
  errorResponse,
  json,
  parseChatRequest,
} from './http';
import { getKnowledgeView, knowledgeBundle } from './knowledge/bundle';

/**
 * Worker entry. Static assets (the React app) are served by Cloudflare's asset
 * handler; only /api/* reaches this code (see run_worker_first in wrangler.jsonc).
 */
export async function handleRequest(
  request: Request,
  env: Env,
): Promise<Response> {
  const url = new URL(request.url);
  const config = resolveConfig(env);

  // Defence in depth: a dev bundle (all entries) must never serve production traffic.
  if (
    config.environment === 'production' &&
    knowledgeBundle.scope !== 'public'
  ) {
    return json(
      { error: 'Misconfigured deployment: unpublished knowledge bundle.' },
      500,
    );
  }

  try {
    if (url.pathname === '/api/status' && request.method === 'GET') {
      const view = getKnowledgeView(config.audience);
      const status: AgentStatus = {
        audience: config.audience,
        environment: config.environment,
        model: describeModel(config.model),
        knowledge: { entries: view.size, scope: knowledgeBundle.scope },
      };
      return json(status);
    }

    if (url.pathname === '/api/chat') {
      if (request.method !== 'POST')
        throw new HttpError(405, 'Method not allowed.');
      assertSameOrigin(request);
      if (config.model.mode === 'unavailable')
        throw new HttpError(
          503,
          'The agent is not configured with a model yet.',
        );
      const messages = await parseChatRequest(request);
      return await runAgent({
        messages,
        view: getKnowledgeView(config.audience),
        model: config.model,
        abortSignal: request.signal,
      });
    }

    throw new HttpError(404, 'Not found.');
  } catch (error) {
    return errorResponse(error);
  }
}

export default {
  fetch: (request: Request, env: Env) => handleRequest(request, env),
};

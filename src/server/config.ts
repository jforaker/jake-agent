import type { AgentStatus } from '../shared/api';
import { AUDIENCES, type Audience } from './knowledge/visibility';
import { DEFAULT_OPENAI_MODEL } from './providers/openai';

/** Worker bindings and variables. Secrets: OPENAI_API_KEY. */
export interface Env {
  OPENAI_API_KEY?: string;
  OPENAI_MODEL?: string;
  OPENAI_REASONING_EFFORT?: string;
  ENVIRONMENT?: string;
  AGENT_AUDIENCE?: string;
}

export type ModelConfig =
  | {
      mode: 'live';
      provider: 'openai';
      id: string;
      apiKey: string;
      reasoningEffort?: string;
    }
  | { mode: 'fixture'; id: string }
  | { mode: 'unavailable'; reason: string };

export interface RuntimeConfig {
  environment: 'development' | 'production';
  audience: Audience;
  model: ModelConfig;
}

/**
 * Resolves configuration from the environment. The important rules:
 * - Anything other than ENVIRONMENT=development is production.
 * - Production is always the `public` audience. There is no deployed owner
 *   mode in Phase 1; adding one requires real authentication, not a flag.
 * - Fixture mode exists only in development and is always labelled.
 */
export function resolveConfig(env: Env): RuntimeConfig {
  const environment =
    env.ENVIRONMENT === 'development' ? 'development' : 'production';

  const requested = (AUDIENCES as readonly string[]).includes(
    env.AGENT_AUDIENCE ?? '',
  )
    ? (env.AGENT_AUDIENCE as Audience)
    : 'public';
  const audience: Audience =
    environment === 'development' ? requested : 'public';

  const apiKey = env.OPENAI_API_KEY?.trim();
  const modelId = env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL;
  let model: ModelConfig;
  if (apiKey) {
    model = {
      mode: 'live',
      provider: 'openai',
      id: modelId,
      apiKey,
      reasoningEffort: env.OPENAI_REASONING_EFFORT?.trim(),
    };
  } else if (environment === 'development') {
    model = { mode: 'fixture', id: 'fixture-router' };
  } else {
    model = {
      mode: 'unavailable',
      reason: 'OPENAI_API_KEY is not configured.',
    };
  }

  return { environment, audience, model };
}

export function describeModel(model: ModelConfig): AgentStatus['model'] {
  if (model.mode === 'live') return { mode: 'live', id: model.id };
  if (model.mode === 'fixture') return { mode: 'fixture', id: model.id };
  return { mode: 'unavailable', reason: model.reason };
}

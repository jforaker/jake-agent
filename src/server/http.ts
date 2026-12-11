import { safeValidateUIMessages, type UIMessage } from 'ai';
import { z } from 'zod';
import { LIMITS } from '../shared/api';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const SECURITY_HEADERS = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...SECURITY_HEADERS,
    },
  });
}

export function errorResponse(error: unknown): Response {
  if (error instanceof HttpError)
    return json({ error: error.message }, error.status);
  console.error(
    'unhandled error:',
    error instanceof Error ? error.name : typeof error,
  );
  return json({ error: 'Internal error.' }, 500);
}

/** Rejects cross-site browser requests so other sites can't spend this Worker's model budget. */
export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get('origin');
  if (!origin) return; // Non-browser clients; this is abuse friction, not authentication.
  if (new URL(origin).host !== new URL(request.url).host)
    throw new HttpError(403, 'Cross-origin requests are not allowed.');
}

const chatRequestSchema = z.object({
  id: z.string().max(200).optional(),
  messages: z
    .array(
      z.object({
        id: z.string().max(200),
        // System messages are never accepted from clients.
        role: z.enum(['user', 'assistant']),
        parts: z.array(z.looseObject({ type: z.string() })).max(80),
      }),
    )
    .min(1)
    .max(LIMITS.maxMessages),
  trigger: z.string().max(50).optional(),
  messageId: z.string().max(200).optional(),
});

/** Parses and validates a chat request body. Throws HttpError with a safe message. */
export async function parseChatRequest(request: Request): Promise<UIMessage[]> {
  if (!request.headers.get('content-type')?.includes('application/json')) {
    throw new HttpError(415, 'Expected application/json.');
  }
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > LIMITS.maxBodyBytes)
    throw new HttpError(413, 'Request too large.');

  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > LIMITS.maxBodyBytes)
    throw new HttpError(413, 'Request too large.');

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new HttpError(400, 'Invalid JSON.');
  }

  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) throw new HttpError(400, 'Invalid chat request.');
  const { messages } = parsed.data;

  const last = messages[messages.length - 1];
  if (last?.role !== 'user')
    throw new HttpError(400, 'The last message must be from the user.');

  for (const message of messages) {
    if (message.role !== 'user') continue;
    for (const part of message.parts) {
      if (part.type !== 'text')
        throw new HttpError(400, 'User messages may only contain text.');
      if (
        typeof part.text !== 'string' ||
        part.text.length > LIMITS.maxUserTextChars
      ) {
        throw new HttpError(
          413,
          `Messages are limited to ${LIMITS.maxUserTextChars} characters.`,
        );
      }
    }
  }

  const validated = await safeValidateUIMessages({ messages });
  if (!validated.success)
    throw new HttpError(400, 'Invalid message structure.');
  return validated.data;
}

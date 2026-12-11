import type { UIMessage } from 'ai';
import type { Audience } from '../../src/server/knowledge/visibility.ts';
import { KnowledgeView } from '../../src/server/knowledge/view.ts';
import { loadTestKnowledge } from './test-knowledge.ts';

export { PRIVATE_FIXTURE_ID, privateFixtureRaw } from './test-knowledge.ts';
export const entries = loadTestKnowledge();
export const viewFor = (audience: Audience) =>
  new KnowledgeView(entries, audience);

export const userMessage = (text: string, id = 'u1'): UIMessage => ({
  id,
  role: 'user',
  parts: [{ type: 'text', text }],
});

/** Parses an AI SDK UI message stream (SSE) into chunks. */
export async function readChunks(
  response: Response,
): Promise<Array<Record<string, any>>> {
  const body = await response.text();
  return body
    .split('\n')
    .filter((line) => line.startsWith('data: ') && line !== 'data: [DONE]')
    .map((line) => JSON.parse(line.slice(6)));
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Patterns that only appear in private content: the fixture's invented words,
 * plus the id and title of every private entry present locally (real private
 * entries are gitignored, so they are matched without being named here).
 */
export const PRIVATE_MARKERS = [
  /quillfeather/i,
  /harbour relay/i,
  ...entries
    .filter((e) => e.visibility === 'private')
    .flatMap((e) => [
      new RegExp(escape(e.id)),
      new RegExp(escape(e.title), 'i'),
    ]),
];

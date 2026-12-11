import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { KNOWLEDGE_DIR, loadKnowledge } from '../../build/load-knowledge.ts';
import { parseKnowledgeFile } from '../../src/server/knowledge/parse.ts';

/**
 * The on-disk knowledge base plus a committed, fictional private project.
 * Real private entries are gitignored, so tests must not depend on them;
 * the fixture guarantees private content exists in every checkout.
 */
export const PRIVATE_FIXTURE_ID = 'private-fixture';
export const privateFixtureRaw = readFileSync(
  join(KNOWLEDGE_DIR, '..', 'tests/fixtures/private-project.md'),
  'utf8',
);

export function loadTestKnowledge() {
  return [
    ...loadKnowledge(),
    parseKnowledgeFile(privateFixtureRaw, 'tests/fixtures/private-project.md'),
  ];
}

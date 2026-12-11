/**
 * yarn knowledge <command>
 *
 *   list              Every entry with visibility, clearance and verification.
 *   check             Validate the knowledge base (what the build does).
 *   public            What a production build would contain.
 *   approve <id>      Publish a public entry (clearance: approved, reviewed: today).
 *   unapprove <id>    Return an entry to pending.
 *   reject <id>       Mark an entry as rejected (never published, hidden from preview).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  KNOWLEDGE_DIR,
  createBundle,
  loadKnowledge,
} from '../build/load-knowledge.ts';
import { setClearance } from '../src/authoring/review.ts';
import { today } from './lib/env.ts';

const [command = 'list', id] = process.argv.slice(2);

function pad(text: string, width: number) {
  return text.length >= width
    ? `${text.slice(0, width - 1)}…`
    : text.padEnd(width);
}

function list() {
  const entries = loadKnowledge();
  console.log(
    `${pad('id', 24)}${pad('category', 12)}${pad('visibility', 12)}${pad('clearance', 11)}${pad('verification', 14)}updated`,
  );
  for (const e of entries) {
    console.log(
      `${pad(e.id, 24)}${pad(e.category, 12)}${pad(e.visibility, 12)}${pad(e.clearance, 11)}${pad(e.verification, 14)}${e.updated}`,
    );
  }
  const published = createBundle(entries, 'public').entries.length;
  console.log(`\n${entries.length} entries, ${published} published.`);
}

function updateClearance(clearance: 'approved' | 'pending' | 'rejected') {
  if (!id) throw new Error(`Usage: yarn knowledge ${command} <id>`);
  const entry = loadKnowledge().find((e) => e.id === id);
  if (!entry) throw new Error(`No entry with id "${id}".`);
  const path = join(KNOWLEDGE_DIR, entry.source);
  writeFileSync(
    path,
    setClearance(readFileSync(path, 'utf8'), entry.source, clearance, today()),
  );
  console.log(`${id}: clearance → ${clearance} (${entry.source})`);
  if (clearance === 'approved')
    console.log(
      'It will ship in the next production build. Review the full entry text before deploying.',
    );
}

try {
  switch (command) {
    case 'list':
      list();
      break;
    case 'check': {
      const entries = loadKnowledge();
      console.log(`OK: ${entries.length} entries valid.`);
      break;
    }
    case 'public': {
      const published = createBundle(loadKnowledge(), 'public').entries;
      console.log(
        published.length
          ? published.map((e) => `${e.id}  ${e.title}`).join('\n')
          : 'Nothing is published yet.',
      );
      break;
    }
    case 'approve':
      updateClearance('approved');
      break;
    case 'unapprove':
      updateClearance('pending');
      break;
    case 'reject':
      updateClearance('rejected');
      break;
    default:
      console.log(readFileSync(import.meta.filename, 'utf8').split('*/')[0]);
      process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}

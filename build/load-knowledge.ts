import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import {
  parseKnowledgeFile,
  validateCorpus,
} from '../src/server/knowledge/parse.ts';
import type {
  KnowledgeBundle,
  KnowledgeEntry,
} from '../src/server/knowledge/schema.ts';
import { stripHiddenReferences } from '../src/server/knowledge/view.ts';
import { isPublished } from '../src/server/knowledge/visibility.ts';

/** Node-side loader shared by the Vite plugin, tests and authoring CLIs. */

export const KNOWLEDGE_DIR = resolve(import.meta.dirname, '..', 'knowledge');
export const ASSETS_DIR = join(KNOWLEDGE_DIR, 'assets');
export const ASSET_URL_PREFIX = '/knowledge-assets/';

export function listKnowledgeFiles(root = KNOWLEDGE_DIR): string[] {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      if (item.name.startsWith('.') || item.name.startsWith('_')) continue;
      const path = join(dir, item.name);
      if (item.isDirectory()) {
        if (path !== join(root, 'assets')) walk(path);
      } else if (item.name.endsWith('.md') && item.name !== 'README.md') {
        files.push(path);
      }
    }
  };
  walk(root);
  return files.sort();
}

export function loadKnowledge(root = KNOWLEDGE_DIR): KnowledgeEntry[] {
  const entries = listKnowledgeFiles(root).map((file) =>
    parseKnowledgeFile(
      readFileSync(file, 'utf8'),
      relative(root, file).split(sep).join('/'),
    ),
  );
  const problems = validateCorpus(entries);
  if (problems.length > 0) {
    throw new Error(
      `Knowledge base failed validation:\n  - ${problems.join('\n  - ')}`,
    );
  }
  return entries;
}

/**
 * Production bundles are built with scope "public": unpublished entries, and
 * references to them, are removed here before anything reaches the Worker bundle.
 */
export function createBundle(
  entries: KnowledgeEntry[],
  scope: KnowledgeBundle['scope'],
): KnowledgeBundle {
  if (scope === 'all') return { scope, entries };
  const published = entries.filter(isPublished);
  const ids = new Set(published.map((e) => e.id));
  return {
    scope,
    entries: published.map((e) => stripHiddenReferences(e, ids)),
  };
}

/** Asset paths (relative to knowledge/assets) referenced by the given entries. */
export function referencedAssets(entries: KnowledgeEntry[]): Set<string> {
  const assets = new Set<string>();
  for (const entry of entries) {
    for (const media of entry.project?.media ?? []) assets.add(media.asset);
  }
  return assets;
}

/** Resolves an asset path inside knowledge/assets, rejecting traversal. */
export function resolveAssetPath(asset: string): string | null {
  const path = resolve(ASSETS_DIR, asset);
  return path.startsWith(ASSETS_DIR + sep) ? path : null;
}

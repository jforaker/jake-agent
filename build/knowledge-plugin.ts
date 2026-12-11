import { readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import type { Plugin } from 'vite';
import {
  ASSET_URL_PREFIX,
  KNOWLEDGE_DIR,
  createBundle,
  listKnowledgeFiles,
  loadKnowledge,
  referencedAssets,
  resolveAssetPath,
} from './load-knowledge.ts';

const VIRTUAL_ID = 'virtual:knowledge';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;

const CONTENT_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

/**
 * Compiles knowledge/ into the `virtual:knowledge` module for the Worker.
 *
 * - `vite build`: scope "public". Unpublished entries never enter dist/.
 *   Only assets referenced by published entries are emitted.
 * - `vite dev`:   scope "all". The Worker filters per request by audience,
 *   which is how preview/owner modes work locally.
 *
 * The client environment is forbidden from importing the module, so knowledge
 * can never be bundled into frontend assets.
 */
export function knowledgePlugin(): Plugin {
  let command: 'serve' | 'build' = 'serve';

  return {
    name: 'jake-agent:knowledge',

    configResolved(config) {
      command = config.command;
    },

    resolveId(id) {
      if (id !== VIRTUAL_ID) return;
      if (this.environment?.name === 'client') {
        this.error(
          'virtual:knowledge must never be imported by client code. Knowledge is server-side only.',
        );
      }
      return RESOLVED_ID;
    },

    load(id) {
      if (id !== RESOLVED_ID) return;
      for (const file of listKnowledgeFiles()) this.addWatchFile(file);
      const bundle = createBundle(
        loadKnowledge(),
        command === 'build' ? 'public' : 'all',
      );
      return `export default ${JSON.stringify(bundle)};`;
    },

    generateBundle() {
      if (this.environment?.name !== 'client') return;
      const published = createBundle(loadKnowledge(), 'public').entries;
      for (const asset of referencedAssets(published)) {
        const path = resolveAssetPath(asset);
        if (!path) this.error(`Asset path escapes knowledge/assets: ${asset}`);
        this.emitFile({
          type: 'asset',
          fileName: `${ASSET_URL_PREFIX.slice(1)}${asset}`,
          source: readFileSync(path),
        });
      }
    },

    configureServer(server) {
      // Reload the Worker's knowledge when any entry changes.
      server.watcher.add(KNOWLEDGE_DIR);
      const onChange = (file: string) => {
        if (!resolve(file).startsWith(KNOWLEDGE_DIR) || !file.endsWith('.md'))
          return;
        for (const environment of Object.values(server.environments)) {
          const module = environment.moduleGraph.getModuleById(RESOLVED_ID);
          if (!module) continue;
          environment.moduleGraph.invalidateModule(module);
          environment.hot.send({ type: 'full-reload' });
        }
        server.config.logger.info(
          `knowledge changed: ${file.slice(KNOWLEDGE_DIR.length + 1)}`,
          { timestamp: true },
        );
      };
      server.watcher.on('change', onChange);
      server.watcher.on('add', onChange);
      server.watcher.on('unlink', onChange);

      // Dev-only asset serving. Only files referenced by some entry are served.
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0];
        if (!url?.startsWith(ASSET_URL_PREFIX)) return next();
        const asset = decodeURIComponent(url.slice(ASSET_URL_PREFIX.length));
        const path = resolveAssetPath(asset);
        let allowed = false;
        try {
          allowed =
            path !== null && referencedAssets(loadKnowledge()).has(asset);
        } catch {
          allowed = false;
        }
        if (!path || !allowed) {
          res.statusCode = 404;
          res.end('Not found');
          return;
        }
        res.setHeader(
          'Content-Type',
          CONTENT_TYPES[extname(path).toLowerCase()] ??
            'application/octet-stream',
        );
        res.setHeader('Cache-Control', 'no-cache');
        res.end(readFileSync(path));
      });
    },
  };
}

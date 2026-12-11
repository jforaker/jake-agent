import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { knowledgePlugin } from './build/knowledge-plugin.ts';

export default defineConfig({
  // knowledgePlugin must run before cloudflare() so its dev asset middleware is registered first.
  plugins: [knowledgePlugin(), react(), cloudflare()],
});

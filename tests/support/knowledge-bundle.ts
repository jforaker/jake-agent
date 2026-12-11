// Test stand-in for `virtual:knowledge` (see vitest.config.ts): the dev-scope bundle, loaded from disk.
import { createBundle } from '../../build/load-knowledge.ts';
import { loadTestKnowledge } from './test-knowledge.ts';

export default createBundle(loadTestKnowledge(), 'all');

import bundle from 'virtual:knowledge';
import type { KnowledgeBundle } from './schema';
import type { Audience } from './visibility';
import { KnowledgeView } from './view';

const views = new Map<Audience, KnowledgeView>();

export const knowledgeBundle: KnowledgeBundle = bundle;

/** Views are immutable and built once per audience per isolate. */
export function getKnowledgeView(audience: Audience): KnowledgeView {
  let view = views.get(audience);
  if (!view) {
    view = new KnowledgeView(knowledgeBundle.entries, audience);
    views.set(audience, view);
  }
  return view;
}

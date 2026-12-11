import type { KnowledgeEntry } from './schema.ts';

/**
 * Who is asking. This is the single policy that decides which entries the
 * agent may retrieve. It is enforced when a KnowledgeView is built, so tools
 * never see entries outside the audience — not even to say "that's private".
 *
 * - public:  production visitors. Published entries only.
 * - preview: local development. Public entries that are pending review, so the
 *            public experience can be tested before approving anything.
 * - owner:   local development. Everything, including private entries.
 */
export const AUDIENCES = ['public', 'preview', 'owner'] as const;
export type Audience = (typeof AUDIENCES)[number];

type PolicyFields = Pick<KnowledgeEntry, 'visibility' | 'clearance'>;

/** Published = safe to ship in a production bundle. */
export function isPublished(entry: PolicyFields): boolean {
  return entry.visibility === 'public' && entry.clearance === 'approved';
}

export function canView(entry: PolicyFields, audience: Audience): boolean {
  switch (audience) {
    case 'public':
      return isPublished(entry);
    case 'preview':
      return entry.visibility === 'public' && entry.clearance !== 'rejected';
    case 'owner':
      return true;
  }
}

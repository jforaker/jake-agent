import type { EntryRef } from '../../shared/components.ts';
import type { KnowledgeEntry } from './schema.ts';
import { Bm25Retriever, type Retriever, type SearchOptions } from './search.ts';
import { canView, type Audience } from './visibility.ts';

export type { EntryRef };

/** Metadata the agent and UI may see about an entry. Never includes clearance or file paths. */
export function toRef(entry: KnowledgeEntry): EntryRef {
  return {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    kind: entry.kind,
    verification: entry.verification,
    updated: entry.updated,
  };
}

/**
 * The retrieval boundary. A view contains only entries the audience may see,
 * with cross-references to hidden entries stripped. Tools receive a view and
 * nothing else, so they cannot reach hidden content by construction.
 */
export class KnowledgeView {
  readonly audience: Audience;
  private readonly entries: KnowledgeEntry[];
  private readonly byId: Map<string, KnowledgeEntry>;
  private readonly retriever: Retriever;

  constructor(allEntries: readonly KnowledgeEntry[], audience: Audience) {
    this.audience = audience;
    const visible = allEntries.filter((entry) => canView(entry, audience));
    const visibleIds = new Set(visible.map((entry) => entry.id));
    this.entries = visible.map((entry) =>
      stripHiddenReferences(entry, visibleIds),
    );
    this.byId = new Map(this.entries.map((entry) => [entry.id, entry]));
    this.retriever = new Bm25Retriever(this.entries);
  }

  get size(): number {
    return this.entries.length;
  }

  get(id: string): KnowledgeEntry | undefined {
    return this.byId.get(id);
  }

  has(id: string): boolean {
    return this.byId.has(id);
  }

  all(): readonly KnowledgeEntry[] {
    return this.entries;
  }

  search(query: string, options?: SearchOptions) {
    return this.retriever.search(query, options).flatMap((hit) => {
      const entry = this.byId.get(hit.entryId);
      return entry ? [{ ...hit, entry }] : [];
    });
  }

  projects(): KnowledgeEntry[] {
    return this.entries
      .filter((entry) => entry.category === 'project' && entry.project)
      .sort((a, b) => (a.project?.order ?? 100) - (b.project?.order ?? 100));
  }

  byCategory(category: KnowledgeEntry['category']): KnowledgeEntry[] {
    return this.entries.filter((entry) => entry.category === category);
  }
}

/** Removes cross-references to entries outside `visibleIds`. Used by views and by public bundles. */
export function stripHiddenReferences(
  entry: KnowledgeEntry,
  visibleIds: Set<string>,
): KnowledgeEntry {
  return {
    ...entry,
    related: entry.related.filter((id) => visibleIds.has(id)),
    capabilities: entry.capabilities?.map((capability) => ({
      ...capability,
      evidence: capability.evidence.filter((id) => visibleIds.has(id)),
    })),
  };
}

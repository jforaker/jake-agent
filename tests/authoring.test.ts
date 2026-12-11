import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { KNOWLEDGE_DIR } from '../build/load-knowledge.ts';
import {
  appendToEntry,
  describeChange,
  planProposal,
  renderNewEntry,
  type Proposal,
} from '../src/authoring/proposals.ts';
import { setClearance } from '../src/authoring/review.ts';
import { parseKnowledgeFile } from '../src/server/knowledge/parse.ts';
import { layoutDiagram } from '../src/client/generative/diagram-layout.ts';
import { EVAL_CASES } from '../evals/cases.ts';
import { entries, privateFixtureRaw, viewFor } from './support/helpers.ts';

const proposal = (overrides: Partial<Proposal> = {}): Proposal => ({
  action: 'create',
  targetId: null,
  id: 'code-review-views',
  title: 'Views on code review',
  category: 'opinion',
  kind: 'opinion',
  summary: 'Jake prefers small reviews.',
  tags: ['code review'],
  section: 'Code review',
  content: 'Jake prefers small, frequent reviews.',
  rationale: 'Stated directly.',
  sourceQuotes: ['I like small PRs'],
  ...overrides,
});

// Start from a pending copy so these tests don't depend on the entry's current approval.
const breakRaw = setClearance(
  readFileSync(join(KNOWLEDGE_DIR, 'projects/break.md'), 'utf8'),
  'projects/break.md',
  'pending',
  '2026-12-04',
);
const readEntry = (id: string) =>
  id === 'break' ? { path: 'projects/break.md', raw: breakRaw } : null;

describe('knowledge authoring', () => {
  it('new entries are private, pending and schema-valid', () => {
    const entry = parseKnowledgeFile(
      renderNewEntry(proposal(), '2026-12-05'),
      'opinions/x.md',
    );
    expect(entry).toMatchObject({
      visibility: 'private',
      clearance: 'pending',
      verification: 'owner-stated',
      updated: '2026-12-05',
    });
  });

  it('appends never remove or rewrite existing lines', () => {
    const next = appendToEntry(
      breakRaw,
      proposal({
        action: 'append',
        targetId: 'break',
        id: 'break',
        section: 'Calibration plans',
      }),
      '2026-12-05',
    );
    const after = next.split('\n');
    const changed = breakRaw
      .split('\n')
      .filter((line) => !after.includes(line));
    expect(changed).toEqual(['updated: 2026-12-04']);
    expect(next).toContain('## Calibration plans');
  });

  it('appending to an approved entry sends it back for review', () => {
    const approved = setClearance(
      breakRaw,
      'projects/break.md',
      'approved',
      '2026-12-05',
    );
    expect(parseKnowledgeFile(approved, 'x.md').clearance).toBe('approved');
    const next = appendToEntry(
      approved,
      proposal({ action: 'append', targetId: 'break', id: 'break' }),
      '2026-12-06',
    );
    expect(parseKnowledgeFile(next, 'x.md')).toMatchObject({
      clearance: 'pending',
      reviewed: null,
    });
  });

  it('avoids heading collisions instead of merging into existing sections', () => {
    const next = appendToEntry(
      breakRaw,
      proposal({
        action: 'append',
        targetId: 'break',
        id: 'break',
        section: 'Limitations',
      }),
      '2026-12-05',
    );
    expect(next).toContain('## Limitations (interview 2026-12-05)');
  });

  it('plans validated writes and refuses to overwrite existing ids', () => {
    expect(planProposal(proposal(), '2026-12-05', readEntry).path).toBe(
      'opinions/code-review-views.md',
    );
    expect(() =>
      planProposal(proposal({ id: 'break' }), '2026-12-05', readEntry),
    ).toThrow(/already exists/);
    expect(() =>
      planProposal(
        proposal({ action: 'append', targetId: 'ghost' }),
        '2026-12-05',
        readEntry,
      ),
    ).toThrow(/No entry/);
  });

  it('shows appended lines in the review diff', () => {
    const write = planProposal(
      proposal({
        action: 'append',
        targetId: 'break',
        id: 'break',
        section: 'New',
      }),
      '2026-12-05',
      readEntry,
    );
    expect(describeChange(write)).toMatch(/^\+ ## New$/m);
  });

  it('cannot approve private entries', () => {
    expect(() =>
      setClearance(privateFixtureRaw, 'x.md', 'approved', '2026-12-05'),
    ).toThrow(/private/);
  });
});

describe('diagram layout', () => {
  const diagram = entries.find((e) => e.id === 'break')!.project!.diagrams[0]!;
  const { layers, layerOf } = layoutDiagram(
    diagram.nodes,
    diagram.edges,
    diagram.groups.map((g) => g.id),
  );

  it('orders the BREAK pipeline from providers to the app', () => {
    expect(layers[0]).toEqual(['marine', 'weather', 'tides']);
    expect(layerOf.get('app')).toBe(layers.length - 1);
    for (const edge of diagram.edges)
      expect(layerOf.get(edge.to)!).toBeGreaterThan(layerOf.get(edge.from)!);
  });

  it('pulls configuration sources next to their consumer', () => {
    expect(layerOf.get('spot-profiles')).toBe(layerOf.get('surfengine')! - 1);
  });

  it('tolerates cycles', () => {
    const result = layoutDiagram(
      [
        { id: 'a', group: 'g' },
        { id: 'b', group: 'g' },
      ],
      [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'a' },
      ],
      ['g'],
    );
    expect(result.layers.flat().sort()).toEqual(['a', 'b']);
  });
});

describe('eval retrieval (deterministic)', () => {
  it.each(EVAL_CASES.filter((c) => c.retrieval).map((c) => [c.id, c] as const))(
    '%s',
    (_, c) => {
      const hits = viewFor(c.audience ?? 'preview')
        .search(c.retrievalQuery ?? c.question, { limit: 5 })
        .map((h) => h.entryId);
      for (const expected of c.retrieval!)
        expect(hits, `query: ${c.retrievalQuery ?? c.question}`).toContain(
          expected,
        );
    },
  );
});

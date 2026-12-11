import { describe, expect, it } from 'vitest';
import {
  createBundle,
  referencedAssets,
  resolveAssetPath,
} from '../build/load-knowledge.ts';
import {
  KnowledgeParseError,
  parseKnowledgeFile,
  splitSections,
  validateCorpus,
} from '../src/server/knowledge/parse.ts';
import { tokenize } from '../src/server/knowledge/search.ts';
import { entries, viewFor } from './support/helpers.ts';

const minimal = (overrides = '') => `---
id: test-entry
title: Test
category: story
summary: A test entry.
visibility: public
clearance: pending
verification: owner-stated
updated: 2026-12-04
${overrides}
---

Intro paragraph.

## First

Content one.
`;

describe('knowledge schema', () => {
  it('loads and validates every entry in knowledge/', () => {
    expect(entries.length).toBeGreaterThanOrEqual(15);
    expect(validateCorpus(entries)).toEqual([]);
  });

  it('contains the featured body of work and nothing that was removed', () => {
    const ids = entries.map((e) => e.id);
    for (const id of [
      'break',
      'beam',
      'sniplink',
      'brainscape',
      'software-delivery',
      'small-currents',
    ]) {
      expect(ids).toContain(id);
    }
    const all = JSON.stringify(entries).toLowerCase();
    expect(all).not.toContain('get juiced');
    expect(all).not.toContain('whisker');
  });

  it('never approves private entries, and records a review date for approvals', () => {
    expect(
      entries
        .filter((e) => e.visibility === 'private')
        .every((e) => e.clearance !== 'approved'),
    ).toBe(true);
    expect(
      entries
        .filter((e) => e.clearance === 'approved')
        .every((e) => e.reviewed !== null),
    ).toBe(true);
  });

  it('keeps employer-owned projects private', () => {
    const employerProjects = entries.filter(
      (e) => e.project?.ownership === 'employer',
    );
    expect(employerProjects.length).toBeGreaterThan(0);
    expect(employerProjects.every((e) => e.visibility === 'private')).toBe(
      true,
    );
  });

  it('rejects malformed frontmatter with a readable error', () => {
    expect(() => parseKnowledgeFile('no frontmatter', 'x.md')).toThrow(
      KnowledgeParseError,
    );
    expect(() =>
      parseKnowledgeFile(
        minimal().replace('visibility: public', 'visibility: everyone'),
        'x.md',
      ),
    ).toThrow(/visibility/);
    expect(() =>
      parseKnowledgeFile(minimal('surprise: field'), 'x.md'),
    ).toThrow(/surprise|Unrecognized/i);
    expect(() =>
      parseKnowledgeFile(
        minimal().replace('id: test-entry', 'id: Not Kebab'),
        'x.md',
      ),
    ).toThrow(/kebab/);
  });

  it('flags corpus-level problems', () => {
    const a = parseKnowledgeFile(minimal('related: [missing-entry]'), 'a.md');
    const b = parseKnowledgeFile(minimal(), 'b.md');
    const approved = parseKnowledgeFile(
      minimal()
        .replace('clearance: pending', 'clearance: approved')
        .replace('id: test-entry', 'id: other'),
      'c.md',
    );
    const problems = validateCorpus([a, b, approved]);
    expect(problems.some((p) => p.includes('duplicate id'))).toBe(true);
    expect(problems.some((p) => p.includes('missing-entry'))).toBe(true);
    expect(problems.some((p) => p.includes('reviewed date'))).toBe(true);
  });

  it('rejects diagrams whose edges reference unknown nodes', () => {
    const bad = parseKnowledgeFile.bind(
      null,
      `---
id: proj
title: P
category: project
summary: s
visibility: public
clearance: pending
verification: owner-stated
updated: 2026-12-04
project:
  name: P
  tagline: t
  status: prototype
  statusDetail: d
  ownership: independent
  domains: [x]
  diagrams:
    - id: d
      title: D
      groups: [{ id: g, label: G }]
      nodes: [{ id: a, label: A, group: g, detail: x }]
      edges: [{ from: a, to: ghost }]
---
`,
      'p.md',
    );
    expect(bad).toThrow(/unknown node/);
  });

  it('splits bodies into sections', () => {
    expect(
      splitSections('Intro\n\n## One\n\nA\n\n## Two\n\nB').map(
        (s) => s.heading,
      ),
    ).toEqual(['Overview', 'One', 'Two']);
  });
});

describe('publication bundles', () => {
  it('public bundles contain only public + approved entries', () => {
    const approvedPublic = {
      ...entries[0]!,
      id: 'x1',
      clearance: 'approved' as const,
      reviewed: '2026-12-04',
    };
    const approvedPrivate = {
      ...entries[0]!,
      id: 'x2',
      visibility: 'private' as const,
      clearance: 'approved' as const,
      reviewed: '2026-12-04',
    };
    const pending = entries.map((e) => ({
      ...e,
      clearance: 'pending' as const,
      reviewed: null,
    }));
    const bundle = createBundle(
      [...pending, approvedPublic, approvedPrivate],
      'public',
    );
    expect(bundle.scope).toBe('public');
    expect(bundle.entries.map((e) => e.id)).toEqual(['x1']);
  });

  it('only emits assets referenced by included entries', () => {
    const pending = entries.map((e) => ({
      ...e,
      clearance: 'pending' as const,
      reviewed: null,
    }));
    expect(referencedAssets(createBundle(pending, 'public').entries).size).toBe(
      0,
    );
    expect([...referencedAssets(entries)]).toContain('break/now-screen.png');
  });

  it('refuses asset paths outside knowledge/assets', () => {
    expect(resolveAssetPath('../../.dev.vars')).toBeNull();
    expect(resolveAssetPath('break/now-screen.png')).toMatch(
      /knowledge\/assets\/break\/now-screen\.png$/,
    );
  });
});

describe('search', () => {
  const view = viewFor('owner');
  const top = (q: string, n = 2) =>
    view.search(q, { limit: n }).map((h) => h.entryId);

  it.each([
    ['hardware embedded firmware', 'beam'],
    ['surf forecast quality', 'break'],
    ['redis caching decision', 'break'],
    ['weaknesses', 'limitations'],
    ['release engineering testflight ci/cd', 'software-delivery'],
    ['screenshot sharing macos', 'sniplink'],
    ['foraker labs studio', 'small-currents'],
    ['what does he think about AI', 'ai-opinions'],
  ])('"%s" surfaces %s', (query, expected) => {
    expect(top(query)).toContain(expected);
  });

  it('respects category filters and limits', () => {
    const hits = view.search('engineering', { category: 'opinion', limit: 1 });
    expect(hits).toHaveLength(1);
    expect(hits[0]!.entry.category).toBe('opinion');
  });

  it('returns nothing for empty or stopword-only queries', () => {
    expect(view.search('the and of')).toEqual([]);
    expect(tokenize('The   AND of')).toEqual([]);
  });
});

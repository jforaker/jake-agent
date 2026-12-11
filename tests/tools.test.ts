import { describe, expect, it } from 'vitest';
import { parseComponentPayload } from '../src/shared/components.ts';
import { createTools, DATA_NOTICE } from '../src/server/tools/index.ts';
import { ToolGuard } from '../src/server/tools/guard.ts';
import { PRIVATE_FIXTURE_ID, viewFor } from './support/helpers.ts';

type Tools = ReturnType<typeof createTools>;
const exec = (tools: Tools, name: keyof Tools, input: unknown): Promise<any> =>
  (tools[name] as any).execute(input, { toolCallId: 't', messages: [] });

describe('knowledge tools', () => {
  const tools = () => createTools(viewFor('preview'));

  it('search returns ids, metadata and snippets', async () => {
    const out = await exec(tools(), 'search_knowledge', {
      query: 'surf forecast',
      category: null,
      limit: 3,
    });
    expect(out.results[0]).toMatchObject({
      id: 'break',
      category: 'project',
      verification: 'owner-stated',
    });
    expect(out.results[0].snippet.length).toBeLessThanOrEqual(270);
    expect(out.results.length).toBeLessThanOrEqual(3);
  });

  it('search says when nothing is recorded', async () => {
    const out = await exec(tools(), 'search_knowledge', {
      query: 'zebra quantum basketball',
      category: null,
      limit: null,
    });
    expect(out.results).toEqual([]);
    expect(out.note).toMatch(/not recorded/);
  });

  it('read_knowledge gives the same answer for private and nonexistent ids', async () => {
    const t = tools();
    const hidden = await exec(t, 'read_knowledge', {
      id: PRIVATE_FIXTURE_ID,
      section: null,
    });
    const missing = await exec(t, 'read_knowledge', {
      id: 'does-not-exist',
      section: null,
    });
    expect({ ...hidden, id: 'x' }).toEqual({ ...missing, id: 'x' });
  });

  it('read_knowledge marks content as data and can read a single section', async () => {
    const out = await exec(tools(), 'read_knowledge', {
      id: 'break',
      section: 'Limitations',
    });
    expect(out.notice).toBe(DATA_NOTICE);
    expect(out.content).toMatch(/^## Limitations/);
    expect(out.content).not.toMatch(/## Approach/);
  });

  it('list_projects and inspect_project expose renderable views', async () => {
    const t = tools();
    const list = await exec(t, 'list_projects', {});
    expect(list.projects.map((p: any) => p.id).slice(0, 3)).toEqual([
      'break',
      'beam',
      'sniplink',
    ]);
    const break_ = await exec(t, 'inspect_project', { id: 'break' });
    expect(break_.problem).toMatch(/surf/i);
    expect(break_.limitations.join(' ')).toMatch(/calibration/i);
    expect(break_.renderable.decisions.map((d: any) => d.id)).toContain(
      'in-memory-cache',
    );
  });

  it('profile records unknowns explicitly', async () => {
    const out = await exec(tools(), 'get_professional_profile', {});
    expect(out.profile.current).toEqual({
      title: 'Lead Mobile Engineer',
      organization: 'Brainscape',
    });
  });
});

describe('render tools', () => {
  const tools = () => createTools(viewFor('preview'));

  it.each([
    ['render_project', { id: 'break' }, 'project_card'],
    ['render_comparison', { ids: ['break', 'beam'] }, 'project_comparison'],
    [
      'render_architecture',
      { projectId: 'break', diagramId: 'system' },
      'architecture_diagram',
    ],
    ['render_capabilities', { focus: 'independent' }, 'capability_summary'],
    [
      'render_decision',
      { projectId: 'break', decisionId: 'in-memory-cache' },
      'decision_record',
    ],
    [
      'render_process',
      { projectId: 'break', processId: 'surfengine-method' },
      'process_breakdown',
    ],
  ] as const)(
    '%s returns a valid %s payload built from knowledge',
    async (name, input, component) => {
      const out = await exec(tools(), name, input);
      const parsed = parseComponentPayload(out);
      expect(parsed.ok).toBe(true);
      expect(out.component).toBe(component);
      expect(out.sources.length).toBeGreaterThan(0);
    },
  );

  it('BREAK card carries the real screenshots with a not-live caption', async () => {
    const out = await exec(tools(), 'render_project', { id: 'break' });
    expect(out.props.media.map((m: any) => m.url)).toEqual([
      '/knowledge-assets/break/now-screen.png',
      '/knowledge-assets/break/forecast-screen.png',
    ]);
    for (const media of out.props.media)
      expect(media.caption).toMatch(/not live/i);
  });

  it('fails loudly on unknown ids and lists alternatives', async () => {
    await expect(
      exec(tools(), 'render_project', { id: 'nope' }),
    ).rejects.toThrow(/Available projects: break, beam, sniplink/);
    await expect(
      exec(tools(), 'render_architecture', {
        projectId: 'sniplink',
        diagramId: null,
      }),
    ).rejects.toThrow(/No architecture diagram/);
    await expect(
      exec(tools(), 'render_comparison', { ids: ['break', 'break'] }),
    ).rejects.toThrow(/two different/);
  });

  it('gives the model a compact summary instead of the full payload', async () => {
    const tool = tools().render_project as any;
    const output = await tool.execute(
      { id: 'break' },
      { toolCallId: 't', messages: [] },
    );
    const modelOutput = tool.toModelOutput({
      toolCallId: 't',
      input: { id: 'break' },
      output,
    });
    expect(modelOutput.type).toBe('json');
    expect(modelOutput.value).toMatchObject({
      rendered: 'project_card',
      sources: ['break'],
    });
    expect(JSON.stringify(modelOutput.value).length).toBeLessThan(
      JSON.stringify(output).length / 3,
    );
  });
});

describe('tool input validation', () => {
  const schema = (name: keyof Tools) =>
    (createTools(viewFor('preview'))[name] as any).inputSchema;

  it('rejects out-of-bounds and malformed input', () => {
    expect(
      schema('search_knowledge').safeParse({
        query: 'x',
        category: null,
        limit: null,
      }).success,
    ).toBe(false);
    expect(
      schema('search_knowledge').safeParse({
        query: 'ok',
        category: 'secrets',
        limit: null,
      }).success,
    ).toBe(false);
    expect(
      schema('search_knowledge').safeParse({
        query: 'ok',
        category: null,
        limit: 50,
      }).success,
    ).toBe(false);
    expect(
      schema('search_knowledge').safeParse({
        query: 'a'.repeat(201),
        category: null,
        limit: null,
      }).success,
    ).toBe(false);
    expect(
      schema('render_comparison').safeParse({ ids: ['a', 'b', 'c', 'd'] })
        .success,
    ).toBe(false);
  });
});

describe('loop protection', () => {
  it('rejects exact repeats regardless of key order', () => {
    const guard = new ToolGuard(10);
    guard.check('search_knowledge', { query: 'a', limit: 1 });
    expect(() =>
      guard.check('search_knowledge', { limit: 1, query: 'a' }),
    ).toThrow(/Duplicate/);
  });

  it('enforces a per-turn budget', async () => {
    const tools = createTools(viewFor('preview'), new ToolGuard(2));
    await exec(tools, 'list_projects', {});
    await exec(tools, 'search_knowledge', {
      query: 'surf',
      category: null,
      limit: 1,
    });
    await expect(
      exec(tools, 'search_knowledge', {
        query: 'beam',
        category: null,
        limit: 1,
      }),
    ).rejects.toThrow(/budget/);
  });
});

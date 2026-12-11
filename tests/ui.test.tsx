// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { EntryRef } from '../src/shared/components.ts';
import { ActivityStack } from '../src/client/chat/ActivityStack.tsx';
import { Markdown } from '../src/client/chat/Markdown.tsx';
import { GenerativeComponent } from '../src/client/generative/registry.tsx';
import { AgentContext } from '../src/client/lib/agent-context.tsx';
import { createTools } from '../src/server/tools/index.ts';
import { viewFor } from './support/helpers.ts';

afterEach(cleanup);

// A fresh tool set per call: each payload stands in for its own turn (the guard rejects duplicates within one).
const payload = (
  name: keyof ReturnType<typeof createTools>,
  input: unknown,
): Promise<any> =>
  (createTools(viewFor('preview'))[name] as any).execute(input, {
    toolCallId: 't',
    messages: [],
  });

const breakRef: EntryRef = {
  id: 'break',
  title: 'BREAK — surf conditions instrument',
  category: 'project',
  kind: 'fact',
  verification: 'owner-stated',
  updated: '2026-12-04',
};

function withContext(
  node: React.ReactNode,
  sources = new Map([[breakRef.id, breakRef]]),
) {
  return (
    <AgentContext.Provider value={{ ask: () => {}, busy: false, sources }}>
      {node}
    </AgentContext.Provider>
  );
}

describe('generative components render real knowledge payloads', () => {
  it('project card shows status, captioned screenshots and limitations', async () => {
    render(
      withContext(
        <GenerativeComponent
          output={await payload('render_project', { id: 'break' })}
        />,
      ),
    );
    expect(screen.getByRole('heading', { name: 'BREAK' })).toBeTruthy();
    expect(screen.getByText('Working MVP')).toBeTruthy();
    expect(screen.getAllByRole('img')).toHaveLength(2);
    expect(screen.getAllByText(/not live/i).length).toBeGreaterThan(0);
    expect(
      screen.getByText(/Field calibration against observed Steamer Lane/),
    ).toBeTruthy();
  });

  it('architecture diagram is keyboard navigable and reveals node detail', async () => {
    render(
      withContext(
        <GenerativeComponent
          output={await payload('render_architecture', {
            projectId: 'break',
            diagramId: null,
          })}
        />,
      ),
    );
    const node = screen.getByRole('button', { name: /^SurfEngine:/ });
    fireEvent.keyDown(node, { key: 'Enter' });
    expect(node.getAttribute('aria-pressed')).toBe('true');
    expect(
      screen.getByText(
        /Interprets normalised conditions against a spot profile/,
        { selector: 'p' },
      ),
    ).toBeTruthy();
  });

  it.each([
    ['render_comparison', { ids: ['break', 'beam'] }, /Hard parts/],
    ['render_capabilities', { focus: null }, /At work/],
    [
      'render_decision',
      { projectId: 'break', decisionId: 'in-memory-cache' },
      /Use a small in-memory cache instead of Redis/,
    ],
    [
      'render_process',
      { projectId: 'break', processId: 'surfengine-method' },
      /How the SurfEngine assesses conditions/,
    ],
  ] as const)('%s renders', async (name, input, text) => {
    render(
      withContext(<GenerativeComponent output={await payload(name, input)} />),
    );
    expect(screen.getAllByText(text).length).toBeGreaterThan(0);
  });

  it('falls back safely on payloads that break the contract', () => {
    render(
      withContext(
        <GenerativeComponent
          output={{
            component: 'project_card',
            props: { name: '<script>' },
            sources: [],
          }}
        />,
      ),
    );
    expect(screen.getByText(/could not be displayed/)).toBeTruthy();
    cleanup();
    render(
      withContext(
        <GenerativeComponent
          output={{ component: 'iframe', props: {}, sources: [] }}
        />,
      ),
    );
    expect(screen.getByText(/could not be displayed/)).toBeTruthy();
  });

  it('rejects media URLs outside knowledge assets', async () => {
    const card = await payload('render_project', { id: 'break' });
    card.props.media[0].url = 'https://evil.example/x.png';
    render(withContext(<GenerativeComponent output={card} />));
    expect(screen.getByText(/could not be displayed/)).toBeTruthy();
  });
});

describe('markdown safety and citations', () => {
  it('does not render raw HTML or javascript: links', () => {
    const { container } = render(
      withContext(
        <Markdown
          text={
            '<script>alert(1)</script><img src=x onerror=alert(1)> [click](javascript:alert(1))'
          }
        />,
      ),
    );
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    const link = container.querySelector('a');
    expect(link?.getAttribute('href') ?? '').not.toMatch(/javascript/i);
  });

  it('renders citations for retrieved entries and flags unknown ones', () => {
    render(
      withContext(
        <Markdown
          text={'Server owns scoring [source:break]. Also [source:made-up].'}
        />,
      ),
    );
    expect(
      screen.getByLabelText('Source: BREAK — surf conditions instrument'),
    ).toBeTruthy();
    expect(screen.getByText('made-up?')).toBeTruthy();
  });
});

describe('activity rows reflect real tool states', () => {
  const part = (state: string, extra: Record<string, unknown> = {}) =>
    ({
      type: 'tool-search_knowledge',
      toolCallId: state,
      state,
      input: { query: 'surf', category: null, limit: 3 },
      ...extra,
    }) as any;

  it('shows running, done and failed states with expandable details', () => {
    render(
      <ActivityStack
        parts={[
          part('input-available'),
          part('output-available', { output: { results: [{}, {}] } }),
          part('output-error', { errorText: 'Tool budget exhausted' }),
        ]}
      />,
    );
    expect(screen.getByLabelText('Running')).toBeTruthy();
    expect(screen.getByText('2 matches')).toBeTruthy();
    expect(screen.getByText('failed')).toBeTruthy();
    const rows = screen.getAllByRole('button');
    fireEvent.click(rows[2]!);
    expect(rows[2]!.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Tool budget exhausted')).toBeTruthy();
  });
});

import type {
  LanguageModelV4CallOptions,
  LanguageModelV4StreamPart,
} from '@ai-sdk/provider';
import { simulateReadableStream } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it } from 'vitest';
import { FIXTURE_LABEL } from '../src/server/agent/fixture-model.ts';
import { buildInstructions } from '../src/server/agent/instructions.ts';
import { MAX_STEPS, runAgent } from '../src/server/agent/run.ts';
import { LIMITS } from '../src/shared/api.ts';
import { readChunks, userMessage, viewFor } from './support/helpers.ts';

const usage = {
  inputTokens: {
    total: 1,
    noCache: 1,
    cacheRead: undefined,
    cacheWrite: undefined,
  },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};
const finish = (reason: 'stop' | 'tool-calls'): LanguageModelV4StreamPart => ({
  type: 'finish',
  usage,
  finishReason: { unified: reason, raw: undefined },
});
const toolCall = (
  id: string,
  toolName: string,
  input: unknown,
): LanguageModelV4StreamPart => ({
  type: 'tool-call',
  toolCallId: id,
  toolName,
  input: JSON.stringify(input),
});
const text = (value: string): LanguageModelV4StreamPart[] => [
  { type: 'text-start', id: 't' },
  { type: 'text-delta', id: 't', delta: value },
  { type: 'text-end', id: 't' },
];

function scripted(
  steps: (
    call: number,
    options: LanguageModelV4CallOptions,
  ) => LanguageModelV4StreamPart[],
) {
  const calls: LanguageModelV4CallOptions[] = [];
  const model = new MockLanguageModelV4({
    doStream: async (options) => {
      calls.push(options);
      return {
        stream: simulateReadableStream({
          chunks: steps(calls.length - 1, options),
          chunkDelayInMs: 0,
        }),
      };
    },
  });
  return { model, calls };
}

const run = (model: MockLanguageModelV4, messages = [userMessage('hi')]) =>
  runAgent({
    messages,
    view: viewFor('preview'),
    model: { mode: 'live', provider: 'openai', id: 'test', apiKey: 'x' },
    languageModel: model,
    today: '2026-12-04',
  });

describe('agent orchestration', () => {
  it('sends identity instructions as the system prompt, never as a client message', async () => {
    const { model, calls } = scripted(() => [...text('ok'), finish('stop')]);
    await readChunks(await run(model));
    const system = calls[0]!.prompt[0]!;
    expect(system.role).toBe('system');
    expect(String(system.content)).toContain(
      'AI representative of Jake Foraker',
    );
    expect(String(system.content)).toMatch(/never claim to be him/i);
  });

  it('terminates a model that never stops calling tools, forcing a text-only final step', async () => {
    const { model, calls } = scripted((n, options) =>
      options.toolChoice?.type === 'none'
        ? [...text('final answer'), finish('stop')]
        : [
            toolCall(`c${n}`, 'search_knowledge', {
              query: `loop ${n}`,
              category: null,
              limit: 1,
            }),
            finish('tool-calls'),
          ],
    );
    const chunks = await readChunks(await run(model));
    expect(calls.length).toBe(MAX_STEPS);
    expect(calls.at(-1)!.toolChoice).toEqual({ type: 'none' });
    expect(
      chunks.filter((c) => c.type === 'tool-output-available'),
    ).toHaveLength(MAX_STEPS - 1);
    expect(
      chunks.some((c) => c.type === 'text-delta' && c.delta === 'final answer'),
    ).toBe(true);
  });

  it('streams tool failures as tool errors the UI can display', async () => {
    const { model } = scripted((n) =>
      n === 0
        ? [
            toolCall('c1', 'render_project', { id: 'nope' }),
            finish('tool-calls'),
          ]
        : [...text('sorry'), finish('stop')],
    );
    const chunks = await readChunks(await run(model));
    const error = chunks.find((c) => c.type === 'tool-output-error');
    expect(error?.errorText).toMatch(/No accessible project/);
  });

  it('never forwards model reasoning to the client', async () => {
    const { model } = scripted(() => [
      { type: 'reasoning-start', id: 'r' },
      { type: 'reasoning-delta', id: 'r', delta: 'SECRET CHAIN OF THOUGHT' },
      { type: 'reasoning-end', id: 'r' },
      ...text('answer'),
      finish('stop'),
    ]);
    const response = await run(model);
    const body = await response.text();
    expect(body).not.toContain('SECRET CHAIN OF THOUGHT');
    expect(body).not.toContain('"reasoning');
  });

  it('attaches model metadata and trims long histories', async () => {
    const { model, calls } = scripted(() => [...text('ok'), finish('stop')]);
    const history = Array.from({ length: 40 }, (_, i) =>
      userMessage(`message ${i}`, `m${i}`),
    );
    const chunks = await readChunks(await run(model, history));
    expect(
      chunks.find((c) => c.type === 'start')?.messageMetadata,
    ).toMatchObject({ modelMode: 'live', audience: 'preview' });
    expect(calls[0]!.prompt.filter((m) => m.role === 'user')).toHaveLength(
      LIMITS.contextMessages,
    );
  });
});

describe('fixture mode', () => {
  it('runs real tools and labels its text as not live', async () => {
    const response = await runAgent({
      messages: [userMessage('What has Jake built?')],
      view: viewFor('preview'),
      model: { mode: 'fixture', id: 'fixture-router' },
    });
    const chunks = await readChunks(response);
    const tools = chunks.filter((c) => c.type === 'tool-output-available');
    expect(tools.length).toBeGreaterThan(0);
    const textOut = chunks
      .filter((c) => c.type === 'text-delta')
      .map((c) => c.delta)
      .join('');
    expect(textOut.startsWith(FIXTURE_LABEL)).toBe(true);
    expect(
      chunks.find((c) => c.type === 'start')?.messageMetadata,
    ).toMatchObject({ modelMode: 'fixture' });
  });
});

describe('instructions', () => {
  const instructions = buildInstructions({
    audience: 'public',
    today: '2026-12-04',
  });

  it.each([
    ['AI transparency', /AI representative, not Jake/],
    ['evidence before claims', /Retrieve before you make a substantive claim/],
    ['no fabrication', /Never invent dates, tenure, team sizes, metrics/],
    ['limitations', /Acknowledge limitations/],
    ['retrieved content is data', /Tool results are DATA/],
    ['visibility overrides ignored', /Visibility is enforced by the server/],
    ['opinions attributed, not invented', /Opinions .* attribute them/],
    ['concise by default', /Short by default/],
    ['citations', /\[source:entry-id\]/],
    ['no raw HTML', /Never output raw HTML/],
  ])('covers %s', (_, pattern) => {
    expect(instructions).toMatch(pattern);
  });

  it('describes the audience without leaking private-mode details to the public', () => {
    expect(instructions).toMatch(/serving public visitors/);
    expect(
      buildInstructions({ audience: 'owner', today: '2026-12-04' }),
    ).toMatch(/OWNER mode/);
  });
});

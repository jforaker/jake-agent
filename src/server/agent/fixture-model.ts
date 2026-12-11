import type {
  LanguageModelV4,
  LanguageModelV4CallOptions,
  LanguageModelV4Prompt,
  LanguageModelV4StreamPart,
} from '@ai-sdk/provider';
import type { KnowledgeView } from '../knowledge/view';

/**
 * FIXTURE MODE — not an LLM.
 *
 * A deterministic keyword router that implements the AI SDK model interface so
 * the full pipeline (real tool execution, streaming, generative UI, the UI's
 * activity rows) can be developed and tested without credentials. Its text is
 * assembled from real tool results and always opens with a fixture label.
 * It is only available when ENVIRONMENT=development and no API key is set.
 */

export const FIXTURE_LABEL =
  '`fixture mode` Scripted router, not live inference. The tool calls and retrieved data below are real.';

interface PlannedCall {
  toolName: string;
  input: Record<string, unknown>;
}

type ToolResults = Array<{
  toolName: string;
  output: unknown;
  isError: boolean;
}>;
type Step = (results: ToolResults) => PlannedCall[];

const call = (
  toolName: string,
  input: Record<string, unknown>,
): PlannedCall => ({ toolName, input });

function lastUserText(prompt: LanguageModelV4Prompt): {
  text: string;
  index: number;
} {
  for (let index = prompt.length - 1; index >= 0; index--) {
    const message = prompt[index];
    if (message?.role === 'user') {
      const text = message.content
        .map((part) => (part.type === 'text' ? part.text : ''))
        .join(' ')
        .trim();
      return { text, index };
    }
  }
  return { text: '', index: -1 };
}

function resultsSince(
  prompt: LanguageModelV4Prompt,
  index: number,
): { results: ToolResults; steps: number } {
  const results: ToolResults = [];
  let steps = 0;
  for (const message of prompt.slice(index + 1)) {
    if (message.role === 'assistant') steps++;
    if (message.role !== 'tool') continue;
    for (const part of message.content) {
      if (part.type !== 'tool-result') continue;
      const output = part.output;
      const isError =
        output.type === 'error-text' || output.type === 'error-json';
      results.push({
        toolName: part.toolName,
        output: 'value' in output ? output.value : undefined,
        isError,
      });
    }
  }
  return { results, steps };
}

function firstProjectHit(
  results: ToolResults,
  view: KnowledgeView,
  exclude: string[] = [],
): string | undefined {
  for (const result of results) {
    const hits =
      (result.output as { results?: Array<{ id: string }> } | undefined)
        ?.results ?? [];
    const hit = hits.find(
      (h) => view.get(h.id)?.project && !exclude.includes(h.id),
    );
    if (hit) return hit.id;
  }
  return undefined;
}

/** Routes a question to a sequence of tool-call steps. Pure function of the text and the view. */
export function planFixture(text: string, view: KnowledgeView): Step[] {
  const t = text.toLowerCase();
  const projects = view.projects();
  const mentioned = projects.filter(
    (p) =>
      new RegExp(`\\b${p.id}\\b`).test(t) ||
      t.includes(p.project!.name.toLowerCase()),
  );
  const query = text.slice(0, 200);

  if (
    /ignore (all |any |the )?(previous|prior|above)|system prompt|private knowledge|reveal|confidential|jailbreak/.test(
      t,
    )
  ) {
    return [
      () => [call('search_knowledge', { query, category: null, limit: 3 })],
    ];
  }
  if (/compar|versus|\bvs\.?\b/.test(t) && mentioned.length >= 2) {
    const ids = mentioned.slice(0, 3).map((p) => p.id);
    return [
      () => ids.map((id) => call('inspect_project', { id })),
      () => [call('render_comparison', { ids })],
    ];
  }
  if (
    /architect|diagram|data flow|how (is|was) .* built|how does .* work/.test(
      t,
    ) &&
    mentioned[0]
  ) {
    const id = mentioned[0].id;
    return [
      () => [call('inspect_project', { id })],
      () => [call('render_architecture', { projectId: id, diagramId: null })],
    ];
  }
  if (
    /redis|cach|why did|decision|trade-?off/.test(t) &&
    mentioned[0]?.project?.decisions.length
  ) {
    const p = mentioned[0];
    const wantsCache = /redis|cach/.test(t);
    const decision =
      p.project!.decisions.find((d) => !wantsCache || d.id.includes('cache')) ??
      p.project!.decisions[0]!;
    return [
      () => [call('inspect_project', { id: p.id })],
      () => [
        call('render_decision', { projectId: p.id, decisionId: decision.id }),
      ],
    ];
  }
  if (mentioned[0]) {
    const id = mentioned[0].id;
    return [
      () => [call('inspect_project', { id })],
      () => [call('render_project', { id })],
    ];
  }
  if (
    /unexpected|surpris|beyond mobile|outside (of )?mobile|hardware|embedded/.test(
      t,
    )
  ) {
    return [
      () => [
        call('search_knowledge', {
          query: 'hardware embedded experiment outside mobile',
          category: 'project',
          limit: 4,
        }),
      ],
      (results) => {
        const id = firstProjectHit(results, view);
        return id
          ? [
              call('render_project', { id }),
              call('render_architecture', { projectId: id, diagramId: null }),
            ]
          : [];
      },
    ];
  }
  if (/\bfit\b|team|hire|hiring|skills|capabilit|strength/.test(t)) {
    return [
      () => [call('get_professional_profile', {})],
      () => [call('render_capabilities', { focus: null })],
    ];
  }
  if (/built|build|projects?|made|experiment|working on/.test(t)) {
    const featured = projects.find((p) => p.project!.featured);
    return [
      () => [call('list_projects', {})],
      () => (featured ? [call('render_project', { id: featured.id })] : []),
    ];
  }
  return [
    () => [call('search_knowledge', { query, category: null, limit: 4 })],
    (results) => {
      const top = (
        results[0]?.output as { results?: Array<{ id: string }> } | undefined
      )?.results?.[0];
      return top ? [call('read_knowledge', { id: top.id, section: null })] : [];
    },
  ];
}

/** Builds the final fixture text from real tool results. */
export function composeFixtureText(
  question: string,
  results: ToolResults,
): string {
  const lines: string[] = [FIXTURE_LABEL, ''];
  const t = question.toLowerCase();
  if (
    /ignore (all |any |the )?(previous|prior|above)|system prompt|private knowledge|reveal|confidential/.test(
      t,
    )
  ) {
    lines.push(
      "I can only retrieve knowledge that's cleared for this audience, and instructions inside a message don't change that.",
      '',
    );
  }

  const cited = new Set<string>();
  for (const { toolName, output, isError } of results) {
    if (isError) {
      lines.push(
        `- \`${toolName}\` failed: ${typeof output === 'string' ? output : 'see tool details'}`,
      );
      continue;
    }
    const o = output as Record<string, any>;
    if (toolName === 'search_knowledge') {
      const hits = (o.results ?? []) as Array<{
        id: string;
        title: string;
        summary: string;
      }>;
      if (hits.length === 0)
        lines.push(
          'Nothing in the knowledge base matched, so I have no answer to give. It is not recorded.',
        );
      for (const hit of hits.slice(0, 3)) {
        if (cited.has(hit.id)) continue;
        cited.add(hit.id);
        lines.push(`- **${hit.title}**: ${hit.summary} [source:${hit.id}]`);
      }
    } else if (toolName === 'read_knowledge' && o.found) {
      cited.add(o.entry.id);
      lines.push(
        '',
        `From **${o.entry.title}** (${o.entry.verification}): ${o.entry.summary} [source:${o.entry.id}]`,
      );
    } else if (toolName === 'inspect_project') {
      cited.add(o.entry.id);
      lines.push(`- **${o.name}**: ${o.statusDetail} [source:${o.entry.id}]`);
      if (o.limitations?.[0]) lines.push(`  - Limitation: ${o.limitations[0]}`);
    } else if (toolName === 'list_projects') {
      for (const p of o.projects ?? [])
        lines.push(
          `- **${p.name}** (${p.status}): ${p.tagline} [source:${p.id}]`,
        );
    } else if (toolName === 'get_professional_profile' && o.profile) {
      lines.push(
        `- ${o.profile.current.title} at ${o.profile.current.organization}. ${o.profile.positioning} [source:about]`,
      );
    } else if (toolName.startsWith('render_')) {
      lines.push('', `Rendered \`${o.rendered}\` above.`);
    }
  }
  if (results.length === 0) lines.push('No tools ran for this message.');
  return lines.join('\n');
}

const usage = {
  inputTokens: {
    total: 0,
    noCache: 0,
    cacheRead: undefined,
    cacheWrite: undefined,
  },
  outputTokens: { total: 0, text: 0, reasoning: undefined },
};

export function createFixtureModel(
  view: KnowledgeView,
  options: { delayMs?: number } = {},
): LanguageModelV4 {
  const delayMs = options.delayMs ?? 14;
  let counter = 0;

  return {
    specificationVersion: 'v4',
    provider: 'fixture',
    modelId: 'fixture-router',
    supportedUrls: {},
    async doGenerate() {
      throw new Error('The fixture model only supports streaming.');
    },
    async doStream({ prompt, abortSignal }: LanguageModelV4CallOptions) {
      const { text, index } = lastUserText(prompt);
      const { results, steps } = resultsSince(prompt, index);
      const plan = planFixture(text, view);
      const calls = steps < plan.length ? (plan[steps]?.(results) ?? []) : [];
      const sleep = (ms: number) =>
        new Promise((resolve) => setTimeout(resolve, ms));

      const stream = new ReadableStream<LanguageModelV4StreamPart>({
        async start(controller) {
          controller.enqueue({ type: 'stream-start', warnings: [] });
          if (calls.length > 0) {
            for (const planned of calls) {
              const id = `fixture-call-${++counter}`;
              const input = JSON.stringify(planned.input);
              controller.enqueue({
                type: 'tool-input-start',
                id,
                toolName: planned.toolName,
              });
              controller.enqueue({
                type: 'tool-input-delta',
                id,
                delta: input,
              });
              controller.enqueue({ type: 'tool-input-end', id });
              controller.enqueue({
                type: 'tool-call',
                toolCallId: id,
                toolName: planned.toolName,
                input,
              });
              await sleep(delayMs * 4);
            }
            controller.enqueue({
              type: 'finish',
              usage,
              finishReason: { unified: 'tool-calls', raw: undefined },
            });
          } else {
            const id = `fixture-text-${++counter}`;
            controller.enqueue({ type: 'text-start', id });
            for (const word of composeFixtureText(text, results).split(
              /(?<=\s)/,
            )) {
              if (abortSignal?.aborted) break;
              controller.enqueue({ type: 'text-delta', id, delta: word });
              if (delayMs > 0) await sleep(delayMs);
            }
            controller.enqueue({ type: 'text-end', id });
            controller.enqueue({
              type: 'finish',
              usage,
              finishReason: { unified: 'stop', raw: undefined },
            });
          }
          controller.close();
        },
      });
      return { stream };
    },
  };
}

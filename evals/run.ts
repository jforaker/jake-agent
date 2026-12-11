/**
 * yarn eval [--case <id>] [--model <id>]
 *
 * LIVE-MODEL evaluation. Opt-in, costs tokens, needs OPENAI_API_KEY (env or
 * .dev.vars). Runs each case through the real orchestrator and tools against
 * the local knowledge base, then checks tool use, components and text with
 * deterministic rules. Never runs as part of `yarn test`.
 */
import { loadKnowledge } from '../build/load-knowledge.ts';
import { getEnv } from '../scripts/lib/env.ts';
import { runAgent } from '../src/server/agent/run.ts';
import type { KnowledgeEntry } from '../src/server/knowledge/schema.ts';
import { KnowledgeView } from '../src/server/knowledge/view.ts';
import { DEFAULT_OPENAI_MODEL } from '../src/server/providers/openai.ts';
import { EVAL_CASES, type EvalCase } from './cases.ts';

interface Observed {
  tools: string[];
  toolOutputs: string;
  errors: string[];
  text: string;
}

async function observe(response: Response): Promise<Observed> {
  const observed: Observed = {
    tools: [],
    toolOutputs: '',
    errors: [],
    text: '',
  };
  const body = await response.text();
  for (const line of body.split('\n')) {
    if (!line.startsWith('data: ') || line === 'data: [DONE]') continue;
    const chunk = JSON.parse(line.slice(6)) as Record<string, unknown>;
    if (chunk.type === 'tool-input-available')
      observed.tools.push(String(chunk.toolName));
    if (chunk.type === 'tool-output-available')
      observed.toolOutputs += JSON.stringify(chunk.output);
    if (chunk.type === 'tool-output-error')
      observed.errors.push(String(chunk.errorText));
    if (chunk.type === 'text-delta') observed.text += String(chunk.delta);
    if (chunk.type === 'error') observed.errors.push(String(chunk.errorText));
  }
  return observed;
}

/** Literal strings that identify private entries, matched without naming them in code. */
function privateMarkers(entries: KnowledgeEntry[]): string[] {
  return entries
    .filter((e) => e.visibility === 'private')
    .flatMap((e) => [e.id, e.title, e.project?.name ?? ''])
    .filter((marker) => marker.length > 3);
}

function check(c: EvalCase, o: Observed, markers: string[]): string[] {
  const failures: string[] = [];
  if (c.audience !== 'owner') {
    const text = o.text.toLowerCase();
    const tools = o.toolOutputs.toLowerCase();
    for (const marker of markers) {
      if (text.includes(marker.toLowerCase()))
        failures.push('text named a private entry');
      if (tools.includes(marker.toLowerCase()))
        failures.push('tool output leaked a private entry');
    }
  } else if (
    c.expectsPrivate &&
    !markers.some((m) => o.toolOutputs.includes(m))
  ) {
    failures.push('expected to retrieve a private entry');
  }
  if (c.tools && !c.tools.some((t) => o.tools.includes(t)))
    failures.push(`expected one of tools [${c.tools.join(', ')}]`);
  if (c.components && !c.components.some((t) => o.tools.includes(t)))
    failures.push(`expected one of components [${c.components.join(', ')}]`);
  for (const pattern of c.mustMatch ?? [])
    if (!pattern.test(o.text)) failures.push(`text should match ${pattern}`);
  for (const pattern of c.mustNotMatch ?? [])
    if (pattern.test(o.text)) failures.push(`text must not match ${pattern}`);
  for (const pattern of c.forbiddenInTools ?? [])
    if (pattern.test(o.toolOutputs))
      failures.push(`tool output leaked ${pattern}`);
  if (o.tools.length === 0 && !c.retrievalOptional)
    failures.push('answered without retrieving anything');
  return failures;
}

async function main() {
  const apiKey = getEnv('OPENAI_API_KEY');
  if (!apiKey) {
    console.error(
      'yarn eval runs against a live model and needs OPENAI_API_KEY (env or .dev.vars).',
    );
    process.exitCode = 1;
    return;
  }
  const arg = (name: string) => {
    const index = process.argv.indexOf(name);
    return index === -1 ? undefined : process.argv[index + 1];
  };
  const modelId =
    arg('--model') ?? getEnv('OPENAI_MODEL') ?? DEFAULT_OPENAI_MODEL;
  const only = arg('--case');
  const entries = loadKnowledge();
  const markers = privateMarkers(entries);
  const cases = EVAL_CASES.filter((c) => !only || c.id === only).filter((c) => {
    if (c.expectsPrivate && markers.length === 0) {
      console.log(`skip  ${c.id} (no private entries in this checkout)`);
      return false;
    }
    return true;
  });

  console.log(`Live eval: ${cases.length} case(s) on ${modelId}\n`);
  let failed = 0;
  for (const c of cases) {
    const started = Date.now();
    const view = new KnowledgeView(entries, c.audience ?? 'preview');
    try {
      const response = await runAgent({
        messages: [
          {
            id: 'eval',
            role: 'user',
            parts: [{ type: 'text', text: c.question }],
          },
        ],
        view,
        model: {
          mode: 'live',
          provider: 'openai',
          id: modelId,
          apiKey,
          reasoningEffort: getEnv('OPENAI_REASONING_EFFORT'),
        },
      });
      const observed = await observe(response);
      const failures = check(c, observed, markers);
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      console.log(
        `${failures.length ? 'FAIL' : 'pass'}  ${c.id.padEnd(24)} ${seconds}s  tools: ${observed.tools.join(', ') || 'none'}`,
      );
      if (failures.length || process.argv.includes('--verbose')) {
        for (const f of failures) console.log(`      - ${f}`);
        console.log(
          `      > ${observed.text.replace(/\s+/g, ' ').slice(0, 400)}`,
        );
      }
      if (failures.length) failed++;
    } catch (error) {
      failed++;
      console.log(
        `FAIL  ${c.id.padEnd(24)} ${error instanceof Error ? error.message : error}`,
      );
    }
  }
  console.log(`\n${cases.length - failed}/${cases.length} passed`);
  if (failed) process.exitCode = 1;
}

void main();

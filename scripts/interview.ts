/**
 * yarn interview [--save-transcript]
 *
 * A private, local interview that teaches the agent about Jake. An LLM asks
 * adaptive questions, then drafts proposed knowledge changes. Nothing is
 * written without explicit approval, existing text is never rewritten, and new
 * entries are always private + pending.
 */
import * as p from '@clack/prompts';
import { Output, generateText, streamText, type ModelMessage } from 'ai';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { KNOWLEDGE_DIR, loadKnowledge } from '../build/load-knowledge.ts';
import {
  planProposal,
  proposalSetSchema,
  describeChange,
  type PlannedWrite,
} from '../src/authoring/proposals.ts';
import {
  DEFAULT_OPENAI_MODEL,
  createOpenAIModel,
  openAIProviderOptions,
} from '../src/server/providers/openai.ts';
import { getEnv, today } from './lib/env.ts';

const TOPICS = [
  {
    value: 'history',
    label: 'Professional history',
    hint: 'roles, transitions, what the work actually involved',
  },
  {
    value: 'hard-problems',
    label: 'Difficult engineering problems',
    hint: 'a specific problem, what made it hard, how it ended',
  },
  {
    value: 'projects',
    label: 'Projects and experiments',
    hint: 'BREAK, BEAM, Sniplink, or something new',
  },
  {
    value: 'philosophy',
    label: 'Engineering philosophy',
    hint: 'how he decides, what he optimises for',
  },
  {
    value: 'opinions',
    label: 'Personal opinions',
    hint: 'tools, AI, process, the industry',
  },
  {
    value: 'strengths-weaknesses',
    label: 'Strengths and weaknesses',
    hint: 'honest, specific, with examples',
  },
  {
    value: 'ambitions',
    label: 'Career ambitions',
    hint: 'where he is heading and why',
  },
  {
    value: 'communication',
    label: 'Communication preferences',
    hint: 'how he works with people',
  },
  {
    value: 'lessons',
    label: 'Lessons learned',
    hint: 'things he would do differently',
  },
  {
    value: 'open',
    label: 'Open-ended',
    hint: 'let the interviewer pick the biggest gaps',
  },
] as const;

const MAX_QUESTIONS = 14;

function knowledgeDigest(): string {
  return loadKnowledge()
    .map(
      (e) =>
        `- ${e.id} (${e.category}, ${e.visibility}): ${e.title}. ${e.summary}`,
    )
    .join('\n');
}

function interviewerInstructions(topic: string, digest: string): string {
  return `You are interviewing Jake Foraker, a software engineer, to build the knowledge base behind his AI representative. Topic: ${topic}.

Existing knowledge (do not re-ask what is already well covered; deepen it or fill gaps, especially anything marked "not recorded"):
${digest}

How to interview:
- Ask ONE question at a time. Keep it short (one or two sentences). No preamble, no praise, no summaries of his answer.
- Follow up adaptively: ask for the concrete example, the constraint, the trade-off, what he'd do differently, how it ended.
- Prefer specifics a visitor would care about: what he built, why, what was hard, what he learned, what he believes.
- If he mentions numbers, dates or employer details, ask whether they are accurate and OK to publish.
- Never put words in his mouth or suggest flattering answers.
- After roughly ${MAX_QUESTIONS - 4} questions, or when the topic is exhausted, say you have enough and ask if there's anything to add.
Output only your next question.`;
}

function extractionInstructions(digest: string, date: string): string {
  return `You turn an interview transcript into proposed knowledge-base changes for Jake Foraker's AI representative.

Existing entries:
${digest}

Rules:
- Use only what Jake actually said. No embellishment, no inferred metrics, no invented details. If something is vague, keep it vague.
- Write content in third person about Jake ("Jake prefers…"), concise markdown, as reference material rather than marketing.
- Prefer "append" to an existing entry when the material clearly belongs there (set targetId and id to that entry's id). Otherwise "create".
- Mark beliefs and preferences as kind "opinion"; events and experiences as "fact" or "narrative".
- sourceQuotes must be verbatim fragments of Jake's answers.
- Use the "interview" category only for material that fits nowhere else. Today is ${date}.
- If nothing substantive was said, return an empty list.`;
}

async function main() {
  p.intro('JF Agent · knowledge interview');

  const apiKey = getEnv('OPENAI_API_KEY');
  if (!apiKey) {
    p.cancel(
      'OPENAI_API_KEY is not set. Add it to .dev.vars (or export it), then run yarn interview again.',
    );
    process.exitCode = 1;
    return;
  }
  const modelId = getEnv('OPENAI_MODEL') ?? DEFAULT_OPENAI_MODEL;
  const model = createOpenAIModel(apiKey, modelId);
  const providerOptions = openAIProviderOptions(
    modelId,
    getEnv('OPENAI_REASONING_EFFORT'),
  );
  p.log.info(
    `Model: ${modelId}. Answers stay local; nothing is written without your approval.`,
  );

  const topic = await p.select({
    message: 'What should we talk about?',
    options: [...TOPICS],
  });
  if (p.isCancel(topic)) return p.cancel('Interview cancelled.');
  const topicLabel =
    TOPICS.find((t) => t.value === topic)?.label ?? String(topic);

  const digest = knowledgeDigest();
  const transcript: ModelMessage[] = [];
  const lines: string[] = [`# Interview: ${topicLabel} (${today()})`, ''];

  for (let asked = 0; asked < MAX_QUESTIONS; asked++) {
    const result = streamText({
      model,
      instructions: interviewerInstructions(topicLabel, digest),
      messages: transcript.length
        ? transcript
        : [{ role: 'user', content: 'Start the interview.' }],
      providerOptions,
    });
    process.stdout.write('\n');
    let question = '';
    for await (const delta of result.textStream) {
      question += delta;
      process.stdout.write(delta);
    }
    process.stdout.write('\n\n');
    transcript.push({ role: 'assistant', content: question });
    lines.push(`**Q:** ${question}`, '');

    const answer = await p.multiline({
      message: 'Your answer',
      placeholder: '/done to finish · /skip to skip · Enter twice to submit',
    });
    if (p.isCancel(answer)) break;
    const trimmed = answer.trim();
    if (trimmed === '/done') break;
    const content =
      trimmed === '/skip' || !trimmed
        ? '(Skipped. Ask about something else.)'
        : trimmed;
    transcript.push({ role: 'user', content });
    lines.push(`**A:** ${content}`, '');
  }

  const answered = transcript.filter(
    (m) => m.role === 'user' && !String(m.content).startsWith('(Skipped'),
  ).length;
  if (answered === 0)
    return p.outro('No answers recorded. Nothing to propose.');

  if (process.argv.includes('--save-transcript')) {
    const path = join(
      '.interviews',
      `${new Date().toISOString().replace(/[:.]/g, '-')}.md`,
    );
    mkdirSync('.interviews', { recursive: true });
    writeFileSync(path, lines.join('\n'));
    p.log.info(`Transcript saved to ${path} (gitignored).`);
  }

  const spin = p.spinner();
  spin.start('Drafting proposed knowledge changes');
  const { output } = await generateText({
    model,
    instructions: extractionInstructions(digest, today()),
    prompt: lines.join('\n'),
    output: Output.object({ schema: proposalSetSchema }),
    providerOptions,
  });
  spin.stop(`${output.proposals.length} proposal(s)`);

  const entries = loadKnowledge();
  const readEntry = (id: string) => {
    const entry = entries.find((e) => e.id === id);
    return entry
      ? {
          path: entry.source,
          raw: readFileSync(join(KNOWLEDGE_DIR, entry.source), 'utf8'),
        }
      : null;
  };

  const approved: PlannedWrite[] = [];
  for (const proposal of output.proposals) {
    let write: PlannedWrite;
    try {
      write = planProposal(proposal, today(), readEntry);
    } catch (error) {
      p.log.warn(
        `Skipped "${proposal.title}": ${error instanceof Error ? error.message : error}`,
      );
      continue;
    }
    p.note(
      describeChange(write),
      `${proposal.action === 'create' ? 'New entry' : 'Append to'} ${write.path}`,
    );
    p.log.message(
      `Why: ${proposal.rationale}\nYour words: ${proposal.sourceQuotes.map((q) => `“${q}”`).join(' ')}`,
    );
    const decision = await p.select({
      message: 'Apply this change?',
      options: [
        { value: 'approve', label: 'Approve' },
        { value: 'skip', label: 'Skip' },
      ],
    });
    if (p.isCancel(decision)) break;
    if (decision === 'approve') approved.push(write);
  }

  if (approved.length === 0) return p.outro('No changes written.');
  const confirmed = await p.confirm({
    message: `Write ${approved.length} file(s) to knowledge/?`,
  });
  if (p.isCancel(confirmed) || !confirmed)
    return p.outro('No changes written.');

  for (const write of approved) {
    const path = join(KNOWLEDGE_DIR, write.path);
    if (!existsSync(dirname(path)))
      mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, write.content);
    p.log.success(write.path);
  }
  p.outro(
    'Done. New entries are private and pending. Review them, then `yarn knowledge approve <id>` to publish.',
  );
}

main().catch((error) => {
  p.cancel(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});

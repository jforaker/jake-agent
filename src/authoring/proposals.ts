import { z } from 'zod';
import {
  parseKnowledgeFile,
  slugify,
  splitFrontmatter,
} from '../server/knowledge/parse.ts';
import { idSchema } from '../server/knowledge/schema.ts';

/**
 * Knowledge authoring contracts. Owner-only, local-only. The public agent has
 * no path to this module.
 *
 * Rules enforced here:
 * - New entries are always private, pending clearance.
 * - Updates only ever ADD a section. Existing text is never rewritten or removed.
 * - Any update to an approved entry resets it to pending, so changed content
 *   is re-reviewed before it can be published again.
 * - Every result must parse against the knowledge schema before it is written.
 */

/** Categories an interview may create. Projects need structured data and are authored by hand. */
export const AUTHORABLE_CATEGORIES = [
  'identity',
  'experience',
  'venture',
  'opinion',
  'story',
  'interview',
] as const;

const CATEGORY_DIRS: Record<(typeof AUTHORABLE_CATEGORIES)[number], string> = {
  identity: 'identity',
  experience: 'experience',
  venture: 'ventures',
  opinion: 'opinions',
  story: 'stories',
  interview: 'interviews',
};

// All fields required and nullable rather than optional, for OpenAI strict structured outputs.
export const proposalSchema = z.object({
  action: z.enum(['create', 'append']),
  targetId: z
    .string()
    .nullable()
    .describe('Existing entry id for append; null for create'),
  id: z
    .string()
    .describe('kebab-case id for a new entry; for append, repeat targetId'),
  title: z.string(),
  category: z.enum(AUTHORABLE_CATEGORIES),
  kind: z.enum(['fact', 'opinion', 'narrative']),
  summary: z.string().describe('One or two sentences, max 400 characters'),
  tags: z.array(z.string()),
  section: z.string().describe('Heading for the new section'),
  content: z
    .string()
    .describe(
      'Markdown body for the section, written in third person about Jake',
    ),
  rationale: z.string().describe('Why this belongs in the knowledge base'),
  sourceQuotes: z
    .array(z.string())
    .describe("Jake's own words from the interview supporting this"),
});

export const proposalSetSchema = z.object({
  proposals: z.array(proposalSchema),
});

export type Proposal = z.infer<typeof proposalSchema>;

export interface PlannedWrite {
  /** Path relative to the knowledge root. */
  path: string;
  content: string;
  previous: string | null;
}

function yamlString(value: string): string {
  return JSON.stringify(value);
}

export function renderNewEntry(proposal: Proposal, today: string): string {
  const id = idSchema.parse(slugify(proposal.id));
  const tags = proposal.tags.map((t) => t.toLowerCase().trim()).filter(Boolean);
  return `---
id: ${id}
title: ${yamlString(proposal.title)}
category: ${proposal.category}
kind: ${proposal.kind}
summary: ${yamlString(proposal.summary.slice(0, 480))}
tags: [${tags.map(yamlString).join(', ')}]
visibility: private
clearance: pending
verification: owner-stated
updated: ${today}
evidence:
  - kind: owner-statement
    label: ${yamlString(`Interview with Jake, ${today}`)}
---

## ${proposal.section.trim()}

${proposal.content.trim()}
`;
}

/** Appends a section to an existing entry. Frontmatter edits are limited to `updated` and clearance reset. */
export function appendToEntry(
  raw: string,
  proposal: Proposal,
  today: string,
): string {
  const split = splitFrontmatter(raw);
  if (!split) throw new Error('Target entry has no frontmatter.');
  const end = raw.indexOf('\n---', 3);
  let frontmatter = raw.slice(0, end);
  const body = raw.slice(end + 4).replace(/^\r?\n/, '');

  frontmatter = frontmatter.replace(/^updated:.*$/m, `updated: ${today}`);
  if (/^clearance:\s*approved\s*$/m.test(frontmatter)) {
    frontmatter = frontmatter
      .replace(/^clearance:.*$/m, 'clearance: pending')
      .replace(/^reviewed:.*$/m, 'reviewed: null');
  }

  const existingHeadings = new Set(
    [...body.matchAll(/^##\s+(.+?)\s*$/gm)].map((m) => m[1]!.toLowerCase()),
  );
  let heading = proposal.section.trim();
  if (existingHeadings.has(heading.toLowerCase()))
    heading = `${heading} (interview ${today})`;

  return `${frontmatter}\n---\n${body.trimEnd()}\n\n## ${heading}\n\n${proposal.content.trim()}\n`;
}

/**
 * Turns a proposal into a write plan, validated against the schema.
 * `readEntry` returns raw markdown and path for an existing id, or null.
 */
export function planProposal(
  proposal: Proposal,
  today: string,
  readEntry: (id: string) => { path: string; raw: string } | null,
): PlannedWrite {
  let write: PlannedWrite;
  if (proposal.action === 'create') {
    const id = slugify(proposal.id);
    if (readEntry(id))
      throw new Error(
        `An entry with id "${id}" already exists. Use append instead.`,
      );
    write = {
      path: `${CATEGORY_DIRS[proposal.category]}/${id}.md`,
      content: renderNewEntry(proposal, today),
      previous: null,
    };
  } else {
    if (!proposal.targetId) throw new Error('append requires targetId.');
    const target = readEntry(proposal.targetId);
    if (!target) throw new Error(`No entry with id "${proposal.targetId}".`);
    write = {
      path: target.path,
      content: appendToEntry(target.raw, proposal, today),
      previous: target.raw,
    };
  }
  parseKnowledgeFile(write.content, write.path); // throws with a readable message if invalid
  return write;
}

/** Minimal line diff for terminal review: only added lines matter, since appends never remove text. */
export function describeChange(write: PlannedWrite): string {
  if (!write.previous) return write.content;
  const before = new Set(write.previous.split('\n'));
  return write.content
    .split('\n')
    .map((line) => (before.has(line) ? `  ${line}` : `+ ${line}`))
    .filter(
      (line, index, lines) =>
        line.startsWith('+') ||
        lines[index + 1]?.startsWith('+') ||
        lines[index - 1]?.startsWith('+'),
    )
    .join('\n');
}

import { parse as parseYaml } from 'yaml';
import {
  frontmatterSchema,
  type KnowledgeEntry,
  type KnowledgeSection,
} from './schema.ts';

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

export class KnowledgeParseError extends Error {
  constructor(
    readonly source: string,
    readonly issues: string[],
  ) {
    super(`Invalid knowledge entry ${source}:\n  - ${issues.join('\n  - ')}`);
    this.name = 'KnowledgeParseError';
  }
}

export function splitFrontmatter(
  raw: string,
): { data: unknown; body: string } | null {
  const match = FRONTMATTER.exec(raw);
  if (!match) return null;
  // YAML 1.2 core schema: dates stay strings, which is what the schema expects.
  return { data: parseYaml(match[1] ?? ''), body: (match[2] ?? '').trim() };
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Splits a markdown body on `## ` headings. Text before the first heading becomes "Overview". */
export function splitSections(body: string): KnowledgeSection[] {
  const sections: KnowledgeSection[] = [];
  let heading = 'Overview';
  let lines: string[] = [];

  const flush = () => {
    const content = lines.join('\n').trim();
    if (content) sections.push({ heading, slug: slugify(heading), content });
  };

  for (const line of body.split(/\r?\n/)) {
    const match = /^##\s+(.+?)\s*$/.exec(line);
    if (match) {
      flush();
      heading = match[1] ?? heading;
      lines = [];
    } else {
      lines.push(line);
    }
  }
  flush();
  return sections;
}

export function parseKnowledgeFile(
  raw: string,
  source: string,
): KnowledgeEntry {
  const split = splitFrontmatter(raw);
  if (!split)
    throw new KnowledgeParseError(source, [
      'missing YAML frontmatter (--- ... ---)',
    ]);

  const result = frontmatterSchema.safeParse(split.data);
  if (!result.success) {
    throw new KnowledgeParseError(
      source,
      result.error.issues.map(
        (issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`,
      ),
    );
  }

  return {
    ...result.data,
    body: split.body,
    sections: splitSections(split.body),
    source,
  };
}

/** Cross-entry validation: unique ids, resolvable references, project data only on projects. */
export function validateCorpus(entries: KnowledgeEntry[]): string[] {
  const problems: string[] = [];
  const ids = new Map<string, string>();
  for (const entry of entries) {
    const existing = ids.get(entry.id);
    if (existing)
      problems.push(
        `duplicate id "${entry.id}" in ${existing} and ${entry.source}`,
      );
    ids.set(entry.id, entry.source);
  }
  for (const entry of entries) {
    for (const ref of entry.related) {
      if (!ids.has(ref))
        problems.push(`${entry.source}: related id "${ref}" does not exist`);
    }
    for (const capability of entry.capabilities ?? []) {
      for (const ref of capability.evidence) {
        if (!ids.has(ref))
          problems.push(
            `${entry.source}: capability evidence "${ref}" does not exist`,
          );
      }
    }
    if (entry.project && entry.category !== 'project') {
      problems.push(
        `${entry.source}: only category "project" may define project data`,
      );
    }
    if (entry.category === 'project' && !entry.project) {
      problems.push(
        `${entry.source}: project entries must define project data`,
      );
    }
    if (entry.clearance === 'approved' && !entry.reviewed) {
      problems.push(
        `${entry.source}: approved entries must record a reviewed date`,
      );
    }
  }
  return problems;
}

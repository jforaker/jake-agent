import { parseKnowledgeFile } from '../server/knowledge/parse.ts';

/**
 * Publication clearance edits. Only touches the clearance/reviewed lines so
 * the rest of the file (comments, formatting) is preserved.
 */
export function setClearance(
  raw: string,
  source: string,
  clearance: 'approved' | 'pending' | 'rejected',
  today: string,
): string {
  const entry = parseKnowledgeFile(raw, source);
  if (clearance === 'approved' && entry.visibility !== 'public') {
    throw new Error(
      `${entry.id} is private. Change visibility to public first if it should be published.`,
    );
  }
  let next = raw.replace(/^clearance:.*$/m, `clearance: ${clearance}`);
  const reviewed = clearance === 'pending' ? 'null' : today;
  next = /^reviewed:.*$/m.test(next)
    ? next.replace(/^reviewed:.*$/m, `reviewed: ${reviewed}`)
    : next.replace(
        /^clearance:.*$/m,
        (line) => `${line}\nreviewed: ${reviewed}`,
      );
  parseKnowledgeFile(next, source);
  return next;
}

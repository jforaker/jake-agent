import type { Category, KnowledgeEntry } from './schema';

/**
 * Local lexical retrieval. A field-weighted BM25 over entry sections.
 *
 * The `Retriever` interface is the seam for later upgrades (embeddings,
 * hybrid search, reranking). Callers only depend on the interface; a view
 * builds its retriever from entries it is already allowed to see, so index
 * statistics can never leak information about hidden entries.
 */

export interface SearchOptions {
  limit?: number;
  category?: Category;
}

export interface SearchHit {
  entryId: string;
  score: number;
  section: string;
  snippet: string;
}

export interface Retriever {
  search(query: string, options?: SearchOptions): SearchHit[];
}

const STOPWORDS = new Set(
  (
    'a an and are as at be been but by can could did do does for from had has have he her him his how i if in into is it ' +
    "its jake jakes jake's me more most my not of on or our she should so some than that the their them then there these " +
    'they this those to us was we were what when where which who whom why will with would you your about tell show any ' +
    'all also just like really very much many does'
  ).split(/\s+/),
);

/** Light suffix stripping. Good enough for a small English corpus; swap for a real stemmer if needed. */
function stem(token: string): string {
  if (token.length <= 4) return token;
  for (const suffix of [
    'ations',
    'ation',
    'ings',
    'ing',
    'ies',
    'ers',
    'er',
    'ed',
    'es',
    'ly',
    's',
  ]) {
    if (token.endsWith(suffix) && token.length - suffix.length >= 3) {
      return suffix === 'ies'
        ? `${token.slice(0, -3)}y`
        : token.slice(0, -suffix.length);
    }
  }
  return token;
}

export function tokenize(text: string): string[] {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1 && !STOPWORDS.has(token))
    .map(stem);
}

interface IndexedDoc {
  entryId: string;
  category: Category;
  section: string;
  content: string;
  termFreq: Map<string, number>;
  length: number;
}

const FIELD_WEIGHTS = {
  title: 3,
  tags: 2.5,
  summary: 2,
  heading: 1.5,
  content: 1,
} as const;
const K1 = 1.2;
const B = 0.6;

export class Bm25Retriever implements Retriever {
  private readonly docs: IndexedDoc[] = [];
  private readonly docFreq = new Map<string, number>();
  private readonly avgLength: number;

  constructor(entries: readonly KnowledgeEntry[]) {
    for (const entry of entries) {
      const sections =
        entry.sections.length > 0
          ? entry.sections
          : [{ heading: 'Overview', slug: 'overview', content: entry.summary }];
      for (const section of sections) {
        const termFreq = new Map<string, number>();
        const add = (text: string, weight: number) => {
          for (const token of tokenize(text))
            termFreq.set(token, (termFreq.get(token) ?? 0) + weight);
        };
        add(entry.title, FIELD_WEIGHTS.title);
        add(entry.tags.join(' '), FIELD_WEIGHTS.tags);
        add(entry.summary, FIELD_WEIGHTS.summary);
        add(section.heading, FIELD_WEIGHTS.heading);
        add(section.content, FIELD_WEIGHTS.content);
        if (entry.project)
          add(
            [
              entry.project.name,
              ...entry.project.domains,
              ...entry.project.stack,
            ].join(' '),
            1.5,
          );

        let length = 0;
        for (const value of termFreq.values()) length += value;
        this.docs.push({
          entryId: entry.id,
          category: entry.category,
          section: section.heading,
          content: section.content,
          termFreq,
          length,
        });
        for (const term of termFreq.keys())
          this.docFreq.set(term, (this.docFreq.get(term) ?? 0) + 1);
      }
    }
    this.avgLength =
      this.docs.reduce((sum, doc) => sum + doc.length, 0) /
      Math.max(this.docs.length, 1);
  }

  search(query: string, options: SearchOptions = {}): SearchHit[] {
    const terms = [...new Set(tokenize(query))];
    if (terms.length === 0) return [];
    const limit = Math.min(Math.max(options.limit ?? 5, 1), 10);
    const total = this.docs.length;

    // Best-scoring section per entry; entries are the unit of retrieval.
    const best = new Map<
      string,
      { doc: IndexedDoc; score: number; matched: string[] }
    >();
    for (const doc of this.docs) {
      if (options.category && doc.category !== options.category) continue;
      let score = 0;
      const matched: string[] = [];
      for (const term of terms) {
        const tf = doc.termFreq.get(term);
        if (!tf) continue;
        matched.push(term);
        const df = this.docFreq.get(term) ?? 0;
        const idf = Math.log(1 + (total - df + 0.5) / (df + 0.5));
        score +=
          idf *
          ((tf * (K1 + 1)) /
            (tf + K1 * (1 - B + (B * doc.length) / this.avgLength)));
      }
      if (score <= 0) continue;
      // Reward covering more of the query, not just repeating one term.
      score *= 0.6 + 0.4 * (matched.length / terms.length);
      const current = best.get(doc.entryId);
      if (!current || score > current.score)
        best.set(doc.entryId, { doc, score, matched });
    }

    return [...best.values()]
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(({ doc, score, matched }) => ({
        entryId: doc.entryId,
        score: Math.round(score * 100) / 100,
        section: doc.section,
        snippet: makeSnippet(doc.content, matched),
      }));
  }
}

/** A short window of plain text around the first matching term. */
export function makeSnippet(
  markdown: string,
  stems: string[],
  maxLength = 260,
): string {
  const text = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= maxLength) return text;

  const lower = text.toLowerCase();
  let position = -1;
  for (const term of stems) {
    const index = lower.search(
      new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
    );
    if (index !== -1 && (position === -1 || index < position)) position = index;
  }
  const start = Math.max(0, (position === -1 ? 0 : position) - 60);
  const sentenceStart =
    start === 0 ? 0 : Math.max(text.lastIndexOf('. ', start) + 2, start - 40);
  const slice = text.slice(sentenceStart, sentenceStart + maxLength).trim();
  return `${sentenceStart > 0 ? '…' : ''}${slice}${sentenceStart + maxLength < text.length ? '…' : ''}`;
}

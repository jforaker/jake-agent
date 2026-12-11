import type { UIMessage } from 'ai';
import { entryRefSchema, type EntryRef } from '../../shared/components';
import { isToolPart } from './tools';

/**
 * Collects entry metadata from tool outputs in the given messages. Only
 * entries the server actually returned can become source references, so a
 * model-written citation to an unretrieved id renders as unverified.
 */
export function collectSources(messages: UIMessage[]): Map<string, EntryRef> {
  const sources = new Map<string, EntryRef>();
  const add = (value: unknown) => {
    const parsed = entryRefSchema.safeParse(value);
    if (parsed.success) sources.set(parsed.data.id, parsed.data);
  };

  for (const message of messages) {
    for (const part of message.parts) {
      if (!isToolPart(part) || part.state !== 'output-available') continue;
      const output = part.output as Record<string, unknown> | undefined;
      if (!output) continue;
      add(output.entry);
      for (const list of [output.results, output.sources]) {
        if (Array.isArray(list)) list.forEach(add);
      }
    }
  }
  return sources;
}

/** Entry ids read in depth (not just surfaced by search) within one message. */
export function consultedIds(message: UIMessage): string[] {
  const ids = new Set<string>();
  for (const part of message.parts) {
    if (!isToolPart(part) || part.state !== 'output-available') continue;
    const output = part.output as Record<string, unknown> | undefined;
    const entry = output?.entry as { id?: string } | undefined;
    if (entry?.id && output?.found !== false) ids.add(entry.id);
    if (Array.isArray(output?.sources))
      for (const s of output.sources as { id?: string }[])
        if (s.id) ids.add(s.id);
  }
  return [...ids];
}

export function citedIds(text: string): string[] {
  return [
    ...new Set(
      [...text.matchAll(/\[source:([a-z0-9-]+)\]/g)].map((m) => m[1]!),
    ),
  ];
}

import type { EntryRef } from '../../shared/components';
import { useAgent } from '../lib/agent-context';

const VERIFICATION_LABEL: Record<EntryRef['verification'], string> = {
  'owner-stated': 'stated by Jake',
  evidenced: 'evidenced',
  unverified: 'unverified',
};

/** Inline citation. Unknown ids (never returned by a tool) render as unverified text, not as a source. */
export function SourceChip({ id }: { id: string }) {
  const { sources } = useAgent();
  const ref = sources.get(id);
  if (!ref) {
    return (
      <span
        className="cite cite--unknown"
        title="Cited, but not retrieved in this conversation"
      >
        {id}?
      </span>
    );
  }
  return (
    <span className="cite" tabIndex={0} aria-label={`Source: ${ref.title}`}>
      {ref.id}
      <span className="cite__card" role="tooltip">
        <strong>{ref.title}</strong>
        <span>
          {ref.category}, {ref.kind}, {VERIFICATION_LABEL[ref.verification]}
        </span>
        <span>Updated {ref.updated}</span>
      </span>
    </span>
  );
}

/** Footer list of entries an answer was grounded in. */
export function SourceList({
  refs,
  cited,
}: {
  refs: EntryRef[];
  cited: Set<string>;
}) {
  if (refs.length === 0) return null;
  return (
    <details className="sources">
      <summary>
        Grounded in {refs.length} {refs.length === 1 ? 'entry' : 'entries'}
      </summary>
      <ul>
        {refs.map((ref) => (
          <li key={ref.id}>
            <code>{ref.id}</code>
            <span className="sources__title">{ref.title}</span>
            <span className={`badge badge--${ref.verification}`}>
              {VERIFICATION_LABEL[ref.verification]}
            </span>
            {ref.kind === 'opinion' && <span className="badge">opinion</span>}
            {cited.has(ref.id) && (
              <span className="badge badge--cited">cited</span>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}

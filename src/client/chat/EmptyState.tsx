import type { ReactNode } from 'react';

export const SUGGESTED_PROMPTS = [
  'What has Jake built?',
  'Show me something unexpected.',
  'What can he do beyond mobile engineering?',
  'How does he approach engineering problems?',
  'What is he experimenting with?',
  'Would he be a good fit for my team?',
];

export function EmptyState({
  composer,
  trace,
  onPick,
  disabled,
}: {
  composer: ReactNode;
  trace: ReactNode;
  onPick: (prompt: string) => void;
  disabled: boolean;
}) {
  return (
    <section className="empty">
      <h1 className="empty__mark">JF Agent</h1>
      <p className="empty__sub">An AI representative of Jake Foraker.</p>
      {trace}
      {composer}
      <ul className="empty__prompts" aria-label="Suggested questions">
        {SUGGESTED_PROMPTS.map((prompt) => (
          <li key={prompt}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(prompt)}
            >
              {prompt}
            </button>
          </li>
        ))}
      </ul>
      <p className="empty__note">
        Answers come from a knowledge base Jake curates. The agent cites what it
        retrieves and says so when something isn’t recorded.
      </p>
    </section>
  );
}

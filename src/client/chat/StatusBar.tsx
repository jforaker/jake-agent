import type { AgentStatus } from '../../shared/api';
import { ThemeToggle } from './ThemeToggle';

const AUDIENCE_COPY: Record<
  AgentStatus['audience'],
  { label: string; title: string }
> = {
  public: { label: 'Public', title: 'Only published knowledge is available.' },
  preview: {
    label: 'Preview',
    title:
      'Local preview: includes public entries that are still pending review.',
  },
  owner: {
    label: 'Owner',
    title: 'Local owner mode: private entries are available.',
  },
};

export function StatusBar({
  status,
  onReset,
  canReset,
}: {
  status: AgentStatus | null;
  onReset: () => void;
  canReset: boolean;
}) {
  return (
    <header className="statusbar">
      <span className="statusbar__brand">JF Agent</span>
      <div className="statusbar__meta">
        {status && status.audience !== 'public' && (
          <span
            className={`pill pill--${status.audience}`}
            title={AUDIENCE_COPY[status.audience].title}
          >
            {AUDIENCE_COPY[status.audience].label}
          </span>
        )}
        {status?.model.mode === 'live' && (
          <span className="pill" title="Live model">
            <code>{status.model.id}</code>
          </span>
        )}
        {status?.model.mode === 'fixture' && (
          <span
            className="pill pill--fixture"
            title="No OPENAI_API_KEY set. Responses come from a scripted router; tool calls are real."
          >
            Fixture mode, not live inference
          </span>
        )}
        <button
          type="button"
          className="statusbar__reset"
          onClick={onReset}
          disabled={!canReset}
        >
          New conversation
        </button>
        <ThemeToggle />
      </div>
    </header>
  );
}

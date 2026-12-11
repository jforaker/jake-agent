import { useEffect, useRef, useState } from 'react';
import {
  describeInput,
  describeOutput,
  toolName,
  toolPhase,
  TOOL_VERBS,
  type AnyToolPart,
} from '../lib/tools';

/**
 * Stacked tool activity rows. Each row is driven by a real tool part from the
 * server stream — nothing here is simulated. Durations are measured in the
 * browser from first sight of the call to its result, so they are only shown
 * for calls observed live.
 */
export function ActivityStack({ parts }: { parts: AnyToolPart[] }) {
  return (
    <ol className="activity" aria-label="Tool activity">
      {parts.map((part) => (
        <ActivityRow key={part.toolCallId} part={part} />
      ))}
    </ol>
  );
}

function useDuration(part: AnyToolPart): number | null {
  const started = useRef<number | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const phase = toolPhase(part);
  useEffect(() => {
    if (phase === 'running' && started.current === null)
      started.current = performance.now();
    if (phase !== 'running' && started.current !== null && duration === null) {
      setDuration(Math.round(performance.now() - started.current));
    }
  }, [phase, duration]);
  return duration;
}

function Glyph({ phase }: { phase: ReturnType<typeof toolPhase> }) {
  if (phase === 'running')
    return <span className="glyph glyph--running" aria-label="Running" />;
  if (phase === 'error') {
    return (
      <svg
        className="glyph glyph--error"
        viewBox="0 0 12 12"
        aria-label="Failed"
      >
        <path d="M3 3l6 6M9 3l-6 6" />
      </svg>
    );
  }
  return (
    <svg className="glyph glyph--done" viewBox="0 0 12 12" aria-label="Done">
      <path d="M2.5 6.5l2.2 2.2L9.5 3.5" />
    </svg>
  );
}

function pretty(value: unknown, max = 2400): string {
  const text =
    typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  if (!text) return '';
  return text.length > max
    ? `${text.slice(0, max)}\n… (${text.length - max} more characters)`
    : text;
}

function ActivityRow({ part }: { part: AnyToolPart }) {
  const [open, setOpen] = useState(false);
  const name = toolName(part);
  const phase = toolPhase(part);
  const duration = useDuration(part);
  const args = describeInput(name, part.input);
  const result =
    phase === 'done'
      ? describeOutput(name, part.output)
      : phase === 'error'
        ? 'failed'
        : 'running';

  return (
    <li className={`activity__row is-${phase}`}>
      <button
        type="button"
        className="activity__summary"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Glyph phase={phase} />
        <span className="activity__verb">{TOOL_VERBS[name] ?? name}</span>
        {args && <span className="activity__args">{args}</span>}
        <span className="activity__result">
          {result}
          {duration !== null && (
            <span className="activity__time">
              {' '}
              {duration < 1000
                ? `${duration}ms`
                : `${(duration / 1000).toFixed(1)}s`}
            </span>
          )}
        </span>
      </button>
      {open && (
        <div className="activity__detail">
          <div>
            <span className="activity__label">
              <code>{name}</code> input
            </span>
            <pre>{pretty(part.input) || '{}'}</pre>
          </div>
          {phase === 'done' && (
            <div>
              <span className="activity__label">Output</span>
              <pre>{pretty(part.output)}</pre>
            </div>
          )}
          {phase === 'error' && 'errorText' in part && (
            <div>
              <span className="activity__label">Error</span>
              <pre className="is-error">{part.errorText}</pre>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

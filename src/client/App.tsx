import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AgentStatus } from '../shared/api';
import { Composer, type ComposerHandle } from './chat/Composer';
import { EmptyState } from './chat/EmptyState';
import { AssistantMessage, UserMessage } from './chat/Message';
import { StatusBar } from './chat/StatusBar';
import { Trace } from './chat/Trace';
import { AgentContext } from './lib/agent-context';
import { collectSources } from './lib/sources';

const transport = new DefaultChatTransport({ api: '/api/chat' });

function errorText(error: Error): string {
  try {
    const parsed = JSON.parse(error.message) as { error?: string };
    if (parsed.error) return parsed.error;
  } catch {
    // not JSON
  }
  return error.message && error.message.length < 200
    ? error.message
    : 'The request failed.';
}

export function App() {
  const [status, setStatus] = useState<AgentStatus | null>(null);
  const [statusError, setStatusError] = useState(false);
  const composer = useRef<ComposerHandle>(null);
  const bottom = useRef<HTMLDivElement>(null);

  const {
    messages,
    sendMessage,
    status: chatStatus,
    stop,
    error,
    setMessages,
    regenerate,
    clearError,
  } = useChat({ transport });
  const busy = chatStatus === 'submitted' || chatStatus === 'streaming';

  useEffect(() => {
    fetch('/api/status')
      .then((r) =>
        r.ok ? r.json() : Promise.reject(new Error(String(r.status))),
      )
      .then((s: AgentStatus) => setStatus(s))
      .catch(() => setStatusError(true));
  }, []);

  const unavailable = status?.model.mode === 'unavailable';

  const ask = useCallback(
    (text: string) => {
      if (busy || unavailable) return;
      clearError();
      void sendMessage({ text });
    },
    [busy, unavailable, sendMessage, clearError],
  );

  const reset = useCallback(() => {
    void stop();
    setMessages([]);
    clearError();
    requestAnimationFrame(() => composer.current?.focus());
  }, [stop, setMessages, clearError]);

  // "/" focuses the composer from anywhere outside a text field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        e.key === '/' &&
        !target?.closest('input, textarea, [contenteditable]')
      ) {
        e.preventDefault();
        composer.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Follow the stream only when the reader is already near the bottom.
  const lastLength = useRef(0);
  useEffect(() => {
    const nearBottom =
      window.innerHeight + window.scrollY >= document.body.scrollHeight - 240;
    const newMessage = messages.length !== lastLength.current;
    lastLength.current = messages.length;
    if (newMessage || nearBottom)
      bottom.current?.scrollIntoView({
        block: 'end',
        behavior: newMessage ? 'smooth' : 'auto',
      });
  }, [messages]);

  const sources = useMemo(() => collectSources(messages), [messages]);
  const context = useMemo(() => ({ ask, busy, sources }), [ask, busy, sources]);

  const composerElement = (
    <Composer
      ref={composer}
      busy={busy}
      disabled={unavailable}
      disabledReason="The agent has no model configured."
      onSubmit={ask}
      onStop={() => void stop()}
    />
  );

  const started = messages.length > 0;

  return (
    <AgentContext.Provider value={context}>
      <div className={`app${started ? ' is-started' : ''}`}>
        <StatusBar status={status} onReset={reset} canReset={started} />
        {status?.model.mode === 'fixture' && (
          <p className="banner banner--fixture" role="note">
            Fixture mode: no <code>OPENAI_API_KEY</code> is set, so responses
            come from a scripted router. The tool calls, retrieved knowledge and
            visuals are real. Add a key to <code>.dev.vars</code> for live
            inference.
          </p>
        )}
        {statusError && (
          <p className="banner banner--error" role="alert">
            Can’t reach the agent server. Check that <code>yarn dev</code> is
            running.
          </p>
        )}

        <main className="main">
          {!started ? (
            <EmptyState
              composer={composerElement}
              trace={<Trace active={busy} />}
              onPick={ask}
              disabled={busy || unavailable}
            />
          ) : (
            <div className="transcript" aria-live="polite">
              {messages.map((message, index) =>
                message.role === 'user' ? (
                  <UserMessage key={message.id} message={message} />
                ) : (
                  <AssistantMessage
                    key={message.id}
                    message={message}
                    streaming={busy && index === messages.length - 1}
                  />
                ),
              )}
              {chatStatus === 'submitted' &&
                messages[messages.length - 1]?.role === 'user' && (
                  <div className="turn turn--assistant">
                    <p className="thinking">Working…</p>
                  </div>
                )}
              {error && (
                <div className="turn-error" role="alert">
                  <span>{errorText(error)}</span>
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => void regenerate()}
                  >
                    Retry
                  </button>
                </div>
              )}
              <div ref={bottom} />
            </div>
          )}
        </main>

        {started && (
          <div className="dock">
            <Trace active={busy} className="dock__trace" />
            {composerElement}
          </div>
        )}
      </div>
    </AgentContext.Provider>
  );
}

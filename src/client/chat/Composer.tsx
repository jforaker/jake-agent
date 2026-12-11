import {
  forwardRef,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { LIMITS } from '../../shared/api';

export interface ComposerHandle {
  focus: () => void;
}

interface Props {
  busy: boolean;
  disabled?: boolean;
  disabledReason?: string;
  onSubmit: (text: string) => void;
  onStop: () => void;
  placeholder?: string;
}

export const Composer = forwardRef<ComposerHandle, Props>(function Composer(
  {
    busy,
    disabled,
    disabledReason,
    onSubmit,
    onStop,
    placeholder = 'Ask about Jake’s work, projects or how he thinks',
  },
  handle,
) {
  const [value, setValue] = useState('');
  const textarea = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(handle, () => ({
    focus: () => textarea.current?.focus(),
  }));

  useLayoutEffect(() => {
    const el = textarea.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 240)}px`;
  }, [value]);

  const trimmed = value.trim();
  const tooLong = value.length > LIMITS.maxUserTextChars;
  const canSend = !busy && !disabled && trimmed.length > 0 && !tooLong;

  const submit = () => {
    if (!canSend) return;
    onSubmit(trimmed);
    setValue('');
  };

  return (
    <form
      className={`composer${busy ? ' is-busy' : ''}`}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label htmlFor="composer-input" className="visually-hidden">
        Message JF Agent
      </label>
      <textarea
        id="composer-input"
        ref={textarea}
        rows={1}
        value={value}
        placeholder={disabled ? disabledReason : placeholder}
        disabled={disabled}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          } else if (e.key === 'Escape' && busy) {
            e.preventDefault();
            onStop();
          }
        }}
      />
      <div className="composer__bar">
        <span className="composer__hint">
          {tooLong ? (
            <span className="is-error">
              {value.length - LIMITS.maxUserTextChars} characters over the{' '}
              {LIMITS.maxUserTextChars} limit
            </span>
          ) : busy ? (
            <>
              <kbd>Esc</kbd> to stop
            </>
          ) : (
            <>
              <kbd>Enter</kbd> to send, <kbd>Shift</kbd>+<kbd>Enter</kbd> for a
              new line
            </>
          )}
        </span>
        {busy ? (
          <button
            type="button"
            className="composer__button composer__button--stop"
            onClick={onStop}
          >
            Stop
          </button>
        ) : (
          <button
            type="submit"
            className="composer__button"
            disabled={!canSend}
          >
            Send
          </button>
        )}
      </div>
    </form>
  );
});

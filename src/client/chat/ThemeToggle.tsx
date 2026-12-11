import { useEffect, useState } from 'react';

type Theme = 'paper' | 'night';

function activeTheme(): Theme {
  const saved = document.documentElement.dataset.theme;
  if (saved === 'paper' || saved === 'night') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ? 'night'
    : 'paper';
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => activeTheme());

  useEffect(() => {
    const colorPreference = window.matchMedia?.(
      '(prefers-color-scheme: dark)',
    );
    if (!colorPreference) return;
    const onChange = () => setTheme(activeTheme());
    colorPreference.addEventListener('change', onChange);
    return () => colorPreference.removeEventListener('change', onChange);
  }, []);

  const isNight = theme === 'night';

  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={`Current theme: ${isNight ? 'Night' : 'Paper'}. Switch to ${isNight ? 'Paper' : 'Night'}`}
      title="Switch theme"
      onClick={() => {
        const next: Theme = activeTheme() === 'paper' ? 'night' : 'paper';
        document.documentElement.dataset.theme = next;
        localStorage.setItem('small-currents-theme', next);
        setTheme(next);
      }}
    >
      <svg
        className="theme-icon theme-icon-paper"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
      >
        <path
          transform="translate(1.5 0)"
          d="M11.5 17a5.5 5.5 0 0 1 11 0"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <path
          transform="translate(1.5 0)"
          d="M17 5v3M9.5 7.2l1.8 2.6M24.5 7.2l-1.8 2.6M5.8 11.8l2.7 1.5M28.2 11.8l-2.7 1.5M5.5 17h2.5M26 17h2.5"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <path
          d="M3 23c3 3 6.5.4 10-2 3.2-2.2 6.1-3.9 8.4-3.1 1.8.6 2.1 2.3 1.1 2.8-.8.4-1.1-.7-2.2-.5-1.4.2-2 1.6-1.5 2.6 1.2 2.5 5.2.9 8.1.9 1.1 0 1.9.2 2.6.6"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <svg
        className="theme-icon theme-icon-night"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M23.5 21.5A9 9 0 0 1 12 10a9 9 0 1 0 11.5 11.5Z"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M21 5.5v4M19 7.5h4M26 12v3M24.5 13.5h3"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <circle cx="17" cy="14" r=".8" fill="currentColor" />
      </svg>
    </button>
  );
}

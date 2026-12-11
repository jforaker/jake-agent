import { existsSync, readFileSync } from 'node:fs';

/** Reads KEY=value pairs from .dev.vars so the CLIs share the Worker's local configuration. */
export function loadDevVars(path = '.dev.vars'): Record<string, string> {
  const vars: Record<string, string> = {};
  if (!existsSync(path)) return vars;
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (match?.[1] && !line.trimStart().startsWith('#'))
      vars[match[1]] = match[2]!.replace(/^["']|["']$/g, '');
  }
  return vars;
}

export function getEnv(key: string): string | undefined {
  return process.env[key]?.trim() || loadDevVars()[key]?.trim() || undefined;
}

/** Local calendar date (YYYY-MM-DD). UTC would stamp tomorrow's date on US evenings. */
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

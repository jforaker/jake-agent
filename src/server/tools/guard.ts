/**
 * Per-request tool budget. Bounds total calls and rejects exact repeats, which
 * is the common shape of a model stuck in a loop. Combined with the step limit
 * in the orchestrator this guarantees termination.
 */
export class ToolGuard {
  private calls = 0;
  private readonly seen = new Set<string>();

  constructor(readonly maxCalls: number) {}

  get used(): number {
    return this.calls;
  }

  check(toolName: string, input: unknown): void {
    const key = `${toolName}:${stableStringify(input)}`;
    if (this.seen.has(key)) {
      throw new Error(
        `Duplicate call: ${toolName} already ran with this exact input in this turn. Use the earlier result.`,
      );
    }
    if (this.calls >= this.maxCalls) {
      throw new Error(
        `Tool budget of ${this.maxCalls} calls per turn exhausted. Answer with what you have retrieved.`,
      );
    }
    this.calls += 1;
    this.seen.add(key);
  }
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .map(
        (key) =>
          `${JSON.stringify(key)}:${stableStringify((value as Record<string, unknown>)[key])}`,
      )
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'undefined';
}

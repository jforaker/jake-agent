import {
  getToolName,
  isToolUIPart,
  type DynamicToolUIPart,
  type ToolUIPart,
  type UIMessage,
} from 'ai';

export type AnyToolPart = ToolUIPart | DynamicToolUIPart;

export function isToolPart(
  part: UIMessage['parts'][number],
): part is AnyToolPart {
  return isToolUIPart(part);
}

export function toolName(part: AnyToolPart): string {
  return getToolName(part);
}

export type ToolPhase = 'running' | 'done' | 'error';

export function toolPhase(part: AnyToolPart): ToolPhase {
  if (part.state === 'output-available') return 'done';
  if (part.state === 'output-error' || part.state === 'output-denied')
    return 'error';
  return 'running';
}

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' ? (value as Record<string, unknown>) : {};

const quote = (value: unknown) =>
  typeof value === 'string'
    ? `“${value.length > 48 ? `${value.slice(0, 46)}…` : value}”`
    : '';

/** One-line argument summary shown in the activity row. */
export function describeInput(name: string, input: unknown): string {
  const i = asRecord(input);
  switch (name) {
    case 'search_knowledge':
      return [quote(i.query), i.category ? `in ${String(i.category)}` : '']
        .filter(Boolean)
        .join(' ');
    case 'read_knowledge':
      return [i.id, i.section ? `§ ${String(i.section)}` : '']
        .filter(Boolean)
        .join(' ');
    case 'inspect_project':
    case 'render_project':
      return String(i.id ?? '');
    case 'render_comparison':
      return Array.isArray(i.ids) ? i.ids.join(' vs ') : '';
    case 'render_architecture':
      return [i.projectId, i.diagramId].filter(Boolean).join(' / ');
    case 'render_decision':
      return [i.projectId, i.decisionId].filter(Boolean).join(' / ');
    case 'render_process':
      return [i.projectId, i.processId].filter(Boolean).join(' / ');
    case 'render_capabilities':
      return String(i.focus ?? 'all');
    default:
      return '';
  }
}

/** Short result summary shown once a tool completes. */
export function describeOutput(name: string, output: unknown): string {
  const o = asRecord(output);
  if (name === 'search_knowledge') {
    const n = Array.isArray(o.results) ? o.results.length : 0;
    return n === 0 ? 'no matches' : `${n} match${n === 1 ? '' : 'es'}`;
  }
  if (name === 'read_knowledge') return o.found ? 'read' : 'not available';
  if (name === 'list_projects')
    return `${Array.isArray(o.projects) ? o.projects.length : 0} projects`;
  if (name === 'inspect_project') return 'case study';
  if (name === 'get_professional_profile') return 'profile';
  if (name.startsWith('render_')) return 'rendered';
  return 'done';
}

export const TOOL_VERBS: Record<string, string> = {
  search_knowledge: 'Searched knowledge',
  read_knowledge: 'Read entry',
  list_projects: 'Listed projects',
  inspect_project: 'Inspected project',
  get_professional_profile: 'Loaded profile',
  render_project: 'Rendered project card',
  render_comparison: 'Rendered comparison',
  render_architecture: 'Rendered architecture',
  render_capabilities: 'Rendered capabilities',
  render_decision: 'Rendered decision record',
  render_process: 'Rendered process',
};

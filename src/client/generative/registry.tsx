import type { ComponentType } from 'react';
import {
  parseComponentPayload,
  type ComponentName,
  type ComponentProps,
} from '../../shared/components';
import { ArchitectureDiagram } from './ArchitectureDiagram';
import {
  CapabilitySummary,
  DecisionRecord,
  ProcessBreakdown,
  ProjectComparison,
} from './Components';
import { ProjectCard } from './ProjectCard';

/**
 * Client half of the generative UI registry. Maps each approved component name
 * to a React component. TypeScript enforces that every name in the shared
 * contract has a renderer.
 */
export const componentRegistry: {
  [N in ComponentName]: ComponentType<ComponentProps<N>>;
} = {
  project_card: ProjectCard,
  project_comparison: ProjectComparison,
  architecture_diagram: ArchitectureDiagram,
  capability_summary: CapabilitySummary,
  decision_record: DecisionRecord,
  process_breakdown: ProcessBreakdown,
};

/** Renders an untrusted tool output if, and only if, it matches the component contract. */
export function GenerativeComponent({ output }: { output: unknown }) {
  const parsed = parseComponentPayload(output);
  if (!parsed.ok) {
    return (
      <p className="gen-fallback">
        This visual could not be displayed ({parsed.reason}).
      </p>
    );
  }
  const Component = componentRegistry[
    parsed.payload.component
  ] as ComponentType<unknown>;
  return <Component {...(parsed.payload.props as object)} />;
}

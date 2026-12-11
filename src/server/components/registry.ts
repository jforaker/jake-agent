import { z } from 'zod';
import {
  componentSchemas,
  type ComponentName,
  type ComponentPayload,
  type ComponentProps,
} from '../../shared/components';
import type { KnowledgeEntry, ProjectData } from '../knowledge/schema';
import { toRef, type KnowledgeView } from '../knowledge/view';

/**
 * Server half of the generative UI registry.
 *
 * Each definition becomes a `render_*` tool. The model supplies ids; the
 * resolver looks them up in the audience's KnowledgeView and builds props from
 * retrieved data only. Output is validated against the shared schema before it
 * leaves the server.
 */

export class ToolInputError extends Error {
  override name = 'ToolInputError';
}

interface Resolved<N extends ComponentName> {
  props: ComponentProps<N>;
  sources: KnowledgeEntry[];
  /** Compact description returned to the model instead of the full props. */
  summary: string;
}

export interface RenderDefinition<
  N extends ComponentName,
  I extends z.ZodType,
> {
  component: N;
  description: string;
  input: I;
  resolve(view: KnowledgeView, input: z.infer<I>): Resolved<N>;
}

function define<N extends ComponentName, I extends z.ZodType>(
  definition: RenderDefinition<N, I>,
) {
  return definition;
}

const assetUrl = (asset: string) => `/knowledge-assets/${asset}`;

export function requireProject(
  view: KnowledgeView,
  id: string,
): KnowledgeEntry & { project: ProjectData } {
  const entry = view.get(id);
  if (!entry?.project) {
    const available =
      view
        .projects()
        .map((p) => p.id)
        .join(', ') || 'none';
    throw new ToolInputError(
      `No accessible project with id "${id}". Available projects: ${available}.`,
    );
  }
  return entry as KnowledgeEntry & { project: ProjectData };
}

function projectSummary(entry: KnowledgeEntry & { project: ProjectData }) {
  const p = entry.project;
  return {
    id: entry.id,
    name: p.name,
    tagline: p.tagline,
    status: p.status,
    statusDetail: p.statusDetail,
    ownership: p.ownership,
    domains: p.domains,
    stack: p.stack,
    highlights: p.highlights,
    limitations: p.limitations,
  };
}

export const renderDefinitions = {
  render_project: define({
    component: 'project_card',
    description:
      'Show an interactive project card (status, stack, screenshots, what it demonstrates, limitations). ' +
      'Use when a specific project is central to the answer. Data comes from the knowledge base; you only pass the id.',
    input: z.object({
      id: z.string().describe('Project entry id, e.g. from list_projects'),
    }),
    resolve(view, { id }) {
      const entry = requireProject(view, id);
      const p = entry.project;
      return {
        props: {
          ...projectSummary(entry),
          maintainer: p.maintainer,
          demonstrates: p.demonstrates,
          media: p.media.map((m) => ({
            url: assetUrl(m.asset),
            alt: m.alt,
            caption: m.caption,
          })),
          views: [
            ...p.diagrams.map((d) => ({
              type: 'diagram' as const,
              id: d.id,
              title: d.title,
            })),
            ...p.processes.map((d) => ({
              type: 'process' as const,
              id: d.id,
              title: d.title,
            })),
            ...p.decisions.map((d) => ({
              type: 'decision' as const,
              id: d.id,
              title: d.title,
            })),
          ],
        },
        sources: [entry],
        summary: `Displayed project card for ${p.name} (${p.status}: ${p.statusDetail}). It shows ${p.media.length} screenshot(s), stack, highlights and ${p.limitations.length} limitation(s). Do not repeat the card verbatim.`,
      };
    },
  }),

  render_comparison: define({
    component: 'project_comparison',
    description:
      'Show a side-by-side comparison of 2-3 projects (status, domains, stack, highlights, limitations).',
    input: z.object({
      ids: z.array(z.string()).min(2).max(3).describe('2-3 project entry ids'),
    }),
    resolve(view, { ids }) {
      const unique = [...new Set(ids)];
      if (unique.length < 2)
        throw new ToolInputError(
          'Comparison needs at least two different projects.',
        );
      const entries = unique.map((id) => requireProject(view, id));
      return {
        props: { projects: entries.map(projectSummary) },
        sources: entries,
        summary: `Displayed a comparison of ${entries.map((e) => e.project.name).join(' and ')}. Add interpretation; do not restate the table.`,
      };
    },
  }),

  render_architecture: define({
    component: 'architecture_diagram',
    description:
      'Show an interactive architecture / data-flow diagram for a project. Only projects with documented diagrams have one; ' +
      'inspect_project lists available diagram ids.',
    input: z.object({
      projectId: z.string(),
      diagramId: z
        .string()
        .nullable()
        .describe(
          'Diagram id from inspect_project, or null for the primary diagram',
        ),
    }),
    resolve(view, { projectId, diagramId }) {
      const entry = requireProject(view, projectId);
      const diagrams = entry.project.diagrams;
      const diagram = diagramId
        ? diagrams.find((d) => d.id === diagramId)
        : diagrams[0];
      if (!diagram) {
        throw new ToolInputError(
          diagrams.length === 0
            ? `No architecture diagram is documented for ${entry.project.name}. Describe it in text instead, without inventing details.`
            : `Unknown diagram "${diagramId}". Available: ${diagrams.map((d) => d.id).join(', ')}.`,
        );
      }
      return {
        props: {
          projectId: entry.id,
          projectName: entry.project.name,
          title: diagram.title,
          description: diagram.description,
          caveat: diagram.caveat,
          groups: diagram.groups,
          nodes: diagram.nodes,
          edges: diagram.edges,
        },
        sources: [entry],
        summary: `Displayed diagram "${diagram.title}" with ${diagram.nodes.length} nodes: ${diagram.nodes.map((n) => n.label).join(', ')}.`,
      };
    },
  }),

  render_capabilities: define({
    component: 'capability_summary',
    description:
      "Show Jake's capabilities grouped by area, marked as professional or independent so prototypes are not mistaken for professional depth.",
    input: z.object({
      focus: z
        .enum(['all', 'professional', 'independent'])
        .nullable()
        .describe('Filter, or null for all'),
    }),
    resolve(view, { focus }) {
      const entry = view
        .all()
        .find((e) => e.capabilities && e.capabilities.length > 0);
      if (!entry?.capabilities)
        throw new ToolInputError('No capability data is available.');
      const effective = focus ?? 'all';
      const areas = entry.capabilities
        .filter(
          (c) =>
            effective === 'all' ||
            c.context === effective ||
            c.context === 'both',
        )
        .map((c) => ({
          area: c.area,
          context: c.context,
          items: c.items,
          evidence: c.evidence.flatMap((id) => {
            const evidence = view.get(id);
            return evidence ? [{ id, title: evidence.title }] : [];
          }),
        }));
      return {
        props: {
          focus: effective,
          areas,
          note: 'No proficiency levels or years of experience are recorded.',
        },
        sources: [entry],
        summary: `Displayed ${areas.length} capability areas (${effective}): ${areas.map((a) => `${a.area} [${a.context}]`).join('; ')}.`,
      };
    },
  }),

  render_decision: define({
    component: 'decision_record',
    description:
      'Show an engineering decision record (context, decision, rationale, alternatives, consequences). inspect_project lists decision ids.',
    input: z.object({ projectId: z.string(), decisionId: z.string() }),
    resolve(view, { projectId, decisionId }) {
      const entry = requireProject(view, projectId);
      const decision = entry.project.decisions.find((d) => d.id === decisionId);
      if (!decision) {
        const available =
          entry.project.decisions.map((d) => d.id).join(', ') ||
          'none documented';
        throw new ToolInputError(
          `Unknown decision "${decisionId}" for ${entry.project.name}. Available: ${available}.`,
        );
      }
      return {
        props: {
          projectId: entry.id,
          projectName: entry.project.name,
          ...decision,
        },
        sources: [entry],
        summary: `Displayed decision record "${decision.title}".`,
      };
    },
  }),

  render_process: define({
    component: 'process_breakdown',
    description:
      'Show a step-by-step process or methodology breakdown for a project (e.g. how an engine or pipeline works). inspect_project lists process ids.',
    input: z.object({ projectId: z.string(), processId: z.string() }),
    resolve(view, { projectId, processId }) {
      const entry = requireProject(view, projectId);
      const process = entry.project.processes.find((d) => d.id === processId);
      if (!process) {
        const available =
          entry.project.processes.map((d) => d.id).join(', ') ||
          'none documented';
        throw new ToolInputError(
          `Unknown process "${processId}" for ${entry.project.name}. Available: ${available}.`,
        );
      }
      return {
        props: {
          projectId: entry.id,
          projectName: entry.project.name,
          ...process,
        },
        sources: [entry],
        summary: `Displayed process "${process.title}" with ${process.steps.length} steps.`,
      };
    },
  }),
} as const;

export type RenderToolName = keyof typeof renderDefinitions;

/** Resolves and validates a payload. Throws on invalid input or contract violations. */
export function renderComponent<N extends ComponentName, I extends z.ZodType>(
  definition: RenderDefinition<N, I>,
  view: KnowledgeView,
  input: z.infer<I>,
): { payload: ComponentPayload<N>; summary: string } {
  const resolved = definition.resolve(view, input);
  const props = componentSchemas[definition.component].parse(
    resolved.props,
  ) as ComponentProps<N>;
  return {
    payload: {
      component: definition.component,
      props,
      sources: resolved.sources.map(toRef),
    },
    summary: resolved.summary,
  };
}

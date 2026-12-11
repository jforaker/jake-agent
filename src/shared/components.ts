import { z } from 'zod';

/**
 * The generative UI contract.
 *
 * Render tools on the server resolve knowledge into one of these payloads and
 * validate it before returning. The client validates again before rendering
 * and falls back to a safe notice on mismatch. The model never supplies
 * markup, styles or free-form props — only ids that the server resolves.
 *
 * Adding a component: add a schema here, a resolver in
 * src/server/components/registry.ts, and a React component in
 * src/client/generative/registry.tsx.
 */

export const entryRefSchema = z.object({
  id: z.string(),
  title: z.string(),
  category: z.string(),
  kind: z.enum(['fact', 'opinion', 'narrative']),
  verification: z.enum(['owner-stated', 'evidenced', 'unverified']),
  updated: z.string(),
});
export type EntryRef = z.infer<typeof entryRefSchema>;

const statusSchema = z.enum([
  'concept',
  'prototype',
  'mvp',
  'internal-tool',
  'shipped',
]);
const ownershipSchema = z.enum(['independent', 'employer']);

const mediaSchema = z.object({
  url: z
    .string()
    .regex(
      /^\/knowledge-assets\/[a-z0-9/_.-]+$/i,
      'media must be a knowledge asset path',
    ),
  alt: z.string(),
  caption: z.string().optional(),
});

const projectSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  tagline: z.string(),
  status: statusSchema,
  statusDetail: z.string(),
  ownership: ownershipSchema,
  domains: z.array(z.string()),
  stack: z.array(z.string()),
  highlights: z.array(z.string()),
  limitations: z.array(z.string()),
});

export const projectCardSchema = projectSummarySchema.extend({
  maintainer: z.string().optional(),
  demonstrates: z.array(z.string()),
  media: z.array(mediaSchema),
  views: z.array(
    z.object({
      type: z.enum(['diagram', 'process', 'decision']),
      id: z.string(),
      title: z.string(),
    }),
  ),
});

export const projectComparisonSchema = z.object({
  projects: z.array(projectSummarySchema).min(2).max(3),
});

const NODE_KINDS = [
  'source',
  'process',
  'store',
  'interface',
  'client',
  'hardware',
  'model',
  'human',
] as const;

export const architectureDiagramSchema = z.object({
  projectId: z.string(),
  projectName: z.string(),
  title: z.string(),
  description: z.string().optional(),
  caveat: z.string().optional(),
  groups: z.array(z.object({ id: z.string(), label: z.string() })).min(1),
  nodes: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      group: z.string(),
      kind: z.enum(NODE_KINDS),
      detail: z.string(),
    }),
  ),
  edges: z.array(
    z.object({
      from: z.string(),
      to: z.string(),
      label: z.string().optional(),
    }),
  ),
});

export const capabilitySummarySchema = z.object({
  focus: z.enum(['all', 'professional', 'independent']),
  areas: z.array(
    z.object({
      area: z.string(),
      context: z.enum(['professional', 'independent', 'both']),
      items: z.array(z.string()),
      evidence: z.array(z.object({ id: z.string(), title: z.string() })),
    }),
  ),
  note: z.string(),
});

export const decisionRecordSchema = z.object({
  projectId: z.string(),
  projectName: z.string(),
  title: z.string(),
  context: z.string(),
  decision: z.string(),
  rationale: z.array(z.string()),
  alternatives: z.array(z.object({ option: z.string(), tradeoff: z.string() })),
  consequences: z.array(z.string()),
});

export const processBreakdownSchema = z.object({
  projectId: z.string(),
  projectName: z.string(),
  title: z.string(),
  description: z.string().optional(),
  steps: z.array(
    z.object({
      label: z.string(),
      detail: z.string(),
      actor: z.enum(['automation', 'model', 'human', 'data']),
    }),
  ),
  notes: z.array(z.string()),
});

export const componentSchemas = {
  project_card: projectCardSchema,
  project_comparison: projectComparisonSchema,
  architecture_diagram: architectureDiagramSchema,
  capability_summary: capabilitySummarySchema,
  decision_record: decisionRecordSchema,
  process_breakdown: processBreakdownSchema,
} as const;

export type ComponentName = keyof typeof componentSchemas;
export type ComponentProps<N extends ComponentName> = z.infer<
  (typeof componentSchemas)[N]
>;

export const COMPONENT_NAMES = Object.keys(componentSchemas) as ComponentName[];

/** What a render tool returns, and what the UI receives as the tool output. */
export interface ComponentPayload<N extends ComponentName = ComponentName> {
  component: N;
  props: ComponentProps<N>;
  sources: EntryRef[];
}

const envelopeSchema = z.object({
  component: z.enum(COMPONENT_NAMES as [ComponentName, ...ComponentName[]]),
  props: z.unknown(),
  sources: z.array(entryRefSchema),
});

export type ParsedPayload =
  { ok: true; payload: ComponentPayload } | { ok: false; reason: string };

/** Validates an untrusted tool output against the component contract. */
export function parseComponentPayload(value: unknown): ParsedPayload {
  const envelope = envelopeSchema.safeParse(value);
  if (!envelope.success)
    return { ok: false, reason: 'not a component payload' };
  const props = componentSchemas[envelope.data.component].safeParse(
    envelope.data.props,
  );
  if (!props.success)
    return { ok: false, reason: `invalid ${envelope.data.component} props` };
  return {
    ok: true,
    payload: {
      component: envelope.data.component,
      props: props.data,
      sources: envelope.data.sources,
    } as ComponentPayload,
  };
}

import { z } from 'zod';

/**
 * The knowledge entry contract. Every markdown file under knowledge/ has YAML
 * frontmatter matching `frontmatterSchema`. Validation happens at build time
 * (Vite plugin), in tests, and in the authoring CLIs — never trust unvalidated
 * content at runtime.
 */

export const CATEGORIES = [
  'identity',
  'experience',
  'project',
  'venture',
  'opinion',
  'story',
  'interview',
] as const;

export const categorySchema = z.enum(CATEGORIES);
export type Category = z.infer<typeof categorySchema>;

/** What sort of claim the entry makes. Lets the agent distinguish facts from opinions. */
export const kindSchema = z.enum(['fact', 'opinion', 'narrative']);
export type Kind = z.infer<typeof kindSchema>;

/** Intended audience. `private` entries never leave owner mode. */
export const visibilitySchema = z.enum(['public', 'private']);
export type Visibility = z.infer<typeof visibilitySchema>;

/** Publication clearance. Only `approved` + `public` entries ship in production bundles. */
export const clearanceSchema = z.enum(['pending', 'approved', 'rejected']);
export type Clearance = z.infer<typeof clearanceSchema>;

/**
 * How well-supported the content is.
 * - owner-stated: Jake said it directly (spec, interview answer).
 * - evidenced: backed by an artifact (screenshot, repository, document).
 * - unverified: drafted or derived content that Jake has not confirmed.
 */
export const verificationSchema = z.enum([
  'owner-stated',
  'evidenced',
  'unverified',
]);
export type Verification = z.infer<typeof verificationSchema>;

export const idSchema = z
  .string()
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'must be kebab-case (a-z, 0-9, hyphens)',
  );

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'must be an ISO date (YYYY-MM-DD)');

const evidenceSchema = z.strictObject({
  kind: z.enum(['asset', 'repository', 'link', 'owner-statement', 'document']),
  label: z.string().min(1),
  ref: z.string().optional(),
});

const mediaSchema = z.strictObject({
  /** Path relative to knowledge/assets/. */
  asset: z.string().regex(/^[a-z0-9][a-z0-9/_.-]*\.(png|jpe?g|webp|svg)$/i),
  alt: z.string().min(1),
  caption: z.string().optional(),
});

export const NODE_KINDS = [
  'source',
  'process',
  'store',
  'interface',
  'client',
  'hardware',
  'model',
  'human',
] as const;

const diagramSchema = z
  .strictObject({
    id: idSchema,
    title: z.string().min(1),
    description: z.string().optional(),
    caveat: z.string().optional(),
    groups: z
      .array(z.strictObject({ id: idSchema, label: z.string().min(1) }))
      .min(1),
    nodes: z
      .array(
        z.strictObject({
          id: idSchema,
          label: z.string().min(1),
          group: idSchema,
          kind: z.enum(NODE_KINDS).default('process'),
          detail: z.string().min(1),
        }),
      )
      .min(1)
      .max(24),
    edges: z
      .array(
        z.strictObject({
          from: idSchema,
          to: idSchema,
          label: z.string().optional(),
        }),
      )
      .max(48),
  })
  .superRefine((diagram, ctx) => {
    const groups = new Set(diagram.groups.map((g) => g.id));
    const nodes = new Set(diagram.nodes.map((n) => n.id));
    for (const node of diagram.nodes) {
      if (!groups.has(node.group)) {
        ctx.addIssue({
          code: 'custom',
          message: `node "${node.id}" references unknown group "${node.group}"`,
        });
      }
    }
    for (const edge of diagram.edges) {
      if (!nodes.has(edge.from) || !nodes.has(edge.to)) {
        ctx.addIssue({
          code: 'custom',
          message: `edge ${edge.from} -> ${edge.to} references an unknown node`,
        });
      }
    }
  });

const decisionSchema = z.strictObject({
  id: idSchema,
  title: z.string().min(1),
  context: z.string().min(1),
  decision: z.string().min(1),
  rationale: z.array(z.string()).min(1),
  alternatives: z
    .array(z.strictObject({ option: z.string(), tradeoff: z.string() }))
    .default([]),
  consequences: z.array(z.string()).default([]),
});

const processSchema = z.strictObject({
  id: idSchema,
  title: z.string().min(1),
  description: z.string().optional(),
  steps: z
    .array(
      z.strictObject({
        label: z.string().min(1),
        detail: z.string().min(1),
        actor: z
          .enum(['automation', 'model', 'human', 'data'])
          .default('automation'),
      }),
    )
    .min(1)
    .max(16),
  notes: z.array(z.string()).default([]),
});

export const PROJECT_STATUSES = [
  'concept',
  'prototype',
  'mvp',
  'internal-tool',
  'shipped',
] as const;

const projectSchema = z.strictObject({
  name: z.string().min(1),
  tagline: z.string().min(1),
  status: z.enum(PROJECT_STATUSES),
  statusDetail: z.string().min(1),
  ownership: z.enum(['independent', 'employer']),
  maintainer: z.string().optional(),
  featured: z.boolean().default(false),
  order: z.number().int().default(100),
  domains: z.array(z.string()).min(1),
  stack: z.array(z.string()).default([]),
  highlights: z.array(z.string()).default([]),
  demonstrates: z.array(z.string()).default([]),
  limitations: z.array(z.string()).default([]),
  media: z.array(mediaSchema).default([]),
  diagrams: z.array(diagramSchema).default([]),
  decisions: z.array(decisionSchema).default([]),
  processes: z.array(processSchema).default([]),
});

const capabilitySchema = z.strictObject({
  area: z.string().min(1),
  /** Where the capability was exercised. Keeps hobby exploration from reading as professional depth. */
  context: z.enum(['professional', 'independent', 'both']),
  items: z.array(z.string()).min(1),
  evidence: z.array(idSchema).default([]),
});

const profileSchema = z.strictObject({
  name: z.string(),
  positioning: z.string(),
  current: z.strictObject({ title: z.string(), organization: z.string() }),
  background: z.array(z.string()),
  themes: z.array(z.string()),
  unknowns: z.array(z.string()).default([]),
});

export const frontmatterSchema = z.strictObject({
  id: idSchema,
  title: z.string().min(1),
  category: categorySchema,
  kind: kindSchema.default('fact'),
  summary: z.string().min(1).max(500),
  tags: z.array(z.string().min(1)).default([]),
  visibility: visibilitySchema,
  clearance: clearanceSchema,
  verification: verificationSchema,
  updated: isoDateSchema,
  reviewed: isoDateSchema.nullable().default(null),
  evidence: z.array(evidenceSchema).default([]),
  related: z.array(idSchema).default([]),
  project: projectSchema.optional(),
  capabilities: z.array(capabilitySchema).optional(),
  profile: profileSchema.optional(),
});

export type Frontmatter = z.infer<typeof frontmatterSchema>;
export type FrontmatterInput = z.input<typeof frontmatterSchema>;
export type ProjectData = z.infer<typeof projectSchema>;
export type DiagramData = z.infer<typeof diagramSchema>;
export type DecisionData = z.infer<typeof decisionSchema>;
export type ProcessData = z.infer<typeof processSchema>;
export type CapabilityData = z.infer<typeof capabilitySchema>;

export interface KnowledgeSection {
  heading: string;
  slug: string;
  content: string;
}

/** A compiled entry: validated frontmatter + markdown body split into sections. */
export interface KnowledgeEntry extends Frontmatter {
  body: string;
  sections: KnowledgeSection[];
  /** Path relative to the knowledge root, for authoring tools and error messages. */
  source: string;
}

export interface KnowledgeBundle {
  /** `public` bundles contain only published entries. `all` bundles are dev-only. */
  scope: 'public' | 'all';
  entries: KnowledgeEntry[];
}

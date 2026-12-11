/** HTTP contract between the client and the Worker. */

export type AudienceName = 'public' | 'preview' | 'owner';

export interface AgentStatus {
  audience: AudienceName;
  environment: 'development' | 'production';
  model:
    | { mode: 'live'; id: string }
    | { mode: 'fixture'; id: string }
    | { mode: 'unavailable'; reason: string };
  knowledge: { entries: number; scope: 'public' | 'all' };
}

/** Attached to each assistant message by the server. */
export interface AssistantMetadata {
  modelMode?: 'live' | 'fixture';
  modelId?: string;
  audience?: AudienceName;
}

export const LIMITS = {
  /** Max request body in bytes. */
  maxBodyBytes: 256 * 1024,
  /** Max messages in one request (the client sends full history). */
  maxMessages: 60,
  /** Max characters in a single user message. */
  maxUserTextChars: 4000,
  /** Messages beyond this are dropped from the model context (oldest first). */
  contextMessages: 24,
} as const;

/** Inline citation syntax the model is instructed to use: [source:entry-id] */
export const CITATION_PATTERN = /\[source:([a-z0-9]+(?:-[a-z0-9]+)*)\]/g;

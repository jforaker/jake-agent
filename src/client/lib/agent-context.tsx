import { createContext, useContext } from 'react';
import type { EntryRef } from '../../shared/components';

export interface AgentContextValue {
  /** Sends a follow-up question as the visitor. No-op while a response is streaming. */
  ask: (text: string) => void;
  busy: boolean;
  /** Entry metadata returned by tools anywhere in the conversation. */
  sources: Map<string, EntryRef>;
}

export const AgentContext = createContext<AgentContextValue>({
  ask: () => {},
  busy: false,
  sources: new Map(),
});

export const useAgent = () => useContext(AgentContext);

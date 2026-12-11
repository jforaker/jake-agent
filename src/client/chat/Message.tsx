import type { UIMessage } from 'ai';
import { memo, type ReactNode } from 'react';
import type { AssistantMetadata } from '../../shared/api';
import { GenerativeComponent } from '../generative/registry';
import { SourceList } from '../generative/SourceReference';
import { useAgent } from '../lib/agent-context';
import { citedIds, consultedIds } from '../lib/sources';
import { isToolPart, toolName, type AnyToolPart } from '../lib/tools';
import { ActivityStack } from './ActivityStack';
import { Markdown } from './Markdown';

export function UserMessage({ message }: { message: UIMessage }) {
  const text = message.parts
    .map((p) => (p.type === 'text' ? p.text : ''))
    .join('');
  return (
    <div className="turn turn--user">
      <span className="turn__prompt" aria-hidden="true">
        ›
      </span>
      <p>{text}</p>
    </div>
  );
}

/**
 * Renders parts in stream order: runs of tool calls become one activity stack,
 * followed by any components those tools rendered, then text.
 */
export const AssistantMessage = memo(function AssistantMessage({
  message,
  streaming,
}: {
  message: UIMessage;
  streaming: boolean;
}) {
  const { sources } = useAgent();
  const blocks: ReactNode[] = [];
  let tools: AnyToolPart[] = [];

  const flushTools = (key: string) => {
    if (tools.length === 0) return;
    blocks.push(<ActivityStack key={`a-${key}`} parts={tools} />);
    for (const part of tools) {
      if (
        toolName(part).startsWith('render_') &&
        part.state === 'output-available'
      ) {
        blocks.push(
          <GenerativeComponent
            key={`c-${part.toolCallId}`}
            output={part.output}
          />,
        );
      }
    }
    tools = [];
  };

  message.parts.forEach((part, index) => {
    if (isToolPart(part)) {
      tools.push(part);
      return;
    }
    if (part.type === 'text') {
      flushTools(String(index));
      if (part.text.trim())
        blocks.push(<Markdown key={`t-${index}`} text={part.text} />);
    }
  });
  flushTools('end');

  const text = message.parts
    .map((p) => (p.type === 'text' ? p.text : ''))
    .join('\n');
  const cited = new Set(citedIds(text));
  const refs = [...new Set([...consultedIds(message), ...cited])].flatMap(
    (id) => {
      const ref = sources.get(id);
      return ref ? [ref] : [];
    },
  );
  const meta = message.metadata as AssistantMetadata | undefined;

  return (
    <div className="turn turn--assistant" aria-busy={streaming}>
      {blocks}
      {streaming && blocks.length === 0 && <p className="thinking">Working…</p>}
      {!streaming && (
        <div className="turn__foot">
          <SourceList refs={refs} cited={cited} />
          {meta?.modelMode === 'fixture' && (
            <span className="badge badge--fixture">fixture response</span>
          )}
        </div>
      )}
    </div>
  );
});

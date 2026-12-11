import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type LanguageModel,
  type UIMessage,
} from 'ai';
import { LIMITS, type AssistantMetadata } from '../../shared/api';
import type { ModelConfig } from '../config';
import type { KnowledgeView } from '../knowledge/view';
import { createOpenAIModel, openAIProviderOptions } from '../providers/openai';
import { createTools } from '../tools';
import { ToolGuard } from '../tools/guard';
import { createFixtureModel } from './fixture-model';
import { buildInstructions } from './instructions';

/** Model steps per turn. The last step is forced to answer in text. */
export const MAX_STEPS = 6;
/** Tool executions per turn across all steps. */
export const MAX_TOOL_CALLS = 12;

export interface RunAgentOptions {
  messages: UIMessage[];
  view: KnowledgeView;
  model: Exclude<ModelConfig, { mode: 'unavailable' }>;
  abortSignal?: AbortSignal;
  /** Override for tests. */
  languageModel?: LanguageModel;
  today?: string;
}

/**
 * One conversational turn: history in, UI message stream out.
 * Stateless: the client owns conversation history; nothing is persisted.
 */
export async function runAgent(options: RunAgentOptions): Promise<Response> {
  const { view, model } = options;
  const languageModel =
    options.languageModel ??
    (model.mode === 'live'
      ? createOpenAIModel(model.apiKey, model.id)
      : createFixtureModel(view));

  const tools = createTools(view, new ToolGuard(MAX_TOOL_CALLS));
  const history = options.messages.slice(-LIMITS.contextMessages);

  const result = streamText({
    model: languageModel,
    instructions: buildInstructions({
      audience: view.audience,
      today: options.today ?? new Date().toISOString().slice(0, 10),
    }),
    messages: await convertToModelMessages(history, {
      tools,
      ignoreIncompleteToolCalls: true,
    }),
    tools,
    stopWhen: isStepCount(MAX_STEPS),
    // On the final step, tools are disabled so the turn always ends with an answer.
    prepareStep: ({ stepNumber }) =>
      stepNumber >= MAX_STEPS - 1 ? { toolChoice: 'none' as const } : {},
    maxOutputTokens: 2000,
    abortSignal: options.abortSignal,
    providerOptions:
      model.mode === 'live'
        ? openAIProviderOptions(model.id, model.reasoningEffort)
        : undefined,
  });

  const metadata: AssistantMetadata = {
    modelMode: model.mode,
    modelId: model.id,
    audience: view.audience,
  };

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      tools,
      sendReasoning: false,
      redactToolErrors: false,
      messageMetadata: ({ part }) =>
        part.type === 'start' ? metadata : undefined,
      onError: (error) => {
        // Log type only; never conversation content.
        console.error(
          'agent stream error:',
          error instanceof Error ? error.name : typeof error,
        );
        return 'The model request failed. Try again in a moment.';
      },
    }),
    headers: { 'cache-control': 'no-store' },
  });
}

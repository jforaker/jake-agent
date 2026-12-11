import {
  createOpenAI,
  openaiModelCapabilities,
  type OpenAILanguageModelResponsesOptions,
} from '@ai-sdk/openai';
import type { LanguageModel } from 'ai';

/**
 * The only provider-specific module. Everything else depends on the AI SDK's
 * LanguageModel interface, so adding a provider later means adding a sibling
 * file and a branch in config.ts — not touching orchestration.
 */

/** Mid-tier GPT-6.1 model: streaming, tool calling and structured outputs at moderate cost. */
export const DEFAULT_OPENAI_MODEL = 'gpt-6.1-sol';

export function createOpenAIModel(
  apiKey: string,
  modelId: string,
): LanguageModel {
  // Uses the Responses API (the provider default).
  return createOpenAI({ apiKey })(modelId);
}

type Effort = NonNullable<
  OpenAILanguageModelResponsesOptions['reasoningEffort']
>;

function supportedEfforts(modelId: string): readonly string[] {
  const capabilities = openaiModelCapabilities(modelId) as
    | {
        endpoints?: {
          responses?: {
            capabilities?: {
              reasoning?: { support?: boolean; efforts?: readonly string[] };
            };
          };
        };
      }
    | undefined;
  const reasoning = capabilities?.endpoints?.responses?.capabilities?.reasoning;
  return reasoning?.support ? (reasoning.efforts ?? []) : [];
}

/**
 * Provider options for the public agent:
 * - store: false — OpenAI does not retain visitor conversations for later retrieval.
 * - reasoningSummary: null — hidden reasoning is never requested, so it can't be shown.
 * - reasoningEffort only when the model supports the requested value.
 */
export function openAIProviderOptions(
  modelId: string,
  requestedEffort?: string,
) {
  const efforts = supportedEfforts(modelId);
  const options: OpenAILanguageModelResponsesOptions = {
    store: false,
    reasoningSummary: null,
  };
  if (requestedEffort && efforts.includes(requestedEffort)) {
    options.reasoningEffort = requestedEffort as Effort;
  } else if (efforts.length > 0) {
    options.reasoningEffort = (
      efforts.includes('low') ? 'low' : efforts[0]
    ) as Effort;
  }
  return { openai: options };
}

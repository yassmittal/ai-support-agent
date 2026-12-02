import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';
import { AIProviderError, type AIProvider, type ChatMessage } from './types.js';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const MAX_OUTPUT_TOKENS = 1024;
const TEMPERATURE = 0.3;

const completionSchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().trim().min(1) }) })).min(1),
});

export interface OpenRouterOptions {
  apiKey: string;
  model: string;
  timeoutMs: number;
  appUrl?: string;
  appName?: string;
  retryDelayMs?: number;
  fetch?: typeof fetch;
}

export class OpenRouterProvider implements AIProvider {
  private readonly options: OpenRouterOptions;
  private readonly fetch: typeof fetch;

  constructor(options: OpenRouterOptions) {
    this.options = options;
    this.fetch = options.fetch ?? globalThis.fetch;
  }

  async generateReply(messages: ChatMessage[]): Promise<string> {
    // One deadline for the whole call, retry included, so the user never waits longer than timeoutMs.
    const signal = AbortSignal.timeout(this.options.timeoutMs);

    try {
      return await this.request(messages, signal);
    } catch (err) {
      if (!(err instanceof AIProviderError) || !err.retryable) throw err;
      await sleep(this.options.retryDelayMs ?? 1000, undefined, { signal }).catch(() => {
        throw this.timeoutError(signal.reason);
      });
      return this.request(messages, signal);
    }
  }

  private async request(messages: ChatMessage[], signal: AbortSignal): Promise<string> {
    let response: Response;
    try {
      response = await this.fetch(OPENROUTER_URL, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({
          model: this.options.model,
          messages,
          max_tokens: MAX_OUTPUT_TOKENS,
          temperature: TEMPERATURE,
        }),
        signal,
      });
    } catch (err) {
      if (signal.aborted) throw this.timeoutError(err);
      throw new AIProviderError('OpenRouter request failed', { retryable: true, cause: err });
    }

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new AIProviderError(`OpenRouter responded ${response.status}: ${body.slice(0, 500)}`, {
        retryable: response.status === 429 || response.status >= 500,
        status: response.status,
      });
    }

    let json: unknown;
    try {
      json = await response.json();
    } catch (err) {
      if (signal.aborted) throw this.timeoutError(err);
      throw new AIProviderError('OpenRouter returned invalid JSON', {
        retryable: false,
        cause: err,
      });
    }

    const parsed = completionSchema.safeParse(json);
    if (!parsed.success) {
      throw new AIProviderError('OpenRouter returned an unexpected response shape', {
        retryable: false,
        cause: parsed.error,
      });
    }
    return parsed.data.choices[0]!.message.content;
  }

  private headers(): Record<string, string> {
    const { apiKey, appUrl, appName } = this.options;
    return {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...(appUrl && { 'HTTP-Referer': appUrl }),
      ...(appName && { 'X-Title': appName }),
    };
  }

  private timeoutError(cause: unknown): AIProviderError {
    return new AIProviderError(`OpenRouter did not respond within ${this.options.timeoutMs}ms`, {
      retryable: false,
      cause,
    });
  }
}

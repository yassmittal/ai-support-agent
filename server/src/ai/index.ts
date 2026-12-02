import { env } from '../config/env.js';
import { MockProvider } from './mock.provider.js';
import { OpenRouterProvider } from './openrouter.provider.js';
import type { AIProvider } from './types.js';

export function createAIProvider(config = env): AIProvider {
  if (config.AI_PROVIDER === 'mock') return new MockProvider();

  if (!config.OPENROUTER_API_KEY) throw new Error('OPENROUTER_API_KEY is required');
  return new OpenRouterProvider({
    apiKey: config.OPENROUTER_API_KEY,
    model: config.OPENROUTER_MODEL,
    timeoutMs: config.AI_TIMEOUT_MS,
    appUrl: config.OPENROUTER_APP_URL,
    appName: config.OPENROUTER_APP_NAME,
  });
}

export { AIProviderError, type AIProvider, type ChatMessage } from './types.js';
export { SYSTEM_PROMPT } from './system-prompt.js';

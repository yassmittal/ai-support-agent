export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface AIProvider {
  generateReply(messages: ChatMessage[]): Promise<string>;
}

export class AIProviderError extends Error {
  readonly retryable: boolean;
  readonly status?: number;

  constructor(
    message: string,
    { retryable, status, cause }: { retryable: boolean; status?: number; cause?: unknown },
  ) {
    super(message, { cause });
    this.name = 'AIProviderError';
    this.retryable = retryable;
    this.status = status;
  }
}

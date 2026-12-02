import type { AIProvider, ChatMessage } from './types.js';

export class MockProvider implements AIProvider {
  generateReply(messages: ChatMessage[]): Promise<string> {
    const lastUserMessage = messages.findLast((message) => message.role === 'user');
    return Promise.resolve(
      `Thanks for reaching out to Acme Support! This is a mock reply (AI_PROVIDER=mock). You said: "${lastUserMessage?.content ?? ''}"`,
    );
  }
}

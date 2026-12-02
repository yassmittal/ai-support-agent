export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export type MessageRole = 'user' | 'assistant';

export interface Message {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  createdAt: string;
}

export interface SendMessageResponse {
  conversationId: string;
  message: Message;
  reply: Message;
}

export interface FieldError {
  path: string;
  message: string;
}

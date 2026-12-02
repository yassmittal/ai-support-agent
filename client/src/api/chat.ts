import { api } from './client';
import type { Conversation, Message, SendMessageResponse } from './types';

export const MAX_MESSAGE_LENGTH = 2000;

export async function sendMessage(
  message: string,
  conversationId?: string,
): Promise<SendMessageResponse> {
  const { data } = await api.post<SendMessageResponse>('/chat/send', { message, conversationId });
  return data;
}

export async function listConversations(): Promise<Conversation[]> {
  const { data } = await api.get<{ conversations: Conversation[] }>('/chat/history');
  return data.conversations;
}

export async function getConversation(
  conversationId: string,
): Promise<{ conversation: Conversation; messages: Message[] }> {
  const { data } = await api.get<{ conversation: Conversation; messages: Message[] }>(
    `/chat/history/${conversationId}`,
  );
  return data;
}

export async function deleteConversation(conversationId: string): Promise<void> {
  await api.delete(`/chat/history/${conversationId}`);
}

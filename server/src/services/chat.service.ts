import { type AIProvider, type ChatMessage, SYSTEM_PROMPT } from '../ai/index.js';
import { env } from '../config/env.js';
import { AppError } from '../lib/app-error.js';
import {
  CONVERSATION_TITLE_MAX_LENGTH,
  Conversation,
  type PublicConversation,
  toPublicConversation,
} from '../models/conversation.model.js';
import { Message, type PublicMessage, toPublicMessage } from '../models/message.model.js';
import type { SendMessageInput } from '../schemas/chat.schemas.js';

export interface SendMessageResult {
  conversationId: string;
  message: PublicMessage;
  reply: PublicMessage;
}

const conversationNotFound = () => AppError.notFound('Conversation not found');

export function deriveTitle(message: string): string {
  const singleLine = message.replace(/\s+/g, ' ').trim();
  if (singleLine.length <= CONVERSATION_TITLE_MAX_LENGTH) return singleLine;
  return `${singleLine.slice(0, CONVERSATION_TITLE_MAX_LENGTH - 1).trimEnd()}…`;
}

async function findOrCreateConversation(userId: string, input: SendMessageInput) {
  if (!input.conversationId) {
    return Conversation.create({ userId, title: deriveTitle(input.message) });
  }

  const conversation = await Conversation.findOneAndUpdate(
    { _id: input.conversationId, userId },
    { $set: { updatedAt: new Date() } },
  );
  if (!conversation) throw conversationNotFound();
  return conversation;
}

async function getHistoryWindow(conversationId: string): Promise<ChatMessage[]> {
  const recent = await Message.find({ conversationId })
    .sort({ createdAt: -1, _id: -1 })
    .limit(env.AI_HISTORY_LIMIT)
    .select('role content')
    .lean();
  return recent.reverse().map(({ role, content }) => ({ role, content }));
}

export async function sendMessage(
  ai: AIProvider,
  userId: string,
  input: SendMessageInput,
): Promise<SendMessageResult> {
  const conversation = await findOrCreateConversation(userId, input);
  const conversationId = conversation.id;

  const userMessage = toPublicMessage(
    await Message.create({ conversationId, userId, role: 'user', content: input.message }),
  );

  const history = await getHistoryWindow(conversationId);

  let replyText: string;
  try {
    replyText = await ai.generateReply([{ role: 'system', content: SYSTEM_PROMPT }, ...history]);
  } catch (err) {
    throw new AppError(
      502,
      'AI_UNAVAILABLE',
      'The assistant is unavailable right now. Your message was saved, please try again shortly.',
      { conversationId, message: userMessage },
      { cause: err },
    );
  }

  const reply = toPublicMessage(
    await Message.create({ conversationId, userId, role: 'assistant', content: replyText }),
  );
  await Conversation.updateOne({ _id: conversationId }, { $set: { updatedAt: new Date() } });

  return { conversationId, message: userMessage, reply };
}

export async function listConversations(userId: string): Promise<PublicConversation[]> {
  const conversations = await Conversation.find({ userId }).sort({ updatedAt: -1, _id: -1 }).lean();
  return conversations.map(toPublicConversation);
}

export async function getConversation(
  userId: string,
  conversationId: string,
): Promise<{ conversation: PublicConversation; messages: PublicMessage[] }> {
  const conversation = await Conversation.findOne({ _id: conversationId, userId }).lean();
  if (!conversation) throw conversationNotFound();

  const messages = await Message.find({ conversationId }).sort({ createdAt: 1, _id: 1 }).lean();
  return {
    conversation: toPublicConversation(conversation),
    messages: messages.map(toPublicMessage),
  };
}

export async function deleteConversation(userId: string, conversationId: string): Promise<void> {
  const deleted = await Conversation.findOneAndDelete({ _id: conversationId, userId });
  if (!deleted) throw conversationNotFound();
  await Message.deleteMany({ conversationId });
}

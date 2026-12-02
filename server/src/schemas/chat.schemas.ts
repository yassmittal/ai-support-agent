import { z } from 'zod';

export const MAX_MESSAGE_LENGTH = 2000;

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

export const sendMessageSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(MAX_MESSAGE_LENGTH, `Message must be at most ${MAX_MESSAGE_LENGTH} characters`),
  conversationId: objectId.optional(),
});

export const conversationParamsSchema = z.object({ conversationId: objectId });

export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type ConversationParams = z.infer<typeof conversationParamsSchema>;

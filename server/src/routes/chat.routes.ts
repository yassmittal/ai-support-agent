import { Router } from 'express';
import type { AIProvider } from '../ai/index.js';
import { createChatController } from '../controllers/chat.controller.js';
import { createChatLimiter } from '../middleware/rate-limit.js';
import { requireAuth } from '../middleware/require-auth.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import { conversationParamsSchema, sendMessageSchema } from '../schemas/chat.schemas.js';

export function createChatRouter(ai: AIProvider) {
  const router = Router();
  const chat = createChatController(ai);
  const withConversationId = validateParams(conversationParamsSchema);

  router.use(requireAuth);
  router.post('/send', createChatLimiter(), validateBody(sendMessageSchema), chat.send);
  router.get('/history', chat.listConversations);
  router.get('/history/:conversationId', withConversationId, chat.getConversation);
  router.delete('/history/:conversationId', withConversationId, chat.deleteConversation);

  return router;
}

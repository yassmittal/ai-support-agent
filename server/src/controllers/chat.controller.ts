import type { Request, Response } from 'express';
import type { AIProvider } from '../ai/index.js';
import { getAuth } from '../middleware/require-auth.js';
import type { ConversationParams, SendMessageInput } from '../schemas/chat.schemas.js';
import * as chatService from '../services/chat.service.js';

export function createChatController(ai: AIProvider) {
  return {
    send: async (req: Request, res: Response): Promise<void> => {
      const { userId } = getAuth(req);
      const result = await chatService.sendMessage(ai, userId, req.body as SendMessageInput);
      res.status(201).json(result);
    },

    listConversations: async (req: Request, res: Response): Promise<void> => {
      const conversations = await chatService.listConversations(getAuth(req).userId);
      res.json({ conversations });
    },

    getConversation: async (req: Request, res: Response): Promise<void> => {
      const { conversationId } = req.params as ConversationParams;
      res.json(await chatService.getConversation(getAuth(req).userId, conversationId));
    },

    deleteConversation: async (req: Request, res: Response): Promise<void> => {
      const { conversationId } = req.params as ConversationParams;
      await chatService.deleteConversation(getAuth(req).userId, conversationId);
      res.status(204).end();
    },
  };
}

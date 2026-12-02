import { useCallback, useEffect, useReducer, useRef } from 'react';
import * as chatApi from '../api/chat';
import { toApiError } from '../api/client';
import type { Message } from '../api/types';
import { NEW_THREAD, chatReducer, initialChatState } from './chat-reducer';

let tempCounter = 0;
const nextTempId = () => `temp-${Date.now()}-${tempCounter++}`;

function savedMessageFrom(details: unknown): { conversationId: string; message: Message } | null {
  if (typeof details !== 'object' || details === null) return null;
  const { conversationId, message } = details as Record<string, unknown>;
  if (typeof conversationId !== 'string' || typeof message !== 'object' || message === null) {
    return null;
  }
  return { conversationId, message: message as Message };
}

export function useChat() {
  const [state, dispatch] = useReducer(chatReducer, initialChatState);
  const threadsRef = useRef(state.threads);
  useEffect(() => {
    threadsRef.current = state.threads;
  }, [state.threads]);

  const loadConversations = useCallback(async () => {
    try {
      dispatch({ type: 'conversations/loaded', conversations: await chatApi.listConversations() });
    } catch {
      dispatch({ type: 'conversations/failed' });
    }
  }, []);

  const reloadConversations = useCallback(() => {
    dispatch({ type: 'conversations/loading' });
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  const loadThread = useCallback(async (conversationId: string, force = false) => {
    if (conversationId === NEW_THREAD) return;
    if (!force && threadsRef.current[conversationId]) return;
    dispatch({ type: 'thread/loading', key: conversationId });
    try {
      const { messages } = await chatApi.getConversation(conversationId);
      dispatch({ type: 'thread/loaded', key: conversationId, messages });
    } catch (err) {
      const { status } = toApiError(err);
      dispatch({
        type: 'thread/failed',
        key: conversationId,
        notFound: status === 404 || status === 400,
      });
    }
  }, []);

  const send = useCallback(
    async (key: string, content: string): Promise<string | undefined> => {
      const tempId = nextTempId();
      dispatch({
        type: 'send/started',
        key,
        message: {
          id: tempId,
          conversationId: key,
          role: 'user',
          content,
          createdAt: new Date().toISOString(),
        },
      });

      try {
        const response = await chatApi.sendMessage(content, key === NEW_THREAD ? undefined : key);
        dispatch({ type: 'send/succeeded', key, tempId, response });
        if (key === NEW_THREAD) void loadConversations();
        return response.conversationId;
      } catch (err) {
        const error = toApiError(err);
        const saved = error.code === 'AI_UNAVAILABLE' ? savedMessageFrom(error.details) : null;
        if (saved) {
          dispatch({
            type: 'send/reply-failed',
            key,
            tempId,
            conversationId: saved.conversationId,
            saved: saved.message,
            notice: error.message,
          });
          if (key === NEW_THREAD) void loadConversations();
          return saved.conversationId;
        }
        dispatch({ type: 'send/failed', key, tempId, notice: error.message });
        return undefined;
      }
    },
    [loadConversations],
  );

  const retry = useCallback(
    (key: string, messageId: string) => {
      const message = threadsRef.current[key]?.messages.find((m) => m.id === messageId);
      if (!message) return Promise.resolve(undefined);
      dispatch({ type: 'message/discarded', key, id: messageId });
      return send(key, message.content);
    },
    [send],
  );

  const discard = useCallback((key: string, messageId: string) => {
    dispatch({ type: 'message/discarded', key, id: messageId });
  }, []);

  const remove = useCallback(async (conversationId: string) => {
    await chatApi.deleteConversation(conversationId);
    dispatch({ type: 'conversation/deleted', id: conversationId });
  }, []);

  return { state, loadThread, send, retry, discard, remove, reloadConversations };
}

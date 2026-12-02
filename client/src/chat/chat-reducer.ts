import type { Conversation, Message, SendMessageResponse } from '../api/types';

export const NEW_THREAD = 'new';

export interface ChatMessage extends Message {
  failed?: boolean;
}

export interface Thread {
  status: 'loading' | 'ready' | 'error' | 'not-found';
  messages: ChatMessage[];
  awaitingReply: boolean;
  notice?: string;
}

export interface ChatState {
  conversations: Conversation[];
  conversationsStatus: 'loading' | 'ready' | 'error';
  threads: Record<string, Thread>;
}

export type ChatAction =
  | { type: 'conversations/loading' }
  | { type: 'conversations/loaded'; conversations: Conversation[] }
  | { type: 'conversations/failed' }
  | { type: 'thread/loading'; key: string }
  | { type: 'thread/loaded'; key: string; messages: Message[] }
  | { type: 'thread/failed'; key: string; notFound: boolean }
  | { type: 'send/started'; key: string; message: ChatMessage }
  | { type: 'send/succeeded'; key: string; tempId: string; response: SendMessageResponse }
  | {
      type: 'send/reply-failed';
      key: string;
      tempId: string;
      conversationId: string;
      saved: Message;
      notice: string;
    }
  | { type: 'send/failed'; key: string; tempId: string; notice: string }
  | { type: 'message/discarded'; key: string; id: string }
  | { type: 'conversation/deleted'; id: string };

export const initialChatState: ChatState = {
  conversations: [],
  conversationsStatus: 'loading',
  threads: {},
};

const emptyThread: Thread = { status: 'ready', messages: [], awaitingReply: false };

function updateThread(
  state: ChatState,
  key: string,
  update: (thread: Thread) => Thread,
): ChatState {
  return {
    ...state,
    threads: { ...state.threads, [key]: update(state.threads[key] ?? emptyThread) },
  };
}

// The first message of a new chat lives under NEW_THREAD until the server assigns an id.
function settleThread(state: ChatState, key: string, conversationId: string): ChatState {
  if (key === conversationId) return state;
  const { [key]: thread = emptyThread, ...rest } = state.threads;
  return { ...state, threads: { ...rest, [conversationId]: thread } };
}

function touchConversation(conversations: Conversation[], id: string, at: string): Conversation[] {
  const existing = conversations.find((conversation) => conversation.id === id);
  if (!existing) return conversations;
  return [
    { ...existing, updatedAt: at },
    ...conversations.filter((conversation) => conversation.id !== id),
  ];
}

const replaceMessage = (messages: ChatMessage[], id: string, ...next: ChatMessage[]) =>
  messages.flatMap((message) => (message.id === id ? next : [message]));

export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case 'conversations/loading':
      return { ...state, conversationsStatus: 'loading' };
    case 'conversations/loaded':
      return { ...state, conversations: action.conversations, conversationsStatus: 'ready' };
    case 'conversations/failed':
      return { ...state, conversationsStatus: 'error' };

    case 'thread/loading':
      return updateThread(state, action.key, (thread) => ({ ...thread, status: 'loading' }));
    case 'thread/loaded':
      return updateThread(state, action.key, (thread) => ({
        ...thread,
        status: 'ready',
        messages: action.messages,
      }));
    case 'thread/failed':
      return updateThread(state, action.key, (thread) => ({
        ...thread,
        status: action.notFound ? 'not-found' : 'error',
      }));

    case 'send/started':
      return updateThread(state, action.key, (thread) => ({
        ...thread,
        messages: [...thread.messages, action.message],
        awaitingReply: true,
        notice: undefined,
      }));

    case 'send/succeeded': {
      const { conversationId, message, reply } = action.response;
      const next = updateThread(state, action.key, (thread) => ({
        ...thread,
        status: 'ready',
        awaitingReply: false,
        messages: replaceMessage(thread.messages, action.tempId, message, reply),
      }));
      return {
        ...settleThread(next, action.key, conversationId),
        conversations: touchConversation(state.conversations, conversationId, reply.createdAt),
      };
    }

    case 'send/reply-failed': {
      const next = updateThread(state, action.key, (thread) => ({
        ...thread,
        status: 'ready',
        awaitingReply: false,
        notice: action.notice,
        messages: replaceMessage(thread.messages, action.tempId, action.saved),
      }));
      return {
        ...settleThread(next, action.key, action.conversationId),
        conversations: touchConversation(
          state.conversations,
          action.conversationId,
          action.saved.createdAt,
        ),
      };
    }

    case 'send/failed':
      return updateThread(state, action.key, (thread) => ({
        ...thread,
        awaitingReply: false,
        notice: action.notice,
        messages: thread.messages.map((message) =>
          message.id === action.tempId ? { ...message, failed: true } : message,
        ),
      }));

    case 'message/discarded':
      return updateThread(state, action.key, (thread) => ({
        ...thread,
        notice: undefined,
        messages: thread.messages.filter((message) => message.id !== action.id),
      }));

    case 'conversation/deleted': {
      const { [action.id]: _deleted, ...threads } = state.threads;
      return {
        ...state,
        threads,
        conversations: state.conversations.filter((conversation) => conversation.id !== action.id),
      };
    }
  }
}

import { describe, expect, it } from 'vitest';
import type { Conversation, Message } from '../api/types';
import { type ChatState, NEW_THREAD, chatReducer, initialChatState } from './chat-reducer';

const message = (overrides: Partial<Message>): Message => ({
  id: 'm1',
  conversationId: 'c1',
  role: 'user',
  content: 'Hello',
  createdAt: '2026-01-01T10:00:00.000Z',
  ...overrides,
});

const conversation = (id: string, updatedAt: string): Conversation => ({
  id,
  title: `Chat ${id}`,
  createdAt: updatedAt,
  updatedAt,
});

const optimistic = message({ id: 'temp-1', conversationId: NEW_THREAD });

function started(state: ChatState = initialChatState, key = NEW_THREAD): ChatState {
  return chatReducer(state, {
    type: 'send/started',
    key,
    message: { ...optimistic, conversationId: key },
  });
}

describe('chatReducer', () => {
  it('shows the user message immediately and marks the thread as awaiting a reply', () => {
    const state = started();

    expect(state.threads[NEW_THREAD]).toMatchObject({
      awaitingReply: true,
      messages: [expect.objectContaining({ id: 'temp-1', content: 'Hello' })],
    });
  });

  it('moves a new chat to its server id and swaps the optimistic message for the saved pair', () => {
    const saved = message({ id: 'm1', conversationId: 'c9' });
    const reply = message({ id: 'm2', conversationId: 'c9', role: 'assistant', content: 'Hi!' });

    const state = chatReducer(started(), {
      type: 'send/succeeded',
      key: NEW_THREAD,
      tempId: 'temp-1',
      response: { conversationId: 'c9', message: saved, reply },
    });

    expect(state.threads[NEW_THREAD]).toBeUndefined();
    expect(state.threads.c9).toMatchObject({ awaitingReply: false, messages: [saved, reply] });
  });

  it('moves an existing conversation to the top of the list when it gets a reply', () => {
    const base: ChatState = {
      ...initialChatState,
      conversationsStatus: 'ready',
      conversations: [
        conversation('a', '2026-01-02T00:00:00Z'),
        conversation('b', '2026-01-01T00:00:00Z'),
      ],
    };
    const reply = message({
      id: 'r',
      conversationId: 'b',
      role: 'assistant',
      createdAt: '2026-01-03T00:00:00Z',
    });

    const state = chatReducer(started(base, 'b'), {
      type: 'send/succeeded',
      key: 'b',
      tempId: 'temp-1',
      response: { conversationId: 'b', message: message({ conversationId: 'b' }), reply },
    });

    expect(state.conversations.map((c) => c.id)).toEqual(['b', 'a']);
    expect(state.conversations[0]?.updatedAt).toBe('2026-01-03T00:00:00Z');
  });

  it('keeps the saved message and shows a notice when the AI fails after saving', () => {
    const saved = message({ id: 'm1', conversationId: 'c9' });

    const state = chatReducer(started(), {
      type: 'send/reply-failed',
      key: NEW_THREAD,
      tempId: 'temp-1',
      conversationId: 'c9',
      saved,
      notice: 'The assistant is unavailable right now.',
    });

    expect(state.threads.c9).toMatchObject({
      awaitingReply: false,
      messages: [saved],
      notice: 'The assistant is unavailable right now.',
    });
  });

  it('marks an unsaved message as failed, and a retry clears it and the notice', () => {
    const failed = chatReducer(started(), {
      type: 'send/failed',
      key: NEW_THREAD,
      tempId: 'temp-1',
      notice: 'You’re sending messages too quickly.',
    });
    expect(failed.threads[NEW_THREAD]?.messages[0]).toMatchObject({ failed: true });
    expect(failed.threads[NEW_THREAD]?.notice).toBe('You’re sending messages too quickly.');

    const discarded = chatReducer(failed, {
      type: 'message/discarded',
      key: NEW_THREAD,
      id: 'temp-1',
    });
    expect(discarded.threads[NEW_THREAD]).toMatchObject({ messages: [], notice: undefined });
  });

  it('removes a deleted conversation and its cached thread', () => {
    const base: ChatState = {
      ...initialChatState,
      conversations: [conversation('a', '2026-01-01T00:00:00Z')],
      threads: { a: { status: 'ready', messages: [], awaitingReply: false } },
    };

    const state = chatReducer(base, { type: 'conversation/deleted', id: 'a' });

    expect(state.conversations).toEqual([]);
    expect(state.threads).toEqual({});
  });
});

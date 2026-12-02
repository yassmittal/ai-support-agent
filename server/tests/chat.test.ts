import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AIProviderError, type AIProvider } from '../src/ai/index.js';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { Conversation } from '../src/models/conversation.model.js';
import { Message } from '../src/models/message.model.js';

const ai = { generateReply: vi.fn<AIProvider['generateReply']>() };

let app: ReturnType<typeof createApp>;

beforeEach(() => {
  ai.generateReply.mockReset();
  ai.generateReply.mockImplementation((messages) =>
    Promise.resolve(`Reply to: ${messages.at(-1)?.content}`),
  );
  app = createApp({ aiProvider: ai });
});

async function signUp(name: string) {
  const agent = request.agent(app);
  await agent
    .post('/auth/signup')
    .send({ name, email: `${name}@example.com`, password: 'correct-horse-42' })
    .expect(201);
  return agent;
}

async function send(agent: request.Agent, message: string, conversationId?: string) {
  const res = await agent.post('/chat/send').send({ message, conversationId });
  expect(res.status).toBe(201);
  return res.body as { conversationId: string };
}

const unknownId = '0123456789abcdef01234567';

describe('POST /chat/send', () => {
  it('starts a new conversation, saves both messages and returns them', async () => {
    const ada = await signUp('ada');

    const res = await ada.post('/chat/send').send({ message: '  Where is my order?  ' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      conversationId: expect.stringMatching(/^[a-f\d]{24}$/),
      message: {
        id: expect.any(String),
        conversationId: res.body.conversationId,
        role: 'user',
        content: 'Where is my order?',
        createdAt: expect.any(String),
      },
      reply: {
        id: expect.any(String),
        conversationId: res.body.conversationId,
        role: 'assistant',
        content: 'Reply to: Where is my order?',
        createdAt: expect.any(String),
      },
    });

    const conversation = await Conversation.findById(res.body.conversationId).lean();
    expect(conversation?.title).toBe('Where is my order?');
    expect(await Message.countDocuments({ conversationId: res.body.conversationId })).toBe(2);
  });

  it('derives a single-line, truncated title from a long first message', async () => {
    const ada = await signUp('ada');
    const message = `My   package\narrived damaged ${'and I would like a replacement '.repeat(5)}`;

    const { conversationId } = await send(ada, message);

    const conversation = await Conversation.findById(conversationId).lean();
    expect(conversation?.title).toHaveLength(60);
    expect(conversation?.title).toMatch(/^My package arrived damaged and I would .*…$/);
  });

  it('continues an existing conversation and moves it to the top of the history', async () => {
    const ada = await signUp('ada');
    const first = await send(ada, 'First question');
    const second = await send(ada, 'Second question');

    const followUp = await send(ada, 'Follow-up to the first', first.conversationId);

    expect(followUp.conversationId).toBe(first.conversationId);
    expect(await Conversation.countDocuments()).toBe(2);
    const history = await ada.get('/chat/history');
    const ids = (history.body.conversations as Array<{ id: string }>).map((c) => c.id);
    expect(ids).toEqual([first.conversationId, second.conversationId]);
  });

  it('sends the system prompt plus only the last AI_HISTORY_LIMIT messages, oldest first', async () => {
    const ada = await signUp('ada');
    const { conversationId } = await send(ada, 'message 1');
    for (let i = 2; i <= 5; i++) await send(ada, `message ${i}`, conversationId);

    const messages = ai.generateReply.mock.lastCall![0];

    expect(env.AI_HISTORY_LIMIT).toBe(6);
    expect(messages[0]).toMatchObject({ role: 'system', content: expect.stringContaining('Acme') });
    expect(messages.slice(1)).toEqual([
      { role: 'assistant', content: 'Reply to: message 2' },
      { role: 'user', content: 'message 3' },
      { role: 'assistant', content: 'Reply to: message 3' },
      { role: 'user', content: 'message 4' },
      { role: 'assistant', content: 'Reply to: message 4' },
      { role: 'user', content: 'message 5' },
    ]);
  });

  it.each([
    ['an empty message', { message: '   ' }, 'message'],
    ['a message over 2000 characters', { message: 'x'.repeat(2001) }, 'message'],
    ['a missing message', {}, 'message'],
    ['a malformed conversationId', { message: 'hi', conversationId: 'abc' }, 'conversationId'],
  ])('rejects %s with 400', async (_label, body, field) => {
    const ada = await signUp('ada');

    const res = await ada.post('/chat/send').send(body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([expect.objectContaining({ path: field })]);
    expect(ai.generateReply).not.toHaveBeenCalled();
  });

  it('accepts a message of exactly 2000 characters', async () => {
    const ada = await signUp('ada');
    await send(ada, 'x'.repeat(2000));
  });

  it('returns 404 for a well-formed conversationId that does not exist', async () => {
    const ada = await signUp('ada');

    const res = await ada.post('/chat/send').send({ message: 'hi', conversationId: unknownId });

    expect(res.status).toBe(404);
    expect(await Message.countDocuments()).toBe(0);
  });

  it('keeps the user message and returns 502 AI_UNAVAILABLE when the AI fails', async () => {
    const ada = await signUp('ada');
    ai.generateReply.mockRejectedValueOnce(
      new AIProviderError('OpenRouter responded 503', { retryable: true, status: 503 }),
    );

    const res = await ada.post('/chat/send').send({ message: 'Is anyone there?' });

    expect(res.status).toBe(502);
    expect(res.body.error).toMatchObject({
      code: 'AI_UNAVAILABLE',
      message: expect.stringMatching(/your message was saved/i),
      details: {
        conversationId: expect.any(String),
        message: expect.objectContaining({ role: 'user', content: 'Is anyone there?' }),
      },
      requestId: expect.any(String),
    });
    expect(JSON.stringify(res.body)).not.toContain('OpenRouter');

    const { conversationId } = res.body.error.details as { conversationId: string };
    const stored = await Message.find({ conversationId }).lean();
    expect(stored.map((m) => m.role)).toEqual(['user']);

    const retry = await send(ada, 'Hello again?', conversationId);
    expect(retry.conversationId).toBe(conversationId);
    expect(await Message.countDocuments({ conversationId })).toBe(3);
  });

  it('rate-limits each user separately with 429', async () => {
    const ada = await signUp('ada');
    const bob = await signUp('bob');

    for (let i = 0; i < 10; i++) await send(ada, `message ${i}`);
    const blocked = await ada.post('/chat/send').send({ message: 'one more' });

    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_REQUESTS');
    await send(bob, 'bob is unaffected');
  });
});

describe('GET /chat/history', () => {
  it('lists only the current user’s conversations, newest first', async () => {
    const ada = await signUp('ada');
    const bob = await signUp('bob');
    const older = await send(ada, 'Older chat');
    const newer = await send(ada, 'Newer chat');
    await send(bob, 'Bob’s chat');

    const res = await ada.get('/chat/history');

    expect(res.status).toBe(200);
    expect(res.body.conversations).toEqual([
      {
        id: newer.conversationId,
        title: 'Newer chat',
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      },
      expect.objectContaining({ id: older.conversationId, title: 'Older chat' }),
    ]);
  });

  it('returns an empty list for a new user', async () => {
    const ada = await signUp('ada');

    const res = await ada.get('/chat/history');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ conversations: [] });
  });
});

describe('GET /chat/history/:conversationId', () => {
  it('returns the conversation and its messages in order', async () => {
    const ada = await signUp('ada');
    const { conversationId } = await send(ada, 'Question one');
    await send(ada, 'Question two', conversationId);

    const res = await ada.get(`/chat/history/${conversationId}`);

    expect(res.status).toBe(200);
    expect(res.body.conversation).toMatchObject({ id: conversationId, title: 'Question one' });
    const messages = res.body.messages as Array<{ role: string; content: string }>;
    expect(messages.map((m) => [m.role, m.content])).toEqual([
      ['user', 'Question one'],
      ['assistant', 'Reply to: Question one'],
      ['user', 'Question two'],
      ['assistant', 'Reply to: Question two'],
    ]);
  });

  it('returns 400 for a malformed id and 404 for an unknown one', async () => {
    const ada = await signUp('ada');

    const malformed = await ada.get('/chat/history/not-an-id');
    const unknown = await ada.get(`/chat/history/${unknownId}`);

    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('VALIDATION_ERROR');
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('NOT_FOUND');
  });
});

describe('DELETE /chat/history/:conversationId', () => {
  it('deletes the conversation and its messages, leaving other conversations intact', async () => {
    const ada = await signUp('ada');
    const doomed = await send(ada, 'Delete me');
    const kept = await send(ada, 'Keep me');

    const res = await ada.delete(`/chat/history/${doomed.conversationId}`);

    expect(res.status).toBe(204);
    expect(await Conversation.exists({ _id: doomed.conversationId })).toBeNull();
    expect(await Message.countDocuments({ conversationId: doomed.conversationId })).toBe(0);
    expect(await Message.countDocuments({ conversationId: kept.conversationId })).toBe(2);
    expect((await ada.get(`/chat/history/${doomed.conversationId}`)).status).toBe(404);
  });
});

describe('user isolation', () => {
  it('hides another user’s conversation behind 404 for read, send and delete', async () => {
    const ada = await signUp('ada');
    const mallory = await signUp('mallory');
    const { conversationId } = await send(ada, 'Ada’s private question');

    const read = await mallory.get(`/chat/history/${conversationId}`);
    const write = await mallory.post('/chat/send').send({ message: 'sneaky', conversationId });
    const remove = await mallory.delete(`/chat/history/${conversationId}`);
    const list = await mallory.get('/chat/history');

    for (const res of [read, write, remove]) {
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    }
    expect(list.body.conversations).toEqual([]);
    expect(await Message.countDocuments({ conversationId })).toBe(2);
    expect((await ada.get(`/chat/history/${conversationId}`)).status).toBe(200);
  });

  it('ignores a userId smuggled into the request body', async () => {
    const ada = await signUp('ada');
    const mallory = await signUp('mallory');
    const adaId: string = (await ada.get('/auth/me')).body.user.id;

    const { conversationId } = await send(mallory, 'Pretending to be Ada');
    await mallory.post('/chat/send').send({ message: 'again', userId: adaId });

    expect((await ada.get('/chat/history')).body.conversations).toEqual([]);
    expect((await mallory.get(`/chat/history/${conversationId}`)).status).toBe(200);
  });
});

describe('authentication', () => {
  it.each([
    ['post', '/chat/send'],
    ['get', '/chat/history'],
    ['get', `/chat/history/${unknownId}`],
    ['delete', `/chat/history/${unknownId}`],
  ] as const)('%s %s returns 401 without a session', async (method, path) => {
    const res = await request(app)[method](path).send({ message: 'hi' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('default AI provider', () => {
  it('uses the deterministic mock provider when AI_PROVIDER=mock', async () => {
    app = createApp();
    const ada = await signUp('ada');

    const res = await ada.post('/chat/send').send({ message: 'Hello' });

    expect(res.status).toBe(201);
    expect(res.body.reply.content).toMatch(/mock reply.*You said: "Hello"/s);
  });
});

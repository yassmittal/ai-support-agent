import { describe, expect, it, vi } from 'vitest';
import { OpenRouterProvider, type OpenRouterOptions } from '../src/ai/openrouter.provider.js';
import { AIProviderError, type ChatMessage } from '../src/ai/types.js';

const messages: ChatMessage[] = [
  { role: 'system', content: 'You are helpful.' },
  { role: 'user', content: 'Hi' },
];

function completion(content: unknown) {
  return Response.json({ choices: [{ message: { role: 'assistant', content } }] });
}

function setup(responses: Array<Response | Error>, options: Partial<OpenRouterOptions> = {}) {
  const fetch = vi.fn<typeof globalThis.fetch>();
  for (const response of responses) {
    if (response instanceof Error) fetch.mockRejectedValueOnce(response);
    else fetch.mockResolvedValueOnce(response);
  }
  const provider = new OpenRouterProvider({
    apiKey: 'sk-test',
    model: 'test/model:free',
    timeoutMs: 5000,
    retryDelayMs: 0,
    fetch,
    ...options,
  });
  return { provider, fetch };
}

describe('OpenRouterProvider', () => {
  it('posts an OpenAI-compatible request and returns the trimmed reply', async () => {
    const { provider, fetch } = setup([completion('  Hello there!  ')], {
      appUrl: 'https://acme.example',
      appName: 'Acme Support',
    });

    await expect(provider.generateReply(messages)).resolves.toBe('Hello there!');

    expect(fetch).toHaveBeenCalledOnce();
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(init).toMatchObject({
      method: 'POST',
      headers: {
        Authorization: 'Bearer sk-test',
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://acme.example',
        'X-Title': 'Acme Support',
      },
      signal: expect.any(AbortSignal),
    });
    expect(JSON.parse(init!.body as string)).toEqual({
      model: 'test/model:free',
      messages,
      max_tokens: 1024,
      temperature: 0.3,
    });
  });

  it('omits the optional attribution headers when not configured', async () => {
    const { provider, fetch } = setup([completion('ok')]);

    await provider.generateReply(messages);

    const headers = fetch.mock.calls[0]![1]!.headers as Record<string, string>;
    expect(Object.keys(headers)).toEqual(['Authorization', 'Content-Type']);
  });

  it.each([
    ['a 429', new Response('rate limited', { status: 429 })],
    ['a 503', new Response('overloaded', { status: 503 })],
    ['a network error', new TypeError('fetch failed')],
  ])('retries once after %s and returns the second reply', async (_label, failure) => {
    const { provider, fetch } = setup([failure, completion('Second time lucky')]);

    await expect(provider.generateReply(messages)).resolves.toBe('Second time lucky');
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('gives up after the single retry', async () => {
    const { provider, fetch } = setup([
      new Response('down', { status: 500 }),
      new Response('still down', { status: 502 }),
    ]);

    await expect(provider.generateReply(messages)).rejects.toMatchObject({
      name: 'AIProviderError',
      status: 502,
      message: expect.stringContaining('still down'),
    });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it.each([400, 401, 402, 404])(
    'does not retry a %i (the request itself is wrong)',
    async (status) => {
      const { provider, fetch } = setup([new Response('nope', { status })]);

      await expect(provider.generateReply(messages)).rejects.toMatchObject({
        status,
        retryable: false,
      });
      expect(fetch).toHaveBeenCalledOnce();
    },
  );

  it('aborts after timeoutMs and does not retry', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason as Error));
        }),
    );
    const provider = new OpenRouterProvider({
      apiKey: 'sk-test',
      model: 'm',
      timeoutMs: 50,
      fetch,
    });

    const started = Date.now();
    const error = await provider.generateReply(messages).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(AIProviderError);
    expect(error).toMatchObject({
      retryable: false,
      message: 'OpenRouter did not respond within 50ms',
    });
    expect((error as Error).cause).toMatchObject({ name: 'TimeoutError' });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('does not let the retry delay outlive the deadline', async () => {
    const { provider, fetch } = setup([new Response('busy', { status: 503 })], {
      timeoutMs: 50,
      retryDelayMs: 10_000,
    });

    const started = Date.now();
    await expect(provider.generateReply(messages)).rejects.toMatchObject({
      message: 'OpenRouter did not respond within 50ms',
    });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(fetch).toHaveBeenCalledOnce();
  });

  it.each([
    ['a body that is not JSON', new Response('<html>oops</html>', { status: 200 })],
    ['no choices', Response.json({ choices: [] })],
    ['an error object instead of choices', Response.json({ error: { message: 'boom' } })],
    ['empty content', completion('   ')],
    ['null content', completion(null)],
  ])('rejects %s without retrying', async (_label, response) => {
    const { provider, fetch } = setup([response]);

    await expect(provider.generateReply(messages)).rejects.toMatchObject({
      name: 'AIProviderError',
      retryable: false,
    });
    expect(fetch).toHaveBeenCalledOnce();
  });
});

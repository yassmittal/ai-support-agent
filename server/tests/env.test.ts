import { describe, expect, it } from 'vitest';
import { envSchema } from '../src/config/env.js';

const base = {
  MONGO_URI: 'mongodb://localhost:27017/test',
  JWT_SECRET: 'x'.repeat(32),
};

describe('env schema: AI settings', () => {
  it('defaults to the mock provider, which needs no API key', () => {
    const result = envSchema.safeParse(base);

    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({
      AI_PROVIDER: 'mock',
      AI_HISTORY_LIMIT: 20,
      AI_TIMEOUT_MS: 30_000,
    });
  });

  it.each([
    ['missing', {}],
    ['blank', { OPENROUTER_API_KEY: '   ' }],
  ])('requires OPENROUTER_API_KEY when AI_PROVIDER=openrouter (key %s)', (_label, key) => {
    const result = envSchema.safeParse({ ...base, AI_PROVIDER: 'openrouter', ...key });

    expect(result.success).toBe(false);
    expect(result.error?.issues).toEqual([
      expect.objectContaining({
        path: ['OPENROUTER_API_KEY'],
        message: 'is required when AI_PROVIDER=openrouter',
      }),
    ]);
  });

  it('accepts openrouter with a key, treating blank optional values as unset', () => {
    const result = envSchema.safeParse({
      ...base,
      AI_PROVIDER: 'openrouter',
      OPENROUTER_API_KEY: 'sk-or-123',
      OPENROUTER_APP_URL: '',
    });

    expect(result.success).toBe(true);
    expect(result.data?.OPENROUTER_APP_URL).toBeUndefined();
  });
});

describe('env schema: HOST', () => {
  it.each([
    ['unset', {}, undefined],
    ['blank', { HOST: '  ' }, undefined],
    ['set', { HOST: '127.0.0.1' }, '127.0.0.1'],
  ])('is optional so the default bind still applies (%s)', (_label, host, expected) => {
    const result = envSchema.safeParse({ ...base, ...host });

    expect(result.success).toBe(true);
    expect(result.data?.HOST).toBe(expected);
  });
});

describe('env schema: ORIGIN_SECRET', () => {
  it.each([
    ['unset', {}, undefined],
    ['blank', { ORIGIN_SECRET: '  ' }, undefined],
    ['set', { ORIGIN_SECRET: 's'.repeat(32) }, 's'.repeat(32)],
  ])('is optional, so the check is off unless configured (%s)', (_label, extra, expected) => {
    const result = envSchema.safeParse({ ...base, ...extra });

    expect(result.success).toBe(true);
    expect(result.data?.ORIGIN_SECRET).toBe(expected);
  });

  it('rejects a short secret', () => {
    const result = envSchema.safeParse({ ...base, ORIGIN_SECRET: 'too-short' });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['ORIGIN_SECRET']);
  });
});

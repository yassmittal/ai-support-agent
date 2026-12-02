import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['./tests/setup.ts'],
    // Each test file gets its own in-memory MongoDB (see tests/setup.ts);
    // MONGO_URI here only satisfies config validation and is never used.
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      MONGO_URI: 'mongodb://127.0.0.1:27017/unused-in-tests',
      JWT_SECRET: 'test-secret-that-is-at-least-32-characters-long',
      BCRYPT_SALT_ROUNDS: '4',
      AI_PROVIDER: 'mock',
      AI_HISTORY_LIMIT: '6',
    },
    // The first run downloads a MongoDB binary for mongodb-memory-server.
    hookTimeout: 120_000,
  },
});

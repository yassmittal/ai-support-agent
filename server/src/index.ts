import { type Server, createServer } from 'node:http';
import { createAIProvider } from './ai/index.js';
import { createApp } from './app.js';
import { env, isProduction } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './db/connection.js';
import { logger } from './lib/logger.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}

function registerShutdownHandlers(server: Server): void {
  let shuttingDown = false;

  const shutdown = async (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Shutting down gracefully');

    setTimeout(() => {
      logger.error('Graceful shutdown timed out, forcing exit');
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS).unref();

    try {
      await closeServer(server);
      await disconnectDatabase();
      logger.info('Shutdown complete');
      process.exit(0);
    } catch (err) {
      logger.error({ err }, 'Error during shutdown');
      process.exit(1);
    }
  };

  process.on('SIGTERM', (signal) => void shutdown(signal));
  process.on('SIGINT', (signal) => void shutdown(signal));
}

process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'Unhandled promise rejection');
  process.exit(1);
});
process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Uncaught exception');
  process.exit(1);
});

async function main(): Promise<void> {
  await connectDatabase(env.MONGO_URI);

  if (env.AI_PROVIDER === 'mock') {
    logger[isProduction ? 'warn' : 'info']('AI provider: mock (canned replies, no API calls)');
  } else {
    logger.info({ model: env.OPENROUTER_MODEL }, 'AI provider: OpenRouter');
  }

  const server = createServer(createApp({ aiProvider: createAIProvider() }));
  server.listen({ port: env.PORT, host: env.HOST }, () => {
    logger.info({ address: server.address(), env: env.NODE_ENV }, 'Server listening');
  });
  server.on('error', (err) => {
    logger.fatal({ err }, 'HTTP server error');
    process.exit(1);
  });

  registerShutdownHandlers(server);
}

main().catch((err: unknown) => {
  logger.fatal({ err }, 'Failed to start server');
  process.exit(1);
});

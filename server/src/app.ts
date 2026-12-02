import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { type AIProvider, createAIProvider } from './ai/index.js';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { requestLogger } from './middleware/request-logger.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createChatRouter } from './routes/chat.routes.js';
import { healthRouter } from './routes/health.routes.js';

export interface AppDependencies {
  aiProvider?: AIProvider;
}

export function createApp({ aiProvider = createAIProvider() }: AppDependencies = {}) {
  const app = express();

  app.set('trust proxy', env.TRUST_PROXY);

  // Note: no CORS middleware on purpose. The browser only ever talks to the
  // frontend's origin, which proxies /api to this server (Vite in dev, nginx in
  // Docker, Vercel rewrites in prod), so every request is same-origin.
  app.use(helmet());
  app.use(requestLogger);
  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());

  app.use('/health', healthRouter);
  app.use('/auth', createAuthRouter());
  app.use('/chat', createChatRouter(aiProvider));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

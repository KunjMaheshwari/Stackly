import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import { apiRouter } from './routes/api.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false,
    })
  );

  app.use(
    cors({
      origin: config.nodeEnv === 'development' ? true : config.clientOrigin,
      credentials: true,
    })
  );

  app.use(express.json({ limit: '5mb' }));

  const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.use('/api', limiter, apiRouter);

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[DevSpace Server Error]', err);
    res.status(500).json({
      error: config.nodeEnv === 'production' ? 'Internal server error' : err.message,
    });
  });

  return app;
}

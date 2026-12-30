import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { apiRateLimiter } from './middleware/rateLimit.js';
import { openApiSpec } from './openapi/spec.js';
import { assistantRouter } from './routes/assistant.js';
import { auditRouter } from './routes/audit.js';
import { authRouter } from './routes/auth.js';
import { billingRouter } from './routes/billing.js';
import { eventsRouter } from './routes/events.js';
import { messagesRouter } from './routes/messages.js';
import { ordersRouter } from './routes/orders.js';
import { patientsRouter } from './routes/patients.js';
import { pharmacyRouter } from './routes/pharmacy.js';
import { staffRouter } from './routes/staff.js';
import { syncRouter } from './routes/sync.js';

export function createApp() {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', apiRateLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'caresync-ehr-api', timestamp: new Date().toISOString() });
  });

  app.get('/openapi.json', (_req, res) => {
    res.json(openApiSpec);
  });
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use('/api/auth', authRouter);
  app.use('/api/patients', patientsRouter);
  app.use('/api', pharmacyRouter);
  app.use('/api', ordersRouter);
  app.use('/api/billing', billingRouter);
  app.use('/api/staff', staffRouter);
  app.use('/api/messages', messagesRouter);
  app.use('/api/sync', syncRouter);
  app.use('/api/assistant', assistantRouter);
  app.use('/api/audit', auditRouter);
  app.use('/api/events', eventsRouter);

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[API Error]', err);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  return app;
}


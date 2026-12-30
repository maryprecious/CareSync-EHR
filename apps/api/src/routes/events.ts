import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { registerSseClient } from '../services/sse.js';

export const eventsRouter = Router();

eventsRouter.get('/stream', requireAuth, (req, res) => {
  const unregister = registerSseClient(res);
  req.on('close', unregister);
});


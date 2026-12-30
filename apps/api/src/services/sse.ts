import type { Response } from 'express';
import type { RealtimeEventPayload, RealtimeEventType } from '@caresync/shared';

const clients = new Set<Response>();

export function registerSseClient(res: Response): () => void {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  clients.add(res);

  const welcome: RealtimeEventPayload = {
    type: 'connected',
    message: 'Live clinical channel connected.',
    timestamp: new Date().toISOString(),
  };
  res.write(`event: connected\ndata: ${JSON.stringify(welcome)}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(': keep-alive\n\n');
    } catch {
      clearInterval(heartbeat);
      clients.delete(res);
    }
  }, 25_000);

  return () => {
    clearInterval(heartbeat);
    clients.delete(res);
  };
}

export function broadcastEvent(
  type: RealtimeEventType,
  message: string,
  meta?: { facilityId?: string; entityId?: string },
): void {
  const payload: RealtimeEventPayload = {
    type,
    message,
    facilityId: meta?.facilityId,
    entityId: meta?.entityId,
    timestamp: new Date().toISOString(),
  };
  const frame = `event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) {
    try {
      res.write(frame);
    } catch {
      clients.delete(res);
    }
  }
}


import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { RealtimeEventPayload } from '@caresync/shared';
import { getStoredToken, IS_DEMO_MODE } from './apiClient';
import { subscribeDemoEvents } from './demoEngine';

export function useRealtimeEvents(
  enabled: boolean,
  onNotify: (message: string, tone: 'info' | 'warning' | 'success') => void,
) {
  const qc = useQueryClient();

  useEffect(() => {
    if (!enabled) return;

    const handleEvent = (event: RealtimeEventPayload) => {
      if (event.type === 'connected') return;
      qc.invalidateQueries({ queryKey: ['pharmacy-queue'] });
      qc.invalidateQueries({ queryKey: ['sync-status'] });
      qc.invalidateQueries({ queryKey: ['sync-conflicts'] });
      qc.invalidateQueries({ queryKey: ['audit-logs'] });
      qc.invalidateQueries({ queryKey: ['patient'] });
      qc.invalidateQueries({ queryKey: ['patients'] });

      const tone = event.type === 'sync.conflict' ? 'warning' : event.type === 'sync.completed' ? 'success' : 'info';
      onNotify(event.message, tone);
    };

    if (IS_DEMO_MODE) {
      return subscribeDemoEvents(handleEvent);
    }

    const token = getStoredToken();
    if (!token) return;

    const source = new EventSource(`/api/events/stream?token=${encodeURIComponent(token)}`);
    const types: RealtimeEventPayload['type'][] = [
      'rx.created',
      'rx.updated',
      'encounter.signed',
      'vital.recorded',
      'sync.conflict',
      'sync.completed',
    ];

    const listeners = types.map((type) => {
      const fn = (e: MessageEvent) => {
        try {
          handleEvent(JSON.parse(e.data) as RealtimeEventPayload);
        } catch {
          // Ignore malformed event frames
        }
      };
      source.addEventListener(type, fn);
      return { type, fn };
    });

    return () => {
      for (const l of listeners) source.removeEventListener(l.type, l.fn);
      source.close();
    };
  }, [enabled, qc, onNotify]);
}


import crypto from 'node:crypto';
import type { AuthUser } from '@caresync/shared';
import { prisma } from '../db/client.js';

export async function recordAuditLog(params: {
  actor: Pick<AuthUser, 'id' | 'fullName' | 'role' | 'facilityId'>;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  facilityId?: string;
}): Promise<void> {
  await prisma.auditLog.create({
    data: {
      id: `aud-${crypto.randomUUID()}`,
      actorId: params.actor.id,
      actorName: params.actor.fullName,
      actorRole: params.actor.role,
      facilityId: params.facilityId ?? params.actor.facilityId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      summary: params.summary,
    },
  });
}


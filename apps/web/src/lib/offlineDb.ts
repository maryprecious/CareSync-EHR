import Dexie, { type Table } from 'dexie';
import type { PatientDetail, PrescriptionRecord, SyncMutation } from '@caresync/shared';

export interface QueuedMutationRecord extends SyncMutation {
  label: string;
  attempts: number;
  lastError: string | null;
}

export interface CachedPatientRecord {
  id: string;
  data: PatientDetail;
  cachedAt: string;
}

export interface CachedQueueRecord {
  id: string;
  data: PrescriptionRecord & { patientAllergies?: PatientDetail['allergies'] };
  cachedAt: string;
}

export interface DemoStoreRecord {
  key: string;
  payload: unknown;
}

class CareSyncOfflineDb extends Dexie {
  mutationQueue!: Table<QueuedMutationRecord, string>;
  cachedPatients!: Table<CachedPatientRecord, string>;
  cachedQueue!: Table<CachedQueueRecord, string>;
  demoStore!: Table<DemoStoreRecord, string>;

  constructor() {
    super('caresync_offline_db');
    this.version(1).stores({
      mutationQueue: 'clientMutationId, entityType, patientId, queuedAt',
      cachedPatients: 'id, cachedAt',
      cachedQueue: 'id, cachedAt',
      demoStore: 'key',
    });
  }
}

export const offlineDb = new CareSyncOfflineDb();

export async function enqueueOfflineMutation(
  mutation: Omit<QueuedMutationRecord, 'attempts' | 'lastError'>,
): Promise<QueuedMutationRecord> {
  const record: QueuedMutationRecord = {
    ...mutation,
    attempts: 0,
    lastError: null,
  };
  await offlineDb.mutationQueue.put(record);
  return record;
}

export async function listOfflineMutations(): Promise<QueuedMutationRecord[]> {
  return offlineDb.mutationQueue.orderBy('queuedAt').toArray();
}

export async function removeOfflineMutations(ids: string[]): Promise<void> {
  await offlineDb.mutationQueue.bulkDelete(ids);
}

export async function clearOfflineQueue(): Promise<void> {
  await offlineDb.mutationQueue.clear();
}


import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { AuthUser, PatientDetail, SyncConflictRecord } from '@caresync/shared';
import { enqueueOfflineMutation, listOfflineMutations, clearOfflineQueue } from '../lib/offlineDb';
import { SyncMonitorView } from '../features/sync/SyncMonitorView';
import { apiClient } from '../lib/apiClient';

const mockUser: AuthUser = {
  id: 'usr-nurse',
  email: 'h.lindqvist@caresync.demo',
  fullName: 'Hannah Lindqvist',
  title: 'Charge Nurse',
  role: 'NURSE',
  facilityId: 'fac-westside',
  facilityName: 'Westside Community Clinic',
};

const mockPatient: PatientDetail = {
  id: 'pat-mensah',
  mrn: 'MRN-048291',
  firstName: 'Ama',
  lastName: 'Mensah',
  sex: 'F',
  dob: '1972-04-11',
  age: 54,
  phone: '+233 24 555 0142',
  address: '18 Cantonments Road',
  emergencyContact: 'Kojo Mensah',
  bloodType: 'O+',
  primaryFacilityId: 'fac-central',
  primaryFacilityName: 'Central General Hospital',
  primaryDiagnosis: 'Type 2 diabetes',
  allergyCount: 0,
  severeAllergyCount: 0,
  severeAllergies: [],
  activeMedCount: 0,
  abnormalLabCount: 0,
  version: 3,
  updatedAt: '2026-12-28T12:00:00.000Z',
  problems: [],
  allergies: [],
  vitals: [],
  labs: [],
  encounters: [],
  prescriptions: [],
};

const mockConflict: SyncConflictRecord = {
  id: 'cnf-1',
  entityType: 'PATIENT',
  entityId: 'pat-mensah',
  entityLabel: 'Patient Demographics & Contact',
  patientName: 'Mensah, Ama',
  patientMrn: 'MRN-048291',
  facilityId: 'fac-westside',
  facilityName: 'Westside Community Clinic',
  localVersion: 2,
  serverVersion: 3,
  localPayload: { phone: '+233 24 555 9910', address: '18 Cantonments Road' },
  serverPayload: { phone: '+233 24 555 0142', address: '22 Independence Ave' },
  conflictingFields: ['phone', 'address'],
  status: 'OPEN',
  resolutionSummary: null,
  resolvedByName: null,
  resolvedAt: null,
  createdAt: '2026-12-28T12:00:00.000Z',
};

describe('Offline queue & Conflict Resolver', () => {
  it('persists queued offline mutations locally', async () => {
    await clearOfflineQueue();
    await enqueueOfflineMutation({
      clientMutationId: 'mut-unit-1',
      entityType: 'VITAL',
      entityId: 'vit-local-1',
      patientId: 'pat-mensah',
      action: 'CREATE',
      baseVersion: 0,
      payload: { systolicBp: 130, diastolicBp: 82 },
      facilityId: 'fac-westside',
      queuedAt: '2026-12-28T12:00:00.000Z',
      label: 'Record vitals (130/82 mmHg)',
    });

    const items = await listOfflineMutations();
    expect(items).toHaveLength(1);
    expect(items[0].clientMutationId).toBe('mut-unit-1');
  });

  it('commits field-level conflict resolution choices', async () => {
    const spy = vi.spyOn(apiClient, 'resolveConflict').mockResolvedValue({
      ...mockConflict,
      status: 'RESOLVED',
      resolutionSummary: 'Merged',
      resolvedByName: mockUser.fullName,
      resolvedAt: new Date().toISOString(),
    });

    const user = userEvent.setup();
    render(
      <SyncMonitorView
        status={undefined}
        conflicts={[mockConflict]}
        queuedMutations={[]}
        offlineSimulated={false}
        onToggleOffline={vi.fn()}
        user={mockUser}
        activePatient={mockPatient}
        onRefresh={vi.fn()}
        onNotify={vi.fn()}
      />,
    );

    await user.click(screen.getByText('+233 24 555 9910'));
    await user.click(screen.getByRole('button', { name: /Commit Merged Resolution/i }));

    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(
        'cnf-1',
        { phone: 'LOCAL', address: 'SERVER' },
        { user: mockUser, offlineSimulated: false },
      );
    });
  });
});


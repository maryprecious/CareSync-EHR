import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { AuthUser, PatientDetail } from '@caresync/shared';
import { EPrescribeDrawer } from '../features/drawers/EPrescribeDrawer';
import { apiClient } from '../lib/apiClient';

const mockUser: AuthUser = {
  id: 'usr-physician',
  email: 'dr.boateng@caresync.demo',
  fullName: 'Dr. Kwame Boateng',
  title: 'Internal Medicine',
  role: 'PHYSICIAN',
  facilityId: 'fac-central',
  facilityName: 'Central General Hospital',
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
  allergyCount: 1,
  severeAllergyCount: 1,
  severeAllergies: ['Penicillin'],
  activeMedCount: 0,
  abnormalLabCount: 0,
  version: 1,
  updatedAt: '2026-12-28T12:00:00.000Z',
  problems: [],
  allergies: [
    {
      id: 'alg-1',
      patientId: 'pat-mensah',
      substance: 'Penicillin',
      substanceClass: 'Beta-lactam',
      severity: 'SEVERE',
      reaction: 'Angioedema',
      recordedAt: '2026-06-01T00:00:00.000Z',
      facilityId: 'fac-central',
      version: 1,
      updatedAt: '2026-06-01T00:00:00.000Z',
    },
  ],
  vitals: [],
  labs: [],
  encounters: [],
  prescriptions: [],
};

describe('EPrescribeDrawer live safety checks', () => {
  it('displays severe cross-reactivity alert and requires override rationale', async () => {
    vi.spyOn(apiClient, 'safetyCheck').mockImplementation(async (_id, drugName) => {
      if (drugName === 'Amoxicillin') {
        return {
          alerts: [
            {
              id: 'a-1',
              severity: 'SEVERE',
              category: 'ALLERGY',
              title: 'Cross-reactivity alert: Penicillin allergy',
              interactingAgent: 'Penicillin (SEVERE)',
              mechanism: 'Beta-lactam cross-reactivity.',
              recommendation: 'Use Azithromycin.',
            },
          ],
          genericOpportunity: null,
        };
      }
      return { alerts: [], genericOpportunity: null };
    });

    const user = userEvent.setup();
    render(
      <EPrescribeDrawer
        open
        onClose={vi.fn()}
        patient={mockPatient}
        user={mockUser}
        offlineSimulated={false}
        onSaved={vi.fn()}
        onNotify={vi.fn()}
      />,
    );

    const select = screen.getByLabelText(/Medication \(Formulary\)/i);
    await user.selectOptions(select, 'RX-AMX-500');

    await waitFor(() => {
      expect(screen.getByText(/Cross-reactivity alert: Penicillin allergy/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/Clinical override rationale/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign & Send to Pharmacy/i })).toBeDisabled();
  });
});


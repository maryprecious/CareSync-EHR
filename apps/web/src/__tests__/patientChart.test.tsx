import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PatientDetail } from '@caresync/shared';
import { PatientChartHeader } from '../features/chart/PatientChartWorkspace';
import { CommandPalette } from '../components/Shell/CommandPalette';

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
  primaryDiagnosis: 'Type 2 diabetes & hypertension',
  allergyCount: 2,
  severeAllergyCount: 1,
  severeAllergies: ['Penicillin'],
  activeMedCount: 2,
  abnormalLabCount: 2,
  version: 3,
  updatedAt: '2026-12-28T12:00:00.000Z',
  problems: [
    { code: 'E11.9', label: 'Type 2 diabetes mellitus', onsetDate: '2019-06-12', status: 'ACTIVE' },
  ],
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

describe('PatientChartHeader & CommandPalette', () => {
  it('displays pinned demographics, monospace MRN, severe allergies, and toggles assistant', () => {
    const onToggleAssistant = vi.fn();
    render(
      <PatientChartHeader
        patient={mockPatient}
        assistantOpen={false}
        onOpenDrawer={vi.fn()}
        onToggleAssistant={onToggleAssistant}
      />,
    );

    expect(screen.getByText('Mensah, Ama')).toBeInTheDocument();
    expect(screen.getByText('MRN-048291')).toBeInTheDocument();
    expect(screen.getByText(/Penicillin · Severe/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Clinical Assistant/i }));
    expect(onToggleAssistant).toHaveBeenCalledTimes(1);
  });

  it('filters patients and actions in the Ctrl+K command palette', () => {
    const onSelectPatient = vi.fn();
    render(
      <CommandPalette
        open
        onClose={vi.fn()}
        patients={[mockPatient]}
        onSelectPatient={onSelectPatient}
        onNavigate={vi.fn()}
        onOpenDrawer={vi.fn()}
        onToggleTheme={vi.fn()}
        onToggleDensity={vi.fn()}
        onToggleOffline={vi.fn()}
        onToggleAssistant={vi.fn()}
        offlineSimulated={false}
        theme="light"
      />,
    );

    const input = screen.getByPlaceholderText(/Find patient by name or MRN/i);
    fireEvent.change(input, { target: { value: 'MRN-048291' } });
    fireEvent.click(screen.getByText('Mensah, Ama'));
    expect(onSelectPatient).toHaveBeenCalledWith('pat-mensah');
  });
});

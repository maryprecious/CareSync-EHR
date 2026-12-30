import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CreateVitalSchema, type AuthUser, type CreateVitalInput, type PatientDetail } from '@caresync/shared';
import { apiClient } from '../../lib/apiClient';
import { SlideOverDrawer } from './SlideOverDrawer';

export function RecordVitalsDrawer({
  open,
  onClose,
  patient,
  user,
  offlineSimulated,
  onSaved,
  onNotify,
}: {
  open: boolean;
  onClose: () => void;
  patient: PatientDetail;
  user: AuthUser;
  offlineSimulated: boolean;
  onSaved: () => void;
  onNotify: (msg: string, tone: 'success' | 'warning' | 'error' | 'info') => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const form = useForm<CreateVitalInput>({
    resolver: zodResolver(CreateVitalSchema),
    defaultValues: {
      systolicBp: 128,
      diastolicBp: 80,
      heartRate: 76,
      respiratoryRate: 16,
      temperatureC: 36.7,
      spo2: 98,
      weightKg: patient.vitals[0]?.weightKg ?? 72,
    },
  });

  async function onSubmit(values: CreateVitalInput) {
    setSubmitting(true);
    try {
      const result = await apiClient.addVital(patient.id, values, { user, offlineSimulated });
      onNotify(
        result.queued
          ? 'Offline mode active: vitals saved to local sync queue.'
          : 'Vital signs recorded to patient chart.',
        result.queued ? 'warning' : 'success',
      );
      onSaved();
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save vitals.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      title="Record Vital Signs"
      subtitle={`${patient.lastName}, ${patient.firstName} · ${patient.mrn}${offlineSimulated ? ' · Offline queue mode' : ''}`}
      footer={
        <>
          <button type="button" onClick={onClose} className="h-8 px-3 border border-line bg-surface text-xs text-ink-secondary">
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={form.handleSubmit(onSubmit)}
            className="h-8 px-4 bg-accent hover:bg-accent-hover text-white text-xs font-medium disabled:opacity-50"
          >
            {offlineSimulated ? 'Queue Offline' : 'Save Vitals'}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1">Systolic BP (mmHg)</label>
          <input type="number" {...form.register('systolicBp', { valueAsNumber: true })} className="w-full h-9 px-2.5 bg-surface border border-line-strong font-mono text-sm text-ink focus:outline-none focus:border-accent" />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1">Diastolic BP (mmHg)</label>
          <input type="number" {...form.register('diastolicBp', { valueAsNumber: true })} className="w-full h-9 px-2.5 bg-surface border border-line-strong font-mono text-sm text-ink focus:outline-none focus:border-accent" />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1">Heart Rate (bpm)</label>
          <input type="number" {...form.register('heartRate', { valueAsNumber: true })} className="w-full h-9 px-2.5 bg-surface border border-line-strong font-mono text-sm text-ink focus:outline-none focus:border-accent" />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1">Resp. Rate (/min)</label>
          <input type="number" {...form.register('respiratoryRate', { valueAsNumber: true })} className="w-full h-9 px-2.5 bg-surface border border-line-strong font-mono text-sm text-ink focus:outline-none focus:border-accent" />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1">Temperature (°C)</label>
          <input type="number" step="0.1" {...form.register('temperatureC', { valueAsNumber: true })} className="w-full h-9 px-2.5 bg-surface border border-line-strong font-mono text-sm text-ink focus:outline-none focus:border-accent" />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1">SpO2 (%)</label>
          <input type="number" {...form.register('spo2', { valueAsNumber: true })} className="w-full h-9 px-2.5 bg-surface border border-line-strong font-mono text-sm text-ink focus:outline-none focus:border-accent" />
        </div>
        <div className="col-span-2">
          <label className="block text-xs font-medium text-ink-secondary mb-1">Weight (kg)</label>
          <input type="number" step="0.1" {...form.register('weightKg', { valueAsNumber: true })} className="w-full h-9 px-2.5 bg-surface border border-line-strong font-mono text-sm text-ink focus:outline-none focus:border-accent" />
        </div>
      </div>
    </SlideOverDrawer>
  );
}


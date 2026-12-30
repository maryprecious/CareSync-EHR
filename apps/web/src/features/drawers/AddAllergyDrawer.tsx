import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CreateAllergySchema, type AuthUser, type CreateAllergyInput, type PatientDetail } from '@caresync/shared';
import { apiClient } from '../../lib/apiClient';
import { SlideOverDrawer } from './SlideOverDrawer';

export function AddAllergyDrawer({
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
  const form = useForm<CreateAllergyInput>({
    resolver: zodResolver(CreateAllergySchema),
    defaultValues: {
      substance: '',
      substanceClass: 'Antibiotic',
      severity: 'MODERATE',
      reaction: '',
    },
  });

  async function onSubmit(values: CreateAllergyInput) {
    setSubmitting(true);
    try {
      const result = await apiClient.addAllergy(patient.id, values, { user, offlineSimulated });
      onNotify(
        result.queued
          ? 'Allergy queued locally for sync.'
          : `Documented ${values.severity.toLowerCase()} allergy to ${values.substance}.`,
        result.queued ? 'warning' : 'success',
      );
      form.reset();
      onSaved();
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save allergy.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      title="Document Patient Allergy"
      subtitle={`${patient.lastName}, ${patient.firstName} · ${patient.mrn}`}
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
            Save Allergy
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1">Substance / Allergen</label>
          <input {...form.register('substance')} placeholder="e.g., Penicillin, Sulfa, Ibuprofen" className="w-full h-9 px-2.5 bg-surface border border-line-strong text-sm text-ink focus:outline-none focus:border-accent" />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1">Drug / Substance Class</label>
          <input {...form.register('substanceClass')} placeholder="e.g., Beta-lactam Antibiotic" className="w-full h-9 px-2.5 bg-surface border border-line-strong text-sm text-ink focus:outline-none focus:border-accent" />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1">Severity</label>
          <select {...form.register('severity')} className="w-full h-9 px-2.5 bg-surface border border-line-strong text-sm text-ink focus:outline-none focus:border-accent">
            <option value="MILD">Mild</option>
            <option value="MODERATE">Moderate</option>
            <option value="SEVERE">Severe</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1">Documented Reaction</label>
          <textarea rows={3} {...form.register('reaction')} placeholder="Describe clinical manifestation..." className="w-full p-2.5 bg-surface border border-line-strong text-sm text-ink focus:outline-none focus:border-accent" />
        </div>
      </div>
    </SlideOverDrawer>
  );
}


import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CreateEncounterSchema,
  ICD10_CATALOG,
  type AuthUser,
  type CreateEncounterInput,
  type PatientDetail,
  type SoapDraftResult,
} from '@caresync/shared';
import { apiClient } from '../../lib/apiClient';
import { SlideOverDrawer } from './SlideOverDrawer';

interface SoapEncounterDrawerProps {
  open: boolean;
  onClose: () => void;
  patient: PatientDetail;
  user: AuthUser;
  offlineSimulated: boolean;
  prefillDraft?: SoapDraftResult | null;
  onSaved: () => void;
  onNotify: (msg: string, tone: 'success' | 'warning' | 'error' | 'info') => void;
}

export function SoapEncounterDrawer({
  open,
  onClose,
  patient,
  user,
  offlineSimulated,
  prefillDraft,
  onSaved,
  onNotify,
}: SoapEncounterDrawerProps) {
  const [icdSearch, setIcdSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<CreateEncounterInput>({
    resolver: zodResolver(CreateEncounterSchema),
    defaultValues: {
      encounterType: 'FOLLOW_UP',
      chiefComplaint: '',
      subjective: '',
      objective: '',
      assessment: '',
      plan: '',
      icd10Codes: patient.problems[0] ? [patient.problems[0].code] : ['E11.9'],
      status: 'SIGNED',
      aiDraftUsed: false,
      clinicianAttested: false,
    },
  });

  useEffect(() => {
    if (!open) return;
    if (prefillDraft) {
      form.reset({
        encounterType: 'FOLLOW_UP',
        chiefComplaint: prefillDraft.chiefComplaint,
        subjective: prefillDraft.subjective,
        objective: prefillDraft.objective,
        assessment: prefillDraft.assessment,
        plan: prefillDraft.plan,
        icd10Codes: prefillDraft.suggestedIcd10Codes,
        status: 'SIGNED',
        aiDraftUsed: true,
        clinicianAttested: false,
      });
    } else {
      form.reset({
        encounterType: 'FOLLOW_UP',
        chiefComplaint: '',
        subjective: '',
        objective: '',
        assessment: '',
        plan: '',
        icd10Codes: patient.problems[0] ? [patient.problems[0].code] : ['E11.9'],
        status: 'SIGNED',
        aiDraftUsed: false,
        clinicianAttested: false,
      });
    }
  }, [open, prefillDraft, patient, form]);

  const selectedCodes = form.watch('icd10Codes');
  const aiDraftUsed = form.watch('aiDraftUsed');
  const clinicianAttested = form.watch('clinicianAttested');

  const filteredIcd = ICD10_CATALOG.filter((item) => {
    const q = icdSearch.trim().toLowerCase();
    if (!q) return true;
    return `${item.code} ${item.label} ${item.category}`.toLowerCase().includes(q);
  }).slice(0, 8);

  function toggleIcd(code: string) {
    const current = form.getValues('icd10Codes');
    if (current.includes(code)) {
      if (current.length > 1) form.setValue('icd10Codes', current.filter((c) => c !== code));
    } else {
      form.setValue('icd10Codes', [...current, code]);
    }
  }

  async function submitWithStatus(status: 'DRAFT' | 'SIGNED') {
    form.setValue('status', status);
    const valid = await form.trigger();
    if (!valid) return;
    const values = form.getValues();
    if (values.aiDraftUsed && status === 'SIGNED' && !values.clinicianAttested) {
      onNotify('Confirm clinician review attestation before signing an assistant-drafted note.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.addEncounter(patient.id, { ...values, status }, { user, offlineSimulated });
      onNotify(
        status === 'SIGNED' ? 'SOAP encounter signed and added to chart.' : 'SOAP encounter saved as draft.',
        'success',
      );
      onSaved();
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save encounter.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      title="New SOAP Encounter"
      subtitle={`${patient.lastName}, ${patient.firstName} · ${patient.mrn}`}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 border border-line bg-surface text-xs text-ink-secondary hover:text-ink"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => submitWithStatus('DRAFT')}
            className="h-8 px-3 border border-line-strong bg-surface text-xs font-medium text-ink hover:bg-subtle disabled:opacity-50"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={submitting || (aiDraftUsed && !clinicianAttested)}
            onClick={() => submitWithStatus('SIGNED')}
            className="h-8 px-4 bg-accent hover:bg-accent-hover text-white text-xs font-medium disabled:opacity-50"
          >
            Sign & Lock Note
          </button>
        </>
      }
    >
      <form className="space-y-4">
        {aiDraftUsed && (
          <div className="bg-warning-bg border border-line p-3 text-xs text-warning space-y-2">
            <div className="font-medium">Assistant-drafted encounter — clinician review required</div>
            <p className="text-ink-secondary">
              Verify every clinical detail, vital sign, medication, and diagnosis code before signing into the permanent chart.
            </p>
            <label className="flex items-start gap-2 text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={clinicianAttested}
                onChange={(e) => form.setValue('clinicianAttested', e.target.checked)}
                className="mt-0.5 accent-[var(--accent)]"
              />
              <span>I have reviewed, verified, and take clinical responsibility for this note.</span>
            </label>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <label className="block text-xs font-medium text-ink-secondary mb-1">Chief complaint</label>
            <input
              {...form.register('chiefComplaint')}
              placeholder="e.g., Diabetes and BP follow-up"
              className="w-full h-8 px-2.5 bg-surface border border-line-strong text-ink text-[13px] focus:outline-none focus:border-accent"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Visit type</label>
            <select
              {...form.register('encounterType')}
              className="w-full h-8 px-2 bg-surface border border-line-strong text-ink text-xs focus:outline-none focus:border-accent"
            >
              <option value="FOLLOW_UP">Follow-up</option>
              <option value="OUTPATIENT">Outpatient</option>
              <option value="URGENT">Urgent</option>
              <option value="DISCHARGE">Discharge</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1">Subjective</label>
          <textarea
            rows={3}
            {...form.register('subjective')}
            className="w-full p-2.5 bg-surface border border-line-strong text-ink text-[13px] focus:outline-none focus:border-accent"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1">Objective</label>
          <textarea
            rows={3}
            {...form.register('objective')}
            className="w-full p-2.5 bg-surface border border-line-strong text-ink text-[13px] focus:outline-none focus:border-accent"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1">Assessment</label>
          <textarea
            rows={2}
            {...form.register('assessment')}
            className="w-full p-2.5 bg-surface border border-line-strong text-ink text-[13px] focus:outline-none focus:border-accent"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1">Plan</label>
          <textarea
            rows={3}
            {...form.register('plan')}
            className="w-full p-2.5 bg-surface border border-line-strong text-ink text-[13px] focus:outline-none focus:border-accent"
          />
        </div>

        <div className="pt-2 border-t border-line">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-medium text-ink-secondary">ICD-10 diagnosis codes</label>
            <span className="font-mono text-[11px] text-ink-muted">{selectedCodes.join(', ')}</span>
          </div>
          <input
            value={icdSearch}
            onChange={(e) => setIcdSearch(e.target.value)}
            placeholder="Search ICD-10 code or condition..."
            className="w-full h-8 px-2.5 mb-2 bg-surface border border-line text-ink text-xs focus:outline-none focus:border-accent"
          />
          <div className="border border-line divide-y divide-line max-h-40 overflow-y-auto">
            {filteredIcd.map((entry) => {
              const checked = selectedCodes.includes(entry.code);
              return (
                <button
                  key={entry.code}
                  type="button"
                  onClick={() => toggleIcd(entry.code)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 text-left text-xs ${
                    checked ? 'bg-accent-tint text-accent font-medium' : 'bg-surface hover:bg-subtle text-ink'
                  }`}
                >
                  <span className="truncate">{entry.label}</span>
                  <span className="font-mono ml-2 shrink-0">{entry.code}</span>
                </button>
              );
            })}
          </div>
        </div>
      </form>
    </SlideOverDrawer>
  );
}


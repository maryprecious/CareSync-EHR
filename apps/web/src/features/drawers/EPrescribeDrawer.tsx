import { useEffect, useState } from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  FORMULARY_DRUGS,
  type AuthUser,
  type PatientDetail,
  type SafetyAlert,
} from '@caresync/shared';
import { apiClient } from '../../lib/apiClient';
import { SlideOverDrawer } from './SlideOverDrawer';

interface EPrescribeDrawerProps {
  open: boolean;
  onClose: () => void;
  patient: PatientDetail;
  user: AuthUser;
  offlineSimulated: boolean;
  onSaved: () => void;
  onNotify: (msg: string, tone: 'success' | 'warning' | 'error' | 'info') => void;
}

export function EPrescribeDrawer({
  open,
  onClose,
  patient,
  user,
  offlineSimulated,
  onSaved,
  onNotify,
}: EPrescribeDrawerProps) {
  const [selectedCode, setSelectedCode] = useState(FORMULARY_DRUGS[0].code);
  const [dosage, setDosage] = useState(FORMULARY_DRUGS[0].defaultDose);
  const [route, setRoute] = useState(FORMULARY_DRUGS[0].route);
  const [frequency, setFrequency] = useState(FORMULARY_DRUGS[0].defaultFrequency);
  const [durationDays, setDurationDays] = useState(FORMULARY_DRUGS[0].defaultDurationDays);
  const [quantity, setQuantity] = useState(FORMULARY_DRUGS[0].defaultQuantity);
  const [refills, setRefills] = useState(1);
  const [instructions, setInstructions] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [alerts, setAlerts] = useState<SafetyAlert[]>([]);
  const [genericOpp, setGenericOpp] = useState<{ genericAlternative: string; estimatedSavingsPct: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedDrug = FORMULARY_DRUGS.find((d) => d.code === selectedCode) ?? FORMULARY_DRUGS[0];

  useEffect(() => {
    if (!open) return;
    setDosage(selectedDrug.defaultDose);
    setRoute(selectedDrug.route);
    setFrequency(selectedDrug.defaultFrequency);
    setDurationDays(selectedDrug.defaultDurationDays);
    setQuantity(selectedDrug.defaultQuantity);
    setInstructions(selectedDrug.counsellingPoints[0] ?? '');
    setOverrideReason('');

    apiClient
      .safetyCheck(patient.id, selectedDrug.name)
      .then((res) => {
        setAlerts(res.alerts);
        setGenericOpp(res.genericOpportunity);
      })
      .catch(() => {
        setAlerts([]);
        setGenericOpp(null);
      });
  }, [open, selectedDrug, patient.id]);

  const hasSevere = alerts.some((a) => a.severity === 'SEVERE');
  const overrideRequired = hasSevere && overrideReason.trim().length < 8;

  async function handleSubmit() {
    if (overrideRequired) {
      onNotify('Enter a clinical override rationale before signing this flagged order.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.createPrescription(
        {
          patientId: patient.id,
          drugCode: selectedDrug.code,
          drugName: selectedDrug.name,
          genericName: selectedDrug.genericName,
          dosage,
          route,
          frequency,
          durationDays: Number(durationDays),
          quantity: Number(quantity),
          refills: Number(refills),
          instructions,
          overrideReason: overrideReason.trim() || undefined,
          targetFacilityId: 'fac-harbor',
        },
        { user, offlineSimulated },
      );
      onNotify(
        alerts.length > 0
          ? `Order for ${selectedDrug.name} routed to Pharmacy Queue with safety flags.`
          : `E-prescription for ${selectedDrug.name} sent to Pharmacy Queue.`,
        alerts.length > 0 ? 'warning' : 'success',
      );
      onSaved();
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to submit prescription.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      title="E-Prescribe Medication"
      subtitle={`${patient.lastName}, ${patient.firstName} · ${patient.mrn} · Allergies: ${patient.allergies.map((a) => a.substance).join(', ') || 'None'}`}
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
            disabled={submitting || overrideRequired}
            onClick={handleSubmit}
            className="h-8 px-4 bg-accent hover:bg-accent-hover text-white text-xs font-medium disabled:opacity-50"
          >
            {submitting ? 'Sending...' : 'Sign & Send to Pharmacy'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label htmlFor="formulary-select" className="block text-xs font-medium text-ink-secondary mb-1">
            Medication (Formulary)
          </label>
          <select
            id="formulary-select"
            value={selectedCode}
            onChange={(e) => setSelectedCode(e.target.value)}
            className="w-full h-9 px-2.5 bg-surface border border-line-strong text-ink text-[13px] focus:outline-none focus:border-accent"
          >
            {FORMULARY_DRUGS.map((d) => (
              <option key={d.code} value={d.code} className="bg-surface text-ink">
                {d.name} ({d.drugClass}) — {d.defaultDose} {d.route}
              </option>
            ))}
          </select>
        </div>

        {/* Live Safety Check Panel */}
        <div aria-live="polite">
          {alerts.length > 0 ? (
            <div className="border border-line divide-y divide-line">
              {alerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`p-3 text-xs space-y-1 ${
                    alert.severity === 'SEVERE' ? 'bg-critical-bg' : 'bg-warning-bg'
                  }`}
                >
                  <div
                    className={`flex items-center gap-1.5 font-semibold ${
                      alert.severity === 'SEVERE' ? 'text-critical' : 'text-warning'
                    }`}
                  >
                    {alert.severity === 'SEVERE' ? (
                      <AlertOctagon className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{alert.title}</span>
                  </div>
                  <p className="text-ink">{alert.mechanism}</p>
                  <p className="text-ink-secondary">
                    <span className="font-medium text-ink">Guidance:</span> {alert.recommendation}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-normal-bg border border-line px-3 py-2 text-xs text-normal">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>No allergy cross-reactivity or drug–drug interactions detected.</span>
            </div>
          )}
        </div>

        {genericOpp && (
          <div className="bg-accent-tint border border-line px-3 py-2 text-xs text-accent">
            Generic substitution available at pharmacy: <span className="font-medium">{genericOpp.genericAlternative}</span> (est. {genericOpp.estimatedSavingsPct}% lower cost).
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Dosage</label>
            <input
              value={dosage}
              onChange={(e) => setDosage(e.target.value)}
              className="w-full h-8 px-2.5 bg-surface border border-line-strong font-mono text-xs text-ink focus:outline-none focus:border-accent"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Route</label>
            <input
              value={route}
              onChange={(e) => setRoute(e.target.value)}
              className="w-full h-8 px-2.5 bg-surface border border-line-strong font-mono text-xs text-ink focus:outline-none focus:border-accent"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Frequency</label>
            <input
              value={frequency}
              onChange={(e) => setFrequency(e.target.value)}
              className="w-full h-8 px-2.5 bg-surface border border-line-strong font-mono text-xs text-ink focus:outline-none focus:border-accent"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Duration (days)</label>
            <input
              type="number"
              min={1}
              value={durationDays}
              onChange={(e) => setDurationDays(Number(e.target.value))}
              className="w-full h-8 px-2.5 bg-surface border border-line-strong font-mono text-xs text-ink focus:outline-none focus:border-accent"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Quantity</label>
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="w-full h-8 px-2.5 bg-surface border border-line-strong font-mono text-xs text-ink focus:outline-none focus:border-accent"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Refills</label>
            <input
              type="number"
              min={0}
              max={12}
              value={refills}
              onChange={(e) => setRefills(Number(e.target.value))}
              className="w-full h-8 px-2.5 bg-surface border border-line-strong font-mono text-xs text-ink focus:outline-none focus:border-accent"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1">Patient instructions</label>
          <textarea
            rows={2}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            className="w-full p-2.5 bg-surface border border-line-strong text-ink text-[13px] focus:outline-none focus:border-accent"
          />
        </div>

        {hasSevere && (
          <div>
            <label className="block text-xs font-medium text-critical mb-1">
              Clinical override rationale (required for severe alert)
            </label>
            <textarea
              rows={2}
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder="Document clinical benefit, dose adjustment, and monitoring plan..."
              className="w-full p-2.5 bg-critical-bg border border-line-strong text-ink text-xs focus:outline-none focus:border-critical"
            />
          </div>
        )}
      </div>
    </SlideOverDrawer>
  );
}


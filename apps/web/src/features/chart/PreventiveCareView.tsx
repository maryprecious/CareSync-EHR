import { useState } from 'react';
import { ShieldCheck, Plus, CheckCircle2, AlertTriangle, Clock } from 'lucide-react';
import type { ImmunizationStatus, PatientDetail } from '@caresync/shared';
import { apiClient } from '../../lib/apiClient';

interface PreventiveCareViewProps {
  patient: PatientDetail;
  canRecord: boolean;
  onRefresh?: () => void;
  onNotify?: (msg: string, tone: 'success' | 'warning' | 'error' | 'info') => void;
}

export function PreventiveCareView({
  patient,
  canRecord,
  onRefresh,
  onNotify,
}: PreventiveCareViewProps) {
  const immunizations = patient.immunizations ?? [];
  const [adding, setAdding] = useState(false);
  const [vaccineName, setVaccineName] = useState('Tdap Booster');
  const [cvxCode, setCvxCode] = useState('115');
  const [doseLabel, setDoseLabel] = useState('0.5 mL IM');
  const [status, setStatus] = useState<ImmunizationStatus>('ADMINISTERED');
  const [lotNumber, setLotNumber] = useState('');
  const [busy, setBusy] = useState(false);

  const hasDiabetes = patient.problems.some((p) => p.code.startsWith('E11'));
  const hasHypertension = patient.problems.some((p) => p.code.startsWith('I10'));

  const screenings = [
    ...(hasDiabetes
      ? [
          { title: 'Retinal eye examination', cadence: 'Annual', status: 'Due soon' },
          { title: 'Urine microalbumin screening', cadence: 'Annual', status: 'Up to date' },
        ]
      : []),
    ...(hasHypertension
      ? [{ title: 'Home blood pressure log review', cadence: 'Every 3 months', status: 'Due soon' }]
      : []),
    { title: 'Annual lipid & metabolic panel', cadence: 'Annual', status: patient.labs.some((l) => l.flag !== 'N') ? 'Review needed' : 'Up to date' },
    {
      title: 'Seasonal respiratory vaccine check',
      cadence: 'Annual',
      status: immunizations.some((i) => i.status === 'OVERDUE') ? 'Overdue' : 'Up to date',
    },
  ];

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiClient.addImmunization(patient.id, {
        vaccineName,
        cvxCode,
        doseLabel,
        status,
        lotNumber: lotNumber || undefined,
      });
      setAdding(false);
      setLotNumber('');
      onNotify?.('Immunization record saved.', 'success');
      onRefresh?.();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to save vaccine.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="p-4 lg:p-5 space-y-4 max-w-[1440px]">
      <section className="panel-card">
        <div className="card-header-dark px-5 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#86EFAC]" />
            <h2 className="text-xs font-semibold text-white">
              Immunizations <span className="font-mono font-normal text-white/70 ml-1">{immunizations.length}</span>
            </h2>
          </div>
          {canRecord && (
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="inline-flex items-center gap-1 h-7 px-3 rounded-full bg-accent hover:bg-accent-hover text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              Record vaccine
            </button>
          )}
        </div>

        {adding && (
          <form onSubmit={handleSave} className="p-4 bg-[var(--card-warm)] border-b border-[var(--card-warm-border)] grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">Vaccine name</label>
              <input required value={vaccineName} onChange={(e) => setVaccineName(e.target.value)} className="w-full h-9 px-3 rounded-lg bg-surface border border-line text-xs text-ink" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">CVX / Dose</label>
              <div className="flex gap-1.5">
                <input required value={cvxCode} onChange={(e) => setCvxCode(e.target.value)} className="w-16 h-9 px-2 rounded-lg bg-surface border border-line font-mono text-xs text-ink" />
                <input required value={doseLabel} onChange={(e) => setDoseLabel(e.target.value)} className="flex-1 min-w-0 h-9 px-2 rounded-lg bg-surface border border-line text-xs text-ink" />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-ink-secondary mb-1">Status / Lot</label>
              <div className="flex gap-1.5">
                <select value={status} onChange={(e) => setStatus(e.target.value as ImmunizationStatus)} className="flex-1 h-9 px-2 rounded-lg bg-surface border border-line text-xs text-ink">
                  <option value="ADMINISTERED">Given</option>
                  <option value="DUE">Due</option>
                  <option value="OVERDUE">Overdue</option>
                </select>
                <input placeholder="Lot #" value={lotNumber} onChange={(e) => setLotNumber(e.target.value)} className="w-20 h-9 px-2 rounded-lg bg-surface border border-line font-mono text-xs text-ink" />
              </div>
            </div>
            <button type="submit" disabled={busy} className="h-9 px-4 rounded-full bg-accent text-white text-xs font-semibold">
              Save
            </button>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="table-head-band border-b border-line">
                <th className="table-header-cell px-5 py-2.5">Vaccine</th>
                <th className="table-header-cell px-3 py-2.5">CVX</th>
                <th className="table-header-cell px-3 py-2.5">Dose</th>
                <th className="table-header-cell px-3 py-2.5">Status</th>
                <th className="table-header-cell px-3 py-2.5">Date / Due</th>
                <th className="table-header-cell px-5 py-2.5 text-right">Lot #</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {immunizations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-ink-muted">
                    No immunizations recorded.
                  </td>
                </tr>
              ) : (
                immunizations.map((imm) => (
                  <tr key={imm.id} className="clinical-row even:bg-subtle/45 hover:bg-subtle">
                    <td className="px-5 py-2.5 font-medium text-ink">{imm.vaccineName}</td>
                    <td className="px-3 py-2.5 font-mono text-xs text-ink-secondary">{imm.cvxCode}</td>
                    <td className="px-3 py-2.5 font-mono text-xs text-ink">{imm.doseLabel}</td>
                    <td className="px-3 py-2.5">
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        imm.status === 'ADMINISTERED'
                          ? 'bg-normal-bg text-normal'
                          : imm.status === 'OVERDUE'
                            ? 'bg-critical-bg text-critical'
                            : 'bg-warning-bg text-warning'
                      }`}>
                        {imm.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs text-ink-secondary">
                      {imm.administeredDate ?? imm.dueDate ?? '—'}
                    </td>
                    <td className="px-5 py-2.5 font-mono text-xs text-ink-muted text-right">
                      {imm.lotNumber ?? '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel-card-stone p-5 space-y-3">
        <h2 className="text-[15px] font-semibold text-ink">Preventive Screening Reminders</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {screenings.map((s) => {
            const isOverdue = s.status === 'Overdue' || s.status === 'Review needed';
            const isDue = s.status === 'Due soon';
            return (
              <div key={s.title} className="rounded-2xl bg-surface border border-line p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[13px] font-semibold text-ink leading-snug">{s.title}</span>
                  {isOverdue ? (
                    <AlertTriangle className="w-4 h-4 text-critical shrink-0" />
                  ) : isDue ? (
                    <Clock className="w-4 h-4 text-warning shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-normal shrink-0" />
                  )}
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-ink-muted">{s.cadence}</span>
                  <span className={`font-semibold ${isOverdue ? 'text-critical' : isDue ? 'text-warning' : 'text-normal'}`}>
                    {s.status}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}


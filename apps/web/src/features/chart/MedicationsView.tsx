import { Plus, AlertTriangle } from 'lucide-react';
import type { PatientDetail } from '@caresync/shared';
import { formatShortDate, statusLabel } from '../../lib/format';

export function MedicationsView({
  patient,
  onEPrescribe,
}: {
  patient: PatientDetail;
  onEPrescribe: () => void;
}) {
  return (
    <div className="p-4 lg:p-5 max-w-[1440px]">
      <section className="panel-card">
        <div className="card-header-dark px-5 py-3 flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-white">
            Medications <span className="font-mono font-normal text-white/70 ml-1">{patient.prescriptions.length}</span>
          </h2>
          <button
            type="button"
            onClick={onEPrescribe}
            className="inline-flex items-center gap-1 h-7 px-3 rounded-full bg-accent hover:bg-accent-hover text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            E-Prescribe
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="table-head-band border-b border-line">
                <th className="table-header-cell px-4 py-2">Rx #</th>
                <th className="table-header-cell px-3 py-2">Medication</th>
                <th className="table-header-cell px-3 py-2">Sig</th>
                <th className="table-header-cell px-3 py-2">Qty / Ref</th>
                <th className="table-header-cell px-3 py-2">Status</th>
                <th className="table-header-cell px-3 py-2">Safety</th>
                <th className="table-header-cell px-4 py-2 text-right">Ordered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {patient.prescriptions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-ink-muted">
                    No active prescriptions.
                  </td>
                </tr>
              ) : (
                patient.prescriptions.map((rx) => {
                  const badgeTone =
                    rx.status === 'FLAGGED_INTERACTION'
                      ? 'text-critical bg-critical-bg'
                      : rx.status === 'DISPENSED'
                        ? 'text-normal bg-normal-bg'
                        : rx.status === 'VERIFIED'
                          ? 'text-accent bg-accent-tint'
                          : 'text-warning bg-warning-bg';
                  return (
                    <tr key={rx.id} className="clinical-row even:bg-subtle/45 hover:bg-subtle">
                      <td className="px-4 py-2 font-mono text-xs text-ink-muted whitespace-nowrap">
                        {rx.rxNumber}
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-ink">{rx.substitutedDrug ?? rx.drugName}</div>
                        <div className="text-[11px] text-ink-muted">
                          {rx.substitutedDrug ? `Sub for ${rx.drugName}` : rx.instructions || rx.genericName}
                        </div>
                      </td>
                      <td className="px-3 py-2 font-mono text-xs text-ink whitespace-nowrap">
                        {rx.dosage} {rx.route} {rx.frequency} × {rx.durationDays}d
                      </td>
                      <td className="px-3 py-2 font-mono text-xs text-ink-secondary whitespace-nowrap">
                        {rx.quantity} / {rx.refills}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span className={`text-[11px] font-medium rounded-md px-2 py-0.5 ${badgeTone}`}>
                          {statusLabel(rx.status)}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        {rx.alerts.length > 0 ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-critical font-medium">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {rx.alerts.length}
                          </span>
                        ) : (
                          <span className="text-[11px] text-normal">Clear</span>
                        )}
                      </td>
                      <td className="px-4 py-2 font-mono text-xs text-ink-muted text-right whitespace-nowrap">
                        {formatShortDate(rx.createdAt)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

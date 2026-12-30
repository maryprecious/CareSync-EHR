import { Plus } from 'lucide-react';
import type { PatientDetail } from '@caresync/shared';
import { formatShortDate } from '../../lib/format';

export function AllergiesView({
  patient,
  onAddAllergy,
}: {
  patient: PatientDetail;
  onAddAllergy: () => void;
}) {
  return (
    <div className="p-4 lg:p-5 space-y-4 max-w-[1440px]">
      <section className="panel-card">
        <div className="card-header-dark px-5 py-3 flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-white">
            Allergies <span className="font-mono font-normal text-white/70 ml-1">{patient.allergies.length}</span>
          </h2>
          <button
            type="button"
            onClick={onAddAllergy}
            className="inline-flex items-center gap-1 h-7 px-3 rounded-full bg-accent hover:bg-accent-hover text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="table-head-band border-b border-line">
                <th className="table-header-cell px-4 py-2">Substance</th>
                <th className="table-header-cell px-3 py-2">Class</th>
                <th className="table-header-cell px-3 py-2">Severity</th>
                <th className="table-header-cell px-3 py-2">Reaction</th>
                <th className="table-header-cell px-4 py-2 text-right">Recorded</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {patient.allergies.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-xs text-ink-muted text-center">
                    No known allergies.
                  </td>
                </tr>
              ) : (
                patient.allergies.map((a) => (
                  <tr key={a.id} className="clinical-row even:bg-subtle/45 hover:bg-subtle">
                    <td className="px-4 py-2 font-medium text-ink">{a.substance}</td>
                    <td className="px-3 py-2 text-xs text-ink-secondary">{a.substanceClass}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`text-[11px] font-medium rounded-md px-2 py-0.5 ${a.severity === 'SEVERE'
                            ? 'text-critical bg-critical-bg'
                            : 'text-warning bg-warning-bg'
                          }`}
                      >
                        {a.severity}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-ink">{a.reaction}</td>
                    <td className="px-4 py-2 font-mono text-xs text-ink-muted text-right">
                      {formatShortDate(a.recordedAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel-card">
        <div className="card-header-dark px-5 py-3">
          <h2 className="text-xs font-semibold text-white">
            Active Problems <span className="font-mono font-normal text-white/70 ml-1">{patient.problems.length}</span>
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="table-head-band border-b border-line">
                <th className="table-header-cell px-4 py-2">ICD-10</th>
                <th className="table-header-cell px-3 py-2">Diagnosis</th>
                <th className="table-header-cell px-3 py-2">Onset</th>
                <th className="table-header-cell px-4 py-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {patient.problems.map((prob) => (
                <tr key={prob.code} className="clinical-row even:bg-subtle/45 hover:bg-subtle">
                  <td className="px-4 py-2 font-mono text-xs text-ink">{prob.code}</td>
                  <td className="px-3 py-2 font-medium text-ink">{prob.label}</td>
                  <td className="px-3 py-2 font-mono text-xs text-ink-muted">{prob.onsetDate}</td>
                  <td className="px-4 py-2 text-right">
                    <span className="text-[11px] font-medium rounded-md px-2 py-0.5 bg-accent-tint text-accent">
                      {prob.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

import { Plus } from 'lucide-react';
import type { PatientDetail } from '@caresync/shared';
import { formatClinicalTimestamp } from '../../lib/format';

export function SoapEncountersView({
  patient,
  onNewEncounter,
}: {
  patient: PatientDetail;
  onNewEncounter: () => void;
}) {
  return (
    <div className="p-4 lg:p-5 space-y-4 max-w-[1440px]">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-ink">
          SOAP Notes <span className="font-mono font-normal text-ink-muted ml-1">{patient.encounters.length}</span>
        </h2>
        <button
          type="button"
          onClick={onNewEncounter}
          className="inline-flex items-center gap-1 h-8 px-3 rounded-md bg-accent hover:bg-accent-hover text-white text-xs font-medium"
        >
          <Plus className="w-3.5 h-3.5" />
          New Note
        </button>
      </div>

      {patient.encounters.length === 0 ? (
        <div className="panel-card px-4 py-10 text-center text-xs text-ink-muted">
          No notes recorded.
        </div>
      ) : (
        <div className="space-y-3">
          {patient.encounters.map((enc) => (
            <article key={enc.id} className="panel-card">
              <div className="card-header-dark px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[13px] font-semibold text-white">{enc.chiefComplaint}</h3>
                  <span
                    className={`text-[11px] font-semibold rounded-full px-2 py-0.5 ${
                      enc.status === 'SIGNED'
                        ? 'bg-[#17352F] text-[#86EFAC]'
                        : 'bg-[#5A3218] text-[#FDE68A]'
                    }`}
                  >
                    {enc.status === 'SIGNED' ? 'Signed' : 'Draft'}
                  </span>
                  {enc.icd10Codes.map((code) => (
                    <span
                      key={code}
                      className="font-mono text-[11px] bg-white/15 border border-white/20 rounded-full px-2 py-0.5 text-white"
                    >
                      {code}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-xs text-white/80">
                  <span className="font-medium text-white">{enc.authorName}</span>
                  <span className="font-mono text-[11px] text-white/70">
                    {formatClinicalTimestamp(enc.signedAt ?? enc.updatedAt)}
                  </span>
                </div>
              </div>

              <div className="p-4 grid md:grid-cols-2 gap-3 text-[13px]">
                <div className="bg-subtle border border-line rounded-xl p-3.5">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted mb-1">Subjective</div>
                  <p className="text-ink leading-relaxed">{enc.subjective}</p>
                </div>
                <div className="bg-subtle border border-line rounded-xl p-3.5">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted mb-1">Objective</div>
                  <p className="text-ink leading-relaxed">{enc.objective}</p>
                </div>
                <div className="bg-subtle border border-line rounded-xl p-3.5">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted mb-1">Assessment</div>
                  <p className="text-ink leading-relaxed">{enc.assessment}</p>
                </div>
                <div className="bg-subtle border border-line rounded-xl p-3.5">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted mb-1">Plan</div>
                  <p className="text-ink leading-relaxed whitespace-pre-line">{enc.plan}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

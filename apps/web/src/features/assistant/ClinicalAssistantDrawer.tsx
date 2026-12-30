import { useEffect, useState } from 'react';
import { X, AlertOctagon, CheckCircle2, FileText } from 'lucide-react';
import {
  FORMULARY_DRUGS,
  type AssistantTab,
  type ChartBrief,
  type PatientDetail,
  type PatientFollowUp,
  type PharmacologyReport,
  type SafetyAlert,
  type SoapDraftResult,
} from '@caresync/shared';
import { apiClient } from '../../lib/apiClient';

interface ClinicalAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  patient: PatientDetail;
  canDraftSoap?: boolean;
  allowedTabs?: AssistantTab[];
  onOpenSoapWithDraft: (draft: SoapDraftResult) => void;
}

const TAB_LABELS: Record<AssistantTab, string> = {
  brief: 'Brief',
  soap: 'SOAP',
  pharmacology: 'Drugs',
  followup: 'Follow-Up',
};

export function ClinicalAssistantDrawer({
  open,
  onClose,
  patient,
  canDraftSoap = true,
  allowedTabs,
  onOpenSoapWithDraft,
}: ClinicalAssistantDrawerProps) {
  const tabs: AssistantTab[] =
    allowedTabs && allowedTabs.length > 0
      ? allowedTabs
      : canDraftSoap
        ? ['brief', 'soap', 'pharmacology', 'followup']
        : ['brief', 'pharmacology', 'followup'];

  const [tab, setTab] = useState<AssistantTab>(tabs[0]);
  const [brief, setBrief] = useState<ChartBrief | null>(null);
  const [pharmacology, setPharmacology] = useState<PharmacologyReport | null>(null);
  const [followUp, setFollowUp] = useState<PatientFollowUp | null>(null);

  const [visitNotes, setVisitNotes] = useState('Patient reports steady adherence; mild morning dizziness after dose change.');
  const [focus, setFocus] = useState('');
  const [draft, setDraft] = useState<SoapDraftResult | null>(null);
  const [draftLoading, setDraftLoading] = useState(false);

  const [candidateDrug, setCandidateDrug] = useState(FORMULARY_DRUGS[3].name);
  const [candidateAlerts, setCandidateAlerts] = useState<SafetyAlert[]>([]);

  useEffect(() => {
    if (!open) return;
    if (tabs.includes('brief')) apiClient.getBrief(patient.id).then(setBrief).catch(() => {});
    else setBrief(null);
    if (tabs.includes('pharmacology')) apiClient.getPharmacology(patient.id).then(setPharmacology).catch(() => {});
    else setPharmacology(null);
    if (tabs.includes('followup')) apiClient.getFollowUp(patient.id).then(setFollowUp).catch(() => {});
    else setFollowUp(null);
    setDraft(null);
  }, [open, patient.id, patient.updatedAt, tabs.join(',')]);

  useEffect(() => {
    if (!open || tab !== 'pharmacology' || !tabs.includes('pharmacology')) return;
    apiClient
      .safetyCheck(patient.id, candidateDrug)
      .then((res) => setCandidateAlerts(res.alerts))
      .catch(() => setCandidateAlerts([]));
  }, [open, tab, patient.id, candidateDrug, tabs.join(',')]);

  useEffect(() => {
    if (!tabs.includes(tab)) setTab(tabs[0]);
  }, [tab, tabs.join(',')]);

  if (!open) return null;

  async function handleGenerateDraft() {
    if (visitNotes.trim().length < 4) return;
    setDraftLoading(true);
    try {
      const result = await apiClient.draftSoap(patient.id, visitNotes, focus || undefined);
      setDraft(result);
    } finally {
      setDraftLoading(false);
    }
  }

  return (
    <aside
      aria-label="Clinical Assistant panel"
      className="no-print w-full sm:w-[360px] shrink-0 bg-surface border-l border-line flex flex-col overflow-hidden"
    >
      <div className="px-5 py-3.5 bg-gradient-to-r from-[#5B1226] to-[#7D1B36] text-white flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h2 className="text-[14px] font-semibold text-white">Clinical Assistant</h2>
          <p className="text-[11px] text-white/80 truncate font-mono">
            {patient.mrn} · {patient.lastName}, {patient.firstName}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Collapse Clinical Assistant"
          className="text-white/85 hover:text-white bg-white/15 hover:bg-white/25 rounded-lg p-1.5 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div
        className={`card-header-dark p-1.5 grid ${
          tabs.length === 1
            ? 'grid-cols-1'
            : tabs.length === 2
              ? 'grid-cols-2'
              : tabs.length === 3
                ? 'grid-cols-3'
                : 'grid-cols-4'
        } gap-1 shrink-0 text-[11px]`}
      >
        {tabs.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`py-1.5 rounded-full font-medium transition-colors ${
              tab === id
                ? 'bg-accent text-white font-semibold'
                : 'text-white/75 hover:text-white hover:bg-white/10'
            }`}
          >
            {TAB_LABELS[id]}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {tab === 'brief' && brief && (
          <>
            <div className="rounded-2xl p-3.5 bg-[var(--card-warm)] border border-[var(--card-warm-border)]">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-muted mb-1">
                Snapshot
              </div>
              <p className="text-[13px] font-medium text-ink leading-snug">{brief.headline}</p>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                Clinical Watch Items
              </div>
              {brief.watchItems.map((item, i) => (
                <div key={i} className="rounded-xl bg-[var(--card-stone)] border border-[var(--card-stone-border)] px-3 py-2 text-ink leading-relaxed">
                  {item}
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-subtle border border-line p-3 space-y-1.5">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                Abnormal Labs
              </div>
              <ul className="space-y-1 text-ink-secondary font-mono text-[11px]">
                {brief.abnormalHighlights.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl bg-subtle border border-line p-3 space-y-1.5">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                Active Regimen
              </div>
              <ul className="space-y-1 text-ink">
                {brief.medicationSummary.map((item, i) => (
                  <li key={i} className="font-mono text-[11px]">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}

        {tab === 'soap' && canDraftSoap && (
          <div className="space-y-3">
            <div>
              <label className="block font-medium text-ink-secondary mb-1">Focus</label>
              <input
                value={focus}
                onChange={(e) => setFocus(e.target.value)}
                placeholder="e.g., Hypertension medication review"
                className="w-full h-8 px-2.5 bg-surface border border-line-strong text-ink focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block font-medium text-ink-secondary mb-1">Clinician shorthand notes</label>
              <textarea
                rows={4}
                value={visitNotes}
                onChange={(e) => setVisitNotes(e.target.value)}
                className="w-full p-2.5 bg-surface border border-line-strong text-ink focus:outline-none focus:border-accent"
              />
            </div>
            <button
              type="button"
              disabled={draftLoading}
              onClick={handleGenerateDraft}
              className="w-full h-8 bg-accent hover:bg-accent-hover text-white font-medium disabled:opacity-50"
            >
              {draftLoading ? 'Drafting...' : 'Generate SOAP Draft'}
            </button>

            {draft && (
              <div className="border-t border-line pt-3 space-y-2.5">
                <div className="bg-warning-bg border border-line px-2.5 py-2 text-warning text-[11px]">
                  {draft.disclaimer}
                </div>
                <div className="space-y-2 text-[12px]">
                  <div>
                    <span className="font-medium text-ink">Subjective:</span>{' '}
                    <span className="text-ink-secondary">{draft.subjective}</span>
                  </div>
                  <div>
                    <span className="font-medium text-ink">Objective:</span>{' '}
                    <span className="text-ink-secondary">{draft.objective}</span>
                  </div>
                  <div>
                    <span className="font-medium text-ink">Assessment:</span>{' '}
                    <span className="text-ink-secondary">{draft.assessment}</span>
                  </div>
                  <div className="font-mono text-[11px] text-ink">
                    Suggested codes: {draft.suggestedIcd10Codes.join(', ')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenSoapWithDraft(draft)}
                  className="w-full h-8 inline-flex items-center justify-center gap-1.5 border border-accent bg-accent-tint text-accent font-medium hover:bg-accent hover:text-white transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Review in SOAP Editor & Sign
                </button>
              </div>
            )}
          </div>
        )}

        {tab === 'pharmacology' && pharmacology && (
          <div className="space-y-3">
            <div
              className={`p-3 rounded-xl flex items-start gap-2 ${
                pharmacology.alerts.length > 0 ? 'bg-[#7F1D1D] text-white' : 'bg-[#17352F] text-white'
              }`}
            >
              {pharmacology.alerts.length > 0 ? (
                <AlertOctagon className="w-4 h-4 shrink-0 mt-0.5 text-[#FCA5A5]" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#86EFAC]" />
              )}
              <span>{pharmacology.summary}</span>
            </div>

            {pharmacology.alerts.map((alert) => (
              <div key={alert.id} className="rounded-xl bg-[var(--card-warm)] border border-[var(--card-warm-border)] p-3 space-y-1">
                <div className="font-semibold text-critical">{alert.title}</div>
                <p className="text-ink-secondary">{alert.recommendation}</p>
              </div>
            ))}

            {pharmacology.substitutionOpportunities.length > 0 && (
              <div className="pt-2 border-t border-line space-y-1.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  Generic Opportunities
                </div>
                {pharmacology.substitutionOpportunities.map((opp) => (
                  <div key={opp.prescriptionId} className="rounded-xl bg-[var(--card-stone)] border border-[var(--card-stone-border)] p-2.5 text-ink">
                    <div className="font-medium">{opp.currentDrug} → {opp.genericAlternative}</div>
                    <div className="text-[11px] text-accent">Estimated {opp.estimatedSavingsPct}% lower cost</div>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-line space-y-2">
              <label className="block font-medium text-ink-secondary">Quick check candidate drug</label>
              <select
                value={candidateDrug}
                onChange={(e) => setCandidateDrug(e.target.value)}
                className="w-full h-8 px-2 bg-surface border border-line-strong text-ink"
              >
                {FORMULARY_DRUGS.map((d) => (
                  <option key={d.code} value={d.name}>
                    {d.name} ({d.drugClass})
                  </option>
                ))}
              </select>
              {candidateAlerts.length > 0 ? (
                <div className="bg-critical-bg border border-line p-2.5 text-critical space-y-1">
                  {candidateAlerts.map((a) => (
                    <div key={a.id}>
                      <div className="font-semibold">{a.title}</div>
                      <div className="text-ink">{a.recommendation}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-normal-bg border border-line p-2 text-normal">
                  No allergy or interaction conflict with {candidateDrug}.
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'followup' && followUp && (
          <div className="space-y-3">
            <div className="font-medium text-ink">{followUp.greeting}</div>
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-muted mb-1">
                Pre-Visit Checklist
              </div>
              <ul className="space-y-1.5 text-ink">
                {followUp.preVisitChecklist.map((item, i) => (
                  <li key={i} className="rounded-xl bg-[var(--card-stone)] border border-[var(--card-stone-border)] px-3 py-2">
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-2 border-t border-line">
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-muted mb-1.5">
                Medication Schedule
              </div>
              <div className="divide-y divide-line border-t border-b border-line">
                {followUp.medicationSchedule.map((m, i) => (
                  <div key={i} className="py-2">
                    <div className="font-medium text-ink">{m.drugName}</div>
                    <div className="font-mono text-[11px] text-ink-secondary">{m.scheduleText}</div>
                    <div className="text-[11px] text-ink-muted mt-0.5">{m.note}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-[#7F1D1D] text-white p-3 space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#FCA5A5]">
                When to Seek Urgent Care
              </div>
              <ul className="space-y-1 text-white/90">
                {followUp.warningSigns.map((w, i) => (
                  <li key={i}>• {w}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}


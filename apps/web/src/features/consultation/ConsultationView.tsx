import { useEffect, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ICD10_CATALOG,
  type AuthUser,
  type PatientDetail,
  type PatientSummary,
} from '@caresync/shared';
import { apiClient } from '../../lib/apiClient';
import { formatShortDate } from '../../lib/format';

interface ConsultationViewProps {
  patient: PatientDetail;
  patients: PatientSummary[];
  user: AuthUser;
  offlineSimulated: boolean;
  onSelectPatient: (id: string) => void;
  onOpenVitals: () => void;
  onOpenEPrescribe: () => void;
  onSaved: () => void;
  onNotify: (msg: string, tone: 'success' | 'warning' | 'error' | 'info') => void;
}

export function ConsultationView({
  patient,
  patients,
  user,
  offlineSimulated,
  onSelectPatient,
  onOpenVitals,
  onOpenEPrescribe,
  onSaved,
  onNotify,
}: ConsultationViewProps) {
  const [elapsedSec, setElapsedSec] = useState(14 * 60 + 18);
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [symptoms, setSymptoms] = useState<Array<{ id: string; text: string; severity: 'Mild' | 'Moderate' | 'Severe' }>>([
    { id: 's-1', text: 'Fatigue', severity: 'Moderate' },
    { id: 's-2', text: 'Increased thirst', severity: 'Mild' },
    { id: 's-3', text: 'Morning headaches', severity: 'Mild' },
  ]);
  const [newSymptom, setNewSymptom] = useState('');
  const [soapTab, setSoapTab] = useState<'subjective' | 'objective' | 'assessment' | 'plan'>('assessment');
  const [subjective, setSubjective] = useState('');
  const [objective, setObjective] = useState('');
  const [assessment, setAssessment] = useState('');
  const [plan, setPlan] = useState('');
  const [icdCodes, setIcdCodes] = useState<string[]>([]);
  const [icdQuery, setIcdQuery] = useState('');
  const [aiDraftUsed, setAiDraftUsed] = useState(false);
  const [clinicianAttested, setClinicianAttested] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [saving, setSaving] = useState(false);

  const [planItems, setPlanItems] = useState<Array<{ id: string; label: string; done: boolean }>>([
    { id: 'p-1', label: 'Order follow-up HbA1c & BMP in 3 months', done: true },
    { id: 'p-2', label: 'Review medication adherence & diet', done: true },
    { id: 'p-3', label: 'Home BP log, twice daily', done: false },
    { id: 'p-4', label: 'Follow-up visit in 6 weeks', done: false },
  ]);
  const [newPlanItem, setNewPlanItem] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const latest = patient.vitals[0];
    setChiefComplaint(`${patient.primaryDiagnosis} follow-up`);
    setSubjective(`Patient ${patient.firstName} ${patient.lastName} reports steady medication adherence. Reviewing recent symptoms and home trends.`);
    setObjective(
      latest
        ? `BP ${latest.systolicBp}/${latest.diastolicBp} mmHg, HR ${latest.heartRate} bpm, Temp ${latest.temperatureC.toFixed(1)} °C, SpO2 ${latest.spo2}%.`
        : 'Vitals pending entry.',
    );
    setAssessment(`${patient.primaryDiagnosis}. Assessing control against current labs and active regimen.`);
    setPlan('1. Reconcile active medications and safety checks.\n2. Repeat indicated monitoring labs.\n3. Follow-up appointment and return precautions.');
    setIcdCodes(patient.problems.filter((p) => p.status === 'ACTIVE').slice(0, 2).map((p) => p.code));
    setAiDraftUsed(false);
    setClinicianAttested(false);
  }, [patient]);

  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const ss = String(elapsedSec % 60).padStart(2, '0');
  const initials = `${patient.firstName[0] ?? ''}${patient.lastName[0] ?? ''}`.toUpperCase();
  const latest = patient.vitals[0];
  const activeMeds = patient.prescriptions.filter((p) => p.status !== 'HELD');
  const flaggedRx = activeMeds.filter((p) => p.status === 'FLAGGED_INTERACTION');
  const abnormalLabs = patient.labs.filter((l) => l.flag !== 'N').slice(0, 3);
  const completedPlanCount = planItems.filter((p) => p.done).length;

  const icdMatches = ICD10_CATALOG.filter((item) => {
    if (icdCodes.includes(item.code)) return false;
    const q = icdQuery.trim().toLowerCase();
    if (!q) return false;
    return `${item.code} ${item.label}`.toLowerCase().includes(q);
  }).slice(0, 5);

  const activeText =
    soapTab === 'subjective'
      ? subjective
      : soapTab === 'objective'
        ? objective
        : soapTab === 'assessment'
          ? assessment
          : plan;

  function setActiveText(val: string) {
    if (soapTab === 'subjective') setSubjective(val);
    else if (soapTab === 'objective') setObjective(val);
    else if (soapTab === 'assessment') setAssessment(val);
    else setPlan(val);
  }

  async function handleDraftWithAssistant() {
    setDrafting(true);
    try {
      const notes = `${chiefComplaint}. Symptoms: ${symptoms.map((s) => `${s.text} (${s.severity})`).join(', ')}.`;
      const result = await apiClient.draftSoap(patient.id, notes, chiefComplaint);
      setSubjective(result.subjective);
      setObjective(result.objective);
      setAssessment(result.assessment);
      setPlan(result.plan);
      if (result.suggestedIcd10Codes.length > 0) setIcdCodes(result.suggestedIcd10Codes);
      setAiDraftUsed(true);
      setClinicianAttested(false);
      onNotify('Draft prepared. Review and confirm attestation before completing visit.', 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to generate draft.', 'error');
    } finally {
      setDrafting(false);
    }
  }

  async function handlePersist(status: 'DRAFT' | 'SIGNED') {
    if (aiDraftUsed && status === 'SIGNED' && !clinicianAttested) {
      onNotify('Check the clinician review attestation before signing this draft-assisted note.', 'warning');
      return;
    }
    if (icdCodes.length === 0) {
      onNotify('Select at least one ICD-10 diagnosis code.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await apiClient.addEncounter(
        patient.id,
        {
          encounterType: 'FOLLOW_UP',
          chiefComplaint: chiefComplaint.trim() || 'Clinical consultation',
          subjective,
          objective,
          assessment,
          plan,
          icd10Codes: icdCodes,
          status,
          aiDraftUsed,
          clinicianAttested,
        },
        { user, offlineSimulated },
      );
      onNotify(status === 'SIGNED' ? 'Visit completed and SOAP note signed.' : 'Consultation draft saved.', 'success');
      onSaved();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save consultation.', 'error');
    } finally {
      setSaving(false);
    }
  }

  const wordCount = `${subjective} ${objective} ${assessment} ${plan}`.trim().split(/\s+/).filter(Boolean).length;

  return (
    <div className="px-4 lg:px-6 pb-8 pt-2 space-y-4 max-w-[1440px]">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div>
            <h1 className="text-[26px] font-bold tracking-tight text-ink leading-tight">
              Consultation
            </h1>
            <p className="text-[13px] text-ink-secondary mt-0.5">
              <span className="font-semibold text-accent">{patient.firstName} {patient.lastName}</span> · {patient.primaryDiagnosis}
            </p>
          </div>
          <select
            aria-label="Switch active patient"
            value={patient.id}
            onChange={(e) => onSelectPatient(e.target.value)}
            className="h-8 px-3 rounded-full bg-surface border border-line text-xs font-medium text-ink focus:outline-none focus:border-accent"
          >
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.lastName}, {p.firstName} ({p.mrn})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-surface border border-line font-mono text-xs font-medium text-ink-secondary shadow-sm">
            <span className="w-2 h-2 rounded-full bg-critical" />
            In session {mm}:{ss}
          </span>
          <button
            type="button"
            disabled={saving}
            onClick={() => handlePersist('DRAFT')}
            className="h-9 px-4 rounded-full bg-surface border border-line hover:border-line-strong text-[13px] font-medium text-ink transition-colors shadow-sm disabled:opacity-50"
          >
            Save draft
          </button>
          <button
            type="button"
            disabled={saving || (aiDraftUsed && !clinicianAttested)}
            onClick={() => handlePersist('SIGNED')}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-accent hover:bg-accent-hover text-white text-[13px] font-semibold transition-colors shadow-sm disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            Complete visit
          </button>
        </div>
      </div>

      {/* 3-Column Live Consultation Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Col 1: Patient Snapshot */}
        <section className="panel-card lg:col-span-3">
          <div className="flex items-center gap-3 p-4 bg-gradient-to-r from-[#5B1226] to-[#881D3A] text-white">
            <div className="w-11 h-11 rounded-full bg-white/15 text-white font-semibold text-sm flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="text-[14px] font-bold text-white truncate">
                {patient.firstName} {patient.lastName}
              </div>
              <div className="text-xs text-white/80">
                {patient.sex} · {patient.age}y · {patient.bloodType}
              </div>
              <div className="font-mono text-[11px] font-medium text-white/95 mt-0.5">
                {patient.mrn}
              </div>
            </div>
          </div>

          <div className="p-4 space-y-4">
          {/* Allergies */}
          <div className={`p-3 rounded-xl text-xs space-y-1 ${patient.allergies.length > 0 ? 'bg-[#7F1D1D] text-white' : 'bg-[#1B433B] text-white'}`}>
            <div className="font-semibold flex items-center gap-1.5">
              <AlertOctagon className={`w-3.5 h-3.5 shrink-0 ${patient.allergies.length > 0 ? 'text-[#FCA5A5]' : 'text-[#86EFAC]'}`} />
              {patient.allergies.length === 0
                ? 'No known allergies'
                : `${patient.allergies.length} known allerg${patient.allergies.length === 1 ? 'y' : 'ies'}`}
            </div>
            {patient.allergies.length > 0 && (
              <div className="text-[11.5px] text-white/85">
                {patient.allergies.map((a) => `${a.substance} (${a.severity === 'SEVERE' ? 'Severe' : a.severity === 'MODERATE' ? 'Mod' : 'Mild'})`).join(' · ')}
              </div>
            )}
          </div>

          {/* Vitals 2x2 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink">Today&apos;s vitals</span>
              <button type="button" onClick={onOpenVitals} className="text-[11px] font-medium text-accent hover:underline">
                + Record
              </button>
            </div>
            {!latest ? (
              <div className="text-xs text-ink-muted">No vitals yet</div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <div className={`p-2.5 rounded-xl border border-line ${latest.systolicBp >= 140 ? 'bg-warning-bg/70' : 'bg-subtle/60'}`}>
                  <div className="text-[10.5px] text-ink-muted">BP</div>
                  <div className={`font-mono text-[13px] font-bold ${latest.systolicBp >= 140 ? 'text-warning' : 'text-ink'}`}>
                    {latest.systolicBp}/{latest.diastolicBp}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl border border-line bg-subtle/60">
                  <div className="text-[10.5px] text-ink-muted">Pulse</div>
                  <div className="font-mono text-[13px] font-bold text-ink">{latest.heartRate} bpm</div>
                </div>
                <div className="p-2.5 rounded-xl border border-line bg-subtle/60">
                  <div className="text-[10.5px] text-ink-muted">Temp</div>
                  <div className="font-mono text-[13px] font-bold text-ink">{latest.temperatureC.toFixed(1)} °C</div>
                </div>
                <div className="p-2.5 rounded-xl border border-line bg-subtle/60">
                  <div className="text-[10.5px] text-ink-muted">SpO2</div>
                  <div className="font-mono text-[13px] font-bold text-ink">{latest.spo2}%</div>
                </div>
              </div>
            )}
          </div>

          {/* Active problems */}
          <div className="space-y-2 pt-3 border-t border-line">
            <div className="text-xs font-semibold text-ink">Active problems</div>
            <div className="flex flex-wrap gap-1.5">
              {patient.problems.filter((p) => p.status === 'ACTIVE').map((prob) => (
                <span key={prob.code} className="px-2 py-1 rounded-full bg-subtle text-ink-secondary text-[11px] font-medium">
                  {prob.code} · {prob.label.split(',')[0].slice(0, 20)}
                </span>
              ))}
            </div>
          </div>

          {/* Current meds */}
          <div className="space-y-1.5 pt-3 border-t border-line">
            <div className="text-xs font-semibold text-ink">Current medications</div>
            {activeMeds.length === 0 ? (
              <div className="text-xs text-ink-muted">None</div>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {activeMeds.slice(0, 4).map((rx) => (
                  <li key={rx.id} className="flex items-center justify-between gap-2">
                    <span className="text-ink font-medium truncate">• {rx.substitutedDrug ?? rx.drugName}</span>
                    <span className="font-mono text-[10.5px] text-ink-muted shrink-0">{rx.frequency}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Key labs */}
          {abnormalLabs.length > 0 && (
            <div className="space-y-1.5 pt-3 border-t border-line">
              <div className="text-xs font-semibold text-ink">Key flagged labs</div>
              <ul className="space-y-1 text-xs">
                {abnormalLabs.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-2">
                    <span className="text-ink-secondary truncate">{l.testName}</span>
                    <span className={`font-mono font-semibold ${l.flag === 'H' ? 'text-critical' : 'text-warning'}`}>
                      {l.value} {l.unit} ({l.flag})
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          </div>
        </section>

        {/* Col 2: Chief Complaint & SOAP Notes */}
        <div className="lg:col-span-5 space-y-4 min-w-0">
          <section className="panel-card-stone p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-ink">Chief complaint &amp; symptoms</h2>
              <span className="font-mono text-[11px] text-ink-muted">{formatShortDate(new Date().toISOString())}</span>
            </div>

            <input
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              className="w-full h-10 px-3.5 rounded-xl bg-surface border border-line text-[13px] font-medium text-ink focus:outline-none focus:border-accent"
            />

            <ul className="divide-y divide-line">
              {symptoms.map((sym) => {
                const pillTone =
                  sym.severity === 'Severe'
                    ? 'bg-critical-bg text-critical'
                    : sym.severity === 'Moderate'
                      ? 'bg-warning-bg text-warning'
                      : 'bg-accent-tint text-accent';
                return (
                  <li key={sym.id} className="py-2 flex items-center justify-between gap-2 text-[13px]">
                    <span className="text-ink font-medium truncate">• {sym.text}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${pillTone}`}>
                        {sym.severity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSymptoms((prev) => prev.filter((x) => x.id !== sym.id))}
                        aria-label={`Remove ${sym.text}`}
                        className="text-ink-muted hover:text-ink"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newSymptom.trim()) return;
                setSymptoms((prev) => [...prev, { id: `s-${Date.now()}`, text: newSymptom.trim(), severity: 'Mild' }]);
                setNewSymptom('');
              }}
              className="flex gap-2"
            >
              <input
                value={newSymptom}
                onChange={(e) => setNewSymptom(e.target.value)}
                placeholder="Add symptom..."
                className="flex-1 h-9 px-3 rounded-lg bg-surface border border-line text-xs text-ink focus:outline-none focus:border-accent"
              />
              <button
                type="submit"
                className="h-9 px-3 rounded-lg bg-subtle hover:bg-accent-tint text-xs font-medium text-ink hover:text-accent"
              >
                + Add
              </button>
            </form>
          </section>

          <section className="panel-card">
            <div className="card-header-dark px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-white">Clinical notes (SOAP)</h2>
              <button
                type="button"
                disabled={drafting}
                onClick={handleDraftWithAssistant}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white/15 text-white text-xs font-semibold hover:bg-white/25 disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {drafting ? 'Drafting...' : 'Draft note'}
              </button>
            </div>

            <div className="p-5 space-y-3.5">

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(['subjective', 'objective', 'assessment', 'plan'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSoapTab(t)}
                  className={`h-8 px-3 rounded-full text-xs font-medium capitalize transition-colors ${
                    soapTab === t
                      ? 'bg-[var(--accent-deep)] text-white'
                      : 'bg-subtle text-ink-secondary hover:text-ink'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {aiDraftUsed && (
              <label className="flex items-start gap-2 p-3 rounded-xl bg-warning-bg text-xs text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={clinicianAttested}
                  onChange={(e) => setClinicianAttested(e.target.checked)}
                  className="mt-0.5 accent-[var(--accent)]"
                />
                <span>I reviewed and take clinical responsibility for this draft-assisted note.</span>
              </label>
            )}

            <textarea
              rows={8}
              value={activeText}
              onChange={(e) => setActiveText(e.target.value)}
              className="w-full p-3.5 rounded-xl bg-subtle border border-line-strong text-[13.5px] leading-relaxed text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
            />

            <div className="flex items-center justify-between text-[11px] text-ink-muted">
              <span className="font-mono">{wordCount} words</span>
              <span>{patient.encounters.length} prior note(s) on file</span>
            </div>
            </div>
          </section>
        </div>

        {/* Col 3: Diagnosis, Prescriptions & Treatment Plan */}
        <div className="lg:col-span-4 space-y-4 min-w-0">
          <section className="panel-card-stone p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-ink">Diagnosis</h2>
              <span className="font-mono text-[11px] text-ink-muted">ICD-10 · {icdCodes.length} added</span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={icdQuery}
                onChange={(e) => setIcdQuery(e.target.value)}
                placeholder="Search ICD-10 code or condition..."
                className="w-full h-9 pl-8 pr-3 rounded-lg bg-surface border border-line text-xs text-ink focus:outline-none focus:border-accent"
              />
            </div>

            {icdMatches.length > 0 && (
              <div className="border border-line rounded-xl bg-surface divide-y divide-line overflow-hidden">
                {icdMatches.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => {
                      setIcdCodes((prev) => [...prev, item.code]);
                      setIcdQuery('');
                    }}
                    className="w-full px-3 py-2 text-left text-xs hover:bg-accent-tint flex items-center justify-between gap-2"
                  >
                    <span className="truncate text-ink">{item.label}</span>
                    <span className="font-mono font-semibold text-accent shrink-0">{item.code}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-2">
              {icdCodes.map((code) => {
                const entry = ICD10_CATALOG.find((c) => c.code === code);
                return (
                  <div
                    key={code}
                    className="flex items-start justify-between gap-2 px-3 py-2 rounded-xl bg-surface border border-line/70"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] font-semibold text-accent">{code}</span>
                      <div className="text-xs font-medium text-ink truncate">
                        {entry?.label ?? 'Clinical diagnosis'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIcdCodes((prev) => prev.filter((c) => c !== code))}
                      className="text-ink-muted hover:text-ink"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel-card-warm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-ink">Prescriptions</h2>
              <button
                type="button"
                onClick={onOpenEPrescribe}
                aria-label="Add prescription"
                className="w-7 h-7 rounded-full bg-surface border border-line/60 hover:bg-accent-tint text-ink-secondary hover:text-accent flex items-center justify-center"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {flaggedRx.length > 0 ? (
              <div className="px-3 py-2 rounded-xl bg-critical-bg text-critical text-xs font-semibold flex items-center gap-2">
                <AlertOctagon className="w-4 h-4 shrink-0" />
                {flaggedRx.length} interaction / safety alert active
              </div>
            ) : (
              <div className="px-3 py-2 rounded-xl bg-surface border border-line/60 text-normal text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                No interactions or allergy conflicts
              </div>
            )}

            <div className="space-y-2">
              {activeMeds.slice(0, 4).map((rx) => (
                <div
                  key={rx.id}
                  className="px-3 py-2.5 rounded-xl bg-surface border border-line/70 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-ink truncate">
                      {rx.substitutedDrug ?? rx.drugName} {rx.dosage}
                    </div>
                    <div className="font-mono text-[11px] text-ink-muted">
                      {rx.route} {rx.frequency} · {rx.durationDays} days
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold shrink-0 ${
                      rx.status === 'FLAGGED_INTERACTION'
                        ? 'bg-critical-bg text-critical'
                        : rx.status === 'PENDING_VERIFICATION'
                          ? 'bg-accent-tint text-accent'
                          : 'bg-normal-bg text-normal'
                    }`}
                  >
                    {rx.status === 'FLAGGED_INTERACTION' ? 'Flagged' : rx.status === 'PENDING_VERIFICATION' ? 'New' : 'Active'}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="panel-card-stone p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-ink">Treatment plan</h2>
              <span className="font-mono text-[11px] text-ink-muted">
                {completedPlanCount} of {planItems.length}
              </span>
            </div>

            <div className="space-y-2">
              {planItems.map((item) => (
                <label key={item.id} className="flex items-start gap-2.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={() =>
                      setPlanItems((prev) =>
                        prev.map((p) => (p.id === item.id ? { ...p, done: !p.done } : p)),
                      )
                    }
                    className="mt-0.5 accent-[var(--accent)]"
                  />
                  <span className={item.done ? 'line-through text-ink-muted' : 'text-ink font-medium'}>
                    {item.label}
                  </span>
                </label>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newPlanItem.trim()) return;
                setPlanItems((prev) => [...prev, { id: `p-${Date.now()}`, label: newPlanItem.trim(), done: false }]);
                setNewPlanItem('');
              }}
              className="flex gap-2 pt-1"
            >
              <input
                value={newPlanItem}
                onChange={(e) => setNewPlanItem(e.target.value)}
                placeholder="Add plan item..."
                className="flex-1 h-8 px-3 rounded-lg bg-surface border border-line text-xs text-ink focus:outline-none focus:border-accent"
              />
              <button
                type="submit"
                className="h-8 px-3 rounded-lg bg-surface border border-line/70 hover:bg-accent-tint text-xs font-medium text-ink hover:text-accent"
              >
                Add
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}


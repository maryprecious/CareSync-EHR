import {
  AlertOctagon,
  Plus,
  X,
  Activity,
  FileText,
  Pill,
  PanelRight,
  ArrowLeft,
  ShieldAlert,
  FlaskConical,
  Stethoscope,
  Phone,
  MapPin,
  Printer,
} from 'lucide-react';
import {
  getRoleCapabilities,
  type PatientDetail,
  type PatientSummary,
  type SyncConflictRecord,
  type UserRole,
} from '@caresync/shared';
import { ShieldCheck } from 'lucide-react';
import { formatShortDate, statusLabel } from '../../lib/format';
import { LabRangeBar } from '../../components/LabRangeBar';
import { ChartFeedView } from './ChartFeedView';
import { VitalsLabsView } from './VitalsLabsView';
import { SoapEncountersView } from './SoapEncountersView';
import { MedicationsView } from './MedicationsView';
import { AllergiesView } from './AllergiesView';
import { PreventiveCareView } from './PreventiveCareView';

export type ChartTab = 'overview' | 'feed' | 'vitals' | 'soap' | 'medications' | 'allergies' | 'preventive';

interface PatientChartWorkspaceProps {
  patient: PatientDetail;
  openPatients: PatientSummary[];
  activeTab: ChartTab;
  openConflicts: SyncConflictRecord[];
  assistantOpen: boolean;
  userRole?: UserRole;
  onSelectTab: (tab: ChartTab) => void;
  onSelectPatient: (id: string) => void;
  onClosePatientTab: (id: string) => void;
  onBackToRoster: () => void;
  onOpenCommandPalette: () => void;
  onOpenDrawer: (drawer: 'soap' | 'eprescribe' | 'vitals' | 'allergy') => void;
  onToggleAssistant: () => void;
  onStartConsultation: () => void;
  onOpenPharmacy: () => void;
  onOpenSync: () => void;
  onRefresh?: () => void;
  onNotify?: (msg: string, tone: 'success' | 'warning' | 'error' | 'info') => void;
}

const MED_ICON_TONES = [
  'bg-accent-tint text-accent',
  'bg-subtle text-ink-secondary',
  'bg-normal-bg text-normal',
  'bg-warning-bg text-warning',
];

export function PatientChartHeader({
  patient,
  assistantOpen,
  activeTab,
  userRole = 'PHYSICIAN',
  onSelectTab,
  onOpenDrawer,
  onToggleAssistant,
  onStartConsultation,
}: {
  patient: PatientDetail;
  assistantOpen: boolean;
  activeTab?: ChartTab;
  userRole?: UserRole;
  onSelectTab?: (tab: ChartTab) => void;
  onOpenDrawer: (drawer: 'soap' | 'eprescribe' | 'vitals' | 'allergy') => void;
  onToggleAssistant: () => void;
  onStartConsultation?: () => void;
}) {
  const caps = getRoleCapabilities(userRole);
  const initials = `${patient.firstName[0] ?? ''}${patient.lastName[0] ?? ''}`.toUpperCase();
  const latestVital = patient.vitals[0];
  const primaryLab = patient.labs.find((l) => l.flag !== 'N') ?? patient.labs[0];

  const tabs: Array<{ id: ChartTab; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'feed', label: 'Timeline' },
    ...(caps.canViewSoapNotes ? [{ id: 'soap' as ChartTab, label: 'Visits & Notes', count: patient.encounters.length }] : []),
    { id: 'medications', label: 'Medications', count: patient.prescriptions.length },
    { id: 'vitals', label: 'Lab results', count: patient.labs.length },
    { id: 'allergies', label: 'Allergies', count: patient.allergies.length },
    { id: 'preventive', label: 'Preventive', count: patient.immunizations?.length ?? 0 },
  ];

  return (
    <section aria-label="Pinned patient header" className="panel-card">
      <div className="p-5 flex flex-wrap items-center justify-between gap-5 bg-gradient-to-r from-[#5B1226] to-[#881D3A] text-white">
        <div className="flex flex-wrap items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-full bg-white/15 text-white font-bold text-lg flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[22px] font-bold tracking-tight text-white truncate">
                {patient.lastName}, {patient.firstName}
              </h1>
              <span className="text-[11px] font-semibold rounded-full px-2.5 py-0.5 bg-white/15 text-white">
                Active patient
              </span>
              {patient.allergies.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold rounded-full px-2.5 py-0.5 bg-[#FEF2F2] text-[#991B1B]">
                  <AlertOctagon className="w-3 h-3 shrink-0" />
                  {patient.allergies[0].substance} · {patient.allergies[0].severity === 'SEVERE' ? 'Severe' : patient.allergies[0].severity === 'MODERATE' ? 'Mod' : 'Mild'}
                </span>
              )}
              {patient.allergies.length > 1 && (
                <span className="text-[11px] font-semibold rounded-full px-2 py-0.5 bg-[#FEF3C7] text-[#92400E]">
                  +{patient.allergies.length - 1} more
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/80 mt-1.5">
              <span>{patient.sex === 'F' ? 'Female' : patient.sex === 'M' ? 'Male' : 'Other'} · {patient.age} yrs</span>
              <span className="text-white/50">·</span>
              <span className="font-mono text-white/90">DOB {patient.dob}</span>
              <span className="text-white/50">·</span>
              <span>Blood {patient.bloodType}</span>
              <span className="text-white/50">·</span>
              <span className="font-mono font-medium text-white">{patient.mrn}</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
              <span className="inline-flex items-center gap-1 text-[11.5px] font-mono text-white bg-white/15 rounded-full px-2.5 py-0.5">
                <Phone className="w-3 h-3 text-white/80" />
                {patient.phone}
              </span>
              <span className="inline-flex items-center gap-1 text-[11.5px] text-white bg-white/15 rounded-full px-2.5 py-0.5">
                <MapPin className="w-3 h-3 text-white/80" />
                {patient.primaryFacilityName}
              </span>
              {caps.canAddAllergy && (
                <button
                  type="button"
                  onClick={() => onOpenDrawer('allergy')}
                  aria-label="Document allergy"
                  className="inline-flex items-center gap-0.5 text-[11.5px] text-white/90 hover:text-white rounded-full border border-dashed border-white/45 px-2.5 py-0.5"
                >
                  <Plus className="w-3 h-3" />
                  Allergy
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Headline Clinical Measures */}
        <div className="flex flex-wrap items-center gap-6">
          {primaryLab && (
            <div>
              <div className="text-[11px] text-white/75">{primaryLab.testName}</div>
              <div className={`font-mono text-[22px] font-bold leading-tight ${primaryLab.flag === 'H' ? 'text-[#FCA5A5]' : primaryLab.flag === 'L' ? 'text-[#FDE68A]' : 'text-white'}`}>
                {primaryLab.value}{' '}
                <span className="text-xs font-normal text-white/75">{primaryLab.unit}</span>
              </div>
              <div className="text-[11px] text-white/70">
                Ref {primaryLab.refLow}–{primaryLab.refHigh}
              </div>
            </div>
          )}
          {latestVital && (
            <div>
              <div className="text-[11px] text-white/75">Blood pressure</div>
              <div className={`font-mono text-[22px] font-bold leading-tight ${latestVital.systolicBp >= 140 ? 'text-[#FDE68A]' : 'text-white'}`}>
                {latestVital.systolicBp}/{latestVital.diastolicBp}{' '}
                <span className="text-xs font-normal text-white/75">mmHg</span>
              </div>
              <div className="text-[11px] text-white/70">
                {latestVital.systolicBp >= 140 ? 'Elevated' : 'Normal'}
              </div>
            </div>
          )}
          {caps.canViewSoapNotes && (
            <div>
              <div className="text-[11px] text-white/75">Total visits</div>
              <div className="font-mono text-[22px] font-bold leading-tight text-white">
                {patient.encounters.length}
              </div>
              <div className="text-[11px] text-white/70">on record</div>
            </div>
          )}
        </div>
      </div>

      {/* Integrated Bottom Activity Tab Bar inside Profile Card */}
      {onSelectTab && (
        <div className="px-5 border-t border-line flex flex-wrap items-center justify-between gap-2 bg-surface">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {tabs.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-3 text-[13px] font-medium whitespace-nowrap border-b-2 transition-colors ${
                    active
                      ? 'border-accent text-accent font-semibold'
                      : 'border-transparent text-ink-secondary hover:text-ink'
                  }`}
                >
                  <span>{t.label}</span>
                  {t.count !== undefined && (
                    <span className={`font-mono text-[10.5px] font-semibold px-1.5 py-0.5 rounded-full ${active ? 'bg-accent-tint text-accent' : 'bg-subtle text-ink-muted'}`}>
                      {t.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 py-2 shrink-0">
            {caps.canUseAssistant && (
              <button
                type="button"
                onClick={onToggleAssistant}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full border text-xs font-medium transition-colors ${
                  assistantOpen
                    ? 'bg-[var(--accent-deep)] text-white border-[var(--accent-deep)]'
                    : 'bg-subtle text-ink-secondary border-line hover:text-ink'
                }`}
              >
                <PanelRight className="w-3.5 h-3.5" />
                Clinical Assistant
              </button>
            )}
            {onStartConsultation && caps.canConsult && (
              <button
                type="button"
                onClick={onStartConsultation}
                className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition-colors"
              >
                <Stethoscope className="w-3.5 h-3.5" />
                Start consultation
              </button>
            )}
          </div>
        </div>
      )}

      {/* Fallback button when rendered standalone in unit tests without tab bar */}
      {!onSelectTab && (
        <div className="px-5 py-3 border-t border-line flex justify-end">
          <button
            type="button"
            onClick={onToggleAssistant}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-line bg-subtle text-xs font-medium text-ink"
          >
            <PanelRight className="w-3.5 h-3.5" />
            Clinical Assistant
          </button>
        </div>
      )}
    </section>
  );
}

export function PatientChartWorkspace({
  patient,
  openPatients,
  activeTab,
  openConflicts,
  assistantOpen,
  userRole = 'PHYSICIAN',
  onSelectTab,
  onSelectPatient,
  onClosePatientTab,
  onBackToRoster,
  onOpenCommandPalette,
  onOpenDrawer,
  onToggleAssistant,
  onStartConsultation,
  onOpenPharmacy,
  onOpenSync,
  onRefresh,
  onNotify,
}: PatientChartWorkspaceProps) {
  const caps = getRoleCapabilities(userRole);
  const effectiveTab = activeTab === 'soap' && !caps.canViewSoapNotes ? 'overview' : activeTab;
  const latest = patient.vitals[0];

  if (!caps.canViewClinicalChart) {
    const initials = `${patient.firstName[0] ?? ''}${patient.lastName[0] ?? ''}`.toUpperCase();
    const isMva = userRole === 'MEDICAL_VA';
    return (
      <div className="px-4 lg:px-6 pb-8 pt-2 space-y-5 max-w-[1440px]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[28px] font-bold tracking-tight text-ink leading-tight">
              {isMva ? 'Patient Coordination' : 'Patient Registration'}
            </h1>
            <button
              type="button"
              onClick={onBackToRoster}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline mt-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All patients
            </button>
          </div>
          {isMva && caps.canUseAssistant && (
            <button
              type="button"
              onClick={onToggleAssistant}
              className={`inline-flex items-center gap-1.5 h-9 px-4 rounded-full text-[13px] font-semibold transition-colors shadow-sm ${
                assistantOpen
                  ? 'bg-[var(--accent-deep)] text-white'
                  : 'bg-accent hover:bg-accent-hover text-white'
              }`}
            >
              <PanelRight className="w-4 h-4" />
              Pre-Visit &amp; Follow-Up Support
            </button>
          )}
        </div>

        <section className="panel-card">
          <div className="p-6 flex flex-wrap items-center gap-4 bg-gradient-to-r from-[#5B1226] to-[#881D3A] text-white">
            <div className="w-16 h-16 rounded-full bg-white/15 text-white font-bold text-lg flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div>
              <h2 className="text-[22px] font-bold text-white">
                {patient.lastName}, {patient.firstName}
              </h2>
              <div className="text-xs text-white/80 mt-1">
                {patient.sex === 'F' ? 'Female' : patient.sex === 'M' ? 'Male' : 'Other'} · {patient.age} yrs · DOB <span className="font-mono">{patient.dob}</span> · <span className="font-mono font-semibold text-white">{patient.mrn}</span>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <div className="text-ink-muted">Phone</div>
                <div className="font-mono text-ink mt-1">{patient.phone}</div>
              </div>
              <div>
                <div className="text-ink-muted">Primary Facility</div>
                <div className="text-ink font-medium mt-1">{patient.primaryFacilityName}</div>
              </div>
              <div>
                <div className="text-ink-muted">Address</div>
                <div className="text-ink mt-1">{patient.address}</div>
              </div>
              <div>
                <div className="text-ink-muted">Emergency Contact</div>
                <div className="text-ink mt-1">{patient.emergencyContact}</div>
              </div>
            </div>

            <div className="panel-card-warm p-4 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-accent shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-ink">
                  {isMva
                    ? 'Care Coordination View — Clinical Privacy Boundary'
                    : 'Administrative View — Clinical Privacy Boundary'}
                </div>
                <p className="text-xs text-ink-secondary mt-0.5">
                  {isMva
                    ? 'Clinical notes, lab results, vitals, and prescribing remain restricted to licensed clinicians. Use Pre-Visit & Follow-Up Support for intake checklists and medication reminder schedules.'
                    : 'Allergies, diagnoses, lab results, vitals, medications, and clinical notes are restricted to licensed care team roles.'}
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="px-4 lg:px-6 pb-8 pt-2 space-y-5 max-w-[1440px]">
      {/* Page Header & Multi-Patient Pills */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-ink leading-tight">
            Medical Records
          </h1>
          <div className="flex flex-wrap items-center gap-2 mt-1.5">
            <button
              type="button"
              onClick={onBackToRoster}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All patients
            </button>
            <span className="text-ink-muted text-xs">·</span>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {openPatients.map((p) => {
                const active = p.id === patient.id;
                return (
                  <span
                    key={p.id}
                    className={`inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full text-[11.5px] border whitespace-nowrap ${
                      active
                        ? 'bg-[var(--accent-deep)] border-[var(--accent-deep)] text-white font-semibold'
                        : 'bg-surface border-line text-ink-secondary hover:text-ink'
                    }`}
                  >
                    <button type="button" onClick={() => onSelectPatient(p.id)}>
                      {p.lastName}, {p.firstName[0]}.
                    </button>
                    {openPatients.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onClosePatientTab(p.id)}
                        aria-label={`Close ${p.lastName}, ${p.firstName}`}
                        className={active ? 'text-white/75 hover:text-white' : 'text-ink-muted hover:text-ink'}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                );
              })}
              <button
                type="button"
                onClick={onOpenCommandPalette}
                aria-label="Find patient"
                className="h-6 w-6 rounded-full border border-dashed border-line-strong flex items-center justify-center text-ink-muted hover:text-ink bg-surface"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-surface border border-line hover:border-line-strong text-[13px] font-medium text-ink shadow-sm"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
          {caps.canPrescribe && (
            <button
              type="button"
              onClick={() => onOpenDrawer('eprescribe')}
              className="no-print inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-surface border border-line hover:border-line-strong text-[13px] font-medium text-ink shadow-sm"
            >
              <Pill className="w-3.5 h-3.5 text-accent" />
              E-Prescribe
            </button>
          )}
        </div>
      </div>

      {/* Pinned Patient Profile Card with Integrated Tab Bar */}
      <PatientChartHeader
        patient={patient}
        assistantOpen={assistantOpen}
        activeTab={effectiveTab}
        userRole={userRole}
        onSelectTab={onSelectTab}
        onOpenDrawer={onOpenDrawer}
        onToggleAssistant={onToggleAssistant}
        onStartConsultation={onStartConsultation}
      />

      {/* 6-Card Clinical Bento Overview */}
      {effectiveTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* Card 1: Allergies */}
          <section className="panel-card-warm p-5 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[15.5px] font-semibold text-ink">Allergies</h2>
                <div className="text-[11.5px] text-ink-muted">{patient.allergies.length} recorded</div>
              </div>
              {caps.canAddAllergy && (
                <button
                  type="button"
                  onClick={() => onOpenDrawer('allergy')}
                  aria-label="Add allergy"
                  className="w-8 h-8 rounded-full bg-surface hover:bg-accent-tint text-ink-secondary hover:text-accent border border-line/60 flex items-center justify-center"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>

            {patient.allergies.length === 0 ? (
              <div className="p-3.5 rounded-2xl bg-normal-bg text-normal text-xs font-medium">
                No known drug allergies
              </div>
            ) : (
              <div className="space-y-2.5">
                {patient.allergies.map((a) => {
                  const severe = a.severity === 'SEVERE';
                  return (
                    <div
                      key={a.id}
                      className={`p-3.5 rounded-2xl flex items-start justify-between gap-2 ${
                        severe ? 'bg-[#7F1D1D] text-white' : 'bg-[#5A3218] text-white'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <ShieldAlert className={`w-4 h-4 shrink-0 mt-0.5 ${severe ? 'text-[#FCA5A5]' : 'text-[#FDE68A]'}`} />
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-white truncate">{a.substance}</div>
                          <div className="text-[11.5px] text-white/80 truncate">{a.reaction}</div>
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 bg-white/15 text-white">
                        {severe ? 'Severe' : a.severity === 'MODERATE' ? 'Moderate' : 'Mild'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Card 2: Diagnoses */}
          <section className="panel-card-stone p-5 space-y-3.5">
            <div>
              <h2 className="text-[15.5px] font-semibold text-ink">Diagnoses</h2>
              <div className="text-[11.5px] text-ink-muted">Active problem list · ICD-10</div>
            </div>
            <ul className="divide-y divide-line">
              {patient.problems.map((prob) => (
                <li key={prob.code} className="py-2.5 flex items-center justify-between gap-2.5 text-xs">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="font-mono text-[11px] font-semibold px-2 py-1 rounded-full bg-subtle text-ink-secondary shrink-0">
                      {prob.code}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-ink truncate">{prob.label}</div>
                      <div className="font-mono text-[11px] text-ink-muted mt-0.5">Since {prob.onsetDate}</div>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-warning-bg text-warning shrink-0">
                    {prob.status === 'ACTIVE' ? 'Active' : 'Resolved'}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* Card 3: Lab results */}
          <section className="panel-card p-5 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[15.5px] font-semibold text-ink">Lab results</h2>
                <div className="text-[11.5px] text-ink-muted">{patient.labs.length} recorded</div>
              </div>
              <span className="w-8 h-8 rounded-full bg-subtle text-ink-secondary flex items-center justify-center">
                <FlaskConical className="w-4 h-4" />
              </span>
            </div>
            <div className="divide-y divide-line">
              {patient.labs.slice(0, 4).map((l) => (
                <div key={l.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-ink truncate">{l.testName}</div>
                    <div className="font-mono text-[10.5px] text-ink-muted">Ref {l.refLow}–{l.refHigh} {l.unit}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <LabRangeBar value={l.value} refLow={l.refLow} refHigh={l.refHigh} flag={l.flag} />
                    <span className={`font-mono text-[13px] font-bold ${l.flag === 'H' ? 'text-critical' : l.flag === 'L' ? 'text-warning' : 'text-ink'}`}>
                      {l.value}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                        l.flag === 'H' ? 'bg-critical-bg text-critical' : l.flag === 'L' ? 'bg-warning-bg text-warning' : 'bg-normal-bg text-normal'
                      }`}
                    >
                      {l.flag === 'H' ? 'High' : l.flag === 'L' ? 'Low' : 'Normal'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Card 4: Current medications */}
          <section className="panel-card-stone p-5 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[15.5px] font-semibold text-ink">Current medications</h2>
                <div className="text-[11.5px] text-ink-muted">{patient.prescriptions.length} active</div>
              </div>
              {caps.canPrescribe && (
                <button
                  type="button"
                  onClick={() => onOpenDrawer('eprescribe')}
                  aria-label="Add prescription"
                  className="w-8 h-8 rounded-full bg-surface hover:bg-accent-tint text-ink-secondary hover:text-accent border border-line/60 flex items-center justify-center"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="space-y-2.5">
              {patient.prescriptions.slice(0, 4).map((rx, idx) => (
                <div key={rx.id} className="flex items-center justify-between gap-3 py-1">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${MED_ICON_TONES[idx % MED_ICON_TONES.length]}`}>
                      <Pill className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-ink truncate">
                        {rx.substitutedDrug ?? rx.drugName} {rx.dosage}
                      </div>
                      <div className="text-[11.5px] text-ink-muted truncate">
                        {rx.instructions || `${rx.route} ${rx.frequency}`}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] font-medium text-ink-muted shrink-0">
                    {rx.status === 'FLAGGED_INTERACTION' ? (
                      <span className="text-critical font-semibold">Alert</span>
                    ) : (
                      `${rx.refills} refills`
                    )}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Card 5: Vitals snapshot */}
          <section className="panel-card-warm p-5 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[15.5px] font-semibold text-ink">Vitals snapshot</h2>
                <div className="text-[11.5px] text-ink-muted">
                  {latest ? formatShortDate(latest.recordedAt) : 'None recorded'}
                </div>
              </div>
              {caps.canRecordVitals && (
                <button
                  type="button"
                  onClick={() => onOpenDrawer('vitals')}
                  aria-label="Record vitals"
                  className="w-8 h-8 rounded-full bg-surface hover:bg-accent-tint text-ink-secondary hover:text-accent border border-line/60 flex items-center justify-center"
                >
                  <Activity className="w-4 h-4" />
                </button>
              )}
            </div>
            {!latest ? (
              <div className="text-xs text-ink-muted">No vitals on file.</div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3.5 rounded-2xl bg-surface border border-line/70">
                  <div className="text-[11px] text-ink-muted">Blood pressure</div>
                  <div className={`font-mono text-[17px] font-bold mt-0.5 ${latest.systolicBp >= 140 ? 'text-warning' : 'text-ink'}`}>
                    {latest.systolicBp}/{latest.diastolicBp}
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-surface border border-line/70">
                  <div className="text-[11px] text-ink-muted">Heart rate</div>
                  <div className="font-mono text-[17px] font-bold text-ink mt-0.5">{latest.heartRate} bpm</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-surface border border-line/70">
                  <div className="text-[11px] text-ink-muted">SpO2</div>
                  <div className="font-mono text-[17px] font-bold text-ink mt-0.5">{latest.spo2}%</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-surface border border-line/70">
                  <div className="text-[11px] text-ink-muted">Weight</div>
                  <div className="font-mono text-[17px] font-bold text-ink mt-0.5">{latest.weightKg.toFixed(1)} kg</div>
                </div>
              </div>
            )}
          </section>

          {/* Card 6: Visits & clinical notes timeline */}
          {caps.canViewSoapNotes && (
            <section className="panel-card p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[15.5px] font-semibold text-ink">Visits &amp; clinical notes</h2>
                  <div className="text-[11.5px] text-ink-muted">{patient.encounters.length} recorded</div>
                </div>
                {caps.canDraftEncounter && (
                  <button
                    type="button"
                    onClick={() => onOpenDrawer('soap')}
                    aria-label="New SOAP note"
                    className="w-8 h-8 rounded-full bg-subtle hover:bg-accent-tint text-ink-secondary hover:text-accent flex items-center justify-center"
                  >
                    <FileText className="w-4 h-4" />
                  </button>
                )}
              </div>
              {patient.encounters.length === 0 ? (
                <div className="text-xs text-ink-muted">No encounters recorded.</div>
              ) : (
                <div className="space-y-3">
                  {patient.encounters.slice(0, 3).map((enc, idx) => (
                    <button
                      key={enc.id}
                      type="button"
                      onClick={() => onSelectTab('soap')}
                      className="w-full text-left flex items-start gap-2.5 group"
                    >
                      <span className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${idx === 0 ? 'bg-accent' : 'bg-line-strong'}`} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-ink group-hover:text-accent truncate">
                            {enc.chiefComplaint}
                          </span>
                          <span className="font-mono text-[11px] text-ink-muted shrink-0">
                            {formatShortDate(enc.signedAt ?? enc.updatedAt)}
                          </span>
                        </div>
                        <div className="text-[11.5px] text-ink-muted">{enc.authorName}</div>
                        {idx === 0 && (
                          <div className="mt-2 p-2.5 rounded-2xl bg-accent-tint/70 text-[12px] text-ink leading-relaxed line-clamp-3">
                            {enc.assessment}
                          </div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {effectiveTab !== 'overview' && (
        <div className="-mx-4 lg:-mx-5">
          {effectiveTab === 'feed' && (
            <ChartFeedView
              patient={patient}
              openConflicts={openConflicts}
              onSelectTab={onSelectTab}
              onOpenPharmacy={onOpenPharmacy}
              onOpenSync={onOpenSync}
            />
          )}
          {effectiveTab === 'vitals' && (
            <VitalsLabsView
              patient={patient}
              onRecordVitals={() => onOpenDrawer('vitals')}
            />
          )}
          {effectiveTab === 'soap' && caps.canViewSoapNotes && (
            <SoapEncountersView
              patient={patient}
              onNewEncounter={() => onOpenDrawer('soap')}
            />
          )}
          {effectiveTab === 'medications' && (
            <MedicationsView
              patient={patient}
              onEPrescribe={() => onOpenDrawer('eprescribe')}
            />
          )}
          {effectiveTab === 'allergies' && (
            <AllergiesView
              patient={patient}
              onAddAllergy={() => onOpenDrawer('allergy')}
            />
          )}
          {effectiveTab === 'preventive' && (
            <PreventiveCareView
              patient={patient}
              canRecord={caps.canRecordImmunization}
              onRefresh={onRefresh}
              onNotify={onNotify}
            />
          )}
        </div>
      )}
    </div>
  );
}

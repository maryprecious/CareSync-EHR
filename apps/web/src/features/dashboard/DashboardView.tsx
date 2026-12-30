import { useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  Calendar,
  Download,
  Plus,
  Users,
  Activity,
  CheckCircle2,
  AlertOctagon,
  Clock,
  FileDown,
  X,
} from 'lucide-react';
import {
  getRoleCapabilities,
  type AuthUser,
  type FacilityRecord,
  type PatientSummary,
  type SyncConflictRecord,
} from '@caresync/shared';
import type { QueueOrderItem } from '../../lib/demoEngine';

interface DashboardViewProps {
  user: AuthUser;
  patients: PatientSummary[];
  facilities: FacilityRecord[];
  pharmacyOrders: QueueOrderItem[];
  conflicts: SyncConflictRecord[];
  onOpenPatient: (id: string) => void;
  onStartConsultation: (id?: string) => void;
  onNavigate: (section: 'patients' | 'pharmacy' | 'sync' | 'consultation') => void;
}

const AVATAR_TONES = [
  'bg-accent-tint text-accent',
  'bg-subtle text-ink-secondary',
  'bg-normal-bg text-normal',
  'bg-warning-bg text-warning',
];

const RING_COLORS = ['#5B1226', '#881D3A', '#D97757', '#16A34A'];

export function DashboardView({
  user,
  patients,
  facilities,
  pharmacyOrders,
  conflicts,
  onOpenPatient,
  onStartConsultation,
  onNavigate,
}: DashboardViewProps) {
  const caps = getRoleCapabilities(user.role);
  const canSeePharmacy = caps.allowedSections.includes('pharmacy');
  const canSeeClinical = caps.canViewClinicalChart;
  const [exportOpen, setExportOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ALERT'>('ALL');
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [customTasks, setCustomTasks] = useState<
    Array<{ id: string; title: string; meta: string; priority: 'Urgent' | 'High' | 'Normal' }>
  >([
    { id: 't-1', title: 'Review HbA1c & potassium', meta: 'Mensah, Ama · Due 11:00 AM', priority: 'Urgent' },
    { id: 't-2', title: 'Check Warfarin INR ratio', meta: 'Okafor, Robert · Lab 3.1 (H)', priority: 'High' },
    { id: 't-3', title: 'Confirm asthma follow-up', meta: 'Nair, Priya · Due 3:00 PM', priority: 'Normal' },
  ]);
  const [addingTask, setAddingTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');

  const greetingName = user.fullName.startsWith('Dr.')
    ? `Dr. ${user.fullName.replace(/^Dr\.\s*/i, '').split(' ').pop()}`
    : user.fullName.split(' ')[0];

  const dispensed = pharmacyOrders.filter((o) => o.status === 'DISPENSED').length;
  const activeRx = pharmacyOrders.filter((o) => o.status === 'PENDING_VERIFICATION' || o.status === 'VERIFIED').length;
  const flaggedRx = pharmacyOrders.filter((o) => o.status === 'FLAGGED_INTERACTION').length;
  const totalOrders = Math.max(pharmacyOrders.length, 1);

  const onlineSites = facilities.filter((f) => f.syncStatus === 'ONLINE').length;
  const totalSites = Math.max(facilities.length, 1);
  const openConflicts = conflicts.filter((c) => c.status === 'OPEN').length;
  const syncPct = Math.round(((totalSites - Math.min(openConflicts, totalSites - 1)) / totalSites) * 100);

  const flaggedPatients = patients.filter((p) => p.abnormalLabCount > 0).length;
  const returningPatients = Math.max(patients.length - flaggedPatients, 0);

  const barDoneH = Math.max(22, Math.round((dispensed / totalOrders) * 76));
  const barActiveH = Math.max(18, Math.round((activeRx / totalOrders) * 76));
  const barFlagH = Math.max(12, Math.round((flaggedRx / totalOrders) * 76));
  const retPct = patients.length > 0 ? Math.max(25, Math.round((returningPatients / patients.length) * 100)) : 60;

  const arcLen = 110;
  const arcOffset = arcLen - (arcLen * Math.min(Math.max(syncPct, 12), 100)) / 100;

  const scheduleRows = patients
    .filter((p) => (statusFilter === 'ALERT' ? p.abnormalLabCount > 0 || p.severeAllergyCount > 0 : true))
    .slice(0, 5)
    .map((p, idx) => ({
      patient: p,
      time: ['09:15 am', '10:30 am', '11:00 am', '01:30 pm', '02:45 pm'][idx] ?? '03:30 pm',
      doctor: idx % 2 === 0 ? 'Dr. K. Boateng' : 'Hannah Lindqvist, RN',
      dept: idx % 2 === 0 ? 'Internal Medicine' : 'Triage & Follow-up',
      tags: p.primaryDiagnosis.split('&').map((s) => s.trim().slice(0, 14)).slice(0, 2),
      status: idx === 0 ? 'Completed' : idx === 1 ? 'In progress' : 'Scheduled',
      tone: AVATAR_TONES[idx % AVATAR_TONES.length],
    }));

  const activityRings = [
    { name: 'Chronic Follow-up', value: 38, count: 48 },
    { name: 'Medication Review', value: 24, count: 31 },
    { name: 'Acute Visits', value: 22, count: 28 },
    { name: 'Lab Reconciliation', value: 16, count: 21 },
  ];

  const opsRows = [
    { name: 'Central General Hospital', sub: 'Primary inpatient & outpatient', dept: 'Hospital', shift: '24/7 Active', done: 9, cap: 10, status: 'Online' },
    { name: 'Harborview Pharmacy', sub: 'Elena Vasquez, PharmD', dept: 'Dispensing', shift: '08:00 – 18:00', done: dispensed + activeRx, cap: Math.max(pharmacyOrders.length, 6), status: flaggedRx > 0 ? 'Reviewing' : 'Online' },
    { name: 'Westside Community Clinic', sub: 'Hannah Lindqvist, RN', dept: 'Outpatient', shift: '07:30 – 16:30', done: totalSites - openConflicts, cap: totalSites, status: openConflicts > 0 ? 'Sync review' : 'Online' },
  ];

  function toggleTask(id: string) {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    setCustomTasks((prev) => [
      { id: `t-${Date.now()}`, title: newTaskTitle.trim(), meta: 'Added today', priority: 'Normal' },
      ...prev,
    ]);
    setNewTaskTitle('');
    setAddingTask(false);
  }

  function downloadCsv() {
    const header = 'MRN,Patient,Age,Sex,Primary Diagnosis,Severe Allergies,Abnormal Labs,Active Meds\n';
    const rows = patients
      .map((p) => `${p.mrn},"${p.lastName}, ${p.firstName}",${p.age},${p.sex},"${p.primaryDiagnosis}","${p.severeAllergies.join('; ')}",${p.abnormalLabCount},${p.activeMedCount}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'caresync-summary.csv';
    a.click();
    URL.revokeObjectURL(url);
    setExportOpen(false);
  }

  const openTaskCount = customTasks.filter((t) => !checkedIds.has(t.id)).length;

  return (
    <div className="px-4 lg:px-6 pb-8 pt-2 space-y-5 max-w-[1440px]">
      {/* Greeting & Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-ink leading-tight">
            Good morning, {greetingName}
          </h1>
          <p className="text-[13.5px] text-ink-secondary mt-1">
            <span className="font-semibold text-accent">{patients.length} active patients</span>
            {canSeePharmacy && (
              <> · {activeRx + flaggedRx} pharmacy order{activeRx + flaggedRx === 1 ? '' : 's'} pending</>
            )}
            {' '}·{' '}
            <span className={openConflicts > 0 ? 'font-semibold text-critical' : ''}>
              {openConflicts} open sync conflict{openConflicts === 1 ? '' : 's'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter((f) => (f === 'ALL' ? 'ALERT' : 'ALL'))}
            className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border text-[13px] font-medium transition-colors shadow-sm ${
              statusFilter === 'ALERT'
                ? 'bg-accent-tint border-accent/30 text-accent'
                : 'bg-surface border-line text-ink hover:border-line-strong'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            {statusFilter === 'ALERT' ? 'Flagged only' : 'Today'}
          </button>

          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-surface border border-line hover:border-line-strong text-[13px] font-medium text-ink transition-colors shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>

          {caps.canConsult && (
            <button
              type="button"
              onClick={() => onStartConsultation()}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-accent hover:bg-accent-hover text-white text-[13px] font-semibold transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              New consultation
            </button>
          )}
        </div>
      </div>

      {/* Visual KPI Cards with Bespoke Micro-Graphics */}
      <div className={`grid grid-cols-1 ${canSeePharmacy ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-4`}>
        {canSeePharmacy && (
          <button
            type="button"
            onClick={() => onNavigate('pharmacy')}
            className="panel-card-pine p-5 text-left hover:brightness-105 transition-all flex items-center justify-between gap-4"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 mb-3">
                <span className="w-8 h-8 rounded-full bg-white/15 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </span>
                <span className="text-[13.5px] font-semibold text-white">Pharmacy orders</span>
              </div>
              <div className="font-mono text-[32px] font-bold leading-none text-white tracking-tight">
                {pharmacyOrders.length}
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-3 text-[11.5px] text-white/75">
                <span className="inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#4ADE80]" />
                  {dispensed} done
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FBBF24]" />
                  {activeRx} active
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FB7185]" />
                  {flaggedRx} flagged
                </span>
              </div>
            </div>

            <div className="flex items-end gap-2 h-20 shrink-0 pr-1" aria-hidden="true">
              <div className="w-4 rounded-full bg-[#4ADE80]" style={{ height: `${barDoneH}px` }} />
              <div className="w-4 rounded-full bg-[#FBBF24]" style={{ height: `${barActiveH}px` }} />
              <div className="w-4 rounded-full bg-[#FB7185]" style={{ height: `${barFlagH}px` }} />
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={() => onNavigate('patients')}
          className="panel-card-hero p-5 text-left hover:brightness-105 transition-all flex items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 mb-3">
              <span className="w-8 h-8 rounded-full bg-white/15 text-white flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </span>
              <span className="text-[13.5px] font-semibold text-white">Active roster</span>
            </div>
            <div className="font-mono text-[32px] font-bold leading-none text-white tracking-tight">
              {patients.length}
            </div>
            <div className="mt-3 text-[11.5px] text-white/80">
              {flaggedPatients} with abnormal H/L labs
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 pr-1" aria-hidden="true">
            <div className="text-right space-y-3 text-[11px]">
              <div className="text-white font-medium whitespace-nowrap">{returningPatients} stable</div>
              <div className="text-white/75 whitespace-nowrap">{flaggedPatients} flagged</div>
            </div>
            <div className="w-5 h-20 rounded-full bg-white/20 overflow-hidden flex flex-col justify-end border border-white/20">
              <div className="w-full rounded-full bg-[#F9D5DE]" style={{ height: `${retPct}%` }} />
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('sync')}
          className="panel-card-ink p-5 text-left hover:brightness-105 transition-all flex items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 mb-3">
              <span className="w-8 h-8 rounded-full bg-white/15 text-white flex items-center justify-center shrink-0">
                <Activity className="w-4 h-4" />
              </span>
              <span className="text-[13.5px] font-semibold text-white">Facility sync</span>
            </div>
            <div className="font-mono text-[32px] font-bold leading-none text-white tracking-tight">
              {onlineSites} <span className="text-white/60 text-[22px] font-medium">/ {totalSites}</span>
            </div>
            <div className="mt-3 text-[11.5px] text-white/75">
              {openConflicts > 0 ? `${openConflicts} conflict(s) pending merge` : 'All records synchronized'}
            </div>
          </div>

          <div className="relative w-24 h-14 shrink-0" aria-hidden="true">
            <svg viewBox="0 0 100 58" className="w-full h-full">
              <path
                d="M 12 50 A 38 38 0 0 1 88 50"
                fill="none"
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="10"
                strokeLinecap="round"
              />
              <path
                d="M 12 50 A 38 38 0 0 1 88 50"
                fill="none"
                stroke={openConflicts > 0 ? '#FBBF24' : '#F9D5DE'}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={arcLen}
                strokeDashoffset={arcOffset}
              />
            </svg>
            <div className="absolute inset-x-0 bottom-0.5 text-center leading-none">
              <div className="font-mono text-xs font-bold text-white">{syncPct}%</div>
              <div className="text-[9.5px] text-white/65 mt-0.5">sync health</div>
            </div>
          </div>
        </button>
      </div>

      {/* Main Operational Bento */}
      <div className="grid lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 space-y-4 min-w-0">
          {canSeeClinical && (
            <section className="panel-card">
              <div className="card-header-dark px-5 py-3.5 flex items-center justify-between gap-2">
                <h2 className="text-[15px] font-semibold text-white">Today&apos;s clinical schedule</h2>
                {caps.canConsult && (
                  <button
                    type="button"
                    onClick={() => onStartConsultation()}
                    aria-label="Add consultation"
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="table-head-band border-b border-line">
                      <th className="table-header-cell px-5 py-2.5">Time</th>
                      <th className="table-header-cell px-3 py-2.5">Patient</th>
                      <th className="table-header-cell px-3 py-2.5">Clinician</th>
                      <th className="table-header-cell px-3 py-2.5">Focus</th>
                      <th className="table-header-cell px-3 py-2.5">Status</th>
                      <th className="table-header-cell px-5 py-2.5 text-right">Safety</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {scheduleRows.map((row) => {
                      const initials = `${row.patient.firstName[0] ?? ''}${row.patient.lastName[0] ?? ''}`.toUpperCase();
                      const statusClass =
                        row.status === 'Completed'
                          ? 'bg-normal-bg text-normal'
                          : row.status === 'In progress'
                            ? 'bg-warning-bg text-warning'
                            : 'bg-accent-tint text-accent';
                      return (
                        <tr
                          key={row.patient.id}
                          onClick={() => onOpenPatient(row.patient.id)}
                          className="clinical-row cursor-pointer even:bg-subtle/45 hover:bg-subtle transition-colors"
                        >
                          <td className="px-5 py-3 font-mono text-xs text-ink-secondary whitespace-nowrap">
                            {row.time}
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-2.5">
                              <span className={`w-8 h-8 rounded-full text-[11px] font-semibold flex items-center justify-center shrink-0 ${row.tone}`}>
                                {initials}
                              </span>
                              <span className="font-semibold text-[13px] text-ink whitespace-nowrap">
                                {row.patient.firstName} {row.patient.lastName}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="text-[12.5px] font-medium text-ink whitespace-nowrap">{row.doctor}</div>
                            <div className="text-[11px] text-ink-muted whitespace-nowrap">{row.dept}</div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex flex-wrap gap-1">
                              {row.tags.map((t) => (
                                <span
                                  key={t}
                                  className="px-2 py-0.5 rounded-full bg-subtle text-ink-secondary text-[11px] font-medium whitespace-nowrap"
                                >
                                  {t}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${statusClass}`}>
                              {row.status}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right whitespace-nowrap">
                            {row.patient.severeAllergyCount > 0 ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-critical">
                                <AlertOctagon className="w-3.5 h-3.5" />
                                {row.patient.severeAllergies[0]}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-normal">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Clear
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="panel-card">
            <div className="card-header-dark px-5 py-3.5 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-white">Site &amp; team operations</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="table-head-band border-b border-line">
                    <th className="table-header-cell px-5 py-2.5">Site / Lead</th>
                    <th className="table-header-cell px-3 py-2.5">Unit</th>
                    <th className="table-header-cell px-3 py-2.5">Hours</th>
                    <th className="table-header-cell px-3 py-2.5">Throughput</th>
                    <th className="table-header-cell px-5 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {opsRows.map((op) => {
                    const pct = Math.min(100, Math.round((op.done / Math.max(op.cap, 1)) * 100));
                    const tone =
                      op.status === 'Online'
                        ? 'bg-normal-bg text-normal'
                        : 'bg-warning-bg text-warning';
                    return (
                      <tr key={op.name} className="clinical-row even:bg-subtle/45">
                        <td className="px-5 py-3">
                          <div className="text-[13px] font-semibold text-ink">{op.name}</div>
                          <div className="text-[11px] text-ink-muted">{op.sub}</div>
                        </td>
                        <td className="px-3 py-3 text-xs text-ink-secondary">{op.dept}</td>
                        <td className="px-3 py-3 font-mono text-xs text-ink-secondary whitespace-nowrap">
                          {op.shift}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2.5 min-w-[110px]">
                            <div className="flex-1 h-2 rounded-full bg-[var(--chart-track)] overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: op.status === 'Online' ? 'var(--accent)' : 'var(--chart-amber)',
                                }}
                              />
                            </div>
                            <span className="font-mono text-[11px] text-ink-secondary">
                              {op.done}/{op.cap}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${tone}`}>
                            {op.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="lg:col-span-4 space-y-4 min-w-0">
          <section className="panel-card-stone p-5">
            <div className="flex items-start justify-between mb-2">
              <div>
                <h2 className="text-[15px] font-semibold text-ink">Patient activity</h2>
                <div className="text-[11.5px] text-ink-muted">December · all sites</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 mt-3">
              <div className="relative w-36 h-36 shrink-0 mx-auto">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={activityRings}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={66}
                      paddingAngle={4}
                      cornerRadius={6}
                      strokeWidth={0}
                    >
                      {activityRings.map((_, idx) => (
                        <Cell key={idx} fill={RING_COLORS[idx % RING_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-strong)',
                        borderRadius: '10px',
                        fontSize: 12,
                        color: 'var(--text-primary)',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-[10px] text-ink-muted">This month</span>
                  <span className="font-mono text-[20px] font-bold text-ink leading-tight">128</span>
                </div>
              </div>

              <ul className="flex-1 min-w-[130px] space-y-2.5 text-xs">
                {activityRings.map((seg, idx) => (
                  <li key={seg.name} className="space-y-0.5">
                    <div className="flex items-center gap-1.5 font-medium text-ink">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: RING_COLORS[idx % RING_COLORS.length] }}
                      />
                      <span className="truncate">{seg.name}</span>
                    </div>
                    <div className="pl-3.5 text-[11px] font-mono text-ink-muted">
                      {seg.value}% · {seg.count} visits
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="panel-card-warm p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-ink">Pending tasks</h2>
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-full bg-critical-bg text-critical text-[11px] font-semibold font-mono border border-line/60">
                  {openTaskCount} open
                </span>
                <button
                  type="button"
                  onClick={() => setAddingTask((v) => !v)}
                  aria-label="Add task"
                  className="w-7 h-7 rounded-full bg-surface hover:bg-accent-tint text-ink-secondary hover:text-accent border border-line/60 flex items-center justify-center"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {addingTask && (
              <form onSubmit={handleAddTask} className="flex gap-2">
                <input
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Add clinical task..."
                  className="flex-1 h-8 px-3 rounded-lg bg-subtle border border-line text-xs text-ink focus:outline-none focus:border-accent"
                />
                <button
                  type="submit"
                  className="h-8 px-3 rounded-lg bg-accent text-white text-xs font-medium"
                >
                  Add
                </button>
              </form>
            )}

            <div className="divide-y divide-line">
              {customTasks.map((t) => {
                const done = checkedIds.has(t.id);
                const pillTone =
                  t.priority === 'Urgent'
                    ? 'bg-critical-bg text-critical'
                    : t.priority === 'High'
                      ? 'bg-warning-bg text-warning'
                      : 'bg-subtle text-ink-secondary';
                return (
                  <label
                    key={t.id}
                    className="py-2.5 flex items-start justify-between gap-2.5 cursor-pointer"
                  >
                    <span className="flex items-start gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={done}
                        onChange={() => toggleTask(t.id)}
                        className="mt-1 accent-[var(--accent)]"
                      />
                      <span className="min-w-0">
                        <span className={`block text-[13px] font-medium ${done ? 'line-through text-ink-muted' : 'text-ink'}`}>
                          {t.title}
                        </span>
                        <span className="flex items-center gap-1 text-[11px] text-ink-muted mt-0.5">
                          <Clock className="w-3 h-3 shrink-0" />
                          {t.meta}
                        </span>
                      </span>
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold shrink-0 ${pillTone}`}>
                      {t.priority}
                    </span>
                  </label>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {exportOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => setExportOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-surface border border-line rounded-2xl shadow-xl text-center overflow-hidden relative"
          >
            <div className="bg-gradient-to-r from-[#5B1226] to-[#7D1B36] text-white p-5 relative">
              <button
                type="button"
                onClick={() => setExportOpen(false)}
                aria-label="Close"
                className="absolute right-4 top-4 p-1.5 rounded-full text-white/80 hover:text-white bg-white/15 hover:bg-white/25"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="w-12 h-12 rounded-2xl bg-white/15 text-white mx-auto flex items-center justify-center mb-3">
                <FileDown className="w-6 h-6" />
              </div>
              <h3 className="text-[16px] font-semibold text-white">Export Summary</h3>
            </div>
            <div className="p-5">
              <p className="text-xs text-ink-secondary mb-5">
                Download active patient roster and status flags as CSV.
              </p>
              <button
                type="button"
                onClick={downloadCsv}
                className="w-full h-10 rounded-full bg-accent hover:bg-accent-hover text-white text-sm font-semibold"
              >
                Download CSV
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

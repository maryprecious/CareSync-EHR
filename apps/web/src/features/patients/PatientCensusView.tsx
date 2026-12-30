import { useState } from 'react';
import {
  Search,
  AlertOctagon,
  Users,
  FlaskConical,
  Pill,
  Stethoscope,
  Download,
  Plus,
} from 'lucide-react';
import { getRoleCapabilities, type FacilityRecord, type PatientSummary, type UserRole } from '@caresync/shared';

interface PatientCensusViewProps {
  patients: PatientSummary[];
  facilities: FacilityRecord[];
  userRole?: UserRole;
  onOpenPatient: (id: string) => void;
  onStartConsultation?: (id?: string) => void;
}

type Segment = 'ALL' | 'FLAGGED' | 'ALLERGY' | 'ACTIVE_RX';

const AVATAR_TONES = [
  'bg-accent-tint text-accent',
  'bg-subtle text-ink-secondary',
  'bg-normal-bg text-normal',
  'bg-warning-bg text-warning',
];

export function PatientCensusView({
  patients,
  facilities,
  userRole = 'PHYSICIAN',
  onOpenPatient,
  onStartConsultation,
}: PatientCensusViewProps) {
  const caps = getRoleCapabilities(userRole);
  const canSeeClinical = caps.canViewClinicalChart;
  const [segment, setSegment] = useState<Segment>('ALL');
  const [search, setSearch] = useState('');
  const [facilityFilter, setFacilityFilter] = useState('ALL');

  const flaggedCount = patients.filter((p) => p.abnormalLabCount > 0).length;
  const severeAllergyCount = patients.filter((p) => p.severeAllergyCount > 0).length;
  const activeRxCount = patients.filter((p) => p.activeMedCount > 0).length;
  const totalAbnormalLabs = patients.reduce((acc, p) => acc + p.abnormalLabCount, 0);
  const totalMeds = patients.reduce((acc, p) => acc + p.activeMedCount, 0);

  const filtered = patients
    .filter((p) => (facilityFilter === 'ALL' ? true : p.primaryFacilityId === facilityFilter))
    .filter((p) => {
      if (segment === 'FLAGGED') return p.abnormalLabCount > 0;
      if (segment === 'ALLERGY') return p.severeAllergyCount > 0;
      if (segment === 'ACTIVE_RX') return p.activeMedCount > 0;
      return true;
    })
    .filter((p) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return `${p.firstName} ${p.lastName} ${p.mrn} ${p.primaryDiagnosis} ${p.phone}`.toLowerCase().includes(q);
    });

  function exportCsv() {
    const header = 'MRN,Patient,Sex,Age,Phone,Diagnosis,Severe Allergies,Flagged Labs,Active Meds,Facility\n';
    const rows = filtered
      .map((p) => `${p.mrn},"${p.lastName}, ${p.firstName}",${p.sex},${p.age},"${p.phone}","${p.primaryDiagnosis}","${p.severeAllergies.join('; ')}",${p.abnormalLabCount},${p.activeMedCount},"${p.primaryFacilityName}"`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'caresync-patients.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const segments: Array<{ id: Segment; label: string; count: number }> = canSeeClinical
    ? [
        { id: 'ALL', label: 'All patients', count: patients.length },
        { id: 'FLAGGED', label: 'Flagged labs', count: flaggedCount },
        { id: 'ALLERGY', label: 'Severe allergy', count: severeAllergyCount },
        { id: 'ACTIVE_RX', label: 'Active Rx', count: activeRxCount },
      ]
    : [{ id: 'ALL', label: 'All patients', count: patients.length }];

  return (
    <div className="px-4 lg:px-6 pb-8 pt-2 space-y-5 max-w-[1440px]">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-ink leading-tight">
            Patients
          </h1>
          <p className="text-[13.5px] text-ink-secondary mt-1">
            <span className="font-semibold text-ink">{patients.length} patients</span> registered across{' '}
            {facilities.length || 3} facilities
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-surface border border-line hover:border-line-strong text-[13px] font-medium text-ink shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
          {onStartConsultation && (
            <button
              type="button"
              onClick={() => onStartConsultation()}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-accent hover:bg-accent-hover text-white text-[13px] font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" />
              New consultation
            </button>
          )}
        </div>
      </div>

      {/* Compact Register Health KPI Pills */}
      {canSeeClinical && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="panel-card-hero px-5 py-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs text-white/80">Total patients</div>
              <div className="font-mono text-[22px] font-bold text-white leading-tight">{patients.length}</div>
            </div>
          </div>

          <div className="panel-card-plum px-5 py-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-white/15 text-[#FCA5A5] flex items-center justify-center shrink-0">
              <AlertOctagon className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs text-white/75">Severe allergies</div>
              <div className="font-mono text-[22px] font-bold text-white leading-tight">{severeAllergyCount}</div>
            </div>
          </div>

          <div className="panel-card-ink px-5 py-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-white/15 text-[#FDE68A] flex items-center justify-center shrink-0">
              <FlaskConical className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs text-white/75">Flagged H/L labs</div>
              <div className="font-mono text-[22px] font-bold text-white leading-tight">{totalAbnormalLabs}</div>
            </div>
          </div>

          <div className="panel-card-pine px-5 py-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-white/15 text-[#86EFAC] flex items-center justify-center shrink-0">
              <Pill className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs text-white/75">Active orders</div>
              <div className="font-mono text-[22px] font-bold text-white leading-tight">{totalMeds}</div>
            </div>
          </div>
        </div>
      )}

      {/* Main Rich Patients Table */}
      <section className="panel-card">
        <div className="card-header-dark px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {segments.map((seg) => {
              const active = segment === seg.id;
              return (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => setSegment(seg.id)}
                  className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-accent text-white font-semibold'
                      : 'bg-white/10 text-white/80 hover:bg-white/15 hover:text-white'
                  }`}
                >
                  <span>{seg.label}</span>
                  <span
                    className={`font-mono text-[10.5px] font-semibold px-1.5 py-0.5 rounded-full ${
                      active ? 'bg-white/20 text-white' : 'bg-white/10 text-white/75'
                    }`}
                  >
                    {seg.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-white/60 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search patients..."
                className="h-9 pl-9 pr-3.5 w-52 rounded-full bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-white/45"
              />
            </div>
            <select
              aria-label="Filter by facility"
              value={facilityFilter}
              onChange={(e) => setFacilityFilter(e.target.value)}
              className="h-9 px-3.5 rounded-full bg-surface border border-line text-xs font-medium text-ink focus:outline-none focus:border-accent"
            >
              <option value="ALL">All facilities</option>
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="table-head-band border-b border-line">
                <th className="table-header-cell px-5 py-3">Patient</th>
                <th className="table-header-cell px-3 py-3">Patient ID</th>
                <th className="table-header-cell px-3 py-3">Contact &amp; Site</th>
                {canSeeClinical && (
                  <>
                    <th className="table-header-cell px-3 py-3">Primary Diagnosis</th>
                    <th className="table-header-cell px-3 py-3">Allergies</th>
                    <th className="table-header-cell px-3 py-3">Status</th>
                  </>
                )}
                {!canSeeClinical && (
                  <th className="table-header-cell px-3 py-3">Clinical Record</th>
                )}
                {caps.canConsult && (
                  <th className="table-header-cell px-5 py-3 text-right">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={canSeeClinical ? (caps.canConsult ? 7 : 6) : 4} className="px-5 py-10 text-center text-xs text-ink-muted">
                    No patients match current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((p, idx) => {
                  const initials = `${p.firstName[0] ?? ''}${p.lastName[0] ?? ''}`.toUpperCase();
                  return (
                    <tr
                      key={p.id}
                      onClick={() => onOpenPatient(p.id)}
                      className="clinical-row cursor-pointer even:bg-subtle/45 hover:bg-subtle transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-full text-xs font-semibold flex items-center justify-center shrink-0 ${AVATAR_TONES[idx % AVATAR_TONES.length]}`}>
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-[13.5px] text-ink whitespace-nowrap">
                              {p.firstName} {p.lastName}
                            </div>
                            <div className="text-[11.5px] text-ink-muted whitespace-nowrap">
                              {p.sex === 'F' ? 'Female' : p.sex === 'M' ? 'Male' : 'Other'} · {p.age} yrs
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 font-mono text-xs font-medium text-ink-secondary whitespace-nowrap">
                        {p.mrn}
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="font-mono text-xs text-ink whitespace-nowrap">{p.phone}</div>
                        <div className="text-[11.5px] text-ink-muted whitespace-nowrap">{p.primaryFacilityName}</div>
                      </td>
                      {canSeeClinical ? (
                        <>
                          <td className="px-3 py-3.5 text-[13px] text-ink">{p.primaryDiagnosis}</td>
                          <td className="px-3 py-3.5 whitespace-nowrap">
                            {p.severeAllergyCount > 0 ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold rounded-full px-2.5 py-0.5 bg-critical-bg text-critical">
                                <AlertOctagon className="w-3 h-3" />
                                {p.severeAllergies.join(', ')}
                              </span>
                            ) : p.allergyCount > 0 ? (
                              <span className="text-[11px] rounded-full px-2.5 py-0.5 bg-warning-bg text-warning font-semibold">
                                {p.allergyCount} moderate
                              </span>
                            ) : (
                              <span className="text-[11px] rounded-full px-2.5 py-0.5 bg-subtle text-ink-muted font-medium">
                                NKDA
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3.5 whitespace-nowrap">
                            {p.abnormalLabCount > 0 ? (
                              <div>
                                <span className="inline-block text-[11px] font-semibold rounded-full px-2.5 py-0.5 bg-warning-bg text-warning">
                                  Review labs
                                </span>
                                <div className="text-[11px] text-ink-muted mt-0.5 font-mono">
                                  {p.abnormalLabCount} H/L flagged
                                </div>
                              </div>
                            ) : (
                              <div>
                                <span className="inline-block text-[11px] font-semibold rounded-full px-2.5 py-0.5 bg-normal-bg text-normal">
                                  Stable
                                </span>
                                <div className="text-[11px] text-ink-muted mt-0.5 font-mono">
                                  {p.activeMedCount} active Rx
                                </div>
                              </div>
                            )}
                          </td>
                        </>
                      ) : (
                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <span className="inline-block text-[11px] font-medium rounded-full px-2.5 py-0.5 bg-subtle text-ink-secondary">
                            Restricted
                          </span>
                        </td>
                      )}
                      {caps.canConsult && (
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onStartConsultation) onStartConsultation(p.id);
                              else onOpenPatient(p.id);
                            }}
                            title="Start consultation"
                            aria-label={`Start consultation for ${p.firstName} ${p.lastName}`}
                            className="w-8 h-8 rounded-full bg-subtle hover:bg-accent-tint text-ink-secondary hover:text-accent inline-flex items-center justify-center transition-colors"
                          >
                            <Stethoscope className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-line flex items-center justify-between text-xs text-ink-muted">
          <span>Showing {filtered.length} of {patients.length} patients</span>
          <span className="font-mono">Synthetic roster</span>
        </div>
      </section>
    </div>
  );
}

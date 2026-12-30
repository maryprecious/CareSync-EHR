import { useState } from 'react';
import { Users, CheckCircle2, Coffee, Activity } from 'lucide-react';
import {
  getRoleCapabilities,
  type AuthUser,
  type FacilityRecord,
  type StaffAvailability,
  type StaffProfileRecord,
} from '@caresync/shared';
import { apiClient } from '../../lib/apiClient';
import { roleLabel } from '../../lib/format';

interface StaffDirectoryViewProps {
  staff: StaffProfileRecord[];
  facilities: FacilityRecord[];
  user: AuthUser;
  onRefresh: () => void;
  onNotify: (msg: string, tone: 'success' | 'warning' | 'error' | 'info') => void;
}

export function StaffDirectoryView({
  staff,
  facilities,
  user,
  onRefresh,
  onNotify,
}: StaffDirectoryViewProps) {
  const caps = getRoleCapabilities(user.role);
  const [facilityFilter, setFacilityFilter] = useState('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered =
    facilityFilter === 'ALL' ? staff : staff.filter((s) => s.facilityId === facilityFilter);

  const onDuty = staff.filter((s) => s.availability === 'AVAILABLE' || s.availability === 'IN_CONSULT').length;
  const offCount = staff.filter((s) => s.availability === 'ON_BREAK' || s.availability === 'OFF_DUTY').length;
  const avgLoad =
    staff.length > 0
      ? Math.round(
          (staff.reduce((acc, s) => acc + s.activePatients / Math.max(s.capacity, 1), 0) / staff.length) * 100,
        )
      : 0;

  async function changeAvailability(id: string, availability: StaffAvailability) {
    setBusyId(id);
    try {
      await apiClient.updateStaff(id, { availability });
      onNotify('Staff availability updated.', 'success');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update staff status.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="px-4 lg:px-6 pb-8 pt-2 space-y-5 max-w-[1440px]">
      <div>
        <h1 className="text-[28px] font-bold tracking-tight text-ink leading-tight">
          Staff &amp; Shifts
        </h1>
        <p className="text-[13.5px] text-ink-secondary mt-1">
          {staff.length} team members across {facilities.length || 3} facilities
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="panel-card-hero px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/80">Team members</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{staff.length}</div>
          </div>
        </div>

        <div className="panel-card-pine px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#86EFAC] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">On duty</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{onDuty}</div>
          </div>
        </div>

        <div className="panel-card-plum px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#FCA5A5] flex items-center justify-center shrink-0">
            <Coffee className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">On break / off</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{offCount}</div>
          </div>
        </div>

        <div className="panel-card-ink px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#FDE68A] flex items-center justify-center shrink-0">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">Avg workload</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{avgLoad}%</div>
          </div>
        </div>
      </div>

      <section className="panel-card">
        <div className="card-header-dark px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[14px] font-semibold text-white">
            Team Directory <span className="font-mono font-normal text-white/70 ml-1">{filtered.length}</span>
          </h2>
          <select
            aria-label="Filter by facility"
            value={facilityFilter}
            onChange={(e) => setFacilityFilter(e.target.value)}
            className="h-8 px-3 rounded-full bg-surface border border-line text-xs font-medium text-ink"
          >
            <option value="ALL">All facilities</option>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="table-head-band border-b border-line">
                <th className="table-header-cell px-5 py-3">Member</th>
                <th className="table-header-cell px-3 py-3">Department / Site</th>
                <th className="table-header-cell px-3 py-3">Shift</th>
                <th className="table-header-cell px-3 py-3">Workload</th>
                <th className="table-header-cell px-5 py-3 text-right">Availability</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((m) => {
                const pct = Math.min(100, Math.round((m.activePatients / Math.max(m.capacity, 1)) * 100));
                const initials = m.fullName
                  .split(/\s+/)
                  .filter((w) => !w.includes('.'))
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join('')
                  .toUpperCase();
                const tone =
                  m.availability === 'AVAILABLE'
                    ? 'bg-normal-bg text-normal'
                    : m.availability === 'IN_CONSULT'
                      ? 'bg-accent-tint text-accent'
                      : m.availability === 'ON_BREAK'
                        ? 'bg-warning-bg text-warning'
                        : 'bg-subtle text-ink-muted';
                return (
                  <tr key={m.id} className="clinical-row even:bg-subtle/45 hover:bg-subtle">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="w-9 h-9 rounded-full bg-[var(--accent-deep)] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                          {initials}
                        </span>
                        <div>
                          <div className="font-semibold text-[13.5px] text-ink">{m.fullName}</div>
                          <div className="text-[11.5px] text-ink-muted">{roleLabel(m.role)} · {m.title}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="text-[13px] text-ink font-medium">{m.department}</div>
                      <div className="text-[11.5px] text-ink-muted">{m.facilityName}</div>
                    </td>
                    <td className="px-3 py-3.5 font-mono text-xs text-ink-secondary whitespace-nowrap">
                      {m.shiftHours}
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="flex items-center gap-2.5 min-w-[120px]">
                        <div className="flex-1 h-2 rounded-full bg-[var(--chart-track)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-accent"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-mono text-[11px] text-ink-secondary">
                          {m.activePatients}/{m.capacity}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      {caps.canManageStaff ? (
                        <select
                          aria-label={`Availability for ${m.fullName}`}
                          disabled={busyId === m.id}
                          value={m.availability}
                          onChange={(e) => changeAvailability(m.id, e.target.value as StaffAvailability)}
                          className="h-8 px-2.5 rounded-full bg-surface border border-line-strong text-xs font-medium text-ink"
                        >
                          <option value="AVAILABLE">Available</option>
                          <option value="IN_CONSULT">In consult</option>
                          <option value="ON_BREAK">On break</option>
                          <option value="OFF_DUTY">Off duty</option>
                        </select>
                      ) : (
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${tone}`}>
                          {m.availability.replace('_', ' ')}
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
    </div>
  );
}


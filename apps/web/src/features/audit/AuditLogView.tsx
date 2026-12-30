import { useState } from 'react';
import { Activity, Pill, RefreshCw, ShieldCheck } from 'lucide-react';
import type { AuditLogRecord } from '@caresync/shared';
import { formatClinicalTimestamp, roleLabel } from '../../lib/format';

export function AuditLogView({ logs }: { logs: AuditLogRecord[] }) {
  const [roleFilter, setRoleFilter] = useState('ALL');
  const filtered = roleFilter === 'ALL' ? logs : logs.filter((l) => l.actorRole === roleFilter);
  const clinicalCount = logs.filter(
    (l) =>
      l.entityType === 'ENCOUNTER' ||
      l.entityType === 'VITAL' ||
      l.entityType === 'LAB' ||
      l.entityType === 'ALLERGY',
  ).length;
  const pharmacyCount = logs.filter((l) => l.entityType === 'PRESCRIPTION').length;
  const syncCount = logs.filter(
    (l) => l.entityType === 'SYNC' || l.entityType === 'SYNC_CONFLICT',
  ).length;

  return (
    <div className="px-4 lg:px-6 pb-8 pt-2 space-y-5 max-w-[1440px]">
      <h1 className="text-[28px] font-bold tracking-tight text-ink leading-tight">Audit Log</h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="panel-card-hero px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/80">Total events</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{logs.length}</div>
          </div>
        </div>

        <div className="panel-card-ink px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center shrink-0">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">Clinical events</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{clinicalCount}</div>
          </div>
        </div>

        <div className="panel-card-pine px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#86EFAC] flex items-center justify-center shrink-0">
            <Pill className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">Pharmacy events</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{pharmacyCount}</div>
          </div>
        </div>

        <div className="panel-card-plum px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#FDE68A] flex items-center justify-center shrink-0">
            <RefreshCw className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">Sync &amp; conflicts</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{syncCount}</div>
          </div>
        </div>
      </div>

      <section className="panel-card">
        <div className="card-header-dark px-5 py-3.5 flex items-center justify-between gap-2">
          <h2 className="text-[14px] font-semibold text-white">
            Audit Log <span className="font-mono font-normal text-white/70 ml-1">{filtered.length}</span>
          </h2>
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-8 px-3 rounded-full bg-surface border border-line text-xs font-medium text-ink"
          >
            <option value="ALL">All roles</option>
            <option value="PHYSICIAN">Physician</option>
            <option value="PHARMACIST">Pharmacist</option>
            <option value="NURSE">Nurse</option>
            <option value="MEDICAL_VA">Medical VA</option>
            <option value="ADMIN">Operations Admin</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="table-head-band border-b border-line">
                <th className="table-header-cell px-4 py-2.5">Time</th>
                <th className="table-header-cell px-3 py-2.5">Actor</th>
                <th className="table-header-cell px-3 py-2.5">Action</th>
                <th className="table-header-cell px-4 py-2.5">Event</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((log) => (
                <tr key={log.id} className="clinical-row even:bg-subtle/45 hover:bg-subtle">
                  <td className="px-4 py-2 font-mono text-xs text-ink-muted whitespace-nowrap">
                    {formatClinicalTimestamp(log.createdAt)}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <div className="text-xs font-medium text-ink">{log.actorName}</div>
                    <div className="text-[11px] text-ink-muted">{roleLabel(log.actorRole)}</div>
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px] text-ink-secondary whitespace-nowrap">
                    {log.action}
                  </td>
                  <td className="px-4 py-2 text-xs text-ink">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

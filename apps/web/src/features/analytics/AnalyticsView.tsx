import { useState } from 'react';
import {
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, CheckCircle2, AlertTriangle, RefreshCw, Search } from 'lucide-react';
import type { AuditLogRecord, PatientSummary, SyncConflictRecord } from '@caresync/shared';
import type { QueueOrderItem } from '../../lib/demoEngine';
import { formatShortDate } from '../../lib/format';

interface AnalyticsViewProps {
  patients: PatientSummary[];
  pharmacyOrders: QueueOrderItem[];
  conflicts: SyncConflictRecord[];
  auditLogs: AuditLogRecord[];
}

const SPLINE_DATA = [
  { day: '12 Dec', completed: 42, alerts: 18 },
  { day: '15 Dec', completed: 64, alerts: 24 },
  { day: '18 Dec', completed: 51, alerts: 14 },
  { day: '21 Dec', completed: 78, alerts: 22 },
  { day: '24 Dec', completed: 62, alerts: 16 },
  { day: '27 Dec', completed: 89, alerts: 19 },
  { day: '30 Dec', completed: 84, alerts: 11 },
];

const DONUT_COLORS = ['#881D3A', '#1F2937', '#D97757', '#C97B90'];

export function AnalyticsView({
  patients,
  pharmacyOrders,
  conflicts,
  auditLogs,
}: AnalyticsViewProps) {
  const [search, setSearch] = useState('');

  const diagnosisCounts = [
    { name: 'Cardiometabolic', value: 46 },
    { name: 'Respiratory', value: 24 },
    { name: 'Renal & Heme', value: 18 },
    { name: 'Infectious', value: 12 },
  ];

  const dispensedCount = pharmacyOrders.filter((o) => o.status === 'DISPENSED').length;
  const flaggedCount = pharmacyOrders.filter((o) => o.status === 'FLAGGED_INTERACTION').length;
  const resolvedConflicts = conflicts.filter((c) => c.status === 'RESOLVED').length;

  const filteredLogs = auditLogs.filter((l) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${l.actorName} ${l.action} ${l.summary}`.toLowerCase().includes(q);
  });

  return (
    <div className="p-5 lg:p-6 space-y-5 max-w-[1440px]">
      <h1 className="text-[24px] font-semibold tracking-tight text-ink">Analytics</h1>

      <div className="grid lg:grid-cols-12 gap-5">
        <section className="panel-card lg:col-span-8 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-[16px] font-semibold text-ink">Clinical Activity</h2>
              <div className="flex items-center gap-6 mt-2">
                <div>
                  <div className="text-[11px] text-ink-muted">Completed Orders</div>
                  <div className="text-[22px] font-bold font-mono text-ink leading-tight">
                    {468 + dispensedCount}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-ink-muted">Safety Alerts</div>
                  <div className="text-[22px] font-bold font-mono text-ink leading-tight">
                    {112 + flaggedCount}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs text-ink-secondary">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--chart-emerald)]" />
                Completed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-accent" />
                Alerts
              </span>
            </div>
          </div>

          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={SPLINE_DATA} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="var(--border-hairline)" vertical={false} />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    borderRadius: '10px',
                    fontSize: 12,
                    color: 'var(--text-primary)',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="completed"
                  name="Completed"
                  stroke="var(--chart-emerald)"
                  strokeWidth={2.25}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="alerts"
                  name="Safety Alerts"
                  stroke="var(--accent)"
                  strokeWidth={2.25}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="panel-card lg:col-span-4 p-5 flex flex-col justify-between">
          <h2 className="text-[16px] font-semibold text-ink mb-4">Key Metrics</h2>
          <div className="divide-y divide-line flex-1 flex flex-col justify-around">
            {[
              { icon: Activity, label: 'Roster Size', value: String(patients.length), tone: 'bg-accent-tint text-accent' },
              { icon: CheckCircle2, label: 'Rx Dispensed', value: String(dispensedCount), tone: 'bg-normal-bg text-normal' },
              { icon: AlertTriangle, label: 'Flagged Orders', value: String(flaggedCount), tone: 'bg-critical-bg text-critical' },
              { icon: RefreshCw, label: 'Conflicts Merged', value: String(resolvedConflicts), tone: 'bg-subtle text-ink-secondary' },
            ].map((metric) => {
              const Icon = metric.icon;
              return (
                <div key={metric.label} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${metric.tone}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-[13px] font-medium text-ink">{metric.label}</span>
                  </div>
                  <span className="font-mono text-[20px] font-bold text-ink">{metric.value}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <section className="panel-card lg:col-span-5 p-5">
          <h2 className="text-[16px] font-semibold text-ink mb-3">Diagnosis Distribution</h2>
          <div className="flex flex-wrap items-center gap-4">
            <div className="w-44 h-44 shrink-0 mx-auto">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={diagnosisCounts}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={2}
                    strokeWidth={0}
                  >
                    {diagnosisCounts.map((_, idx) => (
                      <Cell key={idx} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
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
            </div>
            <ul className="flex-1 min-w-[140px] space-y-2.5 text-xs">
              {diagnosisCounts.map((d, idx) => (
                <li key={d.name} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-ink-secondary">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                    />
                    {d.name}
                  </span>
                  <span className="font-mono font-semibold text-ink">{d.value}%</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-5 pt-4 border-t border-line space-y-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-ink-secondary font-medium">Generic substitution rate</span>
                <span className="font-mono font-semibold text-ink">68%</span>
              </div>
              <div className="h-2 rounded-full bg-[var(--chart-track)] overflow-hidden">
                <div className="h-full rounded-full bg-[var(--chart-emerald)]" style={{ width: '68%' }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-ink-secondary font-medium">On-time encounter sign-off</span>
                <span className="font-mono font-semibold text-ink">92%</span>
              </div>
              <div className="h-2 rounded-full bg-[var(--chart-track)] overflow-hidden">
                <div className="h-full rounded-full bg-accent" style={{ width: '92%' }} />
              </div>
            </div>
          </div>
        </section>

        <section className="panel-card lg:col-span-7">
          <div className="px-5 py-4 border-b border-line flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold text-ink">Recent Activity</h2>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search activity..."
                className="h-8 pl-8 pr-3 w-48 rounded-lg bg-subtle border border-line text-xs text-ink focus:outline-none focus:border-accent"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line bg-subtle/50">
                  <th className="table-header-cell px-5 py-2.5">Date</th>
                  <th className="table-header-cell px-3 py-2.5">Clinician</th>
                  <th className="table-header-cell px-5 py-2.5">Event</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredLogs.slice(0, 7).map((log) => (
                  <tr key={log.id} className="clinical-row hover:bg-subtle/50">
                    <td className="px-5 py-2.5 font-mono text-xs text-ink-muted whitespace-nowrap">
                      {formatShortDate(log.createdAt)}
                    </td>
                    <td className="px-3 py-2.5 text-xs font-medium text-ink whitespace-nowrap">
                      {log.actorName}
                    </td>
                    <td className="px-5 py-2.5 text-xs text-ink-secondary">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}


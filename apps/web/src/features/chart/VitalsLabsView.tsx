import { useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus } from 'lucide-react';
import type { PatientDetail } from '@caresync/shared';
import { formatClinicalTimestamp, formatDayMonth } from '../../lib/format';
import { LabRangeBar } from '../../components/LabRangeBar';

export function VitalsLabsView({
  patient,
  onRecordVitals,
}: {
  patient: PatientDetail;
  onRecordVitals: () => void;
}) {
  const [metric, setMetric] = useState<'bp' | 'heartRate' | 'spo2' | 'weightKg'>('bp');
  const [onlyAbnormal, setOnlyAbnormal] = useState(false);

  const chartData = [...patient.vitals]
    .reverse()
    .map((v) => ({ ...v, label: formatDayMonth(v.recordedAt) }));

  const filteredLabs = onlyAbnormal ? patient.labs.filter((l) => l.flag !== 'N') : patient.labs;

  return (
    <div className="p-4 lg:p-5 space-y-4 max-w-[1440px]">
      <section className="panel-card">
        <div className="card-header-dark px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <h2 className="text-xs font-semibold text-white">Vitals Trends</h2>
            <div className="flex items-center gap-0.5 bg-white/10 rounded-full p-0.5">
              {[
                { id: 'bp', label: 'BP' },
                { id: 'heartRate', label: 'HR' },
                { id: 'spo2', label: 'SpO2' },
                { id: 'weightKg', label: 'Weight' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMetric(item.id as typeof metric)}
                  className={`px-2.5 py-0.5 text-[11px] rounded-full transition-colors ${
                    metric === item.id
                      ? 'bg-accent text-white font-semibold'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={onRecordVitals}
            className="inline-flex items-center gap-1 h-7 px-3 rounded-full bg-accent hover:bg-accent-hover text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            Record
          </button>
        </div>

        <div className="p-4 h-56 w-full">
          {chartData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-ink-muted">
              No readings.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--border-hairline)" strokeDasharray="2 2" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={{ stroke: 'var(--border-hairline)' }} tickLine={false} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} width={38} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    borderRadius: '6px',
                    fontSize: 12,
                    color: 'var(--text-primary)',
                  }}
                />
                {metric === 'bp' ? (
                  <>
                    <Line type="monotone" dataKey="systolicBp" name="Systolic (mmHg)" stroke="var(--accent)" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="diastolicBp" name="Diastolic (mmHg)" stroke="var(--text-secondary)" strokeWidth={1.5} dot={{ r: 2.5 }} />
                  </>
                ) : (
                  <Line
                    type="monotone"
                    dataKey={metric}
                    name={metric === 'heartRate' ? 'Heart Rate (bpm)' : metric === 'spo2' ? 'SpO2 (%)' : 'Weight (kg)'}
                    stroke="var(--accent)"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="overflow-x-auto border-t border-line">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="table-head-band border-b border-line">
                <th className="table-header-cell px-4 py-2">Recorded</th>
                <th className="table-header-cell px-3 py-2">BP</th>
                <th className="table-header-cell px-3 py-2">HR</th>
                <th className="table-header-cell px-3 py-2">RR</th>
                <th className="table-header-cell px-3 py-2">Temp</th>
                <th className="table-header-cell px-3 py-2">SpO2</th>
                <th className="table-header-cell px-3 py-2">Weight</th>
                <th className="table-header-cell px-4 py-2">By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {patient.vitals.map((v) => (
                <tr key={v.id} className="clinical-row even:bg-subtle/45 hover:bg-subtle">
                  <td className="px-4 py-2 font-mono text-xs text-ink-muted whitespace-nowrap">
                    {formatClinicalTimestamp(v.recordedAt)}
                  </td>
                  <td className={`px-3 py-2 font-mono text-xs ${v.systolicBp >= 140 ? 'text-critical font-semibold' : 'text-ink'}`}>
                    {v.systolicBp}/{v.diastolicBp}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-ink">{v.heartRate}</td>
                  <td className="px-3 py-2 font-mono text-xs text-ink">{v.respiratoryRate}</td>
                  <td className="px-3 py-2 font-mono text-xs text-ink">{v.temperatureC.toFixed(1)}</td>
                  <td className="px-3 py-2 font-mono text-xs text-ink">{v.spo2}%</td>
                  <td className="px-3 py-2 font-mono text-xs text-ink">{v.weightKg.toFixed(1)}</td>
                  <td className="px-4 py-2 text-xs text-ink-secondary">{v.recordedBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel-card">
        <div className="card-header-dark px-5 py-3 flex items-center justify-between">
          <h2 className="text-xs font-semibold text-white">
            Lab Results <span className="font-mono font-normal text-white/70 ml-1">{filteredLabs.length}</span>
          </h2>
          <label className="inline-flex items-center gap-1.5 text-xs text-white/85 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyAbnormal}
              onChange={(e) => setOnlyAbnormal(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            Flagged only
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="table-head-band border-b border-line">
                <th className="table-header-cell px-4 py-2">Code</th>
                <th className="table-header-cell px-3 py-2">Test</th>
                <th className="table-header-cell px-3 py-2">Category</th>
                <th className="table-header-cell px-3 py-2 text-right">Result</th>
                <th className="table-header-cell px-3 py-2">Range</th>
                <th className="table-header-cell px-3 py-2">Flag</th>
                <th className="table-header-cell px-3 py-2">Reference</th>
                <th className="table-header-cell px-4 py-2 text-right">Collected</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredLabs.map((l) => (
                <tr key={l.id} className="clinical-row even:bg-subtle/45 hover:bg-subtle">
                  <td className="px-4 py-2 font-mono text-xs text-ink-muted">{l.testCode}</td>
                  <td className="px-3 py-2 font-medium text-ink">{l.testName}</td>
                  <td className="px-3 py-2 text-xs text-ink-secondary">{l.category}</td>
                  <td className="px-3 py-2 text-right font-mono text-xs text-ink">
                    {l.value} <span className="text-ink-muted">{l.unit}</span>
                  </td>
                  <td className="px-3 py-2">
                    <LabRangeBar value={l.value} refLow={l.refLow} refHigh={l.refHigh} flag={l.flag} />
                  </td>
                  <td className="px-3 py-2">
                    {l.flag === 'H' ? (
                      <span className="font-mono text-[10.5px] font-semibold rounded px-1.5 py-0.5 bg-critical-bg text-critical">H</span>
                    ) : l.flag === 'L' ? (
                      <span className="font-mono text-[10.5px] font-semibold rounded px-1.5 py-0.5 bg-warning-bg text-warning">L</span>
                    ) : (
                      <span className="font-mono text-[10.5px] text-ink-muted">N</span>
                    )}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-ink-muted">
                    {l.refLow}–{l.refHigh} {l.unit}
                  </td>
                  <td className="px-4 py-2 font-mono text-xs text-ink-muted text-right whitespace-nowrap">
                    {formatClinicalTimestamp(l.collectedAt)}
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

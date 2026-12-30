import { useMemo, useState } from 'react';
import {
  FileText,
  FlaskConical,
  Pill,
  Activity,
  AlertOctagon,
  Search,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  EncounterRecord,
  LabResultRecord,
  PatientDetail,
  PrescriptionRecord,
  SyncConflictRecord,
  VitalSignRecord,
} from '@caresync/shared';
import { formatClinicalTimestamp, formatShortDate, statusLabel } from '../../lib/format';
import { LabRangeBar } from '../../components/LabRangeBar';
import type { ChartTab } from './PatientChartWorkspace';

type FeedCategory = 'ALL' | 'NOTE' | 'LAB' | 'RX' | 'VITAL';

type FeedItem =
  | { id: string; kind: 'NOTE'; ts: string; data: EncounterRecord }
  | { id: string; kind: 'LAB'; ts: string; dateKey: string; data: LabResultRecord[] }
  | { id: string; kind: 'RX'; ts: string; data: PrescriptionRecord }
  | { id: string; kind: 'VITAL'; ts: string; data: VitalSignRecord };

interface ChartFeedViewProps {
  patient: PatientDetail;
  openConflicts: SyncConflictRecord[];
  onSelectTab: (tab: ChartTab) => void;
  onOpenPharmacy: () => void;
  onOpenSync: () => void;
}

export function ChartFeedView({
  patient,
  openConflicts,
  onSelectTab,
  onOpenPharmacy,
  onOpenSync,
}: ChartFeedViewProps) {
  const [filter, setFilter] = useState<FeedCategory>('ALL');
  const [search, setSearch] = useState('');
  const [expandedNoteId, setExpandedNoteId] = useState<string | null>(
    patient.encounters[0]?.id ?? null,
  );

  const flaggedRx = patient.prescriptions.filter((r) => r.status === 'FLAGGED_INTERACTION');
  const abnormalLabs = patient.labs.filter((l) => l.flag !== 'N');
  const patientConflicts = openConflicts.filter((c) => c.patientMrn === patient.mrn);
  const hasActions = flaggedRx.length > 0 || abnormalLabs.length > 0 || patientConflicts.length > 0;

  const feedItems = useMemo<FeedItem[]>(() => {
    const items: FeedItem[] = [];

    for (const enc of patient.encounters) {
      items.push({ id: `note-${enc.id}`, kind: 'NOTE', ts: enc.signedAt ?? enc.updatedAt, data: enc });
    }

    // Group labs collected on the same calendar day into a single clinical panel card
    const labGroups = new Map<string, LabResultRecord[]>();
    for (const lab of patient.labs) {
      const dateKey = lab.collectedAt.slice(0, 10);
      const bucket = labGroups.get(dateKey) ?? [];
      bucket.push(lab);
      labGroups.set(dateKey, bucket);
    }
    for (const [dateKey, labs] of labGroups.entries()) {
      items.push({ id: `lab-${dateKey}`, kind: 'LAB', ts: labs[0].collectedAt, dateKey, data: labs });
    }

    for (const rx of patient.prescriptions) {
      items.push({ id: `rx-${rx.id}`, kind: 'RX', ts: rx.createdAt, data: rx });
    }

    for (const v of patient.vitals.slice(0, 4)) {
      items.push({ id: `vit-${v.id}`, kind: 'VITAL', ts: v.recordedAt, data: v });
    }

    const q = search.trim().toLowerCase();
    return items
      .filter((item) => (filter === 'ALL' ? true : item.kind === filter))
      .filter((item) => {
        if (!q) return true;
        if (item.kind === 'NOTE') {
          return `${item.data.chiefComplaint} ${item.data.assessment} ${item.data.icd10Codes.join(' ')} ${item.data.authorName}`.toLowerCase().includes(q);
        }
        if (item.kind === 'LAB') {
          return item.data.some((l) => `${l.testName} ${l.testCode} ${l.category}`.toLowerCase().includes(q));
        }
        if (item.kind === 'RX') {
          return `${item.data.drugName} ${item.data.genericName} ${item.data.rxNumber}`.toLowerCase().includes(q);
        }
        return `${item.data.recordedBy} ${item.data.systolicBp}/${item.data.diastolicBp}`.toLowerCase().includes(q);
      })
      .sort((a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime());
  }, [patient, filter, search]);

  return (
    <div className="px-4 lg:px-5 space-y-3.5">
      {/* Requiring Action Strip */}
      {hasActions && (
        <div className="panel-card card-header-dark px-4 py-3 flex flex-wrap items-center gap-2">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-white/75 mr-1">
            Requiring Action
          </span>
          {flaggedRx.length > 0 && (
            <button
              type="button"
              onClick={onOpenPharmacy}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#7F1D1D] text-white text-xs font-semibold hover:brightness-110 transition-all"
            >
              <AlertOctagon className="w-3.5 h-3.5 text-[#FCA5A5]" />
              {flaggedRx.length} flagged Rx ({flaggedRx[0].drugName})
            </button>
          )}
          {abnormalLabs.length > 0 && (
            <button
              type="button"
              onClick={() => onSelectTab('vitals')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#5A3218] text-white text-xs font-semibold hover:brightness-110 transition-all"
            >
              <FlaskConical className="w-3.5 h-3.5 text-[#FDE68A]" />
              {abnormalLabs.length} abnormal lab{abnormalLabs.length === 1 ? '' : 's'}
            </button>
          )}
          {patientConflicts.length > 0 && (
            <button
              type="button"
              onClick={onOpenSync}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#6B1630] text-white text-xs font-semibold hover:brightness-110 transition-all"
            >
              {patientConflicts.length} sync conflict{patientConflicts.length === 1 ? '' : 's'}
            </button>
          )}
        </div>
      )}

      {/* Filter & in-chart search */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {(
            [
              ['ALL', 'All'],
              ['NOTE', 'Notes'],
              ['LAB', 'Labs'],
              ['RX', 'Meds'],
              ['VITAL', 'Vitals'],
            ] as Array<[FeedCategory, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`h-7 px-2.5 rounded-md text-xs border transition-colors ${
                filter === id
                  ? 'bg-accent text-white border-accent font-medium'
                  : 'bg-surface border-line text-ink-secondary hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-ink-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter chart..."
            className="h-7 pl-8 pr-2.5 w-48 rounded-md bg-surface border border-line text-xs text-ink focus:outline-none focus:border-accent"
          />
        </div>
      </div>

      {/* Unified Chronological Clinical Feed */}
      {feedItems.length === 0 ? (
        <div className="panel-card px-4 py-10 text-center text-xs text-ink-muted">
          No chart events match current filter.
        </div>
      ) : (
        <div className="space-y-2.5">
          {feedItems.map((item) => {
            if (item.kind === 'NOTE') {
              const enc = item.data;
              const open = expandedNoteId === enc.id;
              return (
                <article key={item.id} className="panel-card">
                  <button
                    type="button"
                    onClick={() => setExpandedNoteId(open ? null : enc.id)}
                    className={`w-full px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-left transition-all ${
                      open
                        ? 'bg-gradient-to-r from-[#5B1226] to-[#7D1B36] text-white'
                        : 'card-header-dark hover:brightness-110'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-white/85 shrink-0" />
                      <span className="font-semibold text-[13px] text-white">{enc.chiefComplaint}</span>
                      {enc.icd10Codes.map((code) => (
                        <span
                          key={code}
                          className="font-mono text-[10.5px] bg-white/15 border border-white/20 rounded-full px-2 py-0.5 text-white"
                        >
                          {code}
                        </span>
                      ))}
                      <span
                        className={`text-[10.5px] font-semibold rounded-full px-2 py-0.5 ${
                          enc.status === 'SIGNED'
                            ? 'bg-[#17352F] text-[#86EFAC]'
                            : 'bg-[#5A3218] text-[#FDE68A]'
                        }`}
                      >
                        {enc.status === 'SIGNED' ? 'Signed' : 'Draft'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-white/80 shrink-0">
                      <span>{enc.authorName}</span>
                      <span className="font-mono">{formatShortDate(enc.signedAt ?? enc.updatedAt)}</span>
                      {open ? <ChevronUp className="w-3.5 h-3.5 text-white" /> : <ChevronDown className="w-3.5 h-3.5 text-white/85" />}
                    </div>
                  </button>
                  {open && (
                    <div className="p-4 border-t border-[var(--card-warm-border)] bg-[var(--card-warm)] grid md:grid-cols-2 gap-3 text-[12.5px]">
                      <div className="bg-surface border border-line rounded-xl p-3">
                        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted block mb-1">Subjective</span>
                        <p className="text-ink leading-relaxed">{enc.subjective}</p>
                      </div>
                      <div className="bg-surface border border-line rounded-xl p-3">
                        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted block mb-1">Objective</span>
                        <p className="text-ink leading-relaxed">{enc.objective}</p>
                      </div>
                      <div className="bg-surface border border-line rounded-xl p-3">
                        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted block mb-1">Assessment</span>
                        <p className="text-ink leading-relaxed">{enc.assessment}</p>
                      </div>
                      <div className="bg-surface border border-line rounded-xl p-3">
                        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted block mb-1">Plan</span>
                        <p className="text-ink leading-relaxed whitespace-pre-line">{enc.plan}</p>
                      </div>
                    </div>
                  )}
                </article>
              );
            }

            if (item.kind === 'LAB') {
              const labs = item.data;
              return (
                <article key={item.id} className="panel-card">
                  <div className="card-header-dark px-4 py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FlaskConical className="w-4 h-4 text-[#FDE68A]" />
                      <span className="text-xs font-semibold text-white">
                        Laboratory Results ({labs.length})
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-white/75">
                      {formatShortDate(item.ts)}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <tbody className="divide-y divide-line">
                        {labs.map((lab) => (
                          <tr key={lab.id} className="even:bg-subtle/45 hover:bg-subtle/70">
                            <td className="px-4 py-2 text-xs font-medium text-ink whitespace-nowrap">
                              {lab.testName}
                            </td>
                            <td className="px-3 py-2 font-mono text-xs text-right whitespace-nowrap text-ink">
                              <span className={lab.flag !== 'N' ? 'font-semibold' : ''}>{lab.value}</span>{' '}
                              <span className="text-ink-muted">{lab.unit}</span>
                            </td>
                            <td className="px-2 py-2">
                              <LabRangeBar value={lab.value} refLow={lab.refLow} refHigh={lab.refHigh} flag={lab.flag} />
                            </td>
                            <td className="px-2 py-2 w-10">
                              {lab.flag === 'H' ? (
                                <span className="font-mono text-[10.5px] font-semibold rounded px-1.5 py-0.5 bg-critical-bg text-critical">H</span>
                              ) : lab.flag === 'L' ? (
                                <span className="font-mono text-[10.5px] font-semibold rounded px-1.5 py-0.5 bg-warning-bg text-warning">L</span>
                              ) : (
                                <span className="font-mono text-[10.5px] text-ink-muted">N</span>
                              )}
                            </td>
                            <td className="px-4 py-2 font-mono text-[11px] text-ink-muted text-right whitespace-nowrap">
                              {lab.refLow}–{lab.refHigh}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              );
            }

            if (item.kind === 'RX') {
              const rx = item.data;
              const badgeTone =
                rx.status === 'FLAGGED_INTERACTION'
                  ? 'text-critical bg-critical-bg'
                  : rx.status === 'DISPENSED'
                    ? 'text-normal bg-normal-bg'
                    : rx.status === 'VERIFIED'
                      ? 'text-accent bg-accent-tint'
                      : 'text-warning bg-warning-bg';
              return (
                <article key={item.id} className="panel-card-stone px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-full bg-[#17352F] text-[#86EFAC] inline-flex items-center justify-center shrink-0">
                      <Pill className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-[13px] font-semibold text-ink">
                      {rx.substitutedDrug ?? rx.drugName}
                    </span>
                    <span className="font-mono text-xs text-ink-secondary">
                      {rx.dosage} {rx.route} {rx.frequency} × {rx.durationDays}d
                    </span>
                    <span className="font-mono text-[11px] text-ink-muted">{rx.rxNumber}</span>
                    <span className={`text-[10.5px] font-medium rounded-full px-2 py-0.5 ${badgeTone}`}>
                      {statusLabel(rx.status)}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-ink-muted">
                    {formatShortDate(rx.createdAt)}
                  </span>
                </article>
              );
            }

            const v = item.data;
            return (
              <article key={item.id} className="panel-card-warm px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                  <span className="inline-flex items-center gap-2 font-semibold text-ink">
                    <span className="w-7 h-7 rounded-full bg-[#5B1226] text-[#F9D5DE] inline-flex items-center justify-center shrink-0">
                      <Activity className="w-3.5 h-3.5" />
                    </span>
                    Vitals
                  </span>
                  <span className="font-mono text-ink">
                    BP <strong className={v.systolicBp >= 140 ? 'text-critical' : ''}>{v.systolicBp}/{v.diastolicBp}</strong>
                  </span>
                  <span className="font-mono text-ink">HR {v.heartRate}</span>
                  <span className="font-mono text-ink">SpO2 {v.spo2}%</span>
                  <span className="font-mono text-ink">{v.temperatureC.toFixed(1)} °C</span>
                  <span className="font-mono text-ink">{v.weightKg.toFixed(1)} kg</span>
                </div>
                <span className="font-mono text-[11px] text-ink-muted">
                  {formatClinicalTimestamp(v.recordedAt)}
                </span>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}


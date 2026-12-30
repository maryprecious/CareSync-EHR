import { useState } from 'react';
import { RefreshCw, CloudOff, Wifi, AlertTriangle, CheckCircle2, GitMerge, Server } from 'lucide-react';
import type {
  AuthUser,
  PatientDetail,
  SyncConflictRecord,
  SyncStatusResponse,
} from '@caresync/shared';
import { apiClient } from '../../lib/apiClient';
import type { QueuedMutationRecord } from '../../lib/offlineDb';
import { formatClinicalTimestamp } from '../../lib/format';

interface SyncMonitorViewProps {
  status: SyncStatusResponse | undefined;
  conflicts: SyncConflictRecord[];
  queuedMutations: QueuedMutationRecord[];
  offlineSimulated: boolean;
  onToggleOffline: () => void;
  user: AuthUser;
  activePatient: PatientDetail;
  onRefresh: () => void;
  onNotify: (msg: string, tone: 'success' | 'warning' | 'error' | 'info') => void;
}

export function SyncMonitorView({
  status,
  conflicts,
  queuedMutations,
  offlineSimulated,
  onToggleOffline,
  user,
  activePatient,
  onRefresh,
  onNotify,
}: SyncMonitorViewProps) {
  const openConflicts = conflicts.filter((c) => c.status === 'OPEN');
  const resolvedConflicts = conflicts.filter((c) => c.status === 'RESOLVED');
  const [selectedId, setSelectedId] = useState<string | null>(openConflicts[0]?.id ?? conflicts[0]?.id ?? null);
  const [choices, setChoices] = useState<Record<string, 'LOCAL' | 'SERVER'>>({});
  const [busy, setBusy] = useState(false);

  const selected =
    conflicts.find((c) => c.id === selectedId) ?? openConflicts[0] ?? conflicts[0] ?? null;

  async function handleSyncNow() {
    if (offlineSimulated) {
      onNotify('Disable Offline Simulation before syncing queued edits.', 'warning');
      return;
    }
    setBusy(true);
    try {
      const results = await apiClient.pushQueuedMutations(user);
      if (results.length === 0) {
        onNotify('No queued offline edits waiting to sync.', 'info');
      } else {
        const applied = results.filter((r) => r.status === 'APPLIED').length;
        const cnf = results.filter((r) => r.status === 'CONFLICT').length;
        onNotify(
          `Sync finished: ${applied} applied${cnf > 0 ? `, ${cnf} conflict(s) flagged for review` : ''}.`,
          cnf > 0 ? 'warning' : 'success',
        );
      }
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Sync failed.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleSimulateConflict() {
    setBusy(true);
    try {
      const res = await apiClient.simulateMultiSiteConflict(activePatient, user);
      const conflictId = res[0]?.conflictId;
      if (conflictId) setSelectedId(conflictId);
      onNotify('Simulated concurrent multi-site edit conflict for review.', 'warning');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not simulate conflict.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleResolve() {
    if (!selected || selected.status !== 'OPEN') return;
    setBusy(true);
    try {
      const payload: Record<string, 'LOCAL' | 'SERVER'> = {};
      for (const field of selected.conflictingFields) {
        payload[field] = choices[field] ?? 'SERVER';
      }
      await apiClient.resolveConflict(selected.id, payload, { user, offlineSimulated });
      setChoices({});
      onNotify(`Resolved conflict on ${selected.entityLabel}.`, 'success');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Conflict resolution failed.', 'error');
    } finally {
      setBusy(false);
    }
  }

  const facilityCount = status?.facilities.length ?? 0;

  return (
    <div className="px-4 lg:px-6 pb-8 pt-2 space-y-5 max-w-[1440px]">
      <h1 className="text-[28px] font-bold tracking-tight text-ink leading-tight">Sync &amp; Conflicts</h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="panel-card-hero px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center shrink-0">
            <Server className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/80">Connected sites</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{facilityCount}</div>
          </div>
        </div>

        <div className="panel-card-plum px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#FCA5A5] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">Open conflicts</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{openConflicts.length}</div>
          </div>
        </div>

        <div className="panel-card-ink px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#FDE68A] flex items-center justify-center shrink-0">
            <CloudOff className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">Queued offline</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{queuedMutations.length}</div>
          </div>
        </div>

        <div className="panel-card-pine px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#86EFAC] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">Resolved</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{resolvedConflicts.length}</div>
          </div>
        </div>
      </div>

      <div className="panel-card divide-y divide-line">
      <div className="card-header-dark px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[14px] font-semibold text-white">
          Sync &amp; Conflicts <span className="font-mono font-normal text-white/70 ml-1">{openConflicts.length} open</span>
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleOffline}
            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full border text-xs font-medium transition-colors ${
              offlineSimulated
                ? 'bg-[#5A3218] text-[#FDE68A] border-[#FBBF24]/40'
                : 'bg-white/10 text-white border-white/20 hover:bg-white/15'
            }`}
          >
            {offlineSimulated ? <CloudOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5 text-[#86EFAC]" />}
            {offlineSimulated ? 'Offline On' : 'Simulate Offline'}
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleSimulateConflict}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-white/20 bg-white/10 text-xs font-medium text-white hover:bg-white/15 disabled:opacity-50"
          >
            <GitMerge className="w-3.5 h-3.5 text-white/80" />
            Simulate Conflict
          </button>

          <button
            type="button"
            disabled={busy || offlineSimulated}
            onClick={handleSyncNow}
            className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-accent hover:bg-accent-hover text-white text-xs font-semibold disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync ({queuedMutations.length})
          </button>
        </div>
      </div>

      {/* Facility status table */}
      <div className="grid lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line">
        <div className="lg:col-span-7 overflow-x-auto">
          <div className="px-4 py-2 table-head-band border-b border-line text-[11px] font-medium uppercase tracking-wider text-ink-secondary">
            Connected Facilities
          </div>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="table-head-band border-b border-line">
                <th className="table-header-cell px-4 py-2">Facility</th>
                <th className="table-header-cell px-3 py-2">Code</th>
                <th className="table-header-cell px-3 py-2">Status</th>
                <th className="table-header-cell px-3 py-2 text-right">Conflicts</th>
                <th className="table-header-cell px-4 py-2">Last Sync</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {(status?.facilities ?? []).map((f) => (
                <tr key={f.id} className="clinical-row hover:bg-subtle">
                  <td className="px-4 py-2 font-medium text-ink">
                    {f.name}
                    <div className="text-[11px] text-ink-muted font-normal">{f.city} · {f.type}</div>
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-ink-secondary">{f.code}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`text-[11px] font-medium px-1.5 py-0.5 ${
                        f.syncStatus === 'ONLINE'
                          ? 'text-normal bg-normal-bg'
                          : 'text-warning bg-warning-bg'
                      }`}
                    >
                      {f.syncStatus}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-xs text-ink">
                    {f.pendingCount}
                  </td>
                  <td className="px-4 py-2 font-mono text-xs text-ink-muted whitespace-nowrap">
                    {formatClinicalTimestamp(f.lastSyncedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Local offline queue */}
        <div className="lg:col-span-5 overflow-x-auto">
          <div className="px-4 py-2 bg-subtle border-b border-line text-[11px] font-medium uppercase tracking-wider text-ink-secondary">
            Local Offline Queue ({queuedMutations.length})
          </div>
          {queuedMutations.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-ink-muted">
              Queue is clear. Enable &ldquo;Simulate Offline&rdquo; and record vitals or an allergy to test local queueing.
            </div>
          ) : (
            <div className="divide-y divide-line">
              {queuedMutations.map((m) => (
                <div key={m.clientMutationId} className="px-4 py-2.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-ink truncate">{m.label}</div>
                    <div className="font-mono text-[11px] text-ink-muted">
                      {m.entityType} · {formatClinicalTimestamp(m.queuedAt)}
                    </div>
                  </div>
                  <span className="text-[11px] px-1.5 py-0.5 bg-warning-bg text-warning shrink-0">
                    Queued
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Field-level Conflict Resolver */}
      <div className="grid lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line">
        <div className="lg:col-span-4">
          <div className="px-4 py-2 bg-subtle border-b border-line text-[11px] font-medium uppercase tracking-wider text-ink-secondary">
            Conflict Queue ({openConflicts.length} open · {resolvedConflicts.length} resolved)
          </div>
          <div className="divide-y divide-line max-h-96 overflow-y-auto">
            {conflicts.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-ink-muted">
                No sync conflicts recorded.
              </div>
            ) : (
              conflicts.map((c) => {
                const isSel = selected?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(c.id);
                      setChoices({});
                    }}
                    className={`w-full px-4 py-3 text-left transition-colors ${
                      isSel ? 'bg-accent-tint' : 'hover:bg-subtle'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-medium text-ink truncate">{c.entityLabel}</span>
                      {c.status === 'OPEN' ? (
                        <span className="text-[11px] px-1.5 py-0.5 bg-critical-bg text-critical shrink-0">Open</span>
                      ) : (
                        <span className="text-[11px] px-1.5 py-0.5 bg-normal-bg text-normal shrink-0">Resolved</span>
                      )}
                    </div>
                    <div className="text-xs text-ink-secondary mt-0.5">
                      {c.patientName} · <span className="font-mono">{c.patientMrn}</span>
                    </div>
                    <div className="font-mono text-[11px] text-ink-muted mt-0.5">
                      v{c.localVersion} local vs v{c.serverVersion} server · {c.conflictingFields.join(', ')}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-8 p-5">
          {!selected ? (
            <div className="text-xs text-ink-muted text-center py-8">
              Select a conflict to inspect side-by-side field differences.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-line">
                <div>
                  <h3 className="text-[14px] font-semibold text-ink flex items-center gap-2">
                    {selected.status === 'OPEN' ? (
                      <AlertTriangle className="w-4 h-4 text-critical" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-normal" />
                    )}
                    {selected.entityLabel}
                  </h3>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    {selected.patientName} (<span className="font-mono">{selected.patientMrn}</span>) · Originated from {selected.facilityName}
                  </p>
                </div>
                <span className="font-mono text-xs text-ink-muted">
                  Local v{selected.localVersion} vs Server v{selected.serverVersion}
                </span>
              </div>

              {selected.status === 'RESOLVED' ? (
                <div className="p-3 bg-normal-bg border border-line text-xs text-normal space-y-1">
                  <div className="font-medium">Resolved by {selected.resolvedByName}</div>
                  <div className="text-ink">{selected.resolutionSummary}</div>
                  <div className="font-mono text-ink-muted">{formatClinicalTimestamp(selected.resolvedAt)}</div>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto border border-line">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-line bg-subtle">
                          <th className="table-header-cell px-3 py-2">Field</th>
                          <th className="table-header-cell px-3 py-2">Local Change (v{selected.localVersion})</th>
                          <th className="table-header-cell px-3 py-2">Server Value (v{selected.serverVersion})</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {Object.keys(selected.serverPayload).map((field) => {
                          const isConflict = selected.conflictingFields.includes(field);
                          const chosen = choices[field] ?? 'SERVER';
                          return (
                            <tr key={field} className={isConflict ? 'bg-warning-bg/35' : ''}>
                              <td className="px-3 py-2.5 font-mono text-xs text-ink font-medium align-top">
                                {field}
                                {isConflict && (
                                  <span className="block text-[10px] font-sans font-normal text-warning">
                                    Diverged
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-xs align-top">
                                {isConflict ? (
                                  <label className="flex items-start gap-2 cursor-pointer">
                                    <input
                                      type="radio"
                                      name={`field-${field}`}
                                      checked={chosen === 'LOCAL'}
                                      onChange={() => setChoices((prev) => ({ ...prev, [field]: 'LOCAL' }))}
                                      className="mt-0.5 accent-[var(--accent)]"
                                    />
                                    <span className={chosen === 'LOCAL' ? 'font-medium text-accent' : 'text-ink'}>
                                      {String(selected.localPayload[field] ?? '—')}
                                    </span>
                                  </label>
                                ) : (
                                  <span className="text-ink-muted">{String(selected.localPayload[field] ?? '—')}</span>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-xs align-top">
                                {isConflict ? (
                                  <label className="flex items-start gap-2 cursor-pointer">
                                    <input
                                      type="radio"
                                      name={`field-${field}`}
                                      checked={chosen === 'SERVER'}
                                      onChange={() => setChoices((prev) => ({ ...prev, [field]: 'SERVER' }))}
                                      className="mt-0.5 accent-[var(--accent)]"
                                    />
                                    <span className={chosen === 'SERVER' ? 'font-medium text-accent' : 'text-ink'}>
                                      {String(selected.serverPayload[field] ?? '—')}
                                    </span>
                                  </label>
                                ) : (
                                  <span className="text-ink-muted">{String(selected.serverPayload[field] ?? '—')}</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-ink-muted">
                      Selected winning fields will be merged and committed as version{' '}
                      <span className="font-mono">v{selected.serverVersion + 1}</span>.
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleResolve}
                      className="h-8 px-4 bg-accent hover:bg-accent-hover text-white text-xs font-medium disabled:opacity-50"
                    >
                      Commit Merged Resolution
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}


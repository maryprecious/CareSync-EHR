import { useState } from 'react';
import { AlertOctagon, CheckCircle2, Clock, Pill, Printer, Search } from 'lucide-react';
import { findFormularyDrug, type AuthUser, type FacilityRecord } from '@caresync/shared';
import { apiClient } from '../../lib/apiClient';
import type { QueueOrderItem } from '../../lib/demoEngine';
import { formatClinicalTimestamp, statusLabel } from '../../lib/format';

interface PharmacyQueueViewProps {
  orders: QueueOrderItem[];
  facilities: FacilityRecord[];
  user: AuthUser;
  offlineSimulated: boolean;
  onRefresh: () => void;
  onNotify: (msg: string, tone: 'success' | 'warning' | 'error' | 'info') => void;
}

export function PharmacyQueueView({
  orders,
  facilities,
  user,
  offlineSimulated,
  onRefresh,
  onNotify,
}: PharmacyQueueViewProps) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [facilityFilter, setFacilityFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(orders[0]?.id ?? null);
  const [tab, setTab] = useState<'verify' | 'counselling'>('verify');
  const [pharmacistNote, setPharmacistNote] = useState('');
  const [genericSelection, setGenericSelection] = useState('');
  const [busy, setBusy] = useState(false);

  const filtered = orders
    .filter((o) => (statusFilter === 'ALL' ? true : o.status === statusFilter))
    .filter((o) => (facilityFilter === 'ALL' ? true : o.facilityId === facilityFilter))
    .filter((o) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return `${o.rxNumber} ${o.drugName} ${o.patientName ?? ''} ${o.patientMrn ?? ''}`.toLowerCase().includes(q);
    });

  const selected = filtered.find((o) => o.id === selectedId) ?? filtered[0] ?? null;
  const formulary = selected ? findFormularyDrug(selected.drugName) : undefined;
  const canVerify = user.role === 'PHARMACIST';

  async function runAction(action: 'VERIFY' | 'SUBSTITUTE_GENERIC' | 'DISPENSE' | 'HOLD') {
    if (!selected) return;
    if (!canVerify) {
      onNotify('Only Pharmacists may verify or dispense prescriptions.', 'warning');
      return;
    }
    setBusy(true);
    try {
      const subName =
        action === 'SUBSTITUTE_GENERIC'
          ? genericSelection.trim() || formulary?.genericAlternative || selected.genericName
          : undefined;
      await apiClient.verifyOrder(
        selected.id,
        {
          action,
          substitutedDrug: subName,
          pharmacistNote: pharmacistNote.trim() || undefined,
          counsellingConfirmed: action === 'DISPENSE',
        },
        { user, offlineSimulated },
      );
      setPharmacistNote('');
      onNotify(`Order ${selected.rxNumber} updated (${action.replace('_', ' ').toLowerCase()}).`, 'success');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Verification action failed.', 'error');
    } finally {
      setBusy(false);
    }
  }

  const flaggedCount = orders.filter((o) => o.status === 'FLAGGED_INTERACTION').length;
  const pendingCount = orders.filter((o) => o.status === 'PENDING_VERIFICATION').length;
  const dispensedCount = orders.filter((o) => o.status === 'DISPENSED').length;

  return (
    <div className="px-4 lg:px-6 pb-8 pt-2 space-y-5 max-w-[1440px]">
      <h1 className="text-[28px] font-bold tracking-tight text-ink leading-tight">Pharmacy</h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="panel-card-hero px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center shrink-0">
            <Pill className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/80">Total orders</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{orders.length}</div>
          </div>
        </div>

        <div className="panel-card-plum px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#FCA5A5] flex items-center justify-center shrink-0">
            <AlertOctagon className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">Flagged alerts</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{flaggedCount}</div>
          </div>
        </div>

        <div className="panel-card-ink px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#FDE68A] flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">Pending review</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{pendingCount}</div>
          </div>
        </div>

        <div className="panel-card-pine px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#86EFAC] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">Dispensed</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{dispensedCount}</div>
          </div>
        </div>
      </div>

      <div className="panel-card flex flex-col min-h-[calc(100vh-290px)]">
      <div className="card-header-dark px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[14px] font-semibold text-white">
          Pharmacy Queue <span className="font-mono font-normal text-white/70 ml-1">{orders.length}</span>
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-white/60 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Rx, drug, patient"
              className="h-8 pl-8 pr-2.5 w-48 rounded-full bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-white/45"
            />
          </div>
          <select
            aria-label="Filter by facility"
            value={facilityFilter}
            onChange={(e) => setFacilityFilter(e.target.value)}
            className="h-8 px-3 rounded-full bg-surface border border-line text-xs font-medium text-ink focus:outline-none"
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

      <div className="px-4 py-2 table-head-band border-b border-line flex items-center gap-1.5 overflow-x-auto">
        {[
          { id: 'ALL', label: `All (${orders.length})` },
          { id: 'FLAGGED_INTERACTION', label: `Flagged (${orders.filter((o) => o.status === 'FLAGGED_INTERACTION').length})` },
          { id: 'PENDING_VERIFICATION', label: `Pending (${orders.filter((o) => o.status === 'PENDING_VERIFICATION').length})` },
          { id: 'VERIFIED', label: `Verified (${orders.filter((o) => o.status === 'VERIFIED').length})` },
          { id: 'DISPENSED', label: `Dispensed (${orders.filter((o) => o.status === 'DISPENSED').length})` },
          { id: 'HELD', label: `Held (${orders.filter((o) => o.status === 'HELD').length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setStatusFilter(item.id)}
            className={`px-2.5 py-1 text-xs border whitespace-nowrap ${
              statusFilter === item.id
                ? 'bg-accent-tint text-accent border-line-strong font-medium'
                : 'bg-surface border-line text-ink-secondary hover:text-ink'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="flex-1 grid lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line min-w-0">
        {/* Left pane: Queue list */}
        <div className="lg:col-span-6 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="table-head-band border-b border-line">
                <th className="table-header-cell px-4 py-2">Rx #</th>
                <th className="table-header-cell px-3 py-2">Patient</th>
                <th className="table-header-cell px-3 py-2">Medication</th>
                <th className="table-header-cell px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-xs text-ink-muted">
                    No prescription orders match current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((order) => {
                  const isSel = selected?.id === order.id;
                  const tone =
                    order.status === 'FLAGGED_INTERACTION'
                      ? 'text-critical bg-critical-bg'
                      : order.status === 'DISPENSED'
                        ? 'text-normal bg-normal-bg'
                        : order.status === 'VERIFIED'
                          ? 'text-accent bg-accent-tint'
                          : 'text-warning bg-warning-bg';
                  return (
                    <tr
                      key={order.id}
                      onClick={() => {
                        setSelectedId(order.id);
                        setGenericSelection(findFormularyDrug(order.drugName)?.genericAlternative ?? '');
                      }}
                      className={`clinical-row cursor-pointer transition-colors ${
                        isSel ? 'bg-accent-tint' : 'even:bg-subtle/45 hover:bg-subtle'
                      }`}
                    >
                      <td className="px-4 py-2 font-mono text-xs text-ink whitespace-nowrap">
                        {order.rxNumber}
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-ink">{order.patientName}</div>
                        <div className="font-mono text-[11px] text-ink-muted">{order.patientMrn}</div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-ink">{order.substitutedDrug ?? order.drugName}</div>
                        <div className="font-mono text-[11px] text-ink-secondary">
                          {order.dosage} {order.route} {order.frequency}
                        </div>
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap">
                        <span className={`text-[11px] font-medium px-1.5 py-0.5 ${tone}`}>
                          {statusLabel(order.status)}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Right pane: Verification & Counselling panel */}
        <div className="lg:col-span-6 flex flex-col min-w-0">
          {!selected ? (
            <div className="p-8 text-center text-xs text-ink-muted">
              Select a prescription order to inspect safety alerts and verify dispensing.
            </div>
          ) : (
            <div className="flex flex-col flex-1 divide-y divide-line">
              <div className="px-5 py-3 flex items-center justify-between gap-2 bg-subtle/40">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-ink-muted">{selected.rxNumber}</span>
                    <span className="text-[14px] font-semibold text-ink">
                      {selected.substitutedDrug ?? selected.drugName}
                    </span>
                  </div>
                  <div className="text-xs text-ink-secondary mt-0.5">
                    {selected.patientName} · <span className="font-mono">{selected.patientMrn}</span> · Ordered by {selected.prescriberName}
                  </div>
                </div>
                <div className="flex border border-line bg-surface shrink-0">
                  <button
                    type="button"
                    onClick={() => setTab('verify')}
                    className={`px-2.5 py-1 text-xs ${tab === 'verify' ? 'bg-accent-tint text-accent font-medium' : 'text-ink-secondary'}`}
                  >
                    Verify
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('counselling')}
                    className={`px-2.5 py-1 text-xs border-l border-line ${tab === 'counselling' ? 'bg-accent-tint text-accent font-medium' : 'text-ink-secondary'}`}
                  >
                    Counselling
                  </button>
                </div>
              </div>

              {tab === 'verify' ? (
                <div className="p-5 space-y-4 flex-1">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-3 border-b border-line text-xs">
                    <div>
                      <div className="text-ink-muted">Dose</div>
                      <div className="font-mono text-ink mt-0.5">{selected.dosage}</div>
                    </div>
                    <div>
                      <div className="text-ink-muted">Schedule</div>
                      <div className="font-mono text-ink mt-0.5">{selected.route} {selected.frequency}</div>
                    </div>
                    <div>
                      <div className="text-ink-muted">Qty / Days</div>
                      <div className="font-mono text-ink mt-0.5">{selected.quantity} / {selected.durationDays}d</div>
                    </div>
                    <div>
                      <div className="text-ink-muted">Refills</div>
                      <div className="font-mono text-ink mt-0.5">{selected.refills}</div>
                    </div>
                  </div>

                  {/* Patient Allergies */}
                  <div className="text-xs">
                    <span className="text-ink-secondary font-medium mr-2">Patient Allergies:</span>
                    {selected.patientAllergies && selected.patientAllergies.length > 0 ? (
                      selected.patientAllergies.map((a) => (
                        <span
                          key={a.id}
                          className={`inline-block mr-1.5 px-1.5 py-0.5 border border-line ${
                            a.severity === 'SEVERE' ? 'bg-critical-bg text-critical font-medium' : 'bg-warning-bg text-warning'
                          }`}
                        >
                          {a.substance} ({a.severity})
                        </span>
                      ))
                    ) : (
                      <span className="text-ink-muted">No known drug allergies</span>
                    )}
                  </div>

                  {/* Safety Alerts */}
                  {selected.alerts.length > 0 ? (
                    <div className="border border-line divide-y divide-line">
                      {selected.alerts.map((alert) => (
                        <div key={alert.id} className="p-3 bg-critical-bg text-xs space-y-1">
                          <div className="flex items-center gap-1.5 font-semibold text-critical">
                            <AlertOctagon className="w-4 h-4 shrink-0" />
                            <span>{alert.title}</span>
                          </div>
                          <p className="text-ink">{alert.mechanism}</p>
                          <p className="text-ink-secondary">{alert.recommendation}</p>
                        </div>
                      ))}
                      {selected.overrideReason && (
                        <div className="p-2.5 bg-subtle text-xs text-ink">
                          <span className="font-medium">Prescriber rationale:</span> {selected.overrideReason}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 p-2.5 bg-normal-bg border border-line text-xs text-normal">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Automated allergy and drug–drug interaction check passed.</span>
                    </div>
                  )}

                  {/* Generic Substitution */}
                  {formulary?.genericAlternative && !selected.substitutedDrug && (
                    <div className="p-3 bg-accent-tint border border-line space-y-2 text-xs">
                      <div className="font-medium text-accent">
                        Generic substitution eligible (est. {formulary.estimatedSavingsPct}% savings)
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={genericSelection || formulary.genericAlternative}
                          onChange={(e) => setGenericSelection(e.target.value)}
                          className="flex-1 min-w-[180px] h-8 px-2 bg-surface border border-line-strong text-ink text-xs"
                        />
                        <button
                          type="button"
                          disabled={busy || !canVerify}
                          onClick={() => runAction('SUBSTITUTE_GENERIC')}
                          className="h-8 px-3 border border-accent bg-surface text-accent font-medium hover:bg-accent hover:text-white disabled:opacity-50"
                        >
                          Substitute & Verify
                        </button>
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1">
                      Pharmacist verification note
                    </label>
                    <textarea
                      rows={2}
                      value={pharmacistNote}
                      onChange={(e) => setPharmacistNote(e.target.value)}
                      placeholder={selected.pharmacistNote ?? 'Document clinical review, dose check, or counselling details...'}
                      className="w-full p-2.5 bg-surface border border-line-strong text-xs text-ink focus:outline-none focus:border-accent"
                    />
                  </div>

                  {!canVerify && (
                    <div className="text-xs text-ink-secondary bg-subtle border border-line px-3 py-2">
                      Order status view — verification &amp; dispensing restricted to Pharmacists.
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busy || !canVerify}
                      onClick={() => runAction('VERIFY')}
                      className="h-8 px-3 border border-line-strong bg-surface text-xs font-medium text-ink hover:bg-subtle disabled:opacity-50"
                    >
                      Verify Order
                    </button>
                    <button
                      type="button"
                      disabled={busy || !canVerify}
                      onClick={() => runAction('DISPENSE')}
                      className="h-8 px-4 bg-accent hover:bg-accent-hover text-white text-xs font-medium disabled:opacity-50"
                    >
                      Dispense & Confirm Counselling
                    </button>
                    <button
                      type="button"
                      disabled={busy || !canVerify}
                      onClick={() => runAction('HOLD')}
                      className="h-8 px-3 border border-line text-xs text-critical hover:bg-critical-bg disabled:opacity-50"
                    >
                      Hold Order
                    </button>
                  </div>

                  {selected.verifiedByName && (
                    <div className="pt-2 border-t border-line text-[11px] text-ink-muted">
                      Verified by <span className="text-ink">{selected.verifiedByName}</span> ·{' '}
                      <span className="font-mono">{formatClinicalTimestamp(selected.verifiedAt)}</span>
                      {selected.dispensedAt && (
                        <>
                          {' '}· Dispensed <span className="font-mono">{formatClinicalTimestamp(selected.dispensedAt)}</span>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-line">
                    <div>
                      <h3 className="text-[14px] font-semibold text-ink">Patient Counselling Sheet</h3>
                      <p className="text-xs text-ink-secondary">
                        Plain-language medication instructions for {selected.patientName} ({selected.patientMrn})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="no-print inline-flex items-center gap-1.5 h-8 px-3 border border-line-strong bg-surface text-xs font-medium text-ink hover:bg-subtle"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print Sheet
                    </button>
                  </div>

                  <div className="bg-subtle border border-line p-4 space-y-1 text-xs">
                    <div className="text-[14px] font-semibold text-ink">
                      {selected.substitutedDrug ?? selected.drugName}
                    </div>
                    <div className="font-mono text-ink-secondary">
                      {selected.dosage} · {selected.route} · {selected.frequency} for {selected.durationDays} days
                    </div>
                    <div className="text-ink pt-1">{selected.instructions}</div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-[11px] font-medium uppercase tracking-wider text-ink-secondary">
                      Key Patient Guidance
                    </div>
                    <ul className="divide-y divide-line border-t border-b border-line text-[13px]">
                      {(formulary?.counsellingPoints ?? ['Take exactly as directed on the pharmacy label.', 'Contact your pharmacist if you notice unusual side effects.']).map((pt, i) => (
                        <li key={i} className="py-2 text-ink">
                          {i + 1}. {pt}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="text-[11px] text-ink-muted">
                    Dispensing site: Harborview District Pharmacy · Rx {selected.rxNumber} · Synthetic dataset
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
    </div>
  );
}


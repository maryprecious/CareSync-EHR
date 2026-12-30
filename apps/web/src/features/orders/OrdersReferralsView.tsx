import { useState } from 'react';
import {
  ClipboardList,
  FlaskConical,
  Send,
  Plus,
  CheckCircle2,
  Clock,
  X,
} from 'lucide-react';
import {
  getRoleCapabilities,
  type AuthUser,
  type DiagnosticOrderKind,
  type DiagnosticOrderPriority,
  type DiagnosticOrderRecord,
  type PatientSummary,
  type ReferralRecord,
} from '@caresync/shared';
import { apiClient } from '../../lib/apiClient';
import { formatShortDate } from '../../lib/format';

interface OrdersReferralsViewProps {
  orders: DiagnosticOrderRecord[];
  referrals: ReferralRecord[];
  patients: PatientSummary[];
  user: AuthUser;
  onRefresh: () => void;
  onNotify: (msg: string, tone: 'success' | 'warning' | 'error' | 'info') => void;
}

export function OrdersReferralsView({
  orders,
  referrals,
  patients,
  user,
  onRefresh,
  onNotify,
}: OrdersReferralsViewProps) {
  const caps = getRoleCapabilities(user.role);
  const canSeeLabOrders = user.role === 'PHYSICIAN' || user.role === 'NURSE';
  const [tab, setTab] = useState<'orders' | 'referrals'>(canSeeLabOrders ? 'orders' : 'referrals');
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [refModalOpen, setRefModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  // Order form
  const [ordPatientId, setOrdPatientId] = useState(patients[0]?.id ?? 'pat-mensah');
  const [ordKind, setOrdKind] = useState<DiagnosticOrderKind>('LAB');
  const [ordCode, setOrdCode] = useState('CMP');
  const [ordName, setOrdName] = useState('Comprehensive Metabolic Panel');
  const [ordPriority, setOrdPriority] = useState<DiagnosticOrderPriority>('ROUTINE');
  const [ordNotes, setOrdNotes] = useState('');

  // Referral form
  const [refPatientId, setRefPatientId] = useState(patients[0]?.id ?? 'pat-mensah');
  const [refSpecialty, setRefSpecialty] = useState('Cardiology');
  const [refTo, setRefTo] = useState('Dr. Samuel Mensah-Bonsu');
  const [refPriority, setRefPriority] = useState<'ROUTINE' | 'URGENT'>('ROUTINE');
  const [refReason, setRefReason] = useState('');
  const [refSummary, setRefSummary] = useState('');

  const pendingCount = orders.filter((o) => o.status === 'ORDERED' || o.status === 'COLLECTED').length;
  const resultedCount = orders.filter((o) => o.status === 'RESULTED').length;
  const pendingRefs = referrals.filter((r) => r.status === 'PENDING' || r.status === 'SCHEDULED').length;

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiClient.createOrder({
        patientId: ordPatientId,
        kind: ordKind,
        orderCode: ordCode,
        orderName: ordName,
        priority: ordPriority,
        notes: ordNotes || undefined,
      });
      setOrderModalOpen(false);
      setOrdNotes('');
      onNotify('Diagnostic order placed.', 'success');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not place order.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleOrderStatus(id: string, status: DiagnosticOrderRecord['status']) {
    setBusy(true);
    try {
      const summary =
        status === 'RESULTED' ? 'Reviewed and posted within standard turnaround.' : undefined;
      await apiClient.updateOrderStatus(id, { status, resultSummary: summary });
      onNotify(`Order marked ${status.toLowerCase()}.`, 'success');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Order update failed.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateReferral(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiClient.createReferral({
        patientId: refPatientId,
        specialty: refSpecialty,
        referredToName: refTo,
        priority: refPriority,
        reason: refReason.trim() || `${refSpecialty} evaluation`,
        clinicalSummary: refSummary.trim(),
      });
      setRefModalOpen(false);
      setRefReason('');
      setRefSummary('');
      onNotify('Specialist referral created.', 'success');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not create referral.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleReferralStatus(id: string, status: ReferralRecord['status']) {
    setBusy(true);
    try {
      const apptDate = status === 'SCHEDULED' ? '2027-01-22' : undefined;
      await apiClient.updateReferralStatus(id, { status, appointmentDate: apptDate });
      onNotify(`Referral marked ${status.toLowerCase()}.`, 'success');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Referral update failed.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-4 lg:px-6 pb-8 pt-2 space-y-5 max-w-[1440px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-ink leading-tight">
            {canSeeLabOrders ? 'Orders & Referrals' : 'Specialist Referrals'}
          </h1>
          <p className="text-[13.5px] text-ink-secondary mt-1">
            {canSeeLabOrders
              ? `${pendingCount} diagnostic order(s) active · ${pendingRefs} referral(s) in progress`
              : `${referrals.length} referral(s) tracked for scheduling & care coordination`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {caps.canOrderDiagnostics && (
            <button
              type="button"
              onClick={() => setOrderModalOpen(true)}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-accent hover:bg-accent-hover text-white text-[13px] font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" />
              New order
            </button>
          )}
          {caps.canCreateReferral && (
            <button
              type="button"
              onClick={() => setRefModalOpen(true)}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-surface border border-line hover:border-line-strong text-ink text-[13px] font-semibold shadow-sm"
            >
              <Send className="w-3.5 h-3.5 text-accent" />
              New referral
            </button>
          )}
        </div>
      </div>

      {/* 4 Deep Architectural KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="panel-card-hero px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center shrink-0">
            <ClipboardList className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/80">{canSeeLabOrders ? 'Total orders' : 'Total referrals'}</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">
              {canSeeLabOrders ? orders.length : referrals.length}
            </div>
          </div>
        </div>

        <div className="panel-card-ink px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#FDE68A] flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">{canSeeLabOrders ? 'Pending / collected' : 'Pending booking'}</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">
              {canSeeLabOrders ? pendingCount : referrals.filter((r) => r.status === 'PENDING').length}
            </div>
          </div>
        </div>

        <div className="panel-card-pine px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#86EFAC] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">{canSeeLabOrders ? 'Resulted' : 'Scheduled'}</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">
              {canSeeLabOrders ? resultedCount : referrals.filter((r) => r.status === 'SCHEDULED').length}
            </div>
          </div>
        </div>

        <div className="panel-card-plum px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#FCA5A5] flex items-center justify-center shrink-0">
            <Send className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">{canSeeLabOrders ? 'Active referrals' : 'Completed'}</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">
              {canSeeLabOrders ? pendingRefs : referrals.filter((r) => r.status === 'COMPLETED').length}
            </div>
          </div>
        </div>
      </div>

      {/* Main Panel */}
      <section className="panel-card">
        <div className="card-header-dark px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {canSeeLabOrders && (
              <button
                type="button"
                onClick={() => setTab('orders')}
                className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-medium transition-colors ${
                  tab === 'orders' ? 'bg-accent text-white font-semibold' : 'bg-white/10 text-white/80 hover:bg-white/15'
                }`}
              >
                <FlaskConical className="w-3.5 h-3.5" />
                Labs &amp; Imaging ({orders.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setTab('referrals')}
              className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-medium transition-colors ${
                tab === 'referrals' ? 'bg-accent text-white font-semibold' : 'bg-white/10 text-white/80 hover:bg-white/15'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              Specialist Referrals ({referrals.length})
            </button>
          </div>
        </div>

        {tab === 'orders' && canSeeLabOrders ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="table-head-band border-b border-line">
                  <th className="table-header-cell px-5 py-3">Order #</th>
                  <th className="table-header-cell px-3 py-3">Patient</th>
                  <th className="table-header-cell px-3 py-3">Test / Study</th>
                  <th className="table-header-cell px-3 py-3">Priority</th>
                  <th className="table-header-cell px-3 py-3">Status</th>
                  <th className="table-header-cell px-5 py-3 text-right">Workflow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.map((ord) => {
                  const statusTone =
                    ord.status === 'RESULTED'
                      ? 'bg-normal-bg text-normal'
                      : ord.status === 'COLLECTED'
                        ? 'bg-accent-tint text-accent'
                        : ord.status === 'CANCELLED'
                          ? 'bg-subtle text-ink-muted'
                          : 'bg-warning-bg text-warning';
                  const prioTone =
                    ord.priority === 'STAT'
                      ? 'bg-critical-bg text-critical'
                      : ord.priority === 'URGENT'
                        ? 'bg-warning-bg text-warning'
                        : 'bg-subtle text-ink-secondary';
                  return (
                    <tr key={ord.id} className="clinical-row even:bg-subtle/45 hover:bg-subtle">
                      <td className="px-5 py-3 font-mono text-xs text-ink-secondary whitespace-nowrap">
                        {ord.orderNumber}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-[13px] text-ink">{ord.patientName}</div>
                        <div className="font-mono text-[11px] text-ink-muted">{ord.patientMrn}</div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-ink">{ord.orderName}</div>
                        <div className="text-[11px] text-ink-muted font-mono">
                          {ord.kind} · {ord.orderCode}
                          {ord.resultSummary ? ` — ${ord.resultSummary}` : ''}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${prioTone}`}>
                          {ord.priority}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusTone}`}>
                          {ord.status}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap space-x-1.5">
                        {caps.canManageOrders && ord.status === 'ORDERED' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleOrderStatus(ord.id, 'COLLECTED')}
                            className="h-7 px-2.5 rounded-full bg-surface border border-line-strong text-xs font-medium text-ink hover:bg-subtle"
                          >
                            Mark collected
                          </button>
                        )}
                        {caps.canManageOrders && ord.status === 'COLLECTED' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleOrderStatus(ord.id, 'RESULTED')}
                            className="h-7 px-2.5 rounded-full bg-accent text-white text-xs font-semibold hover:bg-accent-hover"
                          >
                            Post result
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="table-head-band border-b border-line">
                  <th className="table-header-cell px-5 py-3">Ref #</th>
                  <th className="table-header-cell px-3 py-3">Patient</th>
                  <th className="table-header-cell px-3 py-3">Specialty / Specialist</th>
                  <th className="table-header-cell px-3 py-3">Reason</th>
                  <th className="table-header-cell px-3 py-3">Status</th>
                  <th className="table-header-cell px-5 py-3 text-right">Workflow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {referrals.map((ref) => {
                  const statusTone =
                    ref.status === 'COMPLETED'
                      ? 'bg-normal-bg text-normal'
                      : ref.status === 'SCHEDULED'
                        ? 'bg-accent-tint text-accent'
                        : ref.status === 'DECLINED'
                          ? 'bg-critical-bg text-critical'
                          : 'bg-warning-bg text-warning';
                  return (
                    <tr key={ref.id} className="clinical-row even:bg-subtle/45 hover:bg-subtle">
                      <td className="px-5 py-3 font-mono text-xs text-ink-secondary whitespace-nowrap">
                        {ref.referralNumber}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-[13px] text-ink">{ref.patientName}</div>
                        <div className="font-mono text-[11px] text-ink-muted">{ref.patientMrn}</div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-ink">{ref.specialty}</div>
                        <div className="text-[11.5px] text-ink-muted">{ref.referredToName}</div>
                      </td>
                      <td className="px-3 py-3 max-w-xs">
                        <div className="text-[13px] text-ink">{ref.reason}</div>
                        {ref.clinicalSummary && (
                          <div className="text-[11.5px] text-ink-muted line-clamp-2 mt-0.5">{ref.clinicalSummary}</div>
                        )}
                        {ref.appointmentDate && (
                          <div className="font-mono text-[11px] text-accent mt-0.5">
                            Scheduled {formatShortDate(ref.appointmentDate)}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusTone}`}>
                          {ref.status}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap space-x-1.5">
                        {caps.canManageReferrals && ref.status === 'PENDING' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleReferralStatus(ref.id, 'SCHEDULED')}
                            className="h-7 px-2.5 rounded-full bg-accent text-white text-xs font-semibold hover:bg-accent-hover"
                          >
                            Schedule
                          </button>
                        )}
                        {caps.canManageReferrals && ref.status === 'SCHEDULED' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleReferralStatus(ref.id, 'COMPLETED')}
                            className="h-7 px-2.5 rounded-full bg-surface border border-line-strong text-xs font-medium text-ink hover:bg-subtle"
                          >
                            Complete
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* New Order Modal */}
      {orderModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setOrderModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateOrder}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-surface border border-line rounded-3xl shadow-xl overflow-hidden"
          >
            <div className="card-header-dark px-6 py-4 flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-white">New diagnostic order</h3>
              <button type="button" onClick={() => setOrderModalOpen(false)} className="p-1.5 rounded-full text-white/80 hover:text-white bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Patient</label>
                <select value={ordPatientId} onChange={(e) => setOrdPatientId(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line text-sm text-ink">
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.lastName}, {p.firstName} ({p.mrn})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Type</label>
                  <select value={ordKind} onChange={(e) => setOrdKind(e.target.value as DiagnosticOrderKind)} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line text-sm text-ink">
                    <option value="LAB">Lab</option>
                    <option value="IMAGING">Imaging</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Priority</label>
                  <select value={ordPriority} onChange={(e) => setOrdPriority(e.target.value as DiagnosticOrderPriority)} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line text-sm text-ink">
                    <option value="ROUTINE">Routine</option>
                    <option value="URGENT">Urgent</option>
                    <option value="STAT">STAT</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Code</label>
                  <input required value={ordCode} onChange={(e) => setOrdCode(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line font-mono text-xs text-ink" />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Study / panel name</label>
                  <input required value={ordName} onChange={(e) => setOrdName(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line text-sm text-ink" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Instructions</label>
                <textarea rows={2} value={ordNotes} onChange={(e) => setOrdNotes(e.target.value)} className="w-full p-3 rounded-xl bg-subtle border border-line text-xs text-ink" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setOrderModalOpen(false)} className="h-9 px-4 rounded-full border border-line text-xs font-medium text-ink-secondary">Cancel</button>
                <button type="submit" disabled={busy} className="h-9 px-5 rounded-full bg-accent text-white text-xs font-semibold">Place order</button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* New Referral Modal */}
      {refModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setRefModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateReferral}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-surface border border-line rounded-3xl shadow-xl overflow-hidden"
          >
            <div className="card-header-dark px-6 py-4 flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-white">New specialist referral</h3>
              <button type="button" onClick={() => setRefModalOpen(false)} className="p-1.5 rounded-full text-white/80 hover:text-white bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Patient</label>
                <select value={refPatientId} onChange={(e) => setRefPatientId(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line text-sm text-ink">
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.lastName}, {p.firstName} ({p.mrn})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Specialty</label>
                  <input required value={refSpecialty} onChange={(e) => setRefSpecialty(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line text-sm text-ink" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Priority</label>
                  <select value={refPriority} onChange={(e) => setRefPriority(e.target.value as 'ROUTINE' | 'URGENT')} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line text-sm text-ink">
                    <option value="ROUTINE">Routine</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Receiving specialist</label>
                <input required value={refTo} onChange={(e) => setRefTo(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line text-sm text-ink" />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Reason for referral</label>
                <input required value={refReason} onChange={(e) => setRefReason(e.target.value)} placeholder="e.g., Persistent elevation of HbA1c" className="w-full h-10 px-3 rounded-xl bg-subtle border border-line text-sm text-ink" />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Clinical summary (clinicians only)</label>
                <textarea rows={2} value={refSummary} onChange={(e) => setRefSummary(e.target.value)} className="w-full p-3 rounded-xl bg-subtle border border-line text-xs text-ink" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setRefModalOpen(false)} className="h-9 px-4 rounded-full border border-line text-xs font-medium text-ink-secondary">Cancel</button>
                <button type="submit" disabled={busy} className="h-9 px-5 rounded-full bg-accent text-white text-xs font-semibold">Create referral</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}


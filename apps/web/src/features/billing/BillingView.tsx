import { useState } from 'react';
import {
  Receipt,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Download,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { BillingInvoiceRecord, InvoiceStatus, PatientSummary } from '@caresync/shared';
import { apiClient } from '../../lib/apiClient';

interface BillingViewProps {
  invoices: BillingInvoiceRecord[];
  patients: PatientSummary[];
  onRefresh: () => void;
  onNotify: (msg: string, tone: 'success' | 'warning' | 'error' | 'info') => void;
}

export function BillingView({ invoices, patients, onRefresh, onNotify }: BillingViewProps) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | InvoiceStatus>('ALL');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const [patientId, setPatientId] = useState(patients[0]?.id ?? 'pat-mensah');
  const [serviceDescription, setServiceDescription] = useState('Outpatient Follow-Up (Level 3)');
  const [cptCode, setCptCode] = useState('99213');
  const [icd10Code, setIcd10Code] = useState('I10');
  const [payerName, setPayerName] = useState('Apex Health Insurance');
  const [amount, setAmount] = useState('150');
  const [copay, setCopay] = useState('25');
  const [dueDate, setDueDate] = useState('2027-01-31');

  const totalBilled = invoices.reduce((s, i) => s + i.amount, 0);
  const paidTotal = invoices.filter((i) => i.status === 'PAID').reduce((s, i) => s + i.amount, 0);
  const pendingTotal = invoices.filter((i) => i.status === 'INSURANCE_PENDING').reduce((s, i) => s + i.amount, 0);
  const overdueTotal = invoices.filter((i) => i.status === 'UNPAID' || i.status === 'OVERDUE').reduce((s, i) => s + i.amount, 0);

  const filtered = invoices
    .filter((i) => (statusFilter === 'ALL' ? true : i.status === statusFilter))
    .filter((i) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return `${i.invoiceNumber} ${i.patientName} ${i.patientMrn} ${i.cptCode} ${i.payerName}`.toLowerCase().includes(q);
    });

  function exportCsv() {
    const header = 'Invoice,Patient,MRN,CPT,ICD-10,Payer,Amount,Copay,Status,Due Date\n';
    const rows = filtered
      .map((i) => `${i.invoiceNumber},"${i.patientName}",${i.patientMrn},${i.cptCode},${i.icd10Code},"${i.payerName}",${i.amount.toFixed(2)},${i.copay.toFixed(2)},${i.status},${i.dueDate}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'caresync-billing.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiClient.createInvoice({
        patientId,
        serviceDescription,
        cptCode,
        icd10Code,
        payerName,
        amount: Number(amount),
        copay: Number(copay),
        status: payerName.toLowerCase().includes('self') ? 'UNPAID' : 'INSURANCE_PENDING',
        dueDate,
      });
      setModalOpen(false);
      onNotify('Invoice created.', 'success');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not create invoice.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(id: string, status: InvoiceStatus) {
    setBusy(true);
    try {
      await apiClient.updateInvoiceStatus(id, { status });
      onNotify(`Invoice updated to ${status.replace('_', ' ').toLowerCase()}.`, 'success');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-4 lg:px-6 pb-8 pt-2 space-y-5 max-w-[1440px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-ink leading-tight">
            Billing &amp; Claims
          </h1>
          <p className="text-[13.5px] text-ink-secondary mt-1">
            {invoices.length} invoices across registered payers and self-pay accounts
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
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-accent hover:bg-accent-hover text-white text-[13px] font-semibold shadow-sm"
          >
            <Plus className="w-4 h-4" />
            New invoice
          </button>
        </div>
      </div>

      {/* 4 Deep Architectural KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="panel-card-hero px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center shrink-0">
            <Receipt className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/80">Total billed</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">${totalBilled.toFixed(0)}</div>
          </div>
        </div>

        <div className="panel-card-pine px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#86EFAC] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">Paid</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">${paidTotal.toFixed(0)}</div>
          </div>
        </div>

        <div className="panel-card-ink px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#FDE68A] flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">Insurance pending</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">${pendingTotal.toFixed(0)}</div>
          </div>
        </div>

        <div className="panel-card-plum px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#FCA5A5] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">Unpaid / overdue</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">${overdueTotal.toFixed(0)}</div>
          </div>
        </div>
      </div>

      <section className="panel-card">
        <div className="card-header-dark px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(['ALL', 'PAID', 'INSURANCE_PENDING', 'UNPAID', 'OVERDUE'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`h-8 px-3 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                  statusFilter === st ? 'bg-accent text-white font-semibold' : 'bg-white/10 text-white/80 hover:bg-white/15'
                }`}
              >
                {st === 'ALL' ? 'All' : st === 'INSURANCE_PENDING' ? 'Insurance pending' : st.charAt(0) + st.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-white/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice, payer, CPT..."
              className="h-9 pl-9 pr-3.5 w-52 rounded-full bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-white/45"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="table-head-band border-b border-line">
                <th className="table-header-cell px-5 py-3">Invoice</th>
                <th className="table-header-cell px-3 py-3">Patient</th>
                <th className="table-header-cell px-3 py-3">Service &amp; Codes</th>
                <th className="table-header-cell px-3 py-3">Payer</th>
                <th className="table-header-cell px-3 py-3 text-right">Amount</th>
                <th className="table-header-cell px-3 py-3">Status</th>
                <th className="table-header-cell px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((inv) => {
                const tone =
                  inv.status === 'PAID'
                    ? 'bg-normal-bg text-normal'
                    : inv.status === 'OVERDUE'
                      ? 'bg-critical-bg text-critical'
                      : inv.status === 'INSURANCE_PENDING'
                        ? 'bg-accent-tint text-accent'
                        : 'bg-warning-bg text-warning';
                return (
                  <tr key={inv.id} className="clinical-row even:bg-subtle/45 hover:bg-subtle">
                    <td className="px-5 py-3 whitespace-nowrap">
                      <div className="font-mono text-xs font-medium text-ink">{inv.invoiceNumber}</div>
                      <div className="font-mono text-[11px] text-ink-muted">Due {inv.dueDate}</div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="font-semibold text-[13px] text-ink">{inv.patientName}</div>
                      <div className="font-mono text-[11px] text-ink-muted">{inv.patientMrn}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="text-[13px] text-ink font-medium">{inv.serviceDescription}</div>
                      <div className="font-mono text-[11px] text-ink-muted">
                        CPT {inv.cptCode} · ICD {inv.icd10Code}
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="text-xs text-ink">{inv.payerName}</div>
                      {inv.claimReference && (
                        <div className="font-mono text-[10.5px] text-ink-muted">{inv.claimReference}</div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <div className="font-mono text-xs font-bold text-ink">${inv.amount.toFixed(2)}</div>
                      <div className="font-mono text-[10.5px] text-ink-muted">Copay ${inv.copay.toFixed(2)}</div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${tone}`}>
                        {inv.status === 'INSURANCE_PENDING' ? 'Pending claim' : inv.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap space-x-1.5">
                      {inv.status !== 'PAID' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => updateStatus(inv.id, 'PAID')}
                          className="h-7 px-2.5 rounded-full bg-accent text-white text-xs font-semibold hover:bg-accent-hover"
                        >
                          Mark paid
                        </button>
                      )}
                      {inv.status === 'UNPAID' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => updateStatus(inv.id, 'INSURANCE_PENDING')}
                          className="h-7 px-2.5 rounded-full bg-surface border border-line-strong text-xs font-medium text-ink hover:bg-subtle"
                        >
                          Submit claim
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-surface border border-line rounded-3xl shadow-xl overflow-hidden"
          >
            <div className="card-header-dark px-6 py-4 flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-white">New billing invoice</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-full text-white/80 hover:text-white bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Patient</label>
                <select value={patientId} onChange={(e) => setPatientId(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line text-sm text-ink">
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.lastName}, {p.firstName} ({p.mrn})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Service description</label>
                <input required value={serviceDescription} onChange={(e) => setServiceDescription(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line text-sm text-ink" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">CPT code</label>
                  <input required value={cptCode} onChange={(e) => setCptCode(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line font-mono text-xs text-ink" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">ICD-10 code</label>
                  <input required value={icd10Code} onChange={(e) => setIcd10Code(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line font-mono text-xs text-ink" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Payer / Insurance</label>
                <input required value={payerName} onChange={(e) => setPayerName(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line text-sm text-ink" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Amount ($)</label>
                  <input required type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line font-mono text-xs text-ink" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Copay ($)</label>
                  <input required type="number" step="0.01" value={copay} onChange={(e) => setCopay(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line font-mono text-xs text-ink" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Due date</label>
                  <input required type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line font-mono text-xs text-ink" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="h-9 px-4 rounded-full border border-line text-xs font-medium text-ink-secondary">Cancel</button>
                <button type="submit" disabled={busy} className="h-9 px-5 rounded-full bg-accent text-white text-xs font-semibold">Create invoice</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}


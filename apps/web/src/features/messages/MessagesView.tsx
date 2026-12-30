import { useState } from 'react';
import {
  MessageSquare,
  Pill,
  Calendar,
  CheckCircle2,
  Send,
  Plus,
  X,
} from 'lucide-react';
import type {
  MessageCategory,
  PatientMessageRecord,
  PatientSummary,
} from '@caresync/shared';
import { apiClient } from '../../lib/apiClient';
import { formatClinicalTimestamp } from '../../lib/format';

interface MessagesViewProps {
  messages: PatientMessageRecord[];
  patients: PatientSummary[];
  onRefresh: () => void;
  onNotify: (msg: string, tone: 'success' | 'warning' | 'error' | 'info') => void;
}

export function MessagesView({ messages, patients, onRefresh, onNotify }: MessagesViewProps) {
  const [catFilter, setCatFilter] = useState<'ALL' | MessageCategory>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(messages[0]?.id ?? null);
  const [reply, setReply] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const [newPatientId, setNewPatientId] = useState(patients[0]?.id ?? 'pat-mensah');
  const [newCategory, setNewCategory] = useState<MessageCategory>('FOLLOW_UP');
  const [newSubject, setNewSubject] = useState('');
  const [newBody, setNewBody] = useState('');

  const filtered =
    catFilter === 'ALL' ? messages : messages.filter((m) => m.category === catFilter);
  const selected = filtered.find((m) => m.id === selectedId) ?? filtered[0] ?? null;

  const openCount = messages.filter((m) => m.status === 'OPEN').length;
  const refillCount = messages.filter((m) => m.category === 'REFILL').length;
  const apptCount = messages.filter((m) => m.category === 'APPOINTMENT').length;
  const resolvedCount = messages.filter((m) => m.status === 'RESOLVED').length;

  async function handleReply(resolve = false) {
    if (!selected) return;
    setBusy(true);
    try {
      await apiClient.updateMessageStatus(selected.id, {
        status: resolve ? 'RESOLVED' : 'REPLIED',
        replyBody: reply.trim() || undefined,
      });
      setReply('');
      onNotify(resolve ? 'Thread marked resolved.' : 'Reply sent to patient.', 'success');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to send reply.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleNewMessage(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const created = await apiClient.createMessage({
        patientId: newPatientId,
        category: newCategory,
        subject: newSubject,
        body: newBody,
      });
      setSelectedId(created.id);
      setNewSubject('');
      setNewBody('');
      setModalOpen(false);
      onNotify('Message sent.', 'success');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to send message.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-4 lg:px-6 pb-8 pt-2 space-y-5 max-w-[1440px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-ink leading-tight">
            Patient Inbox
          </h1>
          <p className="text-[13.5px] text-ink-secondary mt-1">
            {openCount} open thread(s) requiring follow-up
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-accent hover:bg-accent-hover text-white text-[13px] font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          New message
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="panel-card-hero px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/80">Open threads</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{openCount}</div>
          </div>
        </div>

        <div className="panel-card-plum px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#FCA5A5] flex items-center justify-center shrink-0">
            <Pill className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">Refill requests</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{refillCount}</div>
          </div>
        </div>

        <div className="panel-card-ink px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#FDE68A] flex items-center justify-center shrink-0">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">Appointments</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{apptCount}</div>
          </div>
        </div>

        <div className="panel-card-pine px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-white/15 text-[#86EFAC] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-white/75">Resolved</div>
            <div className="font-mono text-[22px] font-bold text-white leading-tight">{resolvedCount}</div>
          </div>
        </div>
      </div>

      <section className="panel-card flex flex-col min-h-[460px]">
        <div className="card-header-dark px-5 py-3.5 flex flex-wrap items-center gap-1.5">
          {(['ALL', 'APPOINTMENT', 'REFILL', 'FOLLOW_UP', 'GENERAL'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`h-8 px-3 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                catFilter === cat ? 'bg-accent text-white font-semibold' : 'bg-white/10 text-white/80 hover:bg-white/15'
              }`}
            >
              {cat === 'ALL' ? 'All' : cat.replace('_', ' ')}
            </button>
          ))}
        </div>

        <div className="flex-1 grid lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line">
          <div className="lg:col-span-5 divide-y divide-line overflow-y-auto max-h-[520px]">
            {filtered.map((m) => {
              const active = selected?.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedId(m.id)}
                  className={`w-full text-left px-4 py-3.5 transition-colors ${
                    active ? 'bg-accent-tint' : 'even:bg-subtle/45 hover:bg-subtle'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[13px] text-ink truncate">{m.patientName}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold shrink-0 ${
                      m.status === 'OPEN'
                        ? 'bg-warning-bg text-warning'
                        : m.status === 'RESOLVED'
                          ? 'bg-normal-bg text-normal'
                          : 'bg-accent-tint text-accent'
                    }`}>
                      {m.status}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-ink mt-1 truncate">{m.subject}</div>
                  <div className="text-[11px] text-ink-muted mt-0.5 truncate">{m.body}</div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 p-5 flex flex-col justify-between gap-4">
            {!selected ? (
              <div className="text-xs text-ink-muted text-center py-10">Select a message thread.</div>
            ) : (
              <>
                <div className="space-y-4">
                  <div className="pb-3 border-b border-line">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-[16px] font-bold text-ink">{selected.subject}</h2>
                      <span className="font-mono text-[11px] text-ink-muted">{selected.patientMrn}</span>
                    </div>
                    <div className="text-xs text-ink-secondary mt-0.5">
                      {selected.patientName} · {selected.category.replace('_', ' ')} · {formatClinicalTimestamp(selected.createdAt)}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[var(--card-stone)] border border-[var(--card-stone-border)] p-4 text-[13px] text-ink leading-relaxed">
                    <div className="text-[11px] font-semibold text-ink-muted mb-1">{selected.senderName}</div>
                    {selected.body}
                  </div>

                  {selected.replyBody && (
                    <div className="rounded-2xl bg-[var(--card-warm)] border border-[var(--card-warm-border)] p-4 text-[13px] text-ink leading-relaxed">
                      <div className="text-[11px] font-semibold text-accent mb-1">
                        {selected.repliedByName ?? 'Care Team'} · {formatClinicalTimestamp(selected.repliedAt)}
                      </div>
                      {selected.replyBody}
                    </div>
                  )}
                </div>

                <div className="space-y-2.5 pt-3 border-t border-line">
                  <textarea
                    rows={3}
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder="Write a plain-language response to the patient..."
                    className="w-full p-3 rounded-xl bg-subtle border border-line-strong text-xs text-ink focus:outline-none focus:border-accent"
                  />
                  <div className="flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleReply(true)}
                      className="h-9 px-4 rounded-full bg-surface border border-line-strong text-xs font-medium text-ink hover:bg-subtle"
                    >
                      Mark resolved
                    </button>
                    <button
                      type="button"
                      disabled={busy || !reply.trim()}
                      onClick={() => handleReply(false)}
                      className="inline-flex items-center gap-1.5 h-9 px-5 rounded-full bg-accent hover:bg-accent-hover text-white text-xs font-semibold disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send reply
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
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
            onSubmit={handleNewMessage}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-surface border border-line rounded-3xl shadow-xl overflow-hidden"
          >
            <div className="card-header-dark px-6 py-4 flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-white">New patient message</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-full text-white/80 hover:text-white bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Patient</label>
                <select value={newPatientId} onChange={(e) => setNewPatientId(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line text-sm text-ink">
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.lastName}, {p.firstName} ({p.mrn})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Category</label>
                <select value={newCategory} onChange={(e) => setNewCategory(e.target.value as MessageCategory)} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line text-sm text-ink">
                  <option value="APPOINTMENT">Appointment</option>
                  <option value="REFILL">Refill</option>
                  <option value="FOLLOW_UP">Follow-up</option>
                  <option value="GENERAL">General</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Subject</label>
                <input required value={newSubject} onChange={(e) => setNewSubject(e.target.value)} className="w-full h-10 px-3 rounded-xl bg-subtle border border-line text-sm text-ink" />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Message</label>
                <textarea required rows={3} value={newBody} onChange={(e) => setNewBody(e.target.value)} className="w-full p-3 rounded-xl bg-subtle border border-line text-xs text-ink" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="h-9 px-4 rounded-full border border-line text-xs font-medium text-ink-secondary">Cancel</button>
                <button type="submit" disabled={busy} className="h-9 px-5 rounded-full bg-accent text-white text-xs font-semibold">Send</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}


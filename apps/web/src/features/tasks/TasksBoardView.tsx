import { useMemo, useState } from 'react';
import { Plus, Calendar, ArrowRight, X } from 'lucide-react';
import type { SyncConflictRecord } from '@caresync/shared';
import type { QueueOrderItem } from '../../lib/demoEngine';
import { formatShortDate } from '../../lib/format';

type ColumnId = 'flagged' | 'pending' | 'progress' | 'completed';

interface TaskCard {
  id: string;
  column: ColumnId;
  tag: string;
  title: string;
  subtitle: string;
  date: string;
  statusLabel: string;
  statusDot: string;
  target?: 'pharmacy' | 'sync' | 'patient';
  patientId?: string;
}

interface TasksBoardViewProps {
  pharmacyOrders: QueueOrderItem[];
  conflicts: SyncConflictRecord[];
  onNavigate: (target: 'pharmacy' | 'sync') => void;
  onOpenPatient: (id: string) => void;
}

const COLUMNS: Array<{ id: ColumnId; label: string; countTone: string }> = [
  { id: 'flagged', label: 'Flagged Safety', countTone: 'bg-critical-bg text-critical' },
  { id: 'pending', label: 'Pending Review', countTone: 'bg-accent-tint text-accent' },
  { id: 'progress', label: 'In Progress', countTone: 'bg-warning-bg text-warning' },
  { id: 'completed', label: 'Completed', countTone: 'bg-normal-bg text-normal' },
];

export function TasksBoardView({
  pharmacyOrders,
  conflicts,
  onNavigate,
  onOpenPatient,
}: TasksBoardViewProps) {
  const [customTasks, setCustomTasks] = useState<TaskCard[]>([
    {
      id: 'cst-1',
      column: 'progress',
      tag: 'Follow-Up',
      title: 'Recheck BMP potassium',
      subtitle: 'Mensah, Ama · MRN-048291',
      date: '2026-12-30',
      statusLabel: 'In progress',
      statusDot: 'bg-warning',
      target: 'patient',
      patientId: 'pat-mensah',
    },
    {
      id: 'cst-2',
      column: 'pending',
      tag: 'Anticoag',
      title: 'Schedule INR lab check',
      subtitle: 'Okafor, Robert · MRN-051034',
      date: '2026-12-31',
      statusLabel: 'Pending',
      statusDot: 'bg-accent',
      target: 'patient',
      patientId: 'pat-okafor',
    },
  ]);

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [tag, setTag] = useState('Clinical');
  const [subtitle, setSubtitle] = useState('');
  const [column, setColumn] = useState<ColumnId>('pending');

  const tasks = useMemo<TaskCard[]>(() => {
    const derived: TaskCard[] = [];

    for (const rx of pharmacyOrders) {
      if (rx.status === 'FLAGGED_INTERACTION') {
        derived.push({
          id: `rx-${rx.id}`,
          column: 'flagged',
          tag: 'Pharmacy',
          title: `Review ${rx.drugName} alert`,
          subtitle: `${rx.patientName ?? 'Patient'} · ${rx.rxNumber}`,
          date: rx.createdAt,
          statusLabel: 'Flagged',
          statusDot: 'bg-critical',
          target: 'pharmacy',
        });
      } else if (rx.status === 'PENDING_VERIFICATION') {
        derived.push({
          id: `rx-${rx.id}`,
          column: 'pending',
          tag: 'Pharmacy',
          title: `Verify ${rx.drugName}`,
          subtitle: `${rx.patientName ?? 'Patient'} · ${rx.rxNumber}`,
          date: rx.createdAt,
          statusLabel: 'Awaiting pharmacist',
          statusDot: 'bg-accent',
          target: 'pharmacy',
        });
      } else if (rx.status === 'VERIFIED') {
        derived.push({
          id: `rx-${rx.id}`,
          column: 'progress',
          tag: 'Dispense',
          title: `Dispense ${rx.substitutedDrug ?? rx.drugName}`,
          subtitle: `${rx.patientName ?? 'Patient'} · ${rx.rxNumber}`,
          date: rx.updatedAt,
          statusLabel: 'Ready for pickup',
          statusDot: 'bg-warning',
          target: 'pharmacy',
        });
      } else if (rx.status === 'DISPENSED') {
        derived.push({
          id: `rx-${rx.id}`,
          column: 'completed',
          tag: 'Dispensed',
          title: `${rx.substitutedDrug ?? rx.drugName}`,
          subtitle: `${rx.patientName ?? 'Patient'} · ${rx.rxNumber}`,
          date: rx.dispensedAt ?? rx.updatedAt,
          statusLabel: 'Completed',
          statusDot: 'bg-normal',
          target: 'pharmacy',
        });
      }
    }

    for (const c of conflicts) {
      derived.push({
        id: `cnf-${c.id}`,
        column: c.status === 'OPEN' ? 'flagged' : 'completed',
        tag: 'Sync',
        title: c.status === 'OPEN' ? `Resolve ${c.entityLabel}` : `Merged ${c.entityLabel}`,
        subtitle: `${c.patientName} · ${c.patientMrn}`,
        date: c.createdAt,
        statusLabel: c.status === 'OPEN' ? 'Conflict' : 'Resolved',
        statusDot: c.status === 'OPEN' ? 'bg-critical' : 'bg-normal',
        target: 'sync',
      });
    }

    return [...customTasks, ...derived];
  }, [pharmacyOrders, conflicts, customTasks]);

  function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setCustomTasks((prev) => [
      {
        id: `cst-${Date.now()}`,
        column,
        tag,
        title: title.trim(),
        subtitle: subtitle.trim() || 'Care team task',
        date: new Date().toISOString(),
        statusLabel: column === 'completed' ? 'Completed' : column === 'flagged' ? 'Flagged' : column === 'progress' ? 'In progress' : 'Pending',
        statusDot: column === 'completed' ? 'bg-normal' : column === 'flagged' ? 'bg-critical' : column === 'progress' ? 'bg-warning' : 'bg-accent',
      },
      ...prev,
    ]);
    setTitle('');
    setSubtitle('');
    setModalOpen(false);
  }

  function advanceCustomTask(id: string) {
    const order: ColumnId[] = ['flagged', 'pending', 'progress', 'completed'];
    setCustomTasks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const next = order[(order.indexOf(t.column) + 1) % order.length];
        return {
          ...t,
          column: next,
          statusLabel: next === 'completed' ? 'Completed' : next === 'flagged' ? 'Flagged' : next === 'progress' ? 'In progress' : 'Pending',
          statusDot: next === 'completed' ? 'bg-normal' : next === 'flagged' ? 'bg-critical' : next === 'progress' ? 'bg-warning' : 'bg-accent',
        };
      }),
    );
  }

  return (
    <div className="p-5 lg:p-6 space-y-5 max-w-[1440px]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[24px] font-semibold tracking-tight text-ink">Clinical Tasks</h1>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-[13px] font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          New task
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
        {COLUMNS.map((col) => {
          const cards = tasks.filter((t) => t.column === col.id);
          return (
            <div key={col.id} className="space-y-3">
              <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-surface border border-line">
                <div className="flex items-center gap-2">
                  <span className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md ${col.countTone}`}>
                    {cards.length}
                  </span>
                  <h2 className="text-[13px] font-semibold text-ink">{col.label}</h2>
                </div>
              </div>

              <div className="space-y-2.5">
                {cards.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-xs text-ink-muted">
                    No tasks
                  </div>
                ) : (
                  cards.map((card) => (
                    <div
                      key={card.id}
                      className="panel-card p-4 space-y-3 hover:border-line-strong transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-subtle text-ink-secondary">
                          {card.tag}
                        </span>
                        {card.id.startsWith('cst-') ? (
                          <button
                            type="button"
                            onClick={() => advanceCustomTask(card.id)}
                            title="Move to next stage"
                            className="text-ink-muted hover:text-accent p-1 rounded hover:bg-subtle"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              if (card.target === 'pharmacy') onNavigate('pharmacy');
                              else if (card.target === 'sync') onNavigate('sync');
                              else if (card.patientId) onOpenPatient(card.patientId);
                            }}
                            className="text-[11px] font-medium text-accent hover:underline"
                          >
                            Open
                          </button>
                        )}
                      </div>

                      <div>
                        <div className="text-[13.5px] font-semibold text-ink leading-snug">
                          {card.title}
                        </div>
                        <div className="text-xs text-ink-muted mt-0.5 truncate">
                          {card.subtitle}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-line text-[11px]">
                        <span className="inline-flex items-center gap-1 font-mono text-ink-muted">
                          <Calendar className="w-3 h-3" />
                          {formatShortDate(card.date)}
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-medium text-ink-secondary">
                          <span className={`w-1.5 h-1.5 rounded-full ${card.statusDot}`} />
                          {card.statusLabel}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Create clinical task"
        >
          <form
            onSubmit={addTask}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-surface border border-line rounded-2xl p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-ink">New clinical task</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-ink-muted hover:text-ink hover:bg-subtle"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Task title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Follow up lipid panel"
                className="w-full h-10 px-3 rounded-lg bg-surface border border-line-strong text-sm text-ink focus:outline-none focus:border-accent"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Category</label>
                <select
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-surface border border-line-strong text-sm text-ink"
                >
                  <option>Clinical</option>
                  <option>Pharmacy</option>
                  <option>Lab Review</option>
                  <option>Follow-Up</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Column</label>
                <select
                  value={column}
                  onChange={(e) => setColumn(e.target.value as ColumnId)}
                  className="w-full h-10 px-3 rounded-lg bg-surface border border-line-strong text-sm text-ink"
                >
                  <option value="pending">Pending Review</option>
                  <option value="progress">In Progress</option>
                  <option value="flagged">Flagged Safety</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Patient / details</label>
              <input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="e.g., Mensah, Ama · MRN-048291"
                className="w-full h-10 px-3 rounded-lg bg-surface border border-line-strong text-sm text-ink focus:outline-none focus:border-accent"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 px-4 rounded-lg border border-line text-sm text-ink-secondary hover:bg-subtle"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium"
              >
                Create task
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}


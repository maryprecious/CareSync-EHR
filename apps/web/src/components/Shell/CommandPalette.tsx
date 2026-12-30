import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, User, FileText, Pill, Activity, Moon, Sun, CloudOff, PanelRight, X } from 'lucide-react';
import { getRoleCapabilities, type PatientSummary, type UserRole } from '@caresync/shared';
type NavSection =
  | 'summary'
  | 'vitals'
  | 'soap'
  | 'medications'
  | 'allergies'
  | 'orders'
  | 'messages'
  | 'billing'
  | 'staff'
  | 'pharmacy'
  | 'sync'
  | 'audit';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  patients: PatientSummary[];
  onSelectPatient: (id: string) => void;
  onNavigate: (section: NavSection) => void;
  onOpenDrawer: (drawer: 'soap' | 'eprescribe' | 'vitals' | 'allergy') => void;
  onToggleTheme: () => void;
  onToggleDensity: () => void;
  onToggleOffline: () => void;
  onToggleAssistant: () => void;
  offlineSimulated: boolean;
  theme: 'light' | 'dark';
  userRole?: UserRole;
}

export function CommandPalette({
  open,
  onClose,
  patients,
  onSelectPatient,
  onNavigate,
  onOpenDrawer,
  onToggleTheme,
  onToggleDensity,
  onToggleOffline,
  onToggleAssistant,
  offlineSimulated,
  theme,
  userRole = 'PHYSICIAN',
}: CommandPaletteProps) {
  const caps = getRoleCapabilities(userRole);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const items = useMemo(() => {
    const actions = [
      ...(caps.canDraftEncounter
        ? [{ id: 'act-soap', group: 'Quick Actions', label: 'New SOAP Encounter', hint: 'Open editor', icon: FileText, run: () => onOpenDrawer('soap') }]
        : []),
      ...(caps.canPrescribe
        ? [{ id: 'act-rx', group: 'Quick Actions', label: 'E-Prescribe Medication', hint: 'Safety-checked Rx', icon: Pill, run: () => onOpenDrawer('eprescribe') }]
        : []),
      ...(caps.canRecordVitals
        ? [{ id: 'act-vit', group: 'Quick Actions', label: 'Record Patient Vitals', hint: 'Offline-ready', icon: Activity, run: () => onOpenDrawer('vitals') }]
        : []),
      ...(caps.canUseAssistant
        ? [{ id: 'act-ast', group: 'Quick Actions', label: 'Toggle Clinical Assistant Drawer', hint: 'Alt+A', icon: PanelRight, run: onToggleAssistant }]
        : []),
      ...(caps.allowedSections.includes('orders')
        ? [{ id: 'nav-ord', group: 'Navigate', label: 'Open Orders & Referrals', hint: 'CPOE', icon: FileText, run: () => onNavigate('orders') }]
        : []),
      ...(caps.allowedSections.includes('messages')
        ? [{ id: 'nav-msg', group: 'Navigate', label: 'Open Patient Inbox', hint: 'Messages', icon: FileText, run: () => onNavigate('messages') }]
        : []),
      ...(caps.allowedSections.includes('billing')
        ? [{ id: 'nav-bil', group: 'Navigate', label: 'Open Billing & Claims', hint: 'Invoices', icon: FileText, run: () => onNavigate('billing') }]
        : []),
      ...(caps.allowedSections.includes('staff')
        ? [{ id: 'nav-stf', group: 'Navigate', label: 'Open Staff & Shifts Directory', hint: 'Team', icon: User, run: () => onNavigate('staff') }]
        : []),
      ...(caps.allowedSections.includes('pharmacy')
        ? [{ id: 'nav-phm', group: 'Navigate', label: 'Open Pharmacy Verification Queue', hint: 'Workflow', icon: Pill, run: () => onNavigate('pharmacy') }]
        : []),
      ...(caps.allowedSections.includes('sync')
        ? [{ id: 'nav-syn', group: 'Navigate', label: 'Open Sync & Conflicts Monitor', hint: 'Multi-site', icon: CloudOff, run: () => onNavigate('sync') }]
        : []),
      ...(caps.canViewAudit
        ? [{ id: 'nav-aud', group: 'Navigate', label: 'Open Audit Log', hint: 'Activity', icon: FileText, run: () => onNavigate('audit') }]
        : []),
      { id: 'opt-off', group: 'Workspace', label: offlineSimulated ? 'Disable Offline Simulation' : 'Enable Offline Simulation', hint: 'Queue mode', icon: CloudOff, run: onToggleOffline },
      { id: 'opt-thm', group: 'Workspace', label: theme === 'light' ? 'Switch to Graphite Dark Mode' : 'Switch to Light Mode', hint: 'Theme', icon: theme === 'light' ? Moon : Sun, run: onToggleTheme },
      { id: 'opt-den', group: 'Workspace', label: 'Toggle Compact / Comfortable Density', hint: 'Display', icon: Activity, run: onToggleDensity },
    ];

    const patientItems = patients.map((p) => ({
      id: `pat-${p.id}`,
      group: 'Patients',
      label: `${p.lastName}, ${p.firstName}`,
      hint: p.mrn,
      icon: User,
      run: () => onSelectPatient(p.id),
    }));

    const all = [...patientItems, ...actions];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter((i) => `${i.label} ${i.hint} ${i.group}`.toLowerCase().includes(q));
  }, [caps, patients, query, onOpenDrawer, onNavigate, onSelectPatient, onToggleAssistant, onToggleOffline, onToggleTheme, onToggleDensity, offlineSimulated, theme]);

  if (!open) return null;

  const groupBadgeTone = (group: string) => {
    if (group === 'Patients') return 'bg-[#5B1226] text-white';
    if (group === 'Quick Actions') return 'bg-[#17352F] text-white';
    if (group === 'Navigate') return 'bg-[#1E2430] text-white';
    return 'bg-[#3A1D29] text-white';
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-start justify-center pt-[12vh] px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="w-full max-w-xl bg-surface rounded-2xl border border-line-strong shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="card-header-dark flex items-center gap-2.5 px-4 py-3">
          <Search className="w-4 h-4 text-white/70 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find patient by name or MRN, or run a clinical action..."
            className="w-full bg-transparent text-sm text-white placeholder:text-white/60 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/15 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-line">
          {items.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-ink-muted">
              No matching patients or clinical actions.
            </div>
          ) : (
            items.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left even:bg-subtle/40 hover:bg-accent-tint text-[13px] transition-colors"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 text-ink-muted shrink-0" />
                    <span className="text-ink font-medium truncate">{item.label}</span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0">
                    <span className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-full ${groupBadgeTone(item.group)}`}>
                      {item.group}
                    </span>
                    <span className="font-mono text-[11px] text-ink-secondary">{item.hint}</span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}


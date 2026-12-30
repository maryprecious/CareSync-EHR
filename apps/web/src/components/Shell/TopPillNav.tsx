import {
  LayoutGrid,
  Calendar,
  Users,
  Stethoscope,
  ClipboardList,
  Pill,
  MessageSquare,
  Receipt,
  UserCog,
  RefreshCw,
  ShieldCheck,
  Search,
  PanelRight,
  Sun,
  Moon,
  LogOut,
  Cloud,
  CloudOff,
  AlertTriangle,
} from 'lucide-react';
import { getRoleCapabilities, type AppSection, type AuthUser } from '@caresync/shared';
import { roleLabel } from '../../lib/format';

export type { AppSection };

export function BrandMark({ size = 32, inverted = false }: { size?: number; inverted?: boolean }) {
  const gradId = inverted ? 'caresync-shield-inv' : 'caresync-shield-main';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {!inverted && (
        <defs>
          <linearGradient id={gradId} x1="5" y1="2.5" x2="27" y2="29.5" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#5B1226" />
            <stop offset="100%" stopColor="#881D3A" />
          </linearGradient>
        </defs>
      )}
      <path
        d="M16 2.5L27 6.2V14.8C27 21.8 22.3 27.3 16 29.5C9.7 27.3 5 21.8 5 14.8V6.2L16 2.5Z"
        fill={inverted ? 'rgba(255,255,255,0.16)' : `url(#${gradId})`}
        stroke={inverted ? 'rgba(255,255,255,0.4)' : undefined}
        strokeWidth={inverted ? 1.1 : undefined}
      />
      <path
        d="M16 4.7L24.9 7.7V14.7C24.9 20.5 21.1 25.1 16 27.1C10.9 25.1 7.1 20.5 7.1 14.7V7.7L16 4.7Z"
        stroke="#FFFFFF"
        strokeOpacity={inverted ? 0.16 : 0.22}
        strokeWidth="1"
      />
      <rect x="13.8" y="9.5" width="4.4" height="11.6" rx="1.2" fill="#FFFFFF" />
      <rect x="10.2" y="13.1" width="11.6" height="4.4" rx="1.2" fill="#FFFFFF" />
    </svg>
  );
}

interface TopPillNavProps {
  active: AppSection;
  onSelect: (section: AppSection) => void;
  user: AuthUser;
  pharmacyPendingCount: number;
  openConflictsCount: number;
  queuedCount: number;
  openMessagesCount?: number;
  offlineSimulated: boolean;
  assistantOpen: boolean;
  onToggleAssistant: () => void;
  onOpenCommandPalette: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLogout: () => void;
}

export function TopPillNav({
  active,
  onSelect,
  user,
  pharmacyPendingCount,
  openConflictsCount,
  queuedCount,
  openMessagesCount = 0,
  offlineSimulated,
  assistantOpen,
  onToggleAssistant,
  onOpenCommandPalette,
  theme,
  onToggleTheme,
  onLogout,
}: TopPillNavProps) {
  const initials = user.fullName
    .split(/\s+/)
    .filter((w) => !w.includes('.'))
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  const caps = getRoleCapabilities(user.role);

  const allNavItems: Array<{
    id: AppSection;
    label: string;
    icon: typeof LayoutGrid;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
    { id: 'appointments', label: 'Appointments', icon: Calendar },
    { id: 'patients', label: 'Patients', icon: Users },
    { id: 'consultation', label: 'Consult', icon: Stethoscope },
    { id: 'orders', label: 'Orders', icon: ClipboardList },
    { id: 'pharmacy', label: 'Pharmacy', icon: Pill, badge: pharmacyPendingCount || undefined },
    { id: 'messages', label: 'Inbox', icon: MessageSquare, badge: openMessagesCount || undefined },
    { id: 'billing', label: 'Billing', icon: Receipt },
    { id: 'staff', label: 'Staff', icon: UserCog },
    { id: 'sync', label: 'Sync', icon: RefreshCw, badge: openConflictsCount + queuedCount || undefined },
    { id: 'audit', label: 'Audit', icon: ShieldCheck },
  ];
  const navItems = allNavItems.filter((item) => caps.allowedSections.includes(item.id));

  const syncIssue = offlineSimulated || openConflictsCount > 0;

  return (
    <header className="no-print h-16 px-4 lg:px-6 flex items-center justify-between gap-3 shrink-0 bg-canvas">
      {/* Brand */}
      <button
        type="button"
        onClick={() => onSelect(caps.defaultSection)}
        className="flex items-center gap-2.5 shrink-0"
      >
        <BrandMark size={30} />
        <span className="font-bold text-[16px] tracking-tight text-ink hidden sm:inline">
          CareSync
        </span>
      </button>

      {/* Center Floating Pill Nav */}
      <nav
        aria-label="Primary navigation"
        className="hidden md:flex items-center gap-1.5 overflow-x-auto no-scrollbar"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-[13px] font-medium whitespace-nowrap transition-all border ${
                isActive
                  ? 'bg-[var(--accent-deep)] text-white border-[var(--accent-deep)] shadow-sm'
                  : 'bg-surface text-ink-secondary border-line hover:text-ink hover:border-line-strong'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span
                  className={`font-mono text-[10.5px] font-semibold min-w-[18px] h-[18px] px-1 rounded-full inline-flex items-center justify-center ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : item.id === 'sync' && openConflictsCount > 0
                        ? 'bg-critical-bg text-critical'
                        : 'bg-accent-tint text-accent'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Right Circular Icon Controls */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          aria-label="Search patients or commands"
          title="Search (Ctrl+K)"
          className="w-9 h-9 rounded-full bg-surface border border-line hover:border-line-strong flex items-center justify-center text-ink-secondary hover:text-ink transition-colors shadow-sm"
        >
          <Search className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => onSelect('sync')}
          aria-label="Sync status"
          title={
            offlineSimulated
              ? `Offline (${queuedCount} queued)`
              : openConflictsCount > 0
                ? `${openConflictsCount} sync conflict(s)`
                : 'All sites synced'
          }
          className={`relative w-9 h-9 rounded-full border flex items-center justify-center transition-colors shadow-sm ${
            syncIssue
              ? 'bg-critical-bg border-line text-critical'
              : 'bg-surface border-line text-normal hover:border-line-strong'
          }`}
        >
          {offlineSimulated ? (
            <CloudOff className="w-4 h-4" />
          ) : openConflictsCount > 0 ? (
            <AlertTriangle className="w-4 h-4" />
          ) : (
            <Cloud className="w-4 h-4" />
          )}
          {openConflictsCount + queuedCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-accent text-white font-mono text-[10px] font-semibold flex items-center justify-center">
              {openConflictsCount + queuedCount}
            </span>
          )}
        </button>

        {caps.canUseAssistant && (
          <button
            type="button"
            onClick={onToggleAssistant}
            aria-label="Clinical Assistant"
            title="Clinical Assistant (Alt+A)"
            className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors shadow-sm ${
              assistantOpen
                ? 'bg-[var(--accent-deep)] border-[var(--accent-deep)] text-white'
                : 'bg-surface border-line text-ink-secondary hover:text-ink hover:border-line-strong'
            }`}
          >
            <PanelRight className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle colour theme"
          title={theme === 'light' ? 'Dark mode' : 'Light mode'}
          className="w-9 h-9 rounded-full bg-surface border border-line hover:border-line-strong flex items-center justify-center text-ink-secondary hover:text-ink transition-colors shadow-sm"
        >
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onLogout}
          title={`${user.fullName} · ${roleLabel(user.role)} — Sign out`}
          aria-label="Sign out"
          className="group relative flex items-center gap-2 pl-1 pr-2.5 h-9 rounded-full bg-surface border border-line hover:border-line-strong shadow-sm transition-colors"
        >
          <span className="w-7 h-7 rounded-full bg-accent-tint text-accent font-semibold text-[11px] flex items-center justify-center shrink-0">
            {initials || 'CS'}
          </span>
          <span className="hidden xl:inline text-[11.5px] font-medium text-ink-secondary">
            {roleLabel(user.role)}
          </span>
          <LogOut className="w-3.5 h-3.5 text-ink-muted group-hover:text-ink" />
        </button>
      </div>
    </header>
  );
}


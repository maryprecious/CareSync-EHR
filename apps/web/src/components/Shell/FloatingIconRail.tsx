import {
  Home,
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
} from 'lucide-react';
import type { AppSection } from './TopPillNav';

interface FloatingIconRailProps {
  active: AppSection;
  allowedSections: AppSection[];
  onSelect: (section: AppSection) => void;
}

export function FloatingIconRail({ active, allowedSections, onSelect }: FloatingIconRailProps) {
  const allItems: Array<{ id: AppSection; label: string; icon: typeof Home }> = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'appointments', label: 'Appointments', icon: Calendar },
    { id: 'patients', label: 'Patients', icon: Users },
    { id: 'consultation', label: 'Consultation', icon: Stethoscope },
    { id: 'orders', label: 'Orders & Referrals', icon: ClipboardList },
    { id: 'pharmacy', label: 'Pharmacy', icon: Pill },
    { id: 'messages', label: 'Patient Inbox', icon: MessageSquare },
    { id: 'billing', label: 'Billing & Claims', icon: Receipt },
    { id: 'staff', label: 'Staff & Shifts', icon: UserCog },
    { id: 'sync', label: 'Sync', icon: RefreshCw },
    { id: 'audit', label: 'Audit Log', icon: ShieldCheck },
  ];
  const items = allItems.filter((item) => allowedSections.includes(item.id));

  return (
    <aside
      aria-label="Quick navigation"
      className="no-print hidden lg:flex flex-col items-center gap-2.5 pl-4 pr-1 py-4 shrink-0"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = active === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            title={item.label}
            aria-label={item.label}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all border shadow-sm ${
              isActive
                ? 'bg-[var(--accent-deep)] border-[var(--accent-deep)] text-white'
                : 'bg-surface border-line text-ink-secondary hover:text-ink hover:border-line-strong'
            }`}
          >
            <Icon className="w-[18px] h-[18px]" />
          </button>
        );
      })}
    </aside>
  );
}


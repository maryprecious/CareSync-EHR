export function formatClinicalTimestamp(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDayMonth(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

export function statusLabel(status: string): string {
  switch (status) {
    case 'PENDING_VERIFICATION':
      return 'Pending review';
    case 'FLAGGED_INTERACTION':
      return 'Flagged alert';
    case 'VERIFIED':
      return 'Verified';
    case 'DISPENSED':
      return 'Dispensed';
    case 'HELD':
      return 'Held';
    default:
      return status.replace(/_/g, ' ');
  }
}

export function roleLabel(role: string): string {
  switch (role) {
    case 'PHYSICIAN':
      return 'Physician';
    case 'PHARMACIST':
      return 'Pharmacist';
    case 'NURSE':
      return 'Nurse';
    case 'MEDICAL_VA':
      return 'Medical VA';
    case 'ADMIN':
      return 'Operations Admin';
    default:
      return role;
  }
}


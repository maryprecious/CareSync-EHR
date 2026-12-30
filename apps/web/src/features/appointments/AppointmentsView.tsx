import { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Plus,
  Stethoscope,
  FileText,
  CheckCircle2,
  X,
} from 'lucide-react';
import type { PatientSummary } from '@caresync/shared';

interface AppointmentsViewProps {
  patients: PatientSummary[];
  canConsult?: boolean;
  onOpenPatient: (id: string) => void;
  onStartConsultation: (id: string) => void;
}

type VisitKind = 'Consultation' | 'Follow-up' | 'Medication review' | 'New patient';

interface ScheduledSlot {
  id: string;
  clinicianId: string;
  hourIndex: number; // 0 = 8 AM, 1 = 9 AM, 2 = 10 AM, 3 = 11 AM, 4 = 12 PM, 5 = 1 PM, 6 = 2 PM
  timeLabel: string;
  patientId?: string;
  patientName: string;
  reason: string;
  kind: VisitKind;
  status: 'Completed' | 'In progress' | 'Scheduled' | 'Break';
  room: string;
}

const CLINICIANS = [
  { id: 'doc-boateng', name: 'Dr. Kwame Boateng', role: 'Internal Medicine', initials: 'KB', avatarBg: 'bg-[var(--accent-deep)]', capacity: 8, heatmap: [0.85, 0.9, 0.75, 0.65, 0.5] },
  { id: 'doc-vasquez', name: 'Elena Vasquez', role: 'Clinical Pharmacy', initials: 'EV', avatarBg: 'bg-[#17352F]', capacity: 7, heatmap: [0.7, 0.6, 0.85, 0.7, 0.4] },
  { id: 'doc-lindqvist', name: 'Hannah Lindqvist, RN', role: 'Triage & Vitals', initials: 'HL', avatarBg: 'bg-[#1E2430]', capacity: 9, heatmap: [0.9, 0.75, 0.8, 0.95, 0.6] },
];

const HOURS = ['8 AM', '9 AM', '10 AM', '11 AM', '12 PM', '1 PM', '2 PM'];

const WEEK_STRIP = [
  { label: 'Mon', day: 28, count: 14 },
  { label: 'Tue', day: 29, count: 16 },
  { label: 'Wed', day: 30, count: 18 },
  { label: 'Thu', day: 31, count: 12 },
  { label: 'Fri', day: 1, count: 9 },
  { label: 'Sat', day: 2, count: 6 },
  { label: 'Sun', day: 3, count: 0 },
];

const MINI_CAL_DAYS = [
  { num: 30, muted: true }, { num: 1 }, { num: 2 }, { num: 3 }, { num: 4 }, { num: 5 }, { num: 6 },
  { num: 7 }, { num: 8 }, { num: 9 }, { num: 10 }, { num: 11 }, { num: 12 }, { num: 13 },
  { num: 14 }, { num: 15 }, { num: 16 }, { num: 17 }, { num: 18 }, { num: 19 }, { num: 20 },
  { num: 21 }, { num: 22 }, { num: 23 }, { num: 24 }, { num: 25 }, { num: 26 }, { num: 27 },
  { num: 28 }, { num: 29 }, { num: 30 }, { num: 31 }, { num: 1, muted: true }, { num: 2, muted: true }, { num: 3, muted: true },
];

const KIND_STYLES: Record<VisitKind, { block: string; dot: string; text: string }> = {
  Consultation: { block: 'bg-[#6B1630] border-[#5B1226] text-white', dot: 'bg-[#D95377]', text: 'text-white/80' },
  'Follow-up': { block: 'bg-[#1B433B] border-[#14332D] text-white', dot: 'bg-[#34D399]', text: 'text-white/80' },
  'Medication review': { block: 'bg-[#5A3218] border-[#472610] text-white', dot: 'bg-[#FBBF24]', text: 'text-white/80' },
  'New patient': { block: 'bg-[#243044] border-[#1B2435] text-white', dot: 'bg-[#94A3B8]', text: 'text-white/80' },
};

export function AppointmentsView({
  patients,
  canConsult = true,
  onOpenPatient,
  onStartConsultation,
}: AppointmentsViewProps) {
  const [selectedDay, setSelectedDay] = useState(30);
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookClinicianId, setBookClinicianId] = useState(CLINICIANS[0].id);
  const [bookHourIndex, setBookHourIndex] = useState(5);
  const [bookPatientId, setBookPatientId] = useState(patients[0]?.id ?? '');
  const [bookKind, setBookKind] = useState<VisitKind>('Follow-up');

  const initialSlots = useMemo<ScheduledSlot[]>(() => {
    const p = (idx: number) => patients[idx] ?? patients[0];
    return [
      { id: 'ap-1', clinicianId: 'doc-boateng', hourIndex: 0, timeLabel: '08:30 AM', patientId: p(2)?.id, patientName: p(2) ? `${p(2).firstName} ${p(2).lastName}` : 'Priya Nair', reason: 'Asthma review', kind: 'Follow-up', status: 'Completed', room: 'Room 2' },
      { id: 'ap-2', clinicianId: 'doc-boateng', hourIndex: 2, timeLabel: '10:30 AM', patientId: p(0)?.id, patientName: p(0) ? `${p(0).firstName} ${p(0).lastName}` : 'Ama Mensah', reason: 'Diabetes follow-up', kind: 'Consultation', status: 'In progress', room: 'Room 3' },
      { id: 'ap-3', clinicianId: 'doc-boateng', hourIndex: 4, timeLabel: '12:00 PM', patientName: 'Lunch break', reason: 'Back at 1:00 PM', kind: 'New patient', status: 'Break', room: '—' },
      { id: 'ap-4', clinicianId: 'doc-boateng', hourIndex: 5, timeLabel: '01:15 PM', patientId: p(3)?.id, patientName: p(3) ? `${p(3).firstName} ${p(3).lastName}` : 'Tomasz Kowalski', reason: 'CKD lab review', kind: 'Follow-up', status: 'Scheduled', room: 'Room 3' },

      { id: 'ap-5', clinicianId: 'doc-vasquez', hourIndex: 0, timeLabel: '08:15 AM', patientId: p(0)?.id, patientName: p(0) ? `${p(0).firstName} ${p(0).lastName}` : 'Ama Mensah', reason: 'Glucophage XR substitution', kind: 'Medication review', status: 'Completed', room: 'Pharm Desk 1' },
      { id: 'ap-6', clinicianId: 'doc-vasquez', hourIndex: 2, timeLabel: '10:45 AM', patientId: p(1)?.id, patientName: p(1) ? `${p(1).firstName} ${p(1).lastName}` : 'Robert Okafor', reason: 'Warfarin + Fluconazole check', kind: 'Medication review', status: 'In progress', room: 'Pharm Desk 1' },
      { id: 'ap-7', clinicianId: 'doc-vasquez', hourIndex: 4, timeLabel: '12:30 PM', patientName: 'On break', reason: 'Back at 1:30 PM', kind: 'New patient', status: 'Break', room: '—' },
      { id: 'ap-8', clinicianId: 'doc-vasquez', hourIndex: 6, timeLabel: '02:00 PM', patientId: p(4)?.id, patientName: p(4) ? `${p(4).firstName} ${p(4).lastName}` : 'Fatima Al-Mansoor', reason: 'Antibiotic counselling', kind: 'Follow-up', status: 'Scheduled', room: 'Pharm Desk 2' },

      { id: 'ap-9', clinicianId: 'doc-lindqvist', hourIndex: 1, timeLabel: '09:00 AM', patientId: p(5)?.id, patientName: p(5) ? `${p(5).firstName} ${p(5).lastName}` : 'David Chen', reason: 'Triage & vitals', kind: 'New patient', status: 'Completed', room: 'Bay 1' },
      { id: 'ap-10', clinicianId: 'doc-lindqvist', hourIndex: 3, timeLabel: '11:15 AM', patientId: p(2)?.id, patientName: p(2) ? `${p(2).firstName} ${p(2).lastName}` : 'Priya Nair', reason: 'Spirometry prep', kind: 'Follow-up', status: 'Scheduled', room: 'Bay 2' },
      { id: 'ap-11', clinicianId: 'doc-lindqvist', hourIndex: 4, timeLabel: '12:00 PM', patientName: 'Lunch break', reason: 'Back at 12:30 PM', kind: 'New patient', status: 'Break', room: '—' },
    ];
  }, [patients]);

  const [slots, setSlots] = useState<ScheduledSlot[]>(initialSlots);
  const [selectedSlotId, setSelectedSlotId] = useState<string>('ap-2');

  const bookedSlots = slots.filter((s) => s.status !== 'Break');
  const selectedSlot = bookedSlots.find((s) => s.id === selectedSlotId) ?? bookedSlots[0];
  const selectedPatient = patients.find((p) => p.id === selectedSlot?.patientId);
  const selectedClinician = CLINICIANS.find((c) => c.id === selectedSlot?.clinicianId);
  const totalCapacity = CLINICIANS.reduce((acc, c) => acc + c.capacity, 0);
  const openSlotCount = Math.max(0, totalCapacity - bookedSlots.length);

  function openBookingAt(clinicianId: string, hourIndex: number) {
    setBookClinicianId(clinicianId);
    setBookHourIndex(hourIndex);
    if (!bookPatientId && patients[0]) setBookPatientId(patients[0].id);
    setBookingOpen(true);
  }

  function handleBook(e: React.FormEvent) {
    e.preventDefault();
    const pat = patients.find((p) => p.id === bookPatientId);
    if (!pat) return;
    const hourText = HOURS[bookHourIndex] ?? '2 PM';
    const next: ScheduledSlot = {
      id: `ap-${Date.now()}`,
      clinicianId: bookClinicianId,
      hourIndex: bookHourIndex,
      timeLabel: hourText.replace(' ', ':00 '),
      patientId: pat.id,
      patientName: `${pat.firstName} ${pat.lastName}`,
      reason: pat.primaryDiagnosis,
      kind: bookKind,
      status: 'Scheduled',
      room: 'Room 4',
    };
    setSlots((prev) => [...prev, next]);
    setSelectedSlotId(next.id);
    setBookingOpen(false);
  }

  function heatBg(val: number): string {
    if (val >= 0.85) return 'bg-[var(--accent-deep)]';
    if (val >= 0.7) return 'bg-accent';
    if (val >= 0.55) return 'bg-accent/60';
    return 'bg-accent/25';
  }

  return (
    <div className="px-4 lg:px-6 pb-8 pt-2 space-y-5 max-w-[1440px]">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-ink leading-tight">
            Appointments
          </h1>
          <p className="text-[13.5px] text-ink-secondary mt-1">
            <span className="font-semibold text-accent">{bookedSlots.length} appointments</span> today across{' '}
            {CLINICIANS.length} clinicians · <span className="font-semibold text-ink">{openSlotCount} open slots</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-full bg-surface border border-line shadow-sm">
            {(['day', 'week'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`h-7 px-3 rounded-full text-xs font-medium capitalize transition-colors ${
                  viewMode === m ? 'bg-[var(--accent-deep)] text-white' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => openBookingAt(CLINICIANS[0].id, 5)}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-accent hover:bg-accent-hover text-white text-[13px] font-semibold shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Book appointment
          </button>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid lg:grid-cols-12 gap-4 items-start">
        {/* Left 9 cols: Multi-Clinician Day Schedule */}
        <section className="panel-card lg:col-span-9 min-w-0">
          {/* Date Header & Legend */}
          <div className="card-header-dark px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedDay((d) => (d > 1 ? d - 1 : 31))}
                aria-label="Previous day"
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedDay((d) => (d < 31 ? d + 1 : 1))}
                aria-label="Next day"
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <h2 className="text-[15px] font-semibold text-white ml-1">
                Wed, {selectedDay} December 2026
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-white/80">
              {(Object.keys(KIND_STYLES) as VisitKind[]).map((k) => (
                <span key={k} className="inline-flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${KIND_STYLES[k].dot}`} />
                  {k}
                </span>
              ))}
            </div>
          </div>

          {/* 7-day strip */}
          <div className="px-5 py-3 bg-[#E9EFF6] dark:bg-[#1D222D] border-b border-line flex items-center gap-2 overflow-x-auto no-scrollbar">
            {WEEK_STRIP.map((d) => {
              const active = selectedDay === d.day;
              return (
                <button
                  key={`${d.label}-${d.day}`}
                  type="button"
                  onClick={() => setSelectedDay(d.day)}
                  className={`inline-flex items-center gap-2 h-8 px-3 rounded-full text-xs whitespace-nowrap transition-colors border ${
                    active
                      ? 'bg-[var(--accent-deep)] border-[var(--accent-deep)] text-white font-semibold'
                      : 'bg-surface border-line text-ink hover:border-line-strong'
                  }`}
                >
                  <span>{d.label} {d.day}</span>
                  <span className={`font-mono text-[10.5px] px-1.5 py-0.5 rounded-full ${active ? 'bg-white/20 text-white' : 'bg-subtle text-ink-muted'}`}>
                    {d.count === 0 ? 'Off' : d.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Multi-clinician schedule grid */}
          <div className="overflow-x-auto">
            <div className="min-w-[680px]">
              {/* Clinician Headers */}
              <div className="grid grid-cols-[64px_1fr_1fr_1fr] border-b border-line bg-[#E4EBF4] dark:bg-[#202633]">
                <div className="p-3" />
                {CLINICIANS.map((c) => {
                  const count = slots.filter((s) => s.clinicianId === c.id && s.status !== 'Break').length;
                  const pct = Math.min(100, Math.round((count / c.capacity) * 100));
                  return (
                    <div key={c.id} className="p-3.5 border-l border-line space-y-2">
                      <div className="flex items-center gap-2.5">
                        <span className={`w-8 h-8 rounded-full ${c.avatarBg} text-white font-semibold text-[11px] flex items-center justify-center shrink-0`}>
                          {c.initials}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-semibold text-ink truncate">{c.name}</div>
                          <div className="text-[11px] text-ink-muted truncate">{c.role}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-surface/80 dark:bg-white/10 overflow-hidden">
                          <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="font-mono text-[10.5px] text-ink-secondary whitespace-nowrap">
                          {count}/{c.capacity}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Hourly Rows */}
              <div className="divide-y divide-line relative">
                {HOURS.map((hour, hIdx) => (
                  <div
                    key={hour}
                    className={`grid grid-cols-[64px_1fr_1fr_1fr] min-h-[76px] relative ${
                      hIdx % 2 === 1 ? 'bg-[#F0F4FA]/70 dark:bg-[#161921]' : 'bg-surface'
                    }`}
                  >
                    <div className="px-3 py-2 text-right font-mono text-[11px] text-ink-secondary font-medium">
                      {hIdx === 2 ? (
                        <span className="inline-block px-1.5 py-0.5 rounded bg-critical text-white font-semibold">
                          10:40
                        </span>
                      ) : (
                        hour
                      )}
                    </div>

                    {hIdx === 2 && (
                      <div className="pointer-events-none absolute left-16 right-0 top-1/2 h-px bg-critical/80 z-10" />
                    )}

                    {CLINICIANS.map((c) => {
                      const slot = slots.find((s) => s.clinicianId === c.id && s.hourIndex === hIdx);
                      return (
                        <div key={c.id} className="p-2 border-l border-line">
                          {slot ? (
                            slot.status === 'Break' ? (
                              <div className="h-full rounded-xl bg-[#DCE3EE] dark:bg-[#262C3A] px-3 py-2 text-xs text-ink-secondary flex flex-col justify-center">
                                <span className="font-semibold text-ink">{slot.patientName}</span>
                                <span className="text-[11px]">{slot.reason}</span>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setSelectedSlotId(slot.id)}
                                className={`w-full h-full text-left rounded-xl border px-3 py-2 transition-all shadow-sm ${KIND_STYLES[slot.kind].block} ${
                                  selectedSlotId === slot.id ? 'ring-2 ring-offset-1 ring-accent shadow-md' : 'hover:brightness-105'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-1.5">
                                  <span className="text-[12.5px] font-semibold text-white truncate">
                                    {slot.patientName}
                                  </span>
                                  {slot.status === 'Completed' && (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-[#86EFAC] shrink-0 mt-0.5" />
                                  )}
                                  {slot.status === 'In progress' && (
                                    <Clock className="w-3.5 h-3.5 text-[#FDE68A] shrink-0 mt-0.5" />
                                  )}
                                </div>
                                <div className={`text-[11px] font-medium truncate mt-0.5 ${KIND_STYLES[slot.kind].text}`}>
                                  {slot.timeLabel} · {slot.reason}
                                </div>
                              </button>
                            )
                          ) : (
                            <button
                              type="button"
                              onClick={() => openBookingAt(c.id, hIdx)}
                              className="w-full h-full min-h-[52px] rounded-xl border border-dashed border-transparent hover:border-line-strong hover:bg-subtle/80 text-[11px] font-medium text-transparent hover:text-accent flex items-center justify-center transition-colors"
                            >
                              + Book {hour}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Right 3 cols: Mini Calendar, Appointment Details & Availability Heatmap */}
        <div className="lg:col-span-3 space-y-4 min-w-0">
          <section className="panel-card-stone p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[14.5px] font-semibold text-ink">December 2026</h2>
              <Calendar className="w-4 h-4 text-ink-muted" />
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[10.5px] text-ink-muted mb-1.5">
              {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1 text-center">
              {MINI_CAL_DAYS.map((d, idx) => {
                const isSelected = !d.muted && d.num === selectedDay;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={d.muted}
                    onClick={() => setSelectedDay(d.num)}
                    className={`h-7 rounded-full font-mono text-[11.5px] transition-colors ${
                      d.muted
                        ? 'text-ink-muted/40 cursor-default'
                        : isSelected
                          ? 'bg-[var(--accent-deep)] text-white font-semibold'
                          : 'text-ink hover:bg-subtle'
                    }`}
                  >
                    {d.num}
                  </button>
                );
              })}
            </div>
          </section>

          {selectedSlot && (
            <section className="panel-card-warm p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[14.5px] font-semibold text-ink">Appointment details</h2>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                    selectedSlot.status === 'Completed'
                      ? 'bg-normal-bg text-normal'
                      : selectedSlot.status === 'In progress'
                        ? 'bg-warning-bg text-warning'
                        : 'bg-accent-tint text-accent'
                  }`}
                >
                  {selectedSlot.status}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-surface border border-line/60 text-accent font-semibold text-xs flex items-center justify-center shrink-0">
                  {selectedSlot.patientName.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-ink truncate">{selectedSlot.patientName}</div>
                  <div className="font-mono text-[11px] text-ink-muted">
                    {selectedPatient ? `${selectedPatient.sex} · ${selectedPatient.age}y · ${selectedPatient.mrn}` : selectedSlot.kind}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-surface border border-line/70 space-y-1.5 text-xs text-ink-secondary">
                <div className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  <span className="font-mono text-ink">{selectedSlot.timeLabel} · {selectedSlot.kind}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Stethoscope className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  <span className="truncate">{selectedClinician?.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  <span>{selectedSlot.room}</span>
                </div>
              </div>

              <div className={`grid ${canConsult ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
                <button
                  type="button"
                  disabled={!selectedSlot.patientId}
                  onClick={() => selectedSlot.patientId && onOpenPatient(selectedSlot.patientId)}
                  className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-full bg-subtle hover:bg-line text-xs font-medium text-ink disabled:opacity-50"
                >
                  <FileText className="w-3.5 h-3.5" />
                  {canConsult ? 'Record' : 'Open record'}
                </button>
                {canConsult && (
                  <button
                    type="button"
                    disabled={!selectedSlot.patientId}
                    onClick={() => selectedSlot.patientId && onStartConsultation(selectedSlot.patientId)}
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-full bg-accent hover:bg-accent-hover text-white text-xs font-semibold disabled:opacity-50"
                  >
                    <Stethoscope className="w-3.5 h-3.5" />
                    Open consult
                  </button>
                )}
              </div>
            </section>
          )}

          <section className="panel-card-stone p-5 space-y-3">
            <div>
              <h2 className="text-[14.5px] font-semibold text-ink">Clinician availability</h2>
              <div className="text-[11px] text-ink-muted">This week · booked vs capacity</div>
            </div>

            <div className="space-y-2.5">
              <div className="grid grid-cols-[1fr_repeat(5,20px)] gap-1.5 text-center text-[10px] text-ink-muted">
                <span />
                {['M', 'T', 'W', 'T', 'F'].map((d, i) => (
                  <span key={i} className={i === 2 ? 'font-bold text-accent' : ''}>{d}</span>
                ))}
              </div>
              {CLINICIANS.map((c) => (
                <div key={c.id} className="grid grid-cols-[1fr_repeat(5,20px)] gap-1.5 items-center">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-accent-tint text-accent text-[10px] font-semibold flex items-center justify-center shrink-0">
                      {c.initials}
                    </span>
                    <span className="text-[11.5px] font-medium text-ink truncate">
                      {c.name.split(',')[0].split(' ').pop()}
                    </span>
                  </div>
                  {c.heatmap.map((val, i) => (
                    <span key={i} className={`h-5 rounded-md ${heatBg(val)}`} title={`${Math.round(val * 100)}% booked`} />
                  ))}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Book Appointment Modal */}
      {bookingOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => setBookingOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Book appointment"
        >
          <form
            onSubmit={handleBook}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-surface border border-line rounded-3xl shadow-xl overflow-hidden"
          >
            <div className="card-header-dark px-6 py-4 flex items-center justify-between">
              <h3 className="text-[17px] font-semibold text-white">Book appointment</h3>
              <button
                type="button"
                onClick={() => setBookingOpen(false)}
                aria-label="Close"
                className="p-1.5 rounded-full text-white/80 hover:text-white bg-white/10 hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Patient</label>
                <select
                  value={bookPatientId}
                  onChange={(e) => setBookPatientId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-subtle border border-line text-sm text-ink"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.lastName}, {p.firstName} ({p.mrn})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Clinician</label>
                  <select
                    value={bookClinicianId}
                    onChange={(e) => setBookClinicianId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-subtle border border-line text-sm text-ink"
                  >
                    {CLINICIANS.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Time slot</label>
                  <select
                    value={bookHourIndex}
                    onChange={(e) => setBookHourIndex(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-xl bg-subtle border border-line text-sm text-ink"
                  >
                    {HOURS.map((h, idx) => (
                      <option key={h} value={idx}>{h}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Visit type</label>
                <select
                  value={bookKind}
                  onChange={(e) => setBookKind(e.target.value as VisitKind)}
                  className="w-full h-10 px-3 rounded-xl bg-subtle border border-line text-sm text-ink"
                >
                  {(Object.keys(KIND_STYLES) as VisitKind[]).map((k) => (
                    <option key={k} value={k}>{k}</option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBookingOpen(false)}
                  className="h-9 px-4 rounded-full border border-line text-xs font-medium text-ink-secondary hover:bg-subtle"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 px-5 rounded-full bg-accent hover:bg-accent-hover text-white text-xs font-semibold"
                >
                  Confirm booking
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}


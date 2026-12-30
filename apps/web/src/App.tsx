import { useCallback, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getRoleCapabilities, type AppSection, type AuthUser, type SoapDraftResult } from '@caresync/shared';
import { apiClient, clearSession, getStoredUser } from './lib/apiClient';
import { listOfflineMutations, type QueuedMutationRecord } from './lib/offlineDb';
import { useRealtimeEvents } from './lib/useRealtimeEvents';
import { TopPillNav } from './components/Shell/TopPillNav';
import { FloatingIconRail } from './components/Shell/FloatingIconRail';
import { CommandPalette } from './components/Shell/CommandPalette';
import { ToastContainer, type ToastMessage } from './components/Shell/ToastContainer';
import { LoginView } from './features/auth/LoginView';
import { DashboardView } from './features/dashboard/DashboardView';
import { AppointmentsView } from './features/appointments/AppointmentsView';
import { PatientCensusView } from './features/patients/PatientCensusView';
import { PatientChartWorkspace, type ChartTab } from './features/chart/PatientChartWorkspace';
import { ConsultationView } from './features/consultation/ConsultationView';
import { OrdersReferralsView } from './features/orders/OrdersReferralsView';
import { PharmacyQueueView } from './features/pharmacy/PharmacyQueueView';
import { MessagesView } from './features/messages/MessagesView';
import { BillingView } from './features/billing/BillingView';
import { StaffDirectoryView } from './features/staff/StaffDirectoryView';
import { SyncMonitorView } from './features/sync/SyncMonitorView';
import { AuditLogView } from './features/audit/AuditLogView';
import { ClinicalAssistantDrawer } from './features/assistant/ClinicalAssistantDrawer';
import { SoapEncounterDrawer } from './features/drawers/SoapEncounterDrawer';
import { EPrescribeDrawer } from './features/drawers/EPrescribeDrawer';
import { RecordVitalsDrawer } from './features/drawers/RecordVitalsDrawer';
import { AddAllergyDrawer } from './features/drawers/AddAllergyDrawer';

type CommandNavTarget =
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

export default function App() {
  const qc = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser());
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [density, setDensity] = useState<'compact' | 'comfortable'>('compact');
  const [section, setSection] = useState<AppSection>(() => {
    const stored = getStoredUser();
    return stored ? getRoleCapabilities(stored.role).defaultSection : 'dashboard';
  });
  const [patientSubView, setPatientSubView] = useState<'roster' | 'chart'>('roster');
  const [openPatientIds, setOpenPatientIds] = useState<string[]>(['pat-mensah', 'pat-okafor']);
  const [activePatientId, setActivePatientId] = useState<string>('pat-mensah');
  const [chartTab, setChartTab] = useState<ChartTab>('overview');
  const [assistantOpen, setAssistantOpen] = useState<boolean>(false);
  const [commandOpen, setCommandOpen] = useState<boolean>(false);
  const [offlineSimulated, setOfflineSimulated] = useState<boolean>(false);
  const [queuedMutations, setQueuedMutations] = useState<QueuedMutationRecord[]>([]);
  const [activeDrawer, setActiveDrawer] = useState<'soap' | 'eprescribe' | 'vitals' | 'allergy' | null>(null);
  const [soapDraftPrefill, setSoapDraftPrefill] = useState<SoapDraftResult | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((message: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `tst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshQueue = useCallback(async () => {
    const list = await listOfflineMutations().catch(() => []);
    setQueuedMutations(list);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-density', density);
  }, [density]);

  useEffect(() => {
    if (user) refreshQueue();
  }, [user, refreshQueue]);

  const caps = user ? getRoleCapabilities(user.role) : null;

  useEffect(() => {
    if (!caps) return;
    if (!caps.allowedSections.includes(section)) {
      setSection(caps.defaultSection);
    }
    if (!caps.canUseAssistant && assistantOpen) {
      setAssistantOpen(false);
    }
    if (chartTab === 'soap' && !caps.canViewSoapNotes) {
      setChartTab('overview');
    }
  }, [caps, section, assistantOpen, chartTab]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
      }
      if (e.altKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        if (caps?.canUseAssistant) setAssistantOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [caps]);

  useRealtimeEvents(Boolean(user), notify);

  const patientsQuery = useQuery({
    queryKey: ['patients'],
    queryFn: () => apiClient.listPatients(),
    enabled: Boolean(user),
  });

  const patientDetailQuery = useQuery({
    queryKey: ['patient', activePatientId, user?.role],
    queryFn: () => apiClient.getPatient(activePatientId),
    enabled: Boolean(user && activePatientId),
  });

  const pharmacyQuery = useQuery({
    queryKey: ['pharmacy-queue'],
    queryFn: () => apiClient.listQueue('ALL', 'ALL', ''),
    enabled: Boolean(user && caps?.allowedSections.includes('pharmacy')),
  });

  const syncStatusQuery = useQuery({
    queryKey: ['sync-status', user?.role],
    queryFn: () => apiClient.getSyncStatus(),
    enabled: Boolean(user),
  });

  const conflictsQuery = useQuery({
    queryKey: ['sync-conflicts'],
    queryFn: () => apiClient.listConflicts(),
    enabled: Boolean(user),
  });

  const auditQuery = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => apiClient.listAudit(),
    enabled: Boolean(user && caps?.canViewAudit && section === 'audit'),
  });

  const ordersQuery = useQuery({
    queryKey: ['diagnostic-orders'],
    queryFn: () => apiClient.listOrders(),
    enabled: Boolean(user && (user.role === 'PHYSICIAN' || user.role === 'NURSE')),
  });

  const referralsQuery = useQuery({
    queryKey: ['referrals', user?.role],
    queryFn: () => apiClient.listReferrals(),
    enabled: Boolean(user && caps?.allowedSections.includes('orders')),
  });

  const billingQuery = useQuery({
    queryKey: ['billing-invoices'],
    queryFn: () => apiClient.listInvoices(),
    enabled: Boolean(user && caps?.canViewBilling),
  });

  const staffQuery = useQuery({
    queryKey: ['staff-directory'],
    queryFn: () => apiClient.listStaff(),
    enabled: Boolean(user && caps?.canViewStaff),
  });

  const messagesQuery = useQuery({
    queryKey: ['patient-messages'],
    queryFn: () => apiClient.listMessages(),
    enabled: Boolean(user && caps?.canUseMessages),
  });

  const refreshAll = useCallback(() => {
    qc.invalidateQueries({ queryKey: ['patients'] });
    qc.invalidateQueries({ queryKey: ['patient'] });
    qc.invalidateQueries({ queryKey: ['pharmacy-queue'] });
    qc.invalidateQueries({ queryKey: ['diagnostic-orders'] });
    qc.invalidateQueries({ queryKey: ['referrals'] });
    qc.invalidateQueries({ queryKey: ['billing-invoices'] });
    qc.invalidateQueries({ queryKey: ['staff-directory'] });
    qc.invalidateQueries({ queryKey: ['patient-messages'] });
    qc.invalidateQueries({ queryKey: ['sync-status'] });
    qc.invalidateQueries({ queryKey: ['sync-conflicts'] });
    qc.invalidateQueries({ queryKey: ['audit-logs'] });
    refreshQueue();
  }, [qc, refreshQueue]);

  function handleSelectSection(next: AppSection) {
    if (caps && !caps.allowedSections.includes(next)) {
      notify('Your role does not have access to this workspace.', 'warning');
      return;
    }
    setSection(next);
    if (next === 'patients') setPatientSubView('roster');
  }

  function handleOpenPatient(id: string) {
    setOpenPatientIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setActivePatientId(id);
    setSection('patients');
    setPatientSubView('chart');
    setChartTab('overview');
  }

  function handleStartConsultation(id?: string) {
    if (!caps?.canConsult) {
      if (id) handleOpenPatient(id);
      return;
    }
    if (id) {
      setOpenPatientIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      setActivePatientId(id);
    }
    setSection('consultation');
  }

  function handleClosePatientTab(id: string) {
    setOpenPatientIds((prev) => {
      const next = prev.filter((x) => x !== id);
      if (activePatientId === id && next.length > 0) {
        setActivePatientId(next[0]);
      }
      return next;
    });
  }

  function handleCommandNavigate(target: CommandNavTarget) {
    if (
      target === 'pharmacy' ||
      target === 'orders' ||
      target === 'messages' ||
      target === 'billing' ||
      target === 'staff' ||
      target === 'sync' ||
      target === 'audit'
    ) {
      if (caps && !caps.allowedSections.includes(target)) return;
      setSection(target);
      return;
    }
    if (target === 'soap' && !caps?.canViewSoapNotes) return;
    setSection('patients');
    setPatientSubView('chart');
    if (target === 'summary') setChartTab('overview');
    else setChartTab(target);
  }

  function handleOpenDrawer(drawer: 'soap' | 'eprescribe' | 'vitals' | 'allergy') {
    if (drawer === 'soap' && !caps?.canDraftEncounter) return;
    if (drawer === 'eprescribe' && !caps?.canPrescribe) return;
    if (drawer === 'vitals' && !caps?.canRecordVitals) return;
    if (drawer === 'allergy' && !caps?.canAddAllergy) return;
    if (drawer === 'soap') setSoapDraftPrefill(null);
    setActiveDrawer(drawer);
  }

  function handleOpenSoapWithDraft(draft: SoapDraftResult) {
    if (!caps?.canDraftEncounter) return;
    setSoapDraftPrefill(draft);
    setActiveDrawer('soap');
  }

  function handleLogout() {
    clearSession();
    setUser(null);
    setAssistantOpen(false);
    setActiveDrawer(null);
    setSection('dashboard');
    qc.clear();
  }

  if (!user || !caps) {
    return (
      <>
        <LoginView
          onAuthenticated={(u) => {
            setUser(u);
            setSection(getRoleCapabilities(u.role).defaultSection);
            setPatientSubView('roster');
            setChartTab('overview');
            setAssistantOpen(false);
            setActiveDrawer(null);
          }}
        />
        <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
      </>
    );
  }

  const allPatients = patientsQuery.data ?? [];
  const openPatients = openPatientIds
    .map((id) => allPatients.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const activePatient = patientDetailQuery.data;
  const facilities = syncStatusQuery.data?.facilities ?? [];
  const pharmacyOrders = pharmacyQuery.data ?? [];
  const pendingPharmacyCount = pharmacyOrders.filter(
    (o) => o.status === 'PENDING_VERIFICATION' || o.status === 'FLAGGED_INTERACTION',
  ).length;
  const openMessagesCount = (messagesQuery.data ?? []).filter((m) => m.status === 'OPEN').length;
  const conflicts = conflictsQuery.data ?? [];
  const openConflicts = conflicts.filter((c) => c.status === 'OPEN');

  return (
    <div className="min-h-screen h-screen bg-canvas flex flex-col overflow-hidden">
      <TopPillNav
        active={section}
        onSelect={handleSelectSection}
        user={user}
        pharmacyPendingCount={pendingPharmacyCount}
        openConflictsCount={openConflicts.length}
        queuedCount={queuedMutations.length}
        openMessagesCount={openMessagesCount}
        offlineSimulated={offlineSimulated}
        assistantOpen={assistantOpen}
        onToggleAssistant={() => setAssistantOpen((o) => !o)}
        onOpenCommandPalette={() => setCommandOpen(true)}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onLogout={handleLogout}
      />

      {/* Mobile horizontal nav */}
      <div className="no-print md:hidden px-3 pb-2 flex gap-1.5 overflow-x-auto no-scrollbar shrink-0 bg-canvas">
        {(
          [
            ['dashboard', 'Dashboard'],
            ['appointments', 'Schedule'],
            ['patients', 'Patients'],
            ['consultation', 'Consult'],
            ['orders', 'Orders'],
            ['pharmacy', `Pharmacy (${pendingPharmacyCount})`],
            ['messages', `Inbox (${openMessagesCount})`],
            ['billing', 'Billing'],
            ['staff', 'Staff'],
            ['sync', `Sync (${openConflicts.length + queuedMutations.length})`],
            ['audit', 'Audit'],
          ] as Array<[AppSection, string]>
        )
          .filter(([id]) => caps.allowedSections.includes(id))
          .map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => handleSelectSection(id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-full border whitespace-nowrap ${
              section === id
                ? 'bg-[var(--accent-deep)] text-white border-[var(--accent-deep)]'
                : 'bg-surface border-line text-ink-secondary'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <FloatingIconRail
          active={section}
          allowedSections={caps.allowedSections}
          onSelect={handleSelectSection}
        />

        <main className="flex-1 min-w-0 overflow-y-auto bg-canvas">
          {section === 'dashboard' && caps.allowedSections.includes('dashboard') && (
            <DashboardView
              user={user}
              patients={allPatients}
              facilities={facilities}
              pharmacyOrders={pharmacyOrders}
              conflicts={conflicts}
              onOpenPatient={handleOpenPatient}
              onStartConsultation={handleStartConsultation}
              onNavigate={(target) => {
                if (!caps.allowedSections.includes(target)) return;
                setSection(target);
                if (target === 'patients') setPatientSubView('roster');
              }}
            />
          )}

          {section === 'appointments' && caps.allowedSections.includes('appointments') && (
            <AppointmentsView
              patients={allPatients}
              canConsult={caps.canConsult}
              onOpenPatient={handleOpenPatient}
              onStartConsultation={handleStartConsultation}
            />
          )}

          {section === 'patients' && patientSubView === 'roster' && (
            <PatientCensusView
              patients={allPatients}
              facilities={facilities}
              userRole={user.role}
              onOpenPatient={handleOpenPatient}
              onStartConsultation={caps.canConsult ? handleStartConsultation : undefined}
            />
          )}

          {section === 'patients' && patientSubView === 'chart' && activePatient && (
            <PatientChartWorkspace
              patient={activePatient}
              openPatients={openPatients}
              activeTab={chartTab}
              openConflicts={openConflicts}
              assistantOpen={assistantOpen}
              userRole={user.role}
              onSelectTab={setChartTab}
              onSelectPatient={handleOpenPatient}
              onClosePatientTab={handleClosePatientTab}
              onBackToRoster={() => setPatientSubView('roster')}
              onOpenCommandPalette={() => setCommandOpen(true)}
              onOpenDrawer={handleOpenDrawer}
              onToggleAssistant={() => {
                if (caps.canUseAssistant) setAssistantOpen((o) => !o);
              }}
              onStartConsultation={() => handleStartConsultation(activePatient.id)}
              onOpenPharmacy={() => handleSelectSection('pharmacy')}
              onOpenSync={() => handleSelectSection('sync')}
              onRefresh={refreshAll}
              onNotify={notify}
            />
          )}

          {section === 'orders' && caps.allowedSections.includes('orders') && (
            <OrdersReferralsView
              orders={ordersQuery.data ?? []}
              referrals={referralsQuery.data ?? []}
              patients={allPatients}
              user={user}
              onRefresh={refreshAll}
              onNotify={notify}
            />
          )}

          {section === 'messages' && caps.canUseMessages && (
            <MessagesView
              messages={messagesQuery.data ?? []}
              patients={allPatients}
              onRefresh={refreshAll}
              onNotify={notify}
            />
          )}

          {section === 'billing' && caps.canViewBilling && (
            <BillingView
              invoices={billingQuery.data ?? []}
              patients={allPatients}
              onRefresh={refreshAll}
              onNotify={notify}
            />
          )}

          {section === 'staff' && caps.canViewStaff && (
            <StaffDirectoryView
              staff={staffQuery.data ?? []}
              facilities={facilities}
              user={user}
              onRefresh={refreshAll}
              onNotify={notify}
            />
          )}

          {section === 'consultation' && caps.canConsult && activePatient && (
            <ConsultationView
              patient={activePatient}
              patients={allPatients}
              user={user}
              offlineSimulated={offlineSimulated}
              onSelectPatient={(id) => {
                setOpenPatientIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
                setActivePatientId(id);
              }}
              onOpenVitals={() => handleOpenDrawer('vitals')}
              onOpenEPrescribe={() => handleOpenDrawer('eprescribe')}
              onSaved={refreshAll}
              onNotify={notify}
            />
          )}

          {section === 'pharmacy' && caps.allowedSections.includes('pharmacy') && (
            <PharmacyQueueView
              orders={pharmacyOrders}
              facilities={facilities}
              user={user}
              offlineSimulated={offlineSimulated}
              onRefresh={refreshAll}
              onNotify={notify}
            />
          )}

          {section === 'sync' && activePatient && (
            <SyncMonitorView
              status={syncStatusQuery.data}
              conflicts={conflicts}
              queuedMutations={queuedMutations}
              offlineSimulated={offlineSimulated}
              onToggleOffline={() => {
                setOfflineSimulated((prev) => {
                  const next = !prev;
                  notify(
                    next ? 'Offline mode enabled.' : 'Back online.',
                    next ? 'warning' : 'info',
                  );
                  return next;
                });
              }}
              user={user}
              activePatient={activePatient}
              onRefresh={refreshAll}
              onNotify={notify}
            />
          )}

          {section === 'audit' && caps.canViewAudit && <AuditLogView logs={auditQuery.data ?? []} />}
        </main>

        {activePatient && caps.canUseAssistant && (
          <ClinicalAssistantDrawer
            open={assistantOpen}
            onClose={() => setAssistantOpen(false)}
            patient={activePatient}
            canDraftSoap={caps.canDraftSoapWithAssistant}
            allowedTabs={caps.assistantTabs}
            onOpenSoapWithDraft={handleOpenSoapWithDraft}
          />
        )}
      </div>

      {/* Slide-over Clinical Drawers */}
      {activePatient && (
        <>
          <SoapEncounterDrawer
            open={activeDrawer === 'soap'}
            onClose={() => setActiveDrawer(null)}
            patient={activePatient}
            user={user}
            offlineSimulated={offlineSimulated}
            prefillDraft={soapDraftPrefill}
            onSaved={refreshAll}
            onNotify={notify}
          />
          <EPrescribeDrawer
            open={activeDrawer === 'eprescribe'}
            onClose={() => setActiveDrawer(null)}
            patient={activePatient}
            user={user}
            offlineSimulated={offlineSimulated}
            onSaved={refreshAll}
            onNotify={notify}
          />
          <RecordVitalsDrawer
            open={activeDrawer === 'vitals'}
            onClose={() => setActiveDrawer(null)}
            patient={activePatient}
            user={user}
            offlineSimulated={offlineSimulated}
            onSaved={refreshAll}
            onNotify={notify}
          />
          <AddAllergyDrawer
            open={activeDrawer === 'allergy'}
            onClose={() => setActiveDrawer(null)}
            patient={activePatient}
            user={user}
            offlineSimulated={offlineSimulated}
            onSaved={refreshAll}
            onNotify={notify}
          />
        </>
      )}

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        patients={allPatients}
        onSelectPatient={handleOpenPatient}
        onNavigate={handleCommandNavigate}
        onOpenDrawer={handleOpenDrawer}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onToggleDensity={() => setDensity((d) => (d === 'compact' ? 'comfortable' : 'compact'))}
        onToggleOffline={() => setOfflineSimulated((o) => !o)}
        onToggleAssistant={() => {
          if (caps.canUseAssistant) setAssistantOpen((o) => !o);
        }}
        offlineSimulated={offlineSimulated}
        theme={theme}
        userRole={user.role}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))}
      />
    </div>
  );
}

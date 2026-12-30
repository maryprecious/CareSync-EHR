import type {
  AllergyRecord,
  AuditLogRecord,
  AuthUser,
  BillingInvoiceRecord,
  ChartBrief,
  CreateAllergyInput,
  CreateDiagnosticOrderInput,
  CreateEncounterInput,
  CreateImmunizationInput,
  CreateInvoiceInput,
  CreateLabInput,
  CreatePatientMessageInput,
  CreatePrescriptionInput,
  CreateReferralInput,
  CreateVitalInput,
  DemoAccountSummary,
  DiagnosticOrderRecord,
  EncounterRecord,
  ImmunizationRecord,
  LabResultRecord,
  PatientDetail,
  PatientFollowUp,
  PatientMessageRecord,
  PatientSummary,
  PharmacologyReport,
  PrescriptionRecord,
  ReferralRecord,
  RegisterInput,
  SafetyAlert,
  SoapDraftResult,
  StaffProfileRecord,
  SyncConflictRecord,
  SyncMutation,
  SyncPushResultItem,
  SyncStatusResponse,
  UpdateDiagnosticOrderInput,
  UpdateInvoiceStatusInput,
  UpdateMessageStatusInput,
  UpdateReferralInput,
  UpdateStaffProfileInput,
  VerifyPrescriptionInput,
  VitalSignRecord,
} from '@caresync/shared';
import { demoEngine, type QueueOrderItem } from './demoEngine';
import { enqueueOfflineMutation, listOfflineMutations, offlineDb, removeOfflineMutations } from './offlineDb';

export const IS_DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';
const TOKEN_KEY = 'caresync_auth_token';
const USER_KEY = 'caresync_auth_user';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): AuthUser | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function storeSession(token: string, user: AuthUser): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error ?? `Request failed (${res.status}).`);
  }
  return body as T;
}

export interface ApiContextOptions {
  offlineSimulated: boolean;
  user: AuthUser | null;
}

export const apiClient = {
  async getDemoAccounts(): Promise<DemoAccountSummary[]> {
    if (IS_DEMO_MODE) return demoEngine.getDemoAccounts();
    const res = await http<{ accounts: DemoAccountSummary[] }>('/api/auth/demo-accounts');
    return res.accounts;
  },

  async login(email: string, password: string): Promise<{ token: string; user: AuthUser }> {
    if (IS_DEMO_MODE) return demoEngine.login(email, password);
    return http<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  async register(input: RegisterInput): Promise<{ token: string; user: AuthUser }> {
    if (IS_DEMO_MODE) return demoEngine.register(input);
    return http<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async listPatients(q = ''): Promise<PatientSummary[]> {
    if (IS_DEMO_MODE) return demoEngine.listPatients(q);
    const params = q ? `?q=${encodeURIComponent(q)}` : '';
    const res = await http<{ patients: PatientSummary[] }>(`/api/patients${params}`);
    return res.patients;
  },

  async getPatient(id: string): Promise<PatientDetail> {
    if (IS_DEMO_MODE) return demoEngine.getPatient(id, getStoredUser() ?? undefined);
    try {
      const res = await http<{ patient: PatientDetail }>(`/api/patients/${id}`);
      const role = getStoredUser()?.role ?? 'anon';
      await offlineDb.cachedPatients.put({ id: `${id}:${role}`, data: res.patient, cachedAt: new Date().toISOString() }).catch(() => {});
      return res.patient;
    } catch (err) {
      const role = getStoredUser()?.role ?? 'anon';
      const cached = await offlineDb.cachedPatients.get(`${id}:${role}`).catch(() => undefined);
      if (cached) return cached.data;
      throw err;
    }
  },

  async addVital(
    patientId: string,
    input: CreateVitalInput,
    ctx: ApiContextOptions,
  ): Promise<{ queued: boolean; vital?: VitalSignRecord }> {
    if (ctx.offlineSimulated && ctx.user) {
      await enqueueOfflineMutation({
        clientMutationId: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        entityType: 'VITAL',
        entityId: `vit-local-${Date.now()}`,
        patientId,
        action: 'CREATE',
        baseVersion: 0,
        payload: input as unknown as Record<string, unknown>,
        facilityId: ctx.user.facilityId,
        queuedAt: new Date().toISOString(),
        label: `Record vitals (${input.systolicBp}/${input.diastolicBp} mmHg, HR ${input.heartRate})`,
      });
      return { queued: true };
    }
    if (IS_DEMO_MODE && ctx.user) {
      const vital = await demoEngine.addVital(patientId, input, ctx.user);
      return { queued: false, vital };
    }
    const res = await http<{ vital: VitalSignRecord }>(`/api/patients/${patientId}/vitals`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return { queued: false, vital: res.vital };
  },

  async addLab(patientId: string, input: CreateLabInput, ctx: ApiContextOptions): Promise<LabResultRecord> {
    if (IS_DEMO_MODE && ctx.user) return demoEngine.addLab(patientId, input, ctx.user);
    const res = await http<{ lab: LabResultRecord }>(`/api/patients/${patientId}/labs`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.lab;
  },

  async addAllergy(
    patientId: string,
    input: CreateAllergyInput,
    ctx: ApiContextOptions,
  ): Promise<{ queued: boolean; allergy?: AllergyRecord }> {
    if (ctx.offlineSimulated && ctx.user) {
      await enqueueOfflineMutation({
        clientMutationId: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        entityType: 'ALLERGY',
        entityId: `alg-local-${Date.now()}`,
        patientId,
        action: 'CREATE',
        baseVersion: 0,
        payload: input as unknown as Record<string, unknown>,
        facilityId: ctx.user.facilityId,
        queuedAt: new Date().toISOString(),
        label: `Document allergy: ${input.substance} (${input.severity})`,
      });
      return { queued: true };
    }
    if (IS_DEMO_MODE && ctx.user) {
      return { queued: false, allergy: await demoEngine.addAllergy(patientId, input, ctx.user) };
    }
    const res = await http<{ allergy: AllergyRecord }>(`/api/patients/${patientId}/allergies`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return { queued: false, allergy: res.allergy };
  },

  async addEncounter(
    patientId: string,
    input: CreateEncounterInput,
    ctx: ApiContextOptions,
  ): Promise<EncounterRecord> {
    if (IS_DEMO_MODE && ctx.user) return demoEngine.addEncounter(patientId, input, ctx.user);
    const res = await http<{ encounter: EncounterRecord }>(`/api/patients/${patientId}/encounters`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.encounter;
  },

  async safetyCheck(
    patientId: string,
    drugName: string,
  ): Promise<{
    alerts: SafetyAlert[];
    genericOpportunity: { genericAlternative: string; estimatedSavingsPct: number } | null;
  }> {
    if (IS_DEMO_MODE) return demoEngine.safetyCheck(patientId, drugName);
    return http('/api/prescriptions/safety-check', {
      method: 'POST',
      body: JSON.stringify({ patientId, drugName }),
    });
  },

  async createPrescription(
    input: CreatePrescriptionInput,
    ctx: ApiContextOptions,
  ): Promise<PrescriptionRecord> {
    if (IS_DEMO_MODE && ctx.user) return demoEngine.createPrescription(input, ctx.user);
    const res = await http<{ prescription: PrescriptionRecord }>('/api/prescriptions', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.prescription;
  },

  async listQueue(status = 'ALL', facilityId = 'ALL', q = ''): Promise<QueueOrderItem[]> {
    if (IS_DEMO_MODE) return demoEngine.listQueue(status, facilityId, q, getStoredUser() ?? undefined);
    const params = new URLSearchParams();
    if (status !== 'ALL') params.set('status', status);
    if (facilityId !== 'ALL') params.set('facilityId', facilityId);
    if (q.trim()) params.set('q', q.trim());
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await http<{ orders: QueueOrderItem[] }>(`/api/pharmacy/queue${qs}`);
    return res.orders;
  },

  async verifyOrder(
    orderId: string,
    input: VerifyPrescriptionInput,
    ctx: ApiContextOptions,
  ): Promise<PrescriptionRecord> {
    if (IS_DEMO_MODE && ctx.user) return demoEngine.verifyOrder(orderId, input, ctx.user);
    const res = await http<{ order: PrescriptionRecord }>(`/api/pharmacy/orders/${orderId}/verify`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    return res.order;
  },

  async getSyncStatus(): Promise<SyncStatusResponse> {
    if (IS_DEMO_MODE) return demoEngine.getSyncStatus(getStoredUser() ?? undefined);
    return http<SyncStatusResponse>('/api/sync/status');
  },

  async listConflicts(): Promise<SyncConflictRecord[]> {
    if (IS_DEMO_MODE) return demoEngine.listConflicts();
    const res = await http<{ conflicts: SyncConflictRecord[] }>('/api/sync/conflicts');
    return res.conflicts;
  },

  async pushQueuedMutations(user: AuthUser): Promise<SyncPushResultItem[]> {
    const queued = await listOfflineMutations();
    if (queued.length === 0) return [];
    const payload: SyncMutation[] = queued.map((m) => ({
      clientMutationId: m.clientMutationId,
      entityType: m.entityType,
      entityId: m.entityId,
      patientId: m.patientId,
      action: m.action,
      baseVersion: m.baseVersion,
      payload: m.payload,
      facilityId: m.facilityId,
      queuedAt: m.queuedAt,
    }));

    const results = IS_DEMO_MODE
      ? await demoEngine.pushMutations(payload, user)
      : (
          await http<{ results: SyncPushResultItem[] }>('/api/sync/push', {
            method: 'POST',
            body: JSON.stringify({ mutations: payload }),
          })
        ).results;

    const settledIds = results
      .filter((r) => r.status === 'APPLIED' || r.status === 'DUPLICATE' || r.status === 'CONFLICT')
      .map((r) => r.clientMutationId);
    await removeOfflineMutations(settledIds);
    return results;
  },

  async simulateMultiSiteConflict(patient: PatientDetail, user: AuthUser): Promise<SyncPushResultItem[]> {
    const mutation: SyncMutation = {
      clientMutationId: `mut-sim-${Date.now()}`,
      entityType: 'PATIENT',
      entityId: patient.id,
      patientId: patient.id,
      action: 'UPDATE',
      baseVersion: Math.max(0, patient.version - 1),
      payload: {
        phone: `+233 24 555 ${Math.floor(1000 + Math.random() * 8999)}`,
        address: 'Westside Outreach Annex, Plot 14',
      },
      facilityId: 'fac-westside',
      queuedAt: new Date().toISOString(),
    };
    if (IS_DEMO_MODE) return demoEngine.pushMutations([mutation], user);
    const res = await http<{ results: SyncPushResultItem[] }>('/api/sync/push', {
      method: 'POST',
      body: JSON.stringify({ mutations: [mutation] }),
    });
    return res.results;
  },

  async resolveConflict(
    conflictId: string,
    fieldChoices: Record<string, 'LOCAL' | 'SERVER'>,
    ctx: ApiContextOptions,
  ): Promise<SyncConflictRecord> {
    if (IS_DEMO_MODE && ctx.user) return demoEngine.resolveConflict(conflictId, fieldChoices, ctx.user);
    const res = await http<{ conflict: SyncConflictRecord }>(`/api/sync/conflicts/${conflictId}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ fieldChoices }),
    });
    return res.conflict;
  },

  async getBrief(patientId: string): Promise<ChartBrief> {
    if (IS_DEMO_MODE) return demoEngine.getBrief(patientId, getStoredUser() ?? undefined);
    const res = await http<{ brief: ChartBrief }>(`/api/assistant/patients/${patientId}/brief`);
    return res.brief;
  },

  async draftSoap(patientId: string, visitNotes: string, focus?: string): Promise<SoapDraftResult> {
    if (IS_DEMO_MODE) return demoEngine.draftSoap(patientId, visitNotes, focus, getStoredUser() ?? undefined);
    const res = await http<{ draft: SoapDraftResult }>(`/api/assistant/patients/${patientId}/soap-draft`, {
      method: 'POST',
      body: JSON.stringify({ visitNotes, focus }),
    });
    return res.draft;
  },

  async getPharmacology(patientId: string): Promise<PharmacologyReport> {
    if (IS_DEMO_MODE) return demoEngine.getPharmacology(patientId, getStoredUser() ?? undefined);
    const res = await http<{ report: PharmacologyReport }>(`/api/assistant/patients/${patientId}/pharmacology`);
    return res.report;
  },

  async getFollowUp(patientId: string): Promise<PatientFollowUp> {
    if (IS_DEMO_MODE) return demoEngine.getFollowUp(patientId, getStoredUser() ?? undefined);
    const res = await http<{ followUp: PatientFollowUp }>(`/api/assistant/patients/${patientId}/follow-up`);
    return res.followUp;
  },

  async listAudit(action = 'ALL', role = 'ALL'): Promise<AuditLogRecord[]> {
    if (IS_DEMO_MODE) return demoEngine.listAudit(getStoredUser() ?? undefined);
    const params = new URLSearchParams();
    if (action !== 'ALL') params.set('action', action);
    if (role !== 'ALL') params.set('role', role);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await http<{ logs: AuditLogRecord[] }>(`/api/audit${qs}`);
    return res.logs;
  },

  async listOrders(): Promise<DiagnosticOrderRecord[]> {
    if (IS_DEMO_MODE) return demoEngine.listOrders(getStoredUser() ?? undefined);
    const res = await http<{ orders: DiagnosticOrderRecord[] }>('/api/orders');
    return res.orders;
  },

  async createOrder(input: CreateDiagnosticOrderInput): Promise<DiagnosticOrderRecord> {
    if (IS_DEMO_MODE) return demoEngine.createOrder(input, getStoredUser() ?? undefined);
    const res = await http<{ order: DiagnosticOrderRecord }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.order;
  },

  async updateOrderStatus(id: string, input: UpdateDiagnosticOrderInput): Promise<DiagnosticOrderRecord> {
    if (IS_DEMO_MODE) return demoEngine.updateOrderStatus(id, input, getStoredUser() ?? undefined);
    const res = await http<{ order: DiagnosticOrderRecord }>(`/api/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    return res.order;
  },

  async listReferrals(): Promise<ReferralRecord[]> {
    if (IS_DEMO_MODE) return demoEngine.listReferrals(getStoredUser() ?? undefined);
    const res = await http<{ referrals: ReferralRecord[] }>('/api/referrals');
    return res.referrals;
  },

  async createReferral(input: CreateReferralInput): Promise<ReferralRecord> {
    if (IS_DEMO_MODE) return demoEngine.createReferral(input, getStoredUser() ?? undefined);
    const res = await http<{ referral: ReferralRecord }>('/api/referrals', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.referral;
  },

  async updateReferralStatus(id: string, input: UpdateReferralInput): Promise<ReferralRecord> {
    if (IS_DEMO_MODE) return demoEngine.updateReferralStatus(id, input, getStoredUser() ?? undefined);
    const res = await http<{ referral: ReferralRecord }>(`/api/referrals/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    return res.referral;
  },

  async listInvoices(): Promise<BillingInvoiceRecord[]> {
    if (IS_DEMO_MODE) return demoEngine.listInvoices(getStoredUser() ?? undefined);
    const res = await http<{ invoices: BillingInvoiceRecord[] }>('/api/billing/invoices');
    return res.invoices;
  },

  async createInvoice(input: CreateInvoiceInput): Promise<BillingInvoiceRecord> {
    if (IS_DEMO_MODE) return demoEngine.createInvoice(input, getStoredUser() ?? undefined);
    const res = await http<{ invoice: BillingInvoiceRecord }>('/api/billing/invoices', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.invoice;
  },

  async updateInvoiceStatus(id: string, input: UpdateInvoiceStatusInput): Promise<BillingInvoiceRecord> {
    if (IS_DEMO_MODE) return demoEngine.updateInvoiceStatus(id, input, getStoredUser() ?? undefined);
    const res = await http<{ invoice: BillingInvoiceRecord }>(`/api/billing/invoices/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    return res.invoice;
  },

  async listStaff(): Promise<StaffProfileRecord[]> {
    if (IS_DEMO_MODE) return demoEngine.listStaff(getStoredUser() ?? undefined);
    const res = await http<{ staff: StaffProfileRecord[] }>('/api/staff');
    return res.staff;
  },

  async updateStaff(id: string, input: UpdateStaffProfileInput): Promise<StaffProfileRecord> {
    if (IS_DEMO_MODE) return demoEngine.updateStaff(id, input, getStoredUser() ?? undefined);
    const res = await http<{ member: StaffProfileRecord }>(`/api/staff/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    return res.member;
  },

  async listMessages(): Promise<PatientMessageRecord[]> {
    if (IS_DEMO_MODE) return demoEngine.listMessages(getStoredUser() ?? undefined);
    const res = await http<{ messages: PatientMessageRecord[] }>('/api/messages');
    return res.messages;
  },

  async createMessage(input: CreatePatientMessageInput): Promise<PatientMessageRecord> {
    if (IS_DEMO_MODE) return demoEngine.createMessage(input, getStoredUser() ?? undefined);
    const res = await http<{ message: PatientMessageRecord }>('/api/messages', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.message;
  },

  async updateMessageStatus(id: string, input: UpdateMessageStatusInput): Promise<PatientMessageRecord> {
    if (IS_DEMO_MODE) return demoEngine.updateMessageStatus(id, input, getStoredUser() ?? undefined);
    const res = await http<{ message: PatientMessageRecord }>(`/api/messages/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    return res.message;
  },

  async addImmunization(patientId: string, input: CreateImmunizationInput): Promise<ImmunizationRecord> {
    if (IS_DEMO_MODE) return demoEngine.addImmunization(patientId, input, getStoredUser() ?? undefined);
    const res = await http<{ immunization: ImmunizationRecord }>(`/api/patients/${patientId}/immunizations`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.immunization;
  },
};


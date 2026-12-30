import { z } from 'zod';
import type { ImmunizationRecord } from './operations-schemas.js';

export const UserRoleSchema = z.enum(['PHYSICIAN', 'PHARMACIST', 'NURSE', 'MEDICAL_VA', 'ADMIN']);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const AllergySeveritySchema = z.enum(['MILD', 'MODERATE', 'SEVERE']);
export type AllergySeverity = z.infer<typeof AllergySeveritySchema>;

export const AbnormalFlagSchema = z.enum(['H', 'L', 'N']);
export type AbnormalFlag = z.infer<typeof AbnormalFlagSchema>;

export const EncounterStatusSchema = z.enum(['DRAFT', 'SIGNED']);
export type EncounterStatus = z.infer<typeof EncounterStatusSchema>;

export const PrescriptionStatusSchema = z.enum([
  'PENDING_VERIFICATION',
  'FLAGGED_INTERACTION',
  'VERIFIED',
  'DISPENSED',
  'HELD',
]);
export type PrescriptionStatus = z.infer<typeof PrescriptionStatusSchema>;

export const SyncEntityTypeSchema = z.enum(['PATIENT', 'VITAL', 'ENCOUNTER', 'PRESCRIPTION', 'ALLERGY']);
export type SyncEntityType = z.infer<typeof SyncEntityTypeSchema>;

export const SyncMutationActionSchema = z.enum(['CREATE', 'UPDATE']);
export type SyncMutationAction = z.infer<typeof SyncMutationActionSchema>;

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const RegisterSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  password: z.string().min(6).max(128),
  role: UserRoleSchema.default('PHYSICIAN'),
  title: z.string().trim().max(120).optional(),
  facilityId: z.string().min(1).max(120).optional(),
});
export type RegisterInput = z.infer<typeof RegisterSchema>;

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  title: string;
  role: UserRole;
  facilityId: string;
  facilityName: string;
}

export interface DemoAccountSummary {
  email: string;
  fullName: string;
  title: string;
  role: UserRole;
  facilityName: string;
  demoPassword: string;
}

export interface FacilityRecord {
  id: string;
  code: string;
  name: string;
  city: string;
  type: 'HOSPITAL' | 'CLINIC' | 'PHARMACY';
  syncStatus: 'ONLINE' | 'DEGRADED' | 'OFFLINE';
  lastSyncedAt: string;
  pendingCount: number;
}

export interface ProblemEntry {
  code: string;
  label: string;
  onsetDate: string;
  status: 'ACTIVE' | 'RESOLVED';
}

export interface Icd10Entry {
  code: string;
  label: string;
  category: string;
}

export const CreateAllergySchema = z.object({
  substance: z.string().min(2).max(120),
  substanceClass: z.string().min(2).max(80),
  severity: AllergySeveritySchema,
  reaction: z.string().min(2).max(240),
  recordedAt: z.string().optional(),
});
export type CreateAllergyInput = z.infer<typeof CreateAllergySchema>;

export interface AllergyRecord {
  id: string;
  patientId: string;
  substance: string;
  substanceClass: string;
  severity: AllergySeverity;
  reaction: string;
  recordedAt: string;
  facilityId: string;
  version: number;
  updatedAt: string;
}

export const CreateVitalSchema = z.object({
  systolicBp: z.number().int().min(50).max(300),
  diastolicBp: z.number().int().min(30).max(200),
  heartRate: z.number().int().min(25).max(240),
  respiratoryRate: z.number().int().min(6).max(60),
  temperatureC: z.number().min(32).max(43),
  spo2: z.number().int().min(50).max(100),
  weightKg: z.number().min(1).max(350),
  recordedAt: z.string().optional(),
});
export type CreateVitalInput = z.infer<typeof CreateVitalSchema>;

export interface VitalSignRecord extends CreateVitalInput {
  id: string;
  patientId: string;
  recordedAt: string;
  recordedBy: string;
  facilityId: string;
  version: number;
  updatedAt: string;
}

export const CreateLabSchema = z.object({
  testCode: z.string().min(2).max(30),
  testName: z.string().min(2).max(120),
  category: z.string().min(2).max(60),
  value: z.number(),
  unit: z.string().min(1).max(30),
  refLow: z.number(),
  refHigh: z.number(),
  collectedAt: z.string().optional(),
});
export type CreateLabInput = z.infer<typeof CreateLabSchema>;

export interface LabResultRecord {
  id: string;
  patientId: string;
  testCode: string;
  testName: string;
  category: string;
  value: number;
  unit: string;
  refLow: number;
  refHigh: number;
  flag: AbnormalFlag;
  collectedAt: string;
  facilityId: string;
  version: number;
  updatedAt: string;
}

export const CreateEncounterSchema = z.object({
  encounterType: z.enum(['OUTPATIENT', 'FOLLOW_UP', 'URGENT', 'DISCHARGE']).default('FOLLOW_UP'),
  chiefComplaint: z.string().min(3).max(240),
  subjective: z.string().min(5).max(4000),
  objective: z.string().min(5).max(4000),
  assessment: z.string().min(5).max(4000),
  plan: z.string().min(5).max(4000),
  icd10Codes: z.array(z.string().min(2)).min(1),
  status: EncounterStatusSchema.default('SIGNED'),
  aiDraftUsed: z.boolean().default(false),
  clinicianAttested: z.boolean().default(false),
});
export type CreateEncounterInput = z.infer<typeof CreateEncounterSchema>;

export interface EncounterRecord {
  id: string;
  patientId: string;
  encounterType: 'OUTPATIENT' | 'FOLLOW_UP' | 'URGENT' | 'DISCHARGE';
  chiefComplaint: string;
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  icd10Codes: string[];
  status: EncounterStatus;
  authorId: string;
  authorName: string;
  aiDraftUsed: boolean;
  clinicianAttested: boolean;
  signedAt: string | null;
  facilityId: string;
  version: number;
  updatedAt: string;
}

export interface SafetyAlert {
  id: string;
  severity: 'SEVERE' | 'MODERATE';
  category: 'ALLERGY' | 'DRUG_INTERACTION';
  title: string;
  interactingAgent: string;
  mechanism: string;
  recommendation: string;
}

export const SafetyCheckSchema = z.object({
  patientId: stringId(),
  drugName: z.string().min(2).max(160),
});

function stringId() {
  return z.string().min(1).max(120);
}

export const CreatePrescriptionSchema = z.object({
  patientId: stringId(),
  drugCode: z.string().min(1).max(40).optional(),
  drugName: z.string().min(2).max(160),
  genericName: z.string().min(2).max(160),
  dosage: z.string().min(1).max(60),
  route: z.string().min(1).max(40),
  frequency: z.string().min(1).max(60),
  durationDays: z.number().int().min(1).max(365),
  quantity: z.number().int().min(1).max(1000),
  refills: z.number().int().min(0).max(12).default(0),
  instructions: z.string().max(500).default(''),
  overrideReason: z.string().max(500).optional(),
  targetFacilityId: stringId().optional(),
});
export type CreatePrescriptionInput = z.infer<typeof CreatePrescriptionSchema>;

export const VerifyPrescriptionSchema = z.object({
  action: z.enum(['VERIFY', 'SUBSTITUTE_GENERIC', 'DISPENSE', 'HOLD']),
  substitutedDrug: z.string().max(160).optional(),
  pharmacistNote: z.string().max(500).optional(),
  counsellingConfirmed: z.boolean().optional(),
});
export type VerifyPrescriptionInput = z.infer<typeof VerifyPrescriptionSchema>;

export interface PrescriptionRecord {
  id: string;
  rxNumber: string;
  patientId: string;
  patientName?: string;
  patientMrn?: string;
  prescriberId: string;
  prescriberName: string;
  drugCode: string;
  drugName: string;
  genericName: string;
  substitutedDrug: string | null;
  dosage: string;
  route: string;
  frequency: string;
  durationDays: number;
  quantity: number;
  refills: number;
  instructions: string;
  status: PrescriptionStatus;
  alerts: SafetyAlert[];
  overrideReason: string | null;
  pharmacistNote: string | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
  dispensedAt: string | null;
  counsellingConfirmed: boolean;
  facilityId: string;
  version: number;
  updatedAt: string;
  createdAt: string;
}

export interface PatientSummary {
  id: string;
  mrn: string;
  firstName: string;
  lastName: string;
  sex: 'F' | 'M' | 'O';
  dob: string;
  age: number;
  phone: string;
  bloodType: string;
  primaryFacilityId: string;
  primaryFacilityName: string;
  primaryDiagnosis: string;
  allergyCount: number;
  severeAllergyCount: number;
  severeAllergies: string[];
  activeMedCount: number;
  abnormalLabCount: number;
  version: number;
  updatedAt: string;
}

export interface PatientDetail extends PatientSummary {
  address: string;
  emergencyContact: string;
  problems: ProblemEntry[];
  allergies: AllergyRecord[];
  vitals: VitalSignRecord[];
  labs: LabResultRecord[];
  encounters: EncounterRecord[];
  prescriptions: PrescriptionRecord[];
  immunizations?: ImmunizationRecord[];
}

export const SyncMutationSchema = z.object({
  clientMutationId: z.string().min(4).max(120),
  entityType: SyncEntityTypeSchema,
  entityId: z.string().min(1).max(120),
  patientId: z.string().min(1).max(120).optional(),
  action: SyncMutationActionSchema,
  baseVersion: z.number().int().min(0),
  payload: z.record(z.unknown()),
  facilityId: z.string().min(1).max(120),
  queuedAt: z.string(),
});
export type SyncMutation = z.infer<typeof SyncMutationSchema>;

export const SyncPushRequestSchema = z.object({
  mutations: z.array(SyncMutationSchema).max(100),
});
export type SyncPushRequest = z.infer<typeof SyncPushRequestSchema>;

export interface SyncPushResultItem {
  clientMutationId: string;
  status: 'APPLIED' | 'CONFLICT' | 'DUPLICATE' | 'ERROR';
  serverVersion?: number;
  conflictId?: string;
  message: string;
}

export interface SyncConflictRecord {
  id: string;
  entityType: SyncEntityType;
  entityId: string;
  entityLabel: string;
  patientName: string;
  patientMrn: string;
  facilityId: string;
  facilityName: string;
  localVersion: number;
  serverVersion: number;
  localPayload: Record<string, string | number | boolean | null>;
  serverPayload: Record<string, string | number | boolean | null>;
  conflictingFields: string[];
  status: 'OPEN' | 'RESOLVED';
  resolutionSummary: string | null;
  resolvedByName: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export const ResolveConflictSchema = z.object({
  fieldChoices: z.record(z.enum(['LOCAL', 'SERVER'])),
});
export type ResolveConflictInput = z.infer<typeof ResolveConflictSchema>;

export interface AuditLogRecord {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  facilityId: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}

export interface SyncStatusResponse {
  facilities: FacilityRecord[];
  openConflictsCount: number;
  lastServerSyncAt: string;
  recentEvents: AuditLogRecord[];
}

export interface ChartBrief {
  patientId: string;
  generatedAt: string;
  headline: string;
  activeProblems: string[];
  abnormalHighlights: string[];
  medicationSummary: string[];
  watchItems: string[];
}

export const SoapDraftRequestSchema = z.object({
  visitNotes: z.string().min(4).max(2000),
  focus: z.string().max(120).optional(),
});
export type SoapDraftRequest = z.infer<typeof SoapDraftRequestSchema>;

export interface SoapDraftResult {
  chiefComplaint: string;
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  suggestedIcd10Codes: string[];
  disclaimer: string;
}

export interface PharmacologyReport {
  patientId: string;
  checkedAt: string;
  activeCount: number;
  alerts: SafetyAlert[];
  substitutionOpportunities: Array<{
    prescriptionId: string;
    currentDrug: string;
    genericAlternative: string;
    estimatedSavingsPct: number;
  }>;
  summary: string;
}

export interface PatientFollowUp {
  patientId: string;
  generatedAt: string;
  greeting: string;
  preVisitChecklist: string[];
  medicationSchedule: Array<{
    drugName: string;
    scheduleText: string;
    note: string;
  }>;
  warningSigns: string[];
}

export type RealtimeEventType =
  | 'rx.created'
  | 'rx.updated'
  | 'encounter.signed'
  | 'vital.recorded'
  | 'sync.conflict'
  | 'sync.completed'
  | 'connected';

export interface RealtimeEventPayload {
  type: RealtimeEventType;
  facilityId?: string;
  entityId?: string;
  message: string;
  timestamp: string;
}


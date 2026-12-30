import { z } from 'zod';

// --- Lab & Imaging Orders (CPOE) ---
export const DiagnosticOrderKindSchema = z.enum(['LAB', 'IMAGING']);
export type DiagnosticOrderKind = z.infer<typeof DiagnosticOrderKindSchema>;

export const DiagnosticOrderPrioritySchema = z.enum(['ROUTINE', 'URGENT', 'STAT']);
export type DiagnosticOrderPriority = z.infer<typeof DiagnosticOrderPrioritySchema>;

export const DiagnosticOrderStatusSchema = z.enum(['ORDERED', 'COLLECTED', 'RESULTED', 'CANCELLED']);
export type DiagnosticOrderStatus = z.infer<typeof DiagnosticOrderStatusSchema>;

export const CreateDiagnosticOrderSchema = z.object({
  patientId: z.string().min(1),
  kind: DiagnosticOrderKindSchema.default('LAB'),
  orderCode: z.string().min(2).max(30),
  orderName: z.string().min(2).max(160),
  priority: DiagnosticOrderPrioritySchema.default('ROUTINE'),
  notes: z.string().max(1000).optional(),
});
export type CreateDiagnosticOrderInput = z.infer<typeof CreateDiagnosticOrderSchema>;

export const UpdateDiagnosticOrderSchema = z.object({
  status: DiagnosticOrderStatusSchema,
  resultSummary: z.string().max(1000).optional(),
});
export type UpdateDiagnosticOrderInput = z.infer<typeof UpdateDiagnosticOrderSchema>;

export interface DiagnosticOrderRecord {
  id: string;
  orderNumber: string;
  patientId: string;
  patientName: string;
  patientMrn: string;
  orderedById: string;
  orderedByName: string;
  kind: DiagnosticOrderKind;
  orderCode: string;
  orderName: string;
  priority: DiagnosticOrderPriority;
  status: DiagnosticOrderStatus;
  notes: string;
  resultSummary: string | null;
  facilityId: string;
  createdAt: string;
  updatedAt: string;
}

// --- Referrals & Care Transitions ---
export const ReferralPrioritySchema = z.enum(['ROUTINE', 'URGENT']);
export type ReferralPriority = z.infer<typeof ReferralPrioritySchema>;

export const ReferralStatusSchema = z.enum(['PENDING', 'SCHEDULED', 'COMPLETED', 'DECLINED']);
export type ReferralStatus = z.infer<typeof ReferralStatusSchema>;

export const CreateReferralSchema = z.object({
  patientId: z.string().min(1),
  specialty: z.string().min(2).max(120),
  referredToName: z.string().min(2).max(160),
  priority: ReferralPrioritySchema.default('ROUTINE'),
  reason: z.string().min(3).max(240),
  clinicalSummary: z.string().max(2000).default(''),
});
export type CreateReferralInput = z.infer<typeof CreateReferralSchema>;

export const UpdateReferralSchema = z.object({
  status: ReferralStatusSchema,
  appointmentDate: z.string().max(60).optional(),
});
export type UpdateReferralInput = z.infer<typeof UpdateReferralSchema>;

export interface ReferralRecord {
  id: string;
  referralNumber: string;
  patientId: string;
  patientName: string;
  patientMrn: string;
  specialty: string;
  referredByName: string;
  referredToName: string;
  priority: ReferralPriority;
  status: ReferralStatus;
  reason: string;
  clinicalSummary: string;
  appointmentDate: string | null;
  facilityId: string;
  createdAt: string;
  updatedAt: string;
}

// --- Billing, Insurance & Claims ---
export const InvoiceStatusSchema = z.enum(['PAID', 'INSURANCE_PENDING', 'UNPAID', 'OVERDUE']);
export type InvoiceStatus = z.infer<typeof InvoiceStatusSchema>;

export const CreateInvoiceSchema = z.object({
  patientId: z.string().min(1),
  serviceDescription: z.string().min(3).max(240),
  cptCode: z.string().min(3).max(20),
  icd10Code: z.string().min(2).max(20),
  payerName: z.string().min(2).max(120),
  amount: z.number().positive().max(1_000_000),
  copay: z.number().min(0).max(100_000).default(0),
  status: InvoiceStatusSchema.default('INSURANCE_PENDING'),
  dueDate: z.string().min(4).max(40),
});
export type CreateInvoiceInput = z.infer<typeof CreateInvoiceSchema>;

export const UpdateInvoiceStatusSchema = z.object({
  status: InvoiceStatusSchema,
  claimReference: z.string().max(80).optional(),
});
export type UpdateInvoiceStatusInput = z.infer<typeof UpdateInvoiceStatusSchema>;

export interface BillingInvoiceRecord {
  id: string;
  invoiceNumber: string;
  patientId: string;
  patientName: string;
  patientMrn: string;
  serviceDescription: string;
  cptCode: string;
  icd10Code: string;
  payerName: string;
  amount: number;
  copay: number;
  status: InvoiceStatus;
  claimReference: string | null;
  dueDate: string;
  paidAt: string | null;
  facilityId: string;
  createdAt: string;
  updatedAt: string;
}

// --- Staff & Shift Management ---
export const StaffAvailabilitySchema = z.enum(['AVAILABLE', 'IN_CONSULT', 'ON_BREAK', 'OFF_DUTY']);
export type StaffAvailability = z.infer<typeof StaffAvailabilitySchema>;

export const UpdateStaffProfileSchema = z.object({
  availability: StaffAvailabilitySchema.optional(),
  shiftHours: z.string().min(3).max(80).optional(),
  department: z.string().min(2).max(120).optional(),
  activePatients: z.number().int().min(0).max(500).optional(),
  capacity: z.number().int().min(1).max(500).optional(),
});
export type UpdateStaffProfileInput = z.infer<typeof UpdateStaffProfileSchema>;

export interface StaffProfileRecord {
  id: string;
  userId: string | null;
  fullName: string;
  title: string;
  role: string;
  department: string;
  facilityId: string;
  facilityName: string;
  shiftHours: string;
  availability: StaffAvailability;
  activePatients: number;
  capacity: number;
  email: string;
  phone: string;
  updatedAt: string;
}

// --- Patient Messaging / Inbox ---
export const MessageCategorySchema = z.enum(['APPOINTMENT', 'REFILL', 'FOLLOW_UP', 'GENERAL']);
export type MessageCategory = z.infer<typeof MessageCategorySchema>;

export const MessageStatusSchema = z.enum(['OPEN', 'REPLIED', 'RESOLVED']);
export type MessageStatus = z.infer<typeof MessageStatusSchema>;

export const CreatePatientMessageSchema = z.object({
  patientId: z.string().min(1),
  category: MessageCategorySchema.default('GENERAL'),
  subject: z.string().min(2).max(160),
  body: z.string().min(2).max(2000),
});
export type CreatePatientMessageInput = z.infer<typeof CreatePatientMessageSchema>;

export const UpdateMessageStatusSchema = z.object({
  status: MessageStatusSchema,
  replyBody: z.string().max(2000).optional(),
});
export type UpdateMessageStatusInput = z.infer<typeof UpdateMessageStatusSchema>;

export interface PatientMessageRecord {
  id: string;
  patientId: string;
  patientName: string;
  patientMrn: string;
  category: MessageCategory;
  subject: string;
  body: string;
  senderName: string;
  senderType: 'PATIENT' | 'STAFF';
  status: MessageStatus;
  replyBody: string | null;
  repliedByName: string | null;
  repliedAt: string | null;
  facilityId: string;
  createdAt: string;
  updatedAt: string;
}

// --- Immunizations & Preventive Screening ---
export const ImmunizationStatusSchema = z.enum(['ADMINISTERED', 'DUE', 'OVERDUE']);
export type ImmunizationStatus = z.infer<typeof ImmunizationStatusSchema>;

export const CreateImmunizationSchema = z.object({
  vaccineName: z.string().min(2).max(160),
  cvxCode: z.string().min(1).max(20),
  doseLabel: z.string().min(1).max(60),
  status: ImmunizationStatusSchema.default('ADMINISTERED'),
  administeredDate: z.string().max(40).optional(),
  dueDate: z.string().max(40).optional(),
  lotNumber: z.string().max(60).optional(),
});
export type CreateImmunizationInput = z.infer<typeof CreateImmunizationSchema>;

export interface ImmunizationRecord {
  id: string;
  patientId: string;
  vaccineName: string;
  cvxCode: string;
  doseLabel: string;
  status: ImmunizationStatus;
  administeredDate: string | null;
  dueDate: string | null;
  lotNumber: string | null;
  administeredBy: string | null;
  facilityId: string;
  createdAt: string;
}


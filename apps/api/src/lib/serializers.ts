import type {
  Allergy,
  AuditLog,
  BillingInvoice,
  DiagnosticOrder,
  Encounter,
  Facility,
  Immunization,
  LabResult,
  Patient,
  PatientMessage,
  Prescription,
  Referral,
  StaffProfile,
  SyncConflict,
  VitalSign,
} from '@prisma/client';
import type {
  AbnormalFlag,
  AllergyRecord,
  AllergySeverity,
  AuditLogRecord,
  BillingInvoiceRecord,
  DiagnosticOrderRecord,
  EncounterRecord,
  EncounterStatus,
  FacilityRecord,
  ImmunizationRecord,
  LabResultRecord,
  PatientDetail,
  PatientMessageRecord,
  PatientSummary,
  PrescriptionRecord,
  PrescriptionStatus,
  ProblemEntry,
  ReferralRecord,
  SafetyAlert,
  StaffProfileRecord,
  SyncConflictRecord,
  SyncEntityType,
  UserRole,
  VitalSignRecord,
} from '@caresync/shared';

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function computeAge(dob: string): number {
  const birth = new Date(dob);
  const now = new Date('2026-12-28T00:00:00.000Z');
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  const m = now.getUTCMonth() - birth.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < birth.getUTCDate())) age -= 1;
  return Math.max(age, 0);
}

export function serializeAllergy(a: Allergy): AllergyRecord {
  return {
    id: a.id,
    patientId: a.patientId,
    substance: a.substance,
    substanceClass: a.substanceClass,
    severity: a.severity as AllergySeverity,
    reaction: a.reaction,
    recordedAt: a.recordedAt.toISOString(),
    facilityId: a.facilityId,
    version: a.version,
    updatedAt: a.updatedAt.toISOString(),
  };
}

export function serializeVital(v: VitalSign): VitalSignRecord {
  return {
    id: v.id,
    patientId: v.patientId,
    systolicBp: v.systolicBp,
    diastolicBp: v.diastolicBp,
    heartRate: v.heartRate,
    respiratoryRate: v.respiratoryRate,
    temperatureC: v.temperatureC,
    spo2: v.spo2,
    weightKg: v.weightKg,
    recordedAt: v.recordedAt.toISOString(),
    recordedBy: v.recordedBy,
    facilityId: v.facilityId,
    version: v.version,
    updatedAt: v.updatedAt.toISOString(),
  };
}

export function serializeLab(l: LabResult): LabResultRecord {
  return {
    id: l.id,
    patientId: l.patientId,
    testCode: l.testCode,
    testName: l.testName,
    category: l.category,
    value: l.value,
    unit: l.unit,
    refLow: l.refLow,
    refHigh: l.refHigh,
    flag: l.flag as AbnormalFlag,
    collectedAt: l.collectedAt.toISOString(),
    facilityId: l.facilityId,
    version: l.version,
    updatedAt: l.updatedAt.toISOString(),
  };
}

export function serializeEncounter(e: Encounter): EncounterRecord {
  return {
    id: e.id,
    patientId: e.patientId,
    encounterType: e.encounterType as EncounterRecord['encounterType'],
    chiefComplaint: e.chiefComplaint,
    subjective: e.subjective,
    objective: e.objective,
    assessment: e.assessment,
    plan: e.plan,
    icd10Codes: parseJson<string[]>(e.icd10CodesJson, []),
    status: e.status as EncounterStatus,
    authorId: e.authorId,
    authorName: e.authorName,
    aiDraftUsed: e.aiDraftUsed,
    clinicianAttested: e.clinicianAttested,
    signedAt: e.signedAt ? e.signedAt.toISOString() : null,
    facilityId: e.facilityId,
    version: e.version,
    updatedAt: e.updatedAt.toISOString(),
  };
}

export function serializePrescription(
  rx: Prescription & { patient?: { firstName: string; lastName: string; mrn: string } },
): PrescriptionRecord {
  return {
    id: rx.id,
    rxNumber: rx.rxNumber,
    patientId: rx.patientId,
    patientName: rx.patient ? `${rx.patient.lastName}, ${rx.patient.firstName}` : undefined,
    patientMrn: rx.patient?.mrn,
    prescriberId: rx.prescriberId,
    prescriberName: rx.prescriberName,
    drugCode: rx.drugCode,
    drugName: rx.drugName,
    genericName: rx.genericName,
    substitutedDrug: rx.substitutedDrug,
    dosage: rx.dosage,
    route: rx.route,
    frequency: rx.frequency,
    durationDays: rx.durationDays,
    quantity: rx.quantity,
    refills: rx.refills,
    instructions: rx.instructions,
    status: rx.status as PrescriptionStatus,
    alerts: parseJson<SafetyAlert[]>(rx.alertsJson, []),
    overrideReason: rx.overrideReason,
    pharmacistNote: rx.pharmacistNote,
    verifiedByName: rx.verifiedByName,
    verifiedAt: rx.verifiedAt ? rx.verifiedAt.toISOString() : null,
    dispensedAt: rx.dispensedAt ? rx.dispensedAt.toISOString() : null,
    counsellingConfirmed: rx.counsellingConfirmed,
    facilityId: rx.facilityId,
    version: rx.version,
    updatedAt: rx.updatedAt.toISOString(),
    createdAt: rx.createdAt.toISOString(),
  };
}

type FullPatient = Patient & {
  primaryFacility: Facility;
  allergies: Allergy[];
  vitals: VitalSign[];
  labs: LabResult[];
  encounters: Encounter[];
  prescriptions: Prescription[];
  immunizations?: Immunization[];
};

export function serializePatientSummary(p: FullPatient): PatientSummary {
  const severeAllergies = p.allergies.filter((a) => a.severity === 'SEVERE').map((a) => a.substance);
  return {
    id: p.id,
    mrn: p.mrn,
    firstName: p.firstName,
    lastName: p.lastName,
    sex: p.sex as 'F' | 'M' | 'O',
    dob: p.dob,
    age: computeAge(p.dob),
    phone: p.phone,
    bloodType: p.bloodType,
    primaryFacilityId: p.primaryFacilityId,
    primaryFacilityName: p.primaryFacility.name,
    primaryDiagnosis: p.primaryDiagnosis,
    allergyCount: p.allergies.length,
    severeAllergyCount: severeAllergies.length,
    severeAllergies,
    activeMedCount: p.prescriptions.filter((r) => r.status !== 'HELD').length,
    abnormalLabCount: p.labs.filter((l) => l.flag !== 'N').length,
    version: p.version,
    updatedAt: p.updatedAt.toISOString(),
  };
}

export function serializePatientDetail(p: FullPatient): PatientDetail {
  return {
    ...serializePatientSummary(p),
    address: p.address,
    emergencyContact: p.emergencyContact,
    problems: parseJson<ProblemEntry[]>(p.problemsJson, []),
    allergies: p.allergies.map(serializeAllergy),
    vitals: p.vitals.map(serializeVital),
    labs: p.labs.map(serializeLab),
    encounters: p.encounters.map(serializeEncounter),
    prescriptions: p.prescriptions.map((rx) => serializePrescription(rx)),
    immunizations: (p.immunizations ?? []).map(serializeImmunization),
  };
}

export function serializeConflict(c: SyncConflict & { facility: Facility }): SyncConflictRecord {
  return {
    id: c.id,
    entityType: c.entityType as SyncEntityType,
    entityId: c.entityId,
    entityLabel: c.entityLabel,
    patientName: c.patientName,
    patientMrn: c.patientMrn,
    facilityId: c.facilityId,
    facilityName: c.facility.name,
    localVersion: c.localVersion,
    serverVersion: c.serverVersion,
    localPayload: parseJson(c.localPayloadJson, {}),
    serverPayload: parseJson(c.serverPayloadJson, {}),
    conflictingFields: parseJson<string[]>(c.conflictingFieldsJson, []),
    status: c.status as 'OPEN' | 'RESOLVED',
    resolutionSummary: c.resolutionSummary,
    resolvedByName: c.resolvedByName,
    resolvedAt: c.resolvedAt ? c.resolvedAt.toISOString() : null,
    createdAt: c.createdAt.toISOString(),
  };
}

export function serializeAuditLog(a: AuditLog): AuditLogRecord {
  return {
    id: a.id,
    actorId: a.actorId,
    actorName: a.actorName,
    actorRole: a.actorRole as UserRole,
    facilityId: a.facilityId,
    action: a.action,
    entityType: a.entityType,
    entityId: a.entityId,
    summary: a.summary,
    createdAt: a.createdAt.toISOString(),
  };
}

export function serializeFacility(f: Facility, pendingCount = 0): FacilityRecord {
  return {
    id: f.id,
    code: f.code,
    name: f.name,
    city: f.city,
    type: f.type as FacilityRecord['type'],
    syncStatus: f.syncStatus as FacilityRecord['syncStatus'],
    lastSyncedAt: f.lastSyncedAt.toISOString(),
    pendingCount,
  };
}

export function serializeDiagnosticOrder(
  o: DiagnosticOrder & { patient: { firstName: string; lastName: string; mrn: string } },
): DiagnosticOrderRecord {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    patientId: o.patientId,
    patientName: `${o.patient.lastName}, ${o.patient.firstName}`,
    patientMrn: o.patient.mrn,
    orderedById: o.orderedById,
    orderedByName: o.orderedByName,
    kind: o.kind as DiagnosticOrderRecord['kind'],
    orderCode: o.orderCode,
    orderName: o.orderName,
    priority: o.priority as DiagnosticOrderRecord['priority'],
    status: o.status as DiagnosticOrderRecord['status'],
    notes: o.notes,
    resultSummary: o.resultSummary,
    facilityId: o.facilityId,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
  };
}

export function serializeReferral(
  r: Referral & { patient: { firstName: string; lastName: string; mrn: string } },
): ReferralRecord {
  return {
    id: r.id,
    referralNumber: r.referralNumber,
    patientId: r.patientId,
    patientName: `${r.patient.lastName}, ${r.patient.firstName}`,
    patientMrn: r.patient.mrn,
    specialty: r.specialty,
    referredByName: r.referredByName,
    referredToName: r.referredToName,
    priority: r.priority as ReferralRecord['priority'],
    status: r.status as ReferralRecord['status'],
    reason: r.reason,
    clinicalSummary: r.clinicalSummary,
    appointmentDate: r.appointmentDate,
    facilityId: r.facilityId,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export function serializeInvoice(
  inv: BillingInvoice & { patient: { firstName: string; lastName: string; mrn: string } },
): BillingInvoiceRecord {
  return {
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    patientId: inv.patientId,
    patientName: `${inv.patient.lastName}, ${inv.patient.firstName}`,
    patientMrn: inv.patient.mrn,
    serviceDescription: inv.serviceDescription,
    cptCode: inv.cptCode,
    icd10Code: inv.icd10Code,
    payerName: inv.payerName,
    amount: inv.amount,
    copay: inv.copay,
    status: inv.status as BillingInvoiceRecord['status'],
    claimReference: inv.claimReference,
    dueDate: inv.dueDate,
    paidAt: inv.paidAt ? inv.paidAt.toISOString() : null,
    facilityId: inv.facilityId,
    createdAt: inv.createdAt.toISOString(),
    updatedAt: inv.updatedAt.toISOString(),
  };
}

export function serializeStaffProfile(
  s: StaffProfile & { facility: Facility },
): StaffProfileRecord {
  return {
    id: s.id,
    userId: s.userId,
    fullName: s.fullName,
    title: s.title,
    role: s.role,
    department: s.department,
    facilityId: s.facilityId,
    facilityName: s.facility.name,
    shiftHours: s.shiftHours,
    availability: s.availability as StaffProfileRecord['availability'],
    activePatients: s.activePatients,
    capacity: s.capacity,
    email: s.email,
    phone: s.phone,
    updatedAt: s.updatedAt.toISOString(),
  };
}

export function serializePatientMessage(
  m: PatientMessage & { patient: { firstName: string; lastName: string; mrn: string } },
): PatientMessageRecord {
  return {
    id: m.id,
    patientId: m.patientId,
    patientName: `${m.patient.lastName}, ${m.patient.firstName}`,
    patientMrn: m.patient.mrn,
    category: m.category as PatientMessageRecord['category'],
    subject: m.subject,
    body: m.body,
    senderName: m.senderName,
    senderType: m.senderType as PatientMessageRecord['senderType'],
    status: m.status as PatientMessageRecord['status'],
    replyBody: m.replyBody,
    repliedByName: m.repliedByName,
    repliedAt: m.repliedAt ? m.repliedAt.toISOString() : null,
    facilityId: m.facilityId,
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  };
}

export function serializeImmunization(imm: Immunization): ImmunizationRecord {
  return {
    id: imm.id,
    patientId: imm.patientId,
    vaccineName: imm.vaccineName,
    cvxCode: imm.cvxCode,
    doseLabel: imm.doseLabel,
    status: imm.status as ImmunizationRecord['status'],
    administeredDate: imm.administeredDate,
    dueDate: imm.dueDate,
    lotNumber: imm.lotNumber,
    administeredBy: imm.administeredBy,
    facilityId: imm.facilityId,
    createdAt: imm.createdAt.toISOString(),
  };
}


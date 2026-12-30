import {
  buildChartBrief,
  buildPatientFollowUp,
  buildPharmacologyReview,
  checkPrescriptionSafety,
  draftSoapEncounter,
  findFormularyDrug,
  flagLabResult,
  type AllergyRecord,
  type AuditLogRecord,
  type AuthUser,
  type BillingInvoiceRecord,
  type CreateAllergyInput,
  type CreateDiagnosticOrderInput,
  type CreateEncounterInput,
  type CreateImmunizationInput,
  type CreateInvoiceInput,
  type CreateLabInput,
  type CreatePatientMessageInput,
  type CreatePrescriptionInput,
  type CreateReferralInput,
  type CreateVitalInput,
  type DemoAccountSummary,
  type DiagnosticOrderRecord,
  type EncounterRecord,
  type FacilityRecord,
  type ImmunizationRecord,
  type LabResultRecord,
  type PatientDetail,
  type PatientMessageRecord,
  type PatientSummary,
  type PrescriptionRecord,
  type RealtimeEventPayload,
  type ReferralRecord,
  type RegisterInput,
  type StaffProfileRecord,
  type SyncConflictRecord,
  type SyncMutation,
  type SyncPushResultItem,
  type SyncStatusResponse,
  type UpdateDiagnosticOrderInput,
  type UpdateInvoiceStatusInput,
  type UpdateMessageStatusInput,
  type UpdateReferralInput,
  type UpdateStaffProfileInput,
  type UserRole,
  type VerifyPrescriptionInput,
  type VitalSignRecord,
} from '@caresync/shared';
import { offlineDb } from './offlineDb';

const DEMO_STORE_KEY = 'caresync_demo_snapshot_v3';
const DEMO_PW = 'CareSync2026!';

export interface QueueOrderItem extends PrescriptionRecord {
  patientAllergies?: AllergyRecord[];
}

export interface RegisteredDemoUser {
  id: string;
  email: string;
  password: string;
  fullName: string;
  title: string;
  role: UserRole;
  facilityId: string;
  facilityName: string;
}

interface DemoSnapshot {
  facilities: FacilityRecord[];
  accounts: DemoAccountSummary[];
  registeredUsers?: RegisteredDemoUser[];
  patients: PatientDetail[];
  conflicts: SyncConflictRecord[];
  auditLogs: AuditLogRecord[];
  diagnosticOrders: DiagnosticOrderRecord[];
  referrals: ReferralRecord[];
  invoices: BillingInvoiceRecord[];
  staffProfiles: StaffProfileRecord[];
  messages: PatientMessageRecord[];
}

type DemoListener = (event: RealtimeEventPayload) => void;
const demoListeners = new Set<DemoListener>();

export function subscribeDemoEvents(cb: DemoListener): () => void {
  demoListeners.add(cb);
  return () => demoListeners.delete(cb);
}

function emitDemoEvent(type: RealtimeEventPayload['type'], message: string, entityId?: string) {
  const payload: RealtimeEventPayload = {
    type,
    message,
    entityId,
    timestamp: new Date().toISOString(),
  };
  for (const listener of demoListeners) listener(payload);
}

function createInitialSnapshot(): DemoSnapshot {
  const now = new Date('2026-12-28T14:00:00.000Z');
  const daysAgo = (d: number, hourOffset = 0) =>
    new Date(now.getTime() - d * 86_400_000 + hourOffset * 3_600_000).toISOString();

  const facilities: FacilityRecord[] = [
    { id: 'fac-central', code: 'CGH', name: 'Central General Hospital', city: 'Accra', type: 'HOSPITAL', syncStatus: 'ONLINE', lastSyncedAt: daysAgo(0), pendingCount: 0 },
    { id: 'fac-westside', code: 'WCC', name: 'Westside Community Clinic', city: 'Tema', type: 'CLINIC', syncStatus: 'DEGRADED', lastSyncedAt: daysAgo(0, -1), pendingCount: 2 },
    { id: 'fac-harbor', code: 'HDP', name: 'Harborview District Pharmacy', city: 'Takoradi', type: 'PHARMACY', syncStatus: 'ONLINE', lastSyncedAt: daysAgo(0), pendingCount: 0 },
  ];

  const accounts: DemoAccountSummary[] = [
    { email: 'dr.boateng@caresync.demo', fullName: 'Dr. Kwame Boateng', title: 'Internal Medicine', role: 'PHYSICIAN', facilityName: 'Central General Hospital', demoPassword: DEMO_PW },
    { email: 'e.vasquez@caresync.demo', fullName: 'Elena Vasquez', title: 'Clinical Pharmacist, PharmD', role: 'PHARMACIST', facilityName: 'Harborview District Pharmacy', demoPassword: DEMO_PW },
    { email: 'h.lindqvist@caresync.demo', fullName: 'Hannah Lindqvist', title: 'Charge Nurse, RN', role: 'NURSE', facilityName: 'Westside Community Clinic', demoPassword: DEMO_PW },
    { email: 'm.osei@caresync.demo', fullName: 'Maya Osei', title: 'Medical Virtual Assistant', role: 'MEDICAL_VA', facilityName: 'Central General Hospital', demoPassword: DEMO_PW },
    { email: 's.adeyemi@caresync.demo', fullName: 'Samuel Adeyemi', title: 'Clinical Operations Admin', role: 'ADMIN', facilityName: 'Central General Hospital', demoPassword: DEMO_PW },
  ];

  const okaforAlerts = checkPrescriptionSafety(
    'Fluconazole',
    [{ drugName: 'Warfarin', genericName: 'Warfarin Sodium' }],
    [{ substance: 'Aspirin', substanceClass: 'NSAID', severity: 'SEVERE' }],
  );

  const patients: PatientDetail[] = [
    {
      id: 'pat-mensah',
      mrn: 'MRN-048291',
      firstName: 'Ama',
      lastName: 'Mensah',
      sex: 'F',
      dob: '1972-04-11',
      age: 54,
      phone: '+233 24 555 0142',
      address: '18 Cantonments Road, East Ridge',
      emergencyContact: 'Kojo Mensah (Spouse) · +233 24 555 0143',
      bloodType: 'O+',
      primaryFacilityId: 'fac-central',
      primaryFacilityName: 'Central General Hospital',
      primaryDiagnosis: 'Type 2 diabetes & hypertension',
      allergyCount: 2,
      severeAllergyCount: 1,
      severeAllergies: ['Penicillin'],
      activeMedCount: 2,
      abnormalLabCount: 4,
      version: 3,
      updatedAt: daysAgo(0, -1),
      problems: [
        { code: 'E11.9', label: 'Type 2 diabetes mellitus without complications', onsetDate: '2019-06-12', status: 'ACTIVE' },
        { code: 'I10', label: 'Essential (primary) hypertension', onsetDate: '2018-02-03', status: 'ACTIVE' },
        { code: 'E78.5', label: 'Hyperlipidemia, unspecified', onsetDate: '2021-11-18', status: 'ACTIVE' },
      ],
      allergies: [
        { id: 'alg-1', patientId: 'pat-mensah', substance: 'Penicillin', substanceClass: 'Beta-lactam Antibiotic', severity: 'SEVERE', reaction: 'Diffuse urticaria and facial angioedema', recordedAt: daysAgo(180), facilityId: 'fac-central', version: 1, updatedAt: daysAgo(180) },
        { id: 'alg-2', patientId: 'pat-mensah', substance: 'Sulfa', substanceClass: 'Sulfonamide', severity: 'MODERATE', reaction: 'Morbilliform skin rash with low-grade fever', recordedAt: daysAgo(320), facilityId: 'fac-central', version: 1, updatedAt: daysAgo(320) },
      ],
      vitals: [
        { id: 'vit-m-1', patientId: 'pat-mensah', systolicBp: 142, diastolicBp: 88, heartRate: 78, respiratoryRate: 16, temperatureC: 36.7, spo2: 98, weightKg: 74.2, recordedAt: daysAgo(0, -1), recordedBy: 'Hannah Lindqvist, RN', facilityId: 'fac-central', version: 1, updatedAt: daysAgo(0, -1) },
        { id: 'vit-m-2', patientId: 'pat-mensah', systolicBp: 146, diastolicBp: 90, heartRate: 81, respiratoryRate: 16, temperatureC: 36.8, spo2: 97, weightKg: 74.8, recordedAt: daysAgo(14), recordedBy: 'Hannah Lindqvist, RN', facilityId: 'fac-westside', version: 1, updatedAt: daysAgo(14) },
        { id: 'vit-m-3', patientId: 'pat-mensah', systolicBp: 150, diastolicBp: 92, heartRate: 84, respiratoryRate: 17, temperatureC: 36.6, spo2: 98, weightKg: 75.5, recordedAt: daysAgo(35), recordedBy: 'Dr. Kwame Boateng', facilityId: 'fac-central', version: 1, updatedAt: daysAgo(35) },
        { id: 'vit-m-4', patientId: 'pat-mensah', systolicBp: 138, diastolicBp: 86, heartRate: 76, respiratoryRate: 15, temperatureC: 36.7, spo2: 99, weightKg: 75.9, recordedAt: daysAgo(62), recordedBy: 'Hannah Lindqvist, RN', facilityId: 'fac-central', version: 1, updatedAt: daysAgo(62) },
        { id: 'vit-m-5', patientId: 'pat-mensah', systolicBp: 144, diastolicBp: 89, heartRate: 79, respiratoryRate: 16, temperatureC: 36.9, spo2: 97, weightKg: 76.4, recordedAt: daysAgo(90), recordedBy: 'Hannah Lindqvist, RN', facilityId: 'fac-westside', version: 1, updatedAt: daysAgo(90) },
      ],
      labs: [
        { id: 'lab-m-1', patientId: 'pat-mensah', testCode: 'HBA1C', testName: 'HbA1c', category: 'Endocrine', value: 8.4, unit: '%', refLow: 4.0, refHigh: 5.6, flag: 'H', collectedAt: daysAgo(2), facilityId: 'fac-central', version: 1, updatedAt: daysAgo(2) },
        { id: 'lab-m-2', patientId: 'pat-mensah', testCode: 'GLU-F', testName: 'Fasting Glucose', category: 'Endocrine', value: 9.2, unit: 'mmol/L', refLow: 3.9, refHigh: 5.5, flag: 'H', collectedAt: daysAgo(2), facilityId: 'fac-central', version: 1, updatedAt: daysAgo(2) },
        { id: 'lab-m-3', patientId: 'pat-mensah', testCode: 'K', testName: 'Serum Potassium', category: 'BMP', value: 3.2, unit: 'mmol/L', refLow: 3.5, refHigh: 5.1, flag: 'L', collectedAt: daysAgo(2), facilityId: 'fac-central', version: 1, updatedAt: daysAgo(2) },
        { id: 'lab-m-4', patientId: 'pat-mensah', testCode: 'CR', testName: 'Serum Creatinine', category: 'BMP', value: 0.92, unit: 'mg/dL', refLow: 0.6, refHigh: 1.1, flag: 'N', collectedAt: daysAgo(2), facilityId: 'fac-central', version: 1, updatedAt: daysAgo(2) },
        { id: 'lab-m-5', patientId: 'pat-mensah', testCode: 'LDL', testName: 'LDL Cholesterol', category: 'Lipids', value: 3.4, unit: 'mmol/L', refLow: 0.0, refHigh: 2.6, flag: 'H', collectedAt: daysAgo(30), facilityId: 'fac-westside', version: 1, updatedAt: daysAgo(30) },
      ],
      encounters: [
        {
          id: 'enc-m-1',
          patientId: 'pat-mensah',
          encounterType: 'FOLLOW_UP',
          chiefComplaint: 'Quarterly diabetes and blood pressure review',
          subjective: 'Reports good medication adherence to metformin and lisinopril. Occasional mild evening thirst; denies chest pain, dyspnea, or hypoglycemia.',
          objective: 'BP 142/88 mmHg, HR 78 bpm, SpO2 98%, Wt 74.2 kg. HbA1c 8.4% (H), fasting glucose 9.2 mmol/L (H), potassium 3.2 mmol/L (L).',
          assessment: 'Suboptimal glycemic control (E11.9) and persistently elevated clinic blood pressure (I10). Mild hypokalemia noted.',
          plan: '1. Transition metformin regimen to Glucophage XR 1000 mg daily.\n2. Maintain lisinopril 10 mg QD and recheck BMP in 3 weeks.\n3. Repeat HbA1c in 3 months.',
          icd10Codes: ['E11.9', 'I10'],
          status: 'SIGNED',
          authorId: 'usr-physician',
          authorName: 'Dr. Kwame Boateng',
          aiDraftUsed: false,
          clinicianAttested: true,
          signedAt: daysAgo(0, -1),
          facilityId: 'fac-central',
          version: 2,
          updatedAt: daysAgo(0, -1),
        },
      ],
      prescriptions: [
        {
          id: 'rx-1', rxNumber: 'RX-2026-4101', patientId: 'pat-mensah', patientName: 'Mensah, Ama', patientMrn: 'MRN-048291',
          prescriberId: 'usr-physician', prescriberName: 'Dr. Kwame Boateng', drugCode: 'RX-GLUXR-1000',
          drugName: 'Glucophage XR', genericName: 'Metformin HCl ER', substitutedDrug: null,
          dosage: '1000 mg', route: 'PO', frequency: 'QD', durationDays: 30, quantity: 30, refills: 3,
          instructions: 'Take with evening meal. Swallow whole.', status: 'PENDING_VERIFICATION', alerts: [],
          overrideReason: null, pharmacistNote: 'Eligible for generic substitution (Metformin HCl ER 1000 mg).',
          verifiedByName: null, verifiedAt: null, dispensedAt: null, counsellingConfirmed: false,
          facilityId: 'fac-harbor', version: 1, createdAt: daysAgo(0, -2), updatedAt: daysAgo(0, -2),
        },
        {
          id: 'rx-2', rxNumber: 'RX-2026-4102', patientId: 'pat-mensah', patientName: 'Mensah, Ama', patientMrn: 'MRN-048291',
          prescriberId: 'usr-physician', prescriberName: 'Dr. Kwame Boateng', drugCode: 'RX-LIS-10',
          drugName: 'Lisinopril', genericName: 'Lisinopril', substitutedDrug: null,
          dosage: '10 mg', route: 'PO', frequency: 'QD', durationDays: 30, quantity: 30, refills: 5,
          instructions: 'Take every morning at consistent time.', status: 'DISPENSED', alerts: [],
          overrideReason: null, pharmacistNote: 'BP monitoring counselling completed.',
          verifiedByName: 'Elena Vasquez', verifiedAt: daysAgo(12), dispensedAt: daysAgo(12), counsellingConfirmed: true,
          facilityId: 'fac-harbor', version: 2, createdAt: daysAgo(13), updatedAt: daysAgo(12),
        },
      ],
    },
    {
      id: 'pat-okafor',
      mrn: 'MRN-051034',
      firstName: 'Robert',
      lastName: 'Okafor',
      sex: 'M',
      dob: '1958-09-23',
      age: 68,
      phone: '+233 20 555 0188',
      address: '44 Harbour Lane, Community 6',
      emergencyContact: 'Ada Okafor (Daughter) · +233 20 555 0189',
      bloodType: 'A+',
      primaryFacilityId: 'fac-central',
      primaryFacilityName: 'Central General Hospital',
      primaryDiagnosis: 'Atrial fibrillation on anticoagulation',
      allergyCount: 1,
      severeAllergyCount: 1,
      severeAllergies: ['Aspirin'],
      activeMedCount: 2,
      abnormalLabCount: 2,
      version: 2,
      updatedAt: daysAgo(1),
      problems: [
        { code: 'I48.91', label: 'Unspecified atrial fibrillation', onsetDate: '2022-03-14', status: 'ACTIVE' },
        { code: 'B37.0', label: 'Candidal stomatitis', onsetDate: '2026-12-26', status: 'ACTIVE' },
      ],
      allergies: [
        { id: 'alg-3', patientId: 'pat-okafor', substance: 'Aspirin', substanceClass: 'NSAID', severity: 'SEVERE', reaction: 'Upper GI bleeding and bronchospasm', recordedAt: daysAgo(240), facilityId: 'fac-central', version: 1, updatedAt: daysAgo(240) },
      ],
      vitals: [
        { id: 'vit-o-1', patientId: 'pat-okafor', systolicBp: 132, diastolicBp: 78, heartRate: 86, respiratoryRate: 18, temperatureC: 36.8, spo2: 96, weightKg: 82.5, recordedAt: daysAgo(0, -2), recordedBy: 'Dr. Kwame Boateng', facilityId: 'fac-central', version: 1, updatedAt: daysAgo(0, -2) },
        { id: 'vit-o-2', patientId: 'pat-okafor', systolicBp: 138, diastolicBp: 82, heartRate: 92, respiratoryRate: 18, temperatureC: 36.9, spo2: 95, weightKg: 83.1, recordedAt: daysAgo(10), recordedBy: 'Hannah Lindqvist, RN', facilityId: 'fac-central', version: 1, updatedAt: daysAgo(10) },
      ],
      labs: [
        { id: 'lab-o-1', patientId: 'pat-okafor', testCode: 'INR', testName: 'INR (Warfarin)', category: 'Coagulation', value: 3.1, unit: 'ratio', refLow: 2.0, refHigh: 3.0, flag: 'H', collectedAt: daysAgo(1), facilityId: 'fac-central', version: 1, updatedAt: daysAgo(1) },
        { id: 'lab-o-2', patientId: 'pat-okafor', testCode: 'BNP', testName: 'NT-proBNP', category: 'Cardiac', value: 640, unit: 'pg/mL', refLow: 0, refHigh: 125, flag: 'H', collectedAt: daysAgo(1), facilityId: 'fac-central', version: 1, updatedAt: daysAgo(1) },
      ],
      encounters: [
        {
          id: 'enc-o-1',
          patientId: 'pat-okafor',
          encounterType: 'URGENT',
          chiefComplaint: 'Oral white plaques and dysphagia',
          subjective: '5-day history of sore tongue and white buccal plaques. Adherent to warfarin 5 mg daily.',
          objective: 'BP 132/78 mmHg, HR 86 bpm irregularly irregular. INR 3.1 (H).',
          assessment: 'Candidal stomatitis (B37.0) on warfarin for atrial fibrillation (I48.91).',
          plan: 'Pharmacy safety review required due to warfarin-fluconazole interaction.',
          icd10Codes: ['B37.0', 'I48.91'],
          status: 'SIGNED',
          authorId: 'usr-physician',
          authorName: 'Dr. Kwame Boateng',
          aiDraftUsed: false,
          clinicianAttested: true,
          signedAt: daysAgo(1),
          facilityId: 'fac-central',
          version: 1,
          updatedAt: daysAgo(1),
        },
      ],
      prescriptions: [
        {
          id: 'rx-3', rxNumber: 'RX-2026-4103', patientId: 'pat-okafor', patientName: 'Okafor, Robert', patientMrn: 'MRN-051034',
          prescriberId: 'usr-physician', prescriberName: 'Dr. Kwame Boateng', drugCode: 'RX-WAR-5',
          drugName: 'Warfarin', genericName: 'Warfarin Sodium', substitutedDrug: 'Warfarin Sodium 5 mg',
          dosage: '5 mg', route: 'PO', frequency: 'QD', durationDays: 30, quantity: 30, refills: 2,
          instructions: 'Take in evening. INR target 2.0–3.0.', status: 'DISPENSED', alerts: [],
          overrideReason: null, pharmacistNote: 'Consistent vitamin K counselling reinforced.',
          verifiedByName: 'Elena Vasquez', verifiedAt: daysAgo(18), dispensedAt: daysAgo(18), counsellingConfirmed: true,
          facilityId: 'fac-harbor', version: 2, createdAt: daysAgo(20), updatedAt: daysAgo(18),
        },
        {
          id: 'rx-4', rxNumber: 'RX-2026-4104', patientId: 'pat-okafor', patientName: 'Okafor, Robert', patientMrn: 'MRN-051034',
          prescriberId: 'usr-physician', prescriberName: 'Dr. Kwame Boateng', drugCode: 'RX-FLU-150',
          drugName: 'Fluconazole', genericName: 'Fluconazole', substitutedDrug: null,
          dosage: '150 mg', route: 'PO', frequency: 'QD', durationDays: 7, quantity: 7, refills: 0,
          instructions: 'For refractory oral candidiasis if topical fails.', status: 'FLAGGED_INTERACTION', alerts: okaforAlerts,
          overrideReason: 'Awaiting pharmacist review; INR 3.1 requires dose reduction or topical swap.', pharmacistNote: null,
          verifiedByName: null, verifiedAt: null, dispensedAt: null, counsellingConfirmed: false,
          facilityId: 'fac-harbor', version: 1, createdAt: daysAgo(0, -3), updatedAt: daysAgo(0, -3),
        },
      ],
    },
    {
      id: 'pat-nair',
      mrn: 'MRN-053812',
      firstName: 'Priya',
      lastName: 'Nair',
      sex: 'F',
      dob: '1989-12-05',
      age: 37,
      phone: '+233 24 555 0217',
      address: '9 Labone Crescent',
      emergencyContact: 'Vikram Nair (Brother) · +233 24 555 0218',
      bloodType: 'B+',
      primaryFacilityId: 'fac-westside',
      primaryFacilityName: 'Westside Community Clinic',
      primaryDiagnosis: 'Moderate persistent asthma',
      allergyCount: 1,
      severeAllergyCount: 0,
      severeAllergies: [],
      activeMedCount: 1,
      abnormalLabCount: 2,
      version: 2,
      updatedAt: daysAgo(4),
      problems: [
        { code: 'J45.40', label: 'Moderate persistent asthma, uncomplicated', onsetDate: '2016-05-20', status: 'ACTIVE' },
        { code: 'D50.9', label: 'Iron deficiency anemia, unspecified', onsetDate: '2026-10-02', status: 'ACTIVE' },
      ],
      allergies: [
        { id: 'alg-4', patientId: 'pat-nair', substance: 'Ibuprofen', substanceClass: 'NSAID', severity: 'MODERATE', reaction: 'Acute wheezing exacerbation', recordedAt: daysAgo(400), facilityId: 'fac-westside', version: 1, updatedAt: daysAgo(400) },
      ],
      vitals: [
        { id: 'vit-n-1', patientId: 'pat-nair', systolicBp: 114, diastolicBp: 72, heartRate: 76, respiratoryRate: 18, temperatureC: 36.8, spo2: 97, weightKg: 58.4, recordedAt: daysAgo(1), recordedBy: 'Hannah Lindqvist, RN', facilityId: 'fac-westside', version: 1, updatedAt: daysAgo(1) },
      ],
      labs: [
        { id: 'lab-n-1', patientId: 'pat-nair', testCode: 'HGB', testName: 'Hemoglobin', category: 'CBC', value: 10.6, unit: 'g/dL', refLow: 12.0, refHigh: 15.5, flag: 'L', collectedAt: daysAgo(5), facilityId: 'fac-westside', version: 1, updatedAt: daysAgo(5) },
        { id: 'lab-n-2', patientId: 'pat-nair', testCode: 'FERR', testName: 'Ferritin', category: 'CBC', value: 11, unit: 'ng/mL', refLow: 15, refHigh: 150, flag: 'L', collectedAt: daysAgo(5), facilityId: 'fac-westside', version: 1, updatedAt: daysAgo(5) },
      ],
      encounters: [],
      prescriptions: [
        {
          id: 'rx-5', rxNumber: 'RX-2026-4105', patientId: 'pat-nair', patientName: 'Nair, Priya', patientMrn: 'MRN-053812',
          prescriberId: 'usr-physician', prescriberName: 'Dr. Kwame Boateng', drugCode: 'RX-FE-325',
          drugName: 'Ferrous Sulfate', genericName: 'Ferrous Sulfate', substitutedDrug: null,
          dosage: '325 mg', route: 'PO', frequency: 'QD', durationDays: 60, quantity: 60, refills: 1,
          instructions: 'Take with orange juice or vitamin C tablet.', status: 'VERIFIED', alerts: [],
          overrideReason: null, pharmacistNote: 'Ready for pickup counselling.',
          verifiedByName: 'Elena Vasquez', verifiedAt: daysAgo(0, -5), dispensedAt: null, counsellingConfirmed: false,
          facilityId: 'fac-harbor', version: 2, createdAt: daysAgo(1), updatedAt: daysAgo(0, -5),
        },
      ],
    },
  ];

  const conflicts: SyncConflictRecord[] = [
    {
      id: 'cnf-1',
      entityType: 'PATIENT',
      entityId: 'pat-mensah',
      entityLabel: 'Patient Demographics & Contact',
      patientName: 'Mensah, Ama',
      patientMrn: 'MRN-048291',
      facilityId: 'fac-westside',
      facilityName: 'Westside Community Clinic',
      localVersion: 2,
      serverVersion: 3,
      localPayload: {
        phone: '+233 24 555 9910',
        address: '18 Cantonments Road, East Ridge',
        emergencyContact: 'Kojo Mensah (Spouse) · +233 24 555 0143',
        primaryDiagnosis: 'Type 2 diabetes & hypertension',
      },
      serverPayload: {
        phone: '+233 24 555 0142',
        address: '22 Independence Ave, Osu',
        emergencyContact: 'Kojo Mensah (Spouse) · +233 24 555 0143',
        primaryDiagnosis: 'Type 2 diabetes & hypertension',
      },
      conflictingFields: ['phone', 'address'],
      status: 'OPEN',
      resolutionSummary: null,
      resolvedByName: null,
      resolvedAt: null,
      createdAt: daysAgo(0, -2),
    },
    {
      id: 'cnf-2',
      entityType: 'PRESCRIPTION',
      entityId: 'rx-1',
      entityLabel: 'Glucophage XR (RX-2026-4101)',
      patientName: 'Mensah, Ama',
      patientMrn: 'MRN-048291',
      facilityId: 'fac-westside',
      facilityName: 'Westside Community Clinic',
      localVersion: 1,
      serverVersion: 2,
      localPayload: {
        dosage: '1000 mg',
        frequency: 'QD',
        quantity: 60,
        instructions: 'Take with dinner. 60-day supply requested at Westside.',
      },
      serverPayload: {
        dosage: '1000 mg',
        frequency: 'QD',
        quantity: 30,
        instructions: 'Take with evening meal. Swallow whole.',
      },
      conflictingFields: ['quantity', 'instructions'],
      status: 'OPEN',
      resolutionSummary: null,
      resolvedByName: null,
      resolvedAt: null,
      createdAt: daysAgo(0, -1),
    },
  ];

  const auditLogs: AuditLogRecord[] = [
    { id: 'aud-1', actorId: 'usr-physician', actorName: 'Dr. Kwame Boateng', actorRole: 'PHYSICIAN', facilityId: 'fac-central', action: 'ENCOUNTER_SIGNED', entityType: 'ENCOUNTER', entityId: 'enc-m-1', summary: 'Signed follow-up SOAP note for Mensah, Ama (E11.9, I10).', createdAt: daysAgo(0, -1) },
    { id: 'aud-2', actorId: 'usr-physician', actorName: 'Dr. Kwame Boateng', actorRole: 'PHYSICIAN', facilityId: 'fac-central', action: 'RX_FLAGGED', entityType: 'PRESCRIPTION', entityId: 'rx-4', summary: 'Ordered Fluconazole 150 mg for Okafor, Robert — flagged severe interaction with Warfarin.', createdAt: daysAgo(0, -3) },
    { id: 'aud-3', actorId: 'usr-pharmacist', actorName: 'Elena Vasquez', actorRole: 'PHARMACIST', facilityId: 'fac-harbor', action: 'RX_VERIFIED', entityType: 'PRESCRIPTION', entityId: 'rx-5', summary: 'Verified Ferrous Sulfate 325 mg order for Nair, Priya.', createdAt: daysAgo(0, -5) },
  ];

  // Attach sample immunizations to seeded patients
  patients[0].immunizations = [
    { id: 'imm-1', patientId: 'pat-mensah', vaccineName: 'Influenza (Seasonal 2026)', cvxCode: '150', doseLabel: '0.5 mL IM', status: 'ADMINISTERED', administeredDate: '2026-10-12', dueDate: null, lotNumber: 'FL26-884A', administeredBy: 'Hannah Lindqvist, RN', facilityId: 'fac-central', createdAt: daysAgo(70) },
    { id: 'imm-2', patientId: 'pat-mensah', vaccineName: 'Pneumococcal Conjugate (PCV20)', cvxCode: '216', doseLabel: 'Single Dose', status: 'DUE', administeredDate: null, dueDate: '2027-01-30', lotNumber: null, administeredBy: null, facilityId: 'fac-central', createdAt: daysAgo(10) },
  ];
  patients[1].immunizations = [
    { id: 'imm-3', patientId: 'pat-okafor', vaccineName: 'Tdap Booster', cvxCode: '115', doseLabel: '0.5 mL IM', status: 'OVERDUE', administeredDate: null, dueDate: '2026-11-01', lotNumber: null, administeredBy: null, facilityId: 'fac-central', createdAt: daysAgo(20) },
  ];

  const diagnosticOrders: DiagnosticOrderRecord[] = [
    { id: 'ord-1', orderNumber: 'ORD-2026-3001', patientId: 'pat-mensah', patientName: 'Mensah, Ama', patientMrn: 'MRN-048291', orderedById: 'usr-physician', orderedByName: 'Dr. Kwame Boateng', kind: 'LAB', orderCode: 'HBA1C', orderName: 'HbA1c & Fasting Glucose Panel', priority: 'ROUTINE', status: 'ORDERED', notes: 'Fasting specimen required.', resultSummary: null, facilityId: 'fac-central', createdAt: daysAgo(0, -3), updatedAt: daysAgo(0, -3) },
    { id: 'ord-2', orderNumber: 'ORD-2026-3002', patientId: 'pat-okafor', patientName: 'Okafor, Robert', patientMrn: 'MRN-051034', orderedById: 'usr-physician', orderedByName: 'Dr. Kwame Boateng', kind: 'LAB', orderCode: 'PT-INR', orderName: 'Coagulation PT / INR', priority: 'STAT', status: 'COLLECTED', notes: 'Recheck INR on warfarin.', resultSummary: null, facilityId: 'fac-central', createdAt: daysAgo(0, -1), updatedAt: daysAgo(0, -1) },
    { id: 'ord-3', orderNumber: 'ORD-2026-3003', patientId: 'pat-nair', patientName: 'Nair, Priya', patientMrn: 'MRN-053812', orderedById: 'usr-physician', orderedByName: 'Dr. Kwame Boateng', kind: 'IMAGING', orderCode: 'CXR-PA', orderName: 'Chest X-Ray (PA & Lateral)', priority: 'URGENT', status: 'RESULTED', notes: 'Evaluate asthma flare.', resultSummary: 'Clear lung fields, no consolidation.', facilityId: 'fac-westside', createdAt: daysAgo(2), updatedAt: daysAgo(1) },
  ];

  const referrals: ReferralRecord[] = [
    { id: 'ref-1', referralNumber: 'REF-2026-101', patientId: 'pat-okafor', patientName: 'Okafor, Robert', patientMrn: 'MRN-051034', specialty: 'Cardiology', referredByName: 'Dr. Kwame Boateng', referredToName: 'Dr. Samuel Mensah-Bonsu', priority: 'URGENT', status: 'PENDING', reason: 'AFib anticoagulation review', clinicalSummary: '68M with AFib, INR 3.1 (H). Needs cardiology reassessment.', appointmentDate: null, facilityId: 'fac-central', createdAt: daysAgo(1), updatedAt: daysAgo(1) },
    { id: 'ref-2', referralNumber: 'REF-2026-102', patientId: 'pat-mensah', patientName: 'Mensah, Ama', patientMrn: 'MRN-048291', specialty: 'Endocrinology', referredByName: 'Dr. Kwame Boateng', referredToName: 'Dr. Nadia Owusu', priority: 'ROUTINE', status: 'SCHEDULED', reason: 'Type 2 diabetes optimization', clinicalSummary: '54F HbA1c 8.4% (H). Optimize regimen.', appointmentDate: '2027-01-14', facilityId: 'fac-central', createdAt: daysAgo(4), updatedAt: daysAgo(2) },
  ];

  const invoices: BillingInvoiceRecord[] = [
    { id: 'inv-1', invoiceNumber: 'INV-2026-8801', patientId: 'pat-mensah', patientName: 'Mensah, Ama', patientMrn: 'MRN-048291', serviceDescription: 'Chronic Disease Follow-Up (Level 4)', cptCode: '99214', icd10Code: 'E11.9', payerName: 'Apex Health Insurance', amount: 185, copay: 25, status: 'PAID', claimReference: 'CLM-94210', dueDate: '2026-12-20', paidAt: daysAgo(8), facilityId: 'fac-central', createdAt: daysAgo(14), updatedAt: daysAgo(8) },
    { id: 'inv-2', invoiceNumber: 'INV-2026-8802', patientId: 'pat-okafor', patientName: 'Okafor, Robert', patientMrn: 'MRN-051034', serviceDescription: 'Urgent Visit & ECG Interpretation', cptCode: '93000', icd10Code: 'I48.91', payerName: 'National Care Plan', amount: 260, copay: 35, status: 'INSURANCE_PENDING', claimReference: 'CLM-94881', dueDate: '2027-01-15', paidAt: null, facilityId: 'fac-central', createdAt: daysAgo(2), updatedAt: daysAgo(2) },
    { id: 'inv-3', invoiceNumber: 'INV-2026-8803', patientId: 'pat-nair', patientName: 'Nair, Priya', patientMrn: 'MRN-053812', serviceDescription: 'Outpatient Follow-Up & Iron Panel', cptCode: '99213', icd10Code: 'J45.40', payerName: 'Self-Pay', amount: 120, copay: 120, status: 'UNPAID', claimReference: null, dueDate: '2027-01-08', paidAt: null, facilityId: 'fac-westside', createdAt: daysAgo(5), updatedAt: daysAgo(5) },
  ];

  const staffProfiles: StaffProfileRecord[] = [
    { id: 'stf-1', userId: 'usr-physician', fullName: 'Dr. Kwame Boateng', title: 'Internal Medicine', role: 'PHYSICIAN', department: 'Internal Medicine', facilityId: 'fac-central', facilityName: 'Central General Hospital', shiftHours: '08:00 – 17:00', availability: 'IN_CONSULT', activePatients: 6, capacity: 8, email: 'dr.boateng@caresync.demo', phone: '+233 30 555 0101', updatedAt: daysAgo(0) },
    { id: 'stf-2', userId: 'usr-pharmacist', fullName: 'Elena Vasquez', title: 'Clinical Pharmacist, PharmD', role: 'PHARMACIST', department: 'Pharmacy & Safety', facilityId: 'fac-harbor', facilityName: 'Harborview District Pharmacy', shiftHours: '08:00 – 18:00', availability: 'AVAILABLE', activePatients: 5, capacity: 12, email: 'e.vasquez@caresync.demo', phone: '+233 31 555 0102', updatedAt: daysAgo(0) },
    { id: 'stf-3', userId: 'usr-nurse', fullName: 'Hannah Lindqvist', title: 'Charge Nurse, RN', role: 'NURSE', department: 'Triage & Outpatient', facilityId: 'fac-westside', facilityName: 'Westside Community Clinic', shiftHours: '07:30 – 16:30', availability: 'AVAILABLE', activePatients: 8, capacity: 10, email: 'h.lindqvist@caresync.demo', phone: '+233 30 555 0103', updatedAt: daysAgo(0) },
    { id: 'stf-4', userId: 'usr-mva', fullName: 'Maya Osei', title: 'Medical Virtual Assistant', role: 'MEDICAL_VA', department: 'Care Coordination', facilityId: 'fac-central', facilityName: 'Central General Hospital', shiftHours: '08:30 – 17:30', availability: 'AVAILABLE', activePatients: 11, capacity: 18, email: 'm.osei@caresync.demo', phone: '+233 30 555 0104', updatedAt: daysAgo(0) },
    { id: 'stf-5', userId: 'usr-admin', fullName: 'Samuel Adeyemi', title: 'Clinical Operations Admin', role: 'ADMIN', department: 'Operations & Billing', facilityId: 'fac-central', facilityName: 'Central General Hospital', shiftHours: '09:00 – 17:00', availability: 'ON_BREAK', activePatients: 0, capacity: 10, email: 's.adeyemi@caresync.demo', phone: '+233 30 555 0105', updatedAt: daysAgo(0) },
  ];

  const messages: PatientMessageRecord[] = [
    { id: 'msg-1', patientId: 'pat-mensah', patientName: 'Mensah, Ama', patientMrn: 'MRN-048291', category: 'APPOINTMENT', subject: 'Confirming Friday lab draw time', body: 'Hello, can I come in at 8:00 AM instead of 9:30 AM for my fasting blood test?', senderName: 'Ama Mensah', senderType: 'PATIENT', status: 'OPEN', replyBody: null, repliedByName: null, repliedAt: null, facilityId: 'fac-central', createdAt: daysAgo(0, -2), updatedAt: daysAgo(0, -2) },
    { id: 'msg-2', patientId: 'pat-okafor', patientName: 'Okafor, Robert', patientMrn: 'MRN-051034', category: 'REFILL', subject: 'Warfarin 5 mg refill question', body: 'I have four tablets remaining. Please confirm when my refill will be ready.', senderName: 'Robert Okafor', senderType: 'PATIENT', status: 'OPEN', replyBody: null, repliedByName: null, repliedAt: null, facilityId: 'fac-harbor', createdAt: daysAgo(0, -4), updatedAt: daysAgo(0, -4) },
  ];

  return {
    facilities,
    accounts,
    registeredUsers: [],
    patients,
    conflicts,
    auditLogs,
    diagnosticOrders,
    referrals,
    invoices,
    staffProfiles,
    messages,
  };
}

async function loadSnapshot(): Promise<DemoSnapshot> {
  try {
    const existing = await offlineDb.demoStore.get(DEMO_STORE_KEY);
    if (existing?.payload) return existing.payload as DemoSnapshot;
    const fresh = createInitialSnapshot();
    await offlineDb.demoStore.put({ key: DEMO_STORE_KEY, payload: fresh });
    return fresh;
  } catch {
    return createInitialSnapshot();
  }
}

async function saveSnapshot(snapshot: DemoSnapshot): Promise<void> {
  try {
    await offlineDb.demoStore.put({ key: DEMO_STORE_KEY, payload: snapshot });
  } catch {
    // Fallback when storage is unavailable
  }
}

function summarize(p: PatientDetail): PatientSummary {
  const severeAllergies = p.allergies.filter((a) => a.severity === 'SEVERE').map((a) => a.substance);
  return {
    id: p.id,
    mrn: p.mrn,
    firstName: p.firstName,
    lastName: p.lastName,
    sex: p.sex,
    dob: p.dob,
    age: p.age,
    phone: p.phone,
    bloodType: p.bloodType,
    primaryFacilityId: p.primaryFacilityId,
    primaryFacilityName: p.primaryFacilityName,
    primaryDiagnosis: p.primaryDiagnosis,
    allergyCount: p.allergies.length,
    severeAllergyCount: severeAllergies.length,
    severeAllergies,
    activeMedCount: p.prescriptions.filter((r) => r.status !== 'HELD').length,
    abnormalLabCount: p.labs.filter((l) => l.flag !== 'N').length,
    version: p.version,
    updatedAt: p.updatedAt,
  };
}

function pushAudit(snap: DemoSnapshot, user: AuthUser, action: string, entityType: string, entityId: string, summary: string) {
  snap.auditLogs.unshift({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actorId: user.id,
    actorName: user.fullName,
    actorRole: user.role,
    facilityId: user.facilityId,
    action,
    entityType,
    entityId,
    summary,
    createdAt: new Date().toISOString(),
  });
}

export const demoEngine = {
  async getDemoAccounts(): Promise<DemoAccountSummary[]> {
    const snap = await loadSnapshot();
    return snap.accounts;
  },

  async login(email: string, password: string): Promise<{ token: string; user: AuthUser }> {
    const snap = await loadSnapshot();
    const normalized = email.trim().toLowerCase();
    const registered = (snap.registeredUsers ?? []).find((u) => u.email.toLowerCase() === normalized);
    if (registered) {
      if (registered.password !== password) throw new Error('Invalid email or password.');
      const user: AuthUser = {
        id: registered.id,
        email: registered.email,
        fullName: registered.fullName,
        title: registered.title,
        role: registered.role,
        facilityId: registered.facilityId,
        facilityName: registered.facilityName,
      };
      return { token: `demo-token-${user.id}`, user };
    }
    const found = snap.accounts.find((a) => a.email.toLowerCase() === normalized);
    if (!found || password !== DEMO_PW) throw new Error('Invalid email or password.');
    const fac = snap.facilities.find((f) => f.name === found.facilityName) ?? snap.facilities[0];
    const user: AuthUser = {
      id: `usr-${found.role.toLowerCase()}`,
      email: found.email,
      fullName: found.fullName,
      title: found.title,
      role: found.role,
      facilityId: fac.id,
      facilityName: fac.name,
    };
    return { token: `demo-token-${user.id}`, user };
  },

  async register(input: RegisterInput): Promise<{ token: string; user: AuthUser }> {
    const fullName = input.fullName.trim();
    const normalized = input.email.trim().toLowerCase();
    if (fullName.length < 2) throw new Error('Please enter your full name.');
    if (!normalized.includes('@')) throw new Error('Please enter a valid email address.');
    if (input.password.length < 6) throw new Error('Password must be at least 6 characters.');

    const snap = await loadSnapshot();
    const existingRegistered = (snap.registeredUsers ?? []).some((u) => u.email.toLowerCase() === normalized);
    const existingDemo = snap.accounts.some((a) => a.email.toLowerCase() === normalized);
    if (existingRegistered || existingDemo) {
      throw new Error('An account with this email already exists.');
    }

    const fac = snap.facilities.find((f) => f.id === input.facilityId) ?? snap.facilities[0];
    const roleTitles: Record<UserRole, string> = {
      PHYSICIAN: 'Attending Physician',
      PHARMACIST: 'Clinical Pharmacist',
      NURSE: 'Registered Nurse, RN',
      MEDICAL_VA: 'Medical Virtual Assistant',
      ADMIN: 'Operations Administrator',
    };
    const role = input.role ?? 'PHYSICIAN';
    const newUser: RegisteredDemoUser = {
      id: `usr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      email: normalized,
      password: input.password,
      fullName,
      title: input.title?.trim() || roleTitles[role],
      role,
      facilityId: fac.id,
      facilityName: fac.name,
    };

    snap.registeredUsers = [...(snap.registeredUsers ?? []), newUser];
    const user: AuthUser = {
      id: newUser.id,
      email: newUser.email,
      fullName: newUser.fullName,
      title: newUser.title,
      role: newUser.role,
      facilityId: newUser.facilityId,
      facilityName: newUser.facilityName,
    };
    pushAudit(snap, user, 'SESSION_REGISTER', 'USER', user.id, `${user.fullName} registered an account (${user.role}).`);
    await saveSnapshot(snap);
    return { token: `demo-token-${user.id}`, user };
  },

  async listPatients(q = ''): Promise<PatientSummary[]> {
    const snap = await loadSnapshot();
    const query = q.trim().toLowerCase();
    const rows = query
      ? snap.patients.filter((p) => `${p.firstName} ${p.lastName} ${p.mrn} ${p.primaryDiagnosis}`.toLowerCase().includes(query))
      : snap.patients;
    return rows.map(summarize);
  },

  async getPatient(id: string, user?: AuthUser): Promise<PatientDetail> {
    const snap = await loadSnapshot();
    const found = snap.patients.find((p) => p.id === id);
    if (!found) throw new Error('Patient record not found.');
    const role = user?.role ?? 'PHYSICIAN';
    if (role === 'ADMIN' || role === 'MEDICAL_VA') {
      return {
        ...found,
        allergies: [],
        vitals: [],
        labs: [],
        encounters: [],
        prescriptions: [],
        problems: [],
        immunizations: [],
      };
    }
    if (role === 'PHARMACIST') {
      return { ...found, encounters: [] };
    }
    return {
      ...found,
      encounters: found.encounters.filter((e) => e.status === 'SIGNED' || (user && e.authorId === user.id)),
    };
  },

  async addVital(patientId: string, input: CreateVitalInput, user: AuthUser): Promise<VitalSignRecord> {
    if (user.role !== 'PHYSICIAN' && user.role !== 'NURSE') {
      throw new Error('Only Physicians or Nurses may record patient vitals.');
    }
    const snap = await loadSnapshot();
    const p = snap.patients.find((x) => x.id === patientId);
    if (!p) throw new Error('Patient record not found.');
    const vital: VitalSignRecord = {
      ...input,
      id: `vit-${Date.now()}`,
      patientId,
      recordedAt: input.recordedAt ?? new Date().toISOString(),
      recordedBy: user.fullName,
      facilityId: user.facilityId,
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    p.vitals.unshift(vital);
    pushAudit(snap, user, 'VITAL_RECORDED', 'VITAL', vital.id, `Recorded vitals (${vital.systolicBp}/${vital.diastolicBp}) for ${p.mrn}.`);
    await saveSnapshot(snap);
    emitDemoEvent('vital.recorded', `Updated vitals recorded for ${p.lastName}, ${p.firstName}.`, patientId);
    return vital;
  },

  async addLab(patientId: string, input: CreateLabInput, user: AuthUser): Promise<LabResultRecord> {
    if (user.role !== 'PHYSICIAN' && user.role !== 'NURSE') {
      throw new Error('Only Physicians or Nurses may record lab results.');
    }
    const snap = await loadSnapshot();
    const p = snap.patients.find((x) => x.id === patientId);
    if (!p) throw new Error('Patient record not found.');
    const lab: LabResultRecord = {
      ...input,
      id: `lab-${Date.now()}`,
      patientId,
      flag: flagLabResult(input.value, input.refLow, input.refHigh),
      collectedAt: input.collectedAt ?? new Date().toISOString(),
      facilityId: user.facilityId,
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    p.labs.unshift(lab);
    await saveSnapshot(snap);
    return lab;
  },

  async addAllergy(patientId: string, input: CreateAllergyInput, user: AuthUser): Promise<AllergyRecord> {
    if (user.role === 'ADMIN' || user.role === 'MEDICAL_VA') {
      throw new Error('Only licensed clinical staff may modify allergy records.');
    }
    const snap = await loadSnapshot();
    const p = snap.patients.find((x) => x.id === patientId);
    if (!p) throw new Error('Patient record not found.');
    const allergy: AllergyRecord = {
      id: `alg-${Date.now()}`,
      patientId,
      substance: input.substance,
      substanceClass: input.substanceClass,
      severity: input.severity,
      reaction: input.reaction,
      recordedAt: input.recordedAt ?? new Date().toISOString(),
      facilityId: user.facilityId,
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    p.allergies.unshift(allergy);
    pushAudit(snap, user, 'ALLERGY_RECORDED', 'ALLERGY', allergy.id, `Documented ${allergy.severity} allergy to ${allergy.substance} for ${p.mrn}.`);
    await saveSnapshot(snap);
    return allergy;
  },

  async addEncounter(patientId: string, input: CreateEncounterInput, user: AuthUser): Promise<EncounterRecord> {
    if (user.role !== 'PHYSICIAN' && user.role !== 'NURSE') {
      throw new Error('Only Physicians or Nurses may create clinical encounters.');
    }
    if (user.role === 'NURSE' && input.status === 'SIGNED') {
      throw new Error('Only Physicians may sign and lock clinical SOAP encounters.');
    }
    const snap = await loadSnapshot();
    const p = snap.patients.find((x) => x.id === patientId);
    if (!p) throw new Error('Patient record not found.');
    if (input.aiDraftUsed && input.status === 'SIGNED' && !input.clinicianAttested) {
      throw new Error('Draft-assisted encounters require explicit clinician review attestation before signing.');
    }
    const enc: EncounterRecord = {
      id: `enc-${Date.now()}`,
      patientId,
      encounterType: input.encounterType,
      chiefComplaint: input.chiefComplaint,
      subjective: input.subjective,
      objective: input.objective,
      assessment: input.assessment,
      plan: input.plan,
      icd10Codes: input.icd10Codes,
      status: input.status,
      authorId: user.id,
      authorName: user.fullName,
      aiDraftUsed: input.aiDraftUsed,
      clinicianAttested: input.clinicianAttested,
      signedAt: input.status === 'SIGNED' ? new Date().toISOString() : null,
      facilityId: user.facilityId,
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    p.encounters.unshift(enc);
    pushAudit(snap, user, enc.status === 'SIGNED' ? 'ENCOUNTER_SIGNED' : 'ENCOUNTER_DRAFTED', 'ENCOUNTER', enc.id, `${enc.status === 'SIGNED' ? 'Signed' : 'Saved draft'} SOAP note for ${p.mrn}.`);
    await saveSnapshot(snap);
    if (enc.status === 'SIGNED') emitDemoEvent('encounter.signed', `SOAP encounter signed for ${p.lastName}, ${p.firstName}.`, enc.id);
    return enc;
  },

  async safetyCheck(patientId: string, drugName: string) {
    const snap = await loadSnapshot();
    const p = snap.patients.find((x) => x.id === patientId);
    if (!p) throw new Error('Patient not found.');
    const alerts = checkPrescriptionSafety(drugName, p.prescriptions.filter((r) => r.status !== 'HELD'), p.allergies);
    const f = findFormularyDrug(drugName);
    return {
      alerts,
      genericOpportunity: f?.genericAlternative
        ? { genericAlternative: f.genericAlternative, estimatedSavingsPct: f.estimatedSavingsPct }
        : null,
    };
  },

  async createPrescription(input: CreatePrescriptionInput, user: AuthUser): Promise<PrescriptionRecord> {
    if (user.role !== 'PHYSICIAN') {
      throw new Error('Only Physicians may prescribe medications.');
    }
    const snap = await loadSnapshot();
    const p = snap.patients.find((x) => x.id === input.patientId);
    if (!p) throw new Error('Patient not found.');
    const alerts = checkPrescriptionSafety(input.drugName, p.prescriptions.filter((r) => r.status !== 'HELD'), p.allergies);
    const hasSevere = alerts.some((a) => a.severity === 'SEVERE');
    if (hasSevere && (!input.overrideReason || input.overrideReason.trim().length < 8)) {
      throw new Error('Severe allergy or drug interaction detected. Provide a clinical override rationale.');
    }
    const rx: PrescriptionRecord = {
      id: `rx-${Date.now()}`,
      rxNumber: `RX-2026-${4110 + Math.floor(Math.random() * 800)}`,
      patientId: p.id,
      patientName: `${p.lastName}, ${p.firstName}`,
      patientMrn: p.mrn,
      prescriberId: user.id,
      prescriberName: user.fullName,
      drugCode: input.drugCode ?? 'RX-CUSTOM',
      drugName: input.drugName,
      genericName: input.genericName,
      substitutedDrug: null,
      dosage: input.dosage,
      route: input.route,
      frequency: input.frequency,
      durationDays: input.durationDays,
      quantity: input.quantity,
      refills: input.refills,
      instructions: input.instructions,
      status: alerts.length > 0 ? 'FLAGGED_INTERACTION' : 'PENDING_VERIFICATION',
      alerts,
      overrideReason: input.overrideReason ?? null,
      pharmacistNote: null,
      verifiedByName: null,
      verifiedAt: null,
      dispensedAt: null,
      counsellingConfirmed: false,
      facilityId: input.targetFacilityId ?? 'fac-harbor',
      version: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    p.prescriptions.unshift(rx);
    pushAudit(snap, user, 'RX_ORDERED', 'PRESCRIPTION', rx.id, `Prescribed ${rx.drugName} ${rx.dosage} for ${p.mrn}.`);
    await saveSnapshot(snap);
    emitDemoEvent('rx.created', `New e-Rx ${rx.rxNumber} (${rx.drugName}) routed to Pharmacy Queue.`, rx.id);
    return rx;
  },

  async listQueue(status = 'ALL', facilityId = 'ALL', q = '', user?: AuthUser): Promise<QueueOrderItem[]> {
    if (user && user.role !== 'PHYSICIAN' && user.role !== 'PHARMACIST') {
      throw new Error('You do not have permission to view the pharmacy queue.');
    }
    const snap = await loadSnapshot();
    const all: QueueOrderItem[] = [];
    for (const p of snap.patients) {
      for (const rx of p.prescriptions) {
        all.push({ ...rx, patientName: `${p.lastName}, ${p.firstName}`, patientMrn: p.mrn, patientAllergies: p.allergies });
      }
    }
    const query = q.trim().toLowerCase();
    return all
      .filter((o) => (status === 'ALL' ? true : o.status === status))
      .filter((o) => (facilityId === 'ALL' ? true : o.facilityId === facilityId))
      .filter((o) => (!query ? true : `${o.rxNumber} ${o.drugName} ${o.patientName} ${o.patientMrn}`.toLowerCase().includes(query)))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async verifyOrder(orderId: string, input: VerifyPrescriptionInput, user: AuthUser): Promise<PrescriptionRecord> {
    if (user.role !== 'PHARMACIST') {
      throw new Error('Only Pharmacists may verify or dispense prescriptions.');
    }
    const snap = await loadSnapshot();
    let target: PrescriptionRecord | undefined;
    for (const p of snap.patients) {
      target = p.prescriptions.find((r) => r.id === orderId);
      if (target) break;
    }
    if (!target) throw new Error('Order not found.');
    const now = new Date().toISOString();
    if (input.action === 'VERIFY') {
      target.status = 'VERIFIED';
      target.verifiedByName = user.fullName;
      target.verifiedAt = now;
    } else if (input.action === 'SUBSTITUTE_GENERIC') {
      target.substitutedDrug = input.substitutedDrug ?? null;
      target.status = 'VERIFIED';
      target.verifiedByName = user.fullName;
      target.verifiedAt = now;
    } else if (input.action === 'DISPENSE') {
      target.status = 'DISPENSED';
      target.dispensedAt = now;
      target.verifiedByName = target.verifiedByName ?? user.fullName;
      target.verifiedAt = target.verifiedAt ?? now;
      target.counsellingConfirmed = input.counsellingConfirmed ?? true;
    } else if (input.action === 'HOLD') {
      target.status = 'HELD';
    }
    if (input.pharmacistNote) target.pharmacistNote = input.pharmacistNote;
    target.version += 1;
    target.updatedAt = now;
    pushAudit(snap, user, `RX_${input.action}`, 'PRESCRIPTION', target.id, `${input.action} on ${target.rxNumber}.`);
    await saveSnapshot(snap);
    emitDemoEvent('rx.updated', `Pharmacy order ${target.rxNumber} updated.`, target.id);
    return target;
  },

  async getSyncStatus(user?: AuthUser): Promise<SyncStatusResponse> {
    const snap = await loadSnapshot();
    return {
      facilities: snap.facilities.map((f) => ({
        ...f,
        pendingCount: snap.conflicts.filter((c) => c.status === 'OPEN' && c.facilityId === f.id).length,
      })),
      openConflictsCount: snap.conflicts.filter((c) => c.status === 'OPEN').length,
      lastServerSyncAt: new Date().toISOString(),
      recentEvents: user?.role === 'ADMIN' ? snap.auditLogs.slice(0, 15) : [],
    };
  },

  async listConflicts(): Promise<SyncConflictRecord[]> {
    const snap = await loadSnapshot();
    return snap.conflicts;
  },

  async pushMutations(mutations: SyncMutation[], user: AuthUser): Promise<SyncPushResultItem[]> {
    const snap = await loadSnapshot();
    const results: SyncPushResultItem[] = [];
    for (const mut of mutations) {
      if (mut.entityType === 'VITAL' && mut.action === 'CREATE' && mut.patientId) {
        const p = mut.payload;
        await demoEngine.addVital(
          mut.patientId,
          {
            systolicBp: Number(p.systolicBp ?? 120),
            diastolicBp: Number(p.diastolicBp ?? 80),
            heartRate: Number(p.heartRate ?? 74),
            respiratoryRate: Number(p.respiratoryRate ?? 16),
            temperatureC: Number(p.temperatureC ?? 36.7),
            spo2: Number(p.spo2 ?? 98),
            weightKg: Number(p.weightKg ?? 70),
            recordedAt: mut.queuedAt,
          },
          user,
        );
        results.push({ clientMutationId: mut.clientMutationId, status: 'APPLIED', message: 'Queued vitals synced.' });
      } else if (mut.entityType === 'PATIENT' && mut.action === 'UPDATE') {
        const pat = snap.patients.find((x) => x.id === mut.entityId);
        if (pat && mut.baseVersion < pat.version) {
          const conflictingFields: string[] = [];
          const localPayload: Record<string, string | number | boolean | null> = {};
          const serverPayload: Record<string, string | number | boolean | null> = {};
          for (const key of ['phone', 'address', 'primaryDiagnosis'] as const) {
            const incoming = mut.payload[key];
            localPayload[key] = incoming !== undefined ? String(incoming) : pat[key];
            serverPayload[key] = pat[key];
            if (incoming !== undefined && String(incoming) !== pat[key]) conflictingFields.push(key);
          }
          if (conflictingFields.length > 0) {
            const cnf: SyncConflictRecord = {
              id: `cnf-${Date.now()}`,
              entityType: 'PATIENT',
              entityId: pat.id,
              entityLabel: 'Patient Demographics & Contact',
              patientName: `${pat.lastName}, ${pat.firstName}`,
              patientMrn: pat.mrn,
              facilityId: mut.facilityId,
              facilityName: snap.facilities.find((f) => f.id === mut.facilityId)?.name ?? 'Remote Clinic',
              localVersion: mut.baseVersion,
              serverVersion: pat.version,
              localPayload,
              serverPayload,
              conflictingFields,
              status: 'OPEN',
              resolutionSummary: null,
              resolvedByName: null,
              resolvedAt: null,
              createdAt: new Date().toISOString(),
            };
            snap.conflicts.unshift(cnf);
            await saveSnapshot(snap);
            emitDemoEvent('sync.conflict', `Sync conflict detected for ${pat.lastName}, ${pat.firstName}.`, cnf.id);
            results.push({ clientMutationId: mut.clientMutationId, status: 'CONFLICT', conflictId: cnf.id, message: `Conflict on ${conflictingFields.join(', ')}.` });
            continue;
          }
        }
        results.push({ clientMutationId: mut.clientMutationId, status: 'APPLIED', message: 'Patient update merged.' });
      } else {
        results.push({ clientMutationId: mut.clientMutationId, status: 'APPLIED', message: 'Queued change applied.' });
      }
    }
    emitDemoEvent('sync.completed', 'Offline queue synchronized.');
    return results;
  },

  async resolveConflict(conflictId: string, fieldChoices: Record<string, 'LOCAL' | 'SERVER'>, user: AuthUser) {
    const snap = await loadSnapshot();
    const c = snap.conflicts.find((x) => x.id === conflictId);
    if (!c) throw new Error('Conflict not found.');
    const summaryParts: string[] = [];
    for (const field of c.conflictingFields) {
      const choice = fieldChoices[field] ?? 'SERVER';
      summaryParts.push(`${field}: ${choice === 'LOCAL' ? 'Local' : 'Server'}`);
      if (c.entityType === 'PATIENT') {
        const pat = snap.patients.find((p) => p.id === c.entityId);
        if (pat && field in pat) {
          (pat as unknown as Record<string, unknown>)[field] = choice === 'LOCAL' ? c.localPayload[field] : c.serverPayload[field];
          pat.version += 1;
        }
      }
    }
    c.status = 'RESOLVED';
    c.resolutionSummary = `Merged ${c.entityLabel} (${summaryParts.join(', ')}).`;
    c.resolvedByName = user.fullName;
    c.resolvedAt = new Date().toISOString();
    pushAudit(snap, user, 'SYNC_CONFLICT_RESOLVED', 'SYNC_CONFLICT', c.id, c.resolutionSummary);
    await saveSnapshot(snap);
    emitDemoEvent('sync.completed', `Resolved sync conflict for ${c.patientName}.`, c.id);
    return c;
  },

  async getBrief(patientId: string, user?: AuthUser) {
    if (user?.role === 'ADMIN' || user?.role === 'MEDICAL_VA') {
      throw new Error('Clinical chart brief is restricted to licensed clinical staff.');
    }
    return buildChartBrief(await demoEngine.getPatient(patientId, user));
  },
  async draftSoap(patientId: string, visitNotes: string, focus?: string, user?: AuthUser) {
    if (user && user.role !== 'PHYSICIAN') {
      throw new Error('Only Physicians may generate SOAP encounter drafts.');
    }
    return draftSoapEncounter(await demoEngine.getPatient(patientId, user), visitNotes, focus);
  },
  async getPharmacology(patientId: string, user?: AuthUser) {
    if (user?.role === 'ADMIN' || user?.role === 'MEDICAL_VA') {
      throw new Error('Pharmacology review is restricted to licensed clinical staff.');
    }
    return buildPharmacologyReview(await demoEngine.getPatient(patientId, user));
  },
  async getFollowUp(patientId: string, user?: AuthUser) {
    if (user?.role === 'ADMIN') throw new Error('Clinical Assistant is restricted to clinical and care-support staff.');
    const snap = await loadSnapshot();
    const found = snap.patients.find((p) => p.id === patientId);
    if (!found) throw new Error('Patient record not found.');
    return buildPatientFollowUp(found);
  },
  async listAudit(user?: AuthUser) {
    if (user && user.role !== 'ADMIN') {
      throw new Error('Audit logs are restricted to Administrators.');
    }
    const snap = await loadSnapshot();
    return snap.auditLogs;
  },

  async listOrders(user?: AuthUser): Promise<DiagnosticOrderRecord[]> {
    if (user && user.role !== 'PHYSICIAN' && user.role !== 'NURSE') {
      throw new Error('Diagnostic orders are restricted to Physicians and Nurses.');
    }
    const snap = await loadSnapshot();
    return snap.diagnosticOrders;
  },
  async createOrder(input: CreateDiagnosticOrderInput, user?: AuthUser): Promise<DiagnosticOrderRecord> {
    if (user && user.role !== 'PHYSICIAN') throw new Error('Only Physicians may place diagnostic orders.');
    const snap = await loadSnapshot();
    const p = snap.patients.find((x) => x.id === input.patientId);
    if (!p) throw new Error('Patient not found.');
    const order: DiagnosticOrderRecord = {
      id: `ord-${Date.now()}`,
      orderNumber: `ORD-2026-${3010 + snap.diagnosticOrders.length}`,
      patientId: p.id,
      patientName: `${p.lastName}, ${p.firstName}`,
      patientMrn: p.mrn,
      orderedById: user?.id ?? 'usr-physician',
      orderedByName: user?.fullName ?? 'Physician',
      kind: input.kind,
      orderCode: input.orderCode.toUpperCase(),
      orderName: input.orderName,
      priority: input.priority,
      status: 'ORDERED',
      notes: input.notes ?? '',
      resultSummary: null,
      facilityId: user?.facilityId ?? 'fac-central',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    snap.diagnosticOrders.unshift(order);
    await saveSnapshot(snap);
    return order;
  },
  async updateOrderStatus(id: string, input: UpdateDiagnosticOrderInput, user?: AuthUser): Promise<DiagnosticOrderRecord> {
    if (user && user.role !== 'PHYSICIAN' && user.role !== 'NURSE') {
      throw new Error('Only Physicians and Nurses may update order status.');
    }
    const snap = await loadSnapshot();
    const target = snap.diagnosticOrders.find((o) => o.id === id);
    if (!target) throw new Error('Order not found.');
    target.status = input.status;
    if (input.resultSummary) target.resultSummary = input.resultSummary;
    target.updatedAt = new Date().toISOString();
    await saveSnapshot(snap);
    return target;
  },

  async listReferrals(user?: AuthUser): Promise<ReferralRecord[]> {
    if (user && user.role !== 'PHYSICIAN' && user.role !== 'NURSE' && user.role !== 'MEDICAL_VA') {
      throw new Error('Referrals access denied.');
    }
    const snap = await loadSnapshot();
    return snap.referrals.map((r) => (user?.role === 'MEDICAL_VA' ? { ...r, clinicalSummary: '' } : r));
  },
  async createReferral(input: CreateReferralInput, user?: AuthUser): Promise<ReferralRecord> {
    if (user && user.role !== 'PHYSICIAN') throw new Error('Only Physicians may create referrals.');
    const snap = await loadSnapshot();
    const p = snap.patients.find((x) => x.id === input.patientId);
    if (!p) throw new Error('Patient not found.');
    const ref: ReferralRecord = {
      id: `ref-${Date.now()}`,
      referralNumber: `REF-2026-${105 + snap.referrals.length}`,
      patientId: p.id,
      patientName: `${p.lastName}, ${p.firstName}`,
      patientMrn: p.mrn,
      specialty: input.specialty,
      referredByName: user?.fullName ?? 'Physician',
      referredToName: input.referredToName,
      priority: input.priority,
      status: 'PENDING',
      reason: input.reason,
      clinicalSummary: input.clinicalSummary,
      appointmentDate: null,
      facilityId: user?.facilityId ?? 'fac-central',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    snap.referrals.unshift(ref);
    await saveSnapshot(snap);
    return ref;
  },
  async updateReferralStatus(id: string, input: UpdateReferralInput, user?: AuthUser): Promise<ReferralRecord> {
    if (user && user.role !== 'PHYSICIAN' && user.role !== 'NURSE' && user.role !== 'MEDICAL_VA') {
      throw new Error('Not authorized to update referrals.');
    }
    const snap = await loadSnapshot();
    const target = snap.referrals.find((r) => r.id === id);
    if (!target) throw new Error('Referral not found.');
    target.status = input.status;
    if (input.appointmentDate) target.appointmentDate = input.appointmentDate;
    target.updatedAt = new Date().toISOString();
    await saveSnapshot(snap);
    return user?.role === 'MEDICAL_VA' ? { ...target, clinicalSummary: '' } : target;
  },

  async listInvoices(user?: AuthUser): Promise<BillingInvoiceRecord[]> {
    if (user && user.role !== 'ADMIN' && user.role !== 'MEDICAL_VA') {
      throw new Error('Billing is restricted to Administrators and Medical VAs.');
    }
    const snap = await loadSnapshot();
    return snap.invoices;
  },
  async createInvoice(input: CreateInvoiceInput, user?: AuthUser): Promise<BillingInvoiceRecord> {
    if (user && user.role !== 'ADMIN' && user.role !== 'MEDICAL_VA') {
      throw new Error('Billing is restricted to Administrators and Medical VAs.');
    }
    const snap = await loadSnapshot();
    const p = snap.patients.find((x) => x.id === input.patientId);
    if (!p) throw new Error('Patient not found.');
    const inv: BillingInvoiceRecord = {
      id: `inv-${Date.now()}`,
      invoiceNumber: `INV-2026-${8810 + snap.invoices.length}`,
      patientId: p.id,
      patientName: `${p.lastName}, ${p.firstName}`,
      patientMrn: p.mrn,
      serviceDescription: input.serviceDescription,
      cptCode: input.cptCode.toUpperCase(),
      icd10Code: input.icd10Code.toUpperCase(),
      payerName: input.payerName,
      amount: input.amount,
      copay: input.copay,
      status: input.status,
      claimReference: input.status === 'INSURANCE_PENDING' ? `CLM-${95200 + snap.invoices.length}` : null,
      dueDate: input.dueDate,
      paidAt: input.status === 'PAID' ? new Date().toISOString() : null,
      facilityId: user?.facilityId ?? 'fac-central',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    snap.invoices.unshift(inv);
    await saveSnapshot(snap);
    return inv;
  },
  async updateInvoiceStatus(id: string, input: UpdateInvoiceStatusInput, user?: AuthUser): Promise<BillingInvoiceRecord> {
    if (user && user.role !== 'ADMIN' && user.role !== 'MEDICAL_VA') {
      throw new Error('Billing is restricted to Administrators and Medical VAs.');
    }
    const snap = await loadSnapshot();
    const target = snap.invoices.find((i) => i.id === id);
    if (!target) throw new Error('Invoice not found.');
    target.status = input.status;
    if (input.status === 'PAID') target.paidAt = new Date().toISOString();
    target.updatedAt = new Date().toISOString();
    await saveSnapshot(snap);
    return target;
  },

  async listStaff(user?: AuthUser): Promise<StaffProfileRecord[]> {
    if (user && user.role === 'PHARMACIST') throw new Error('Staff directory access restricted.');
    const snap = await loadSnapshot();
    return snap.staffProfiles;
  },
  async updateStaff(id: string, input: UpdateStaffProfileInput, user?: AuthUser): Promise<StaffProfileRecord> {
    if (user && user.role !== 'ADMIN') throw new Error('Only Administrators may update staff shifts.');
    const snap = await loadSnapshot();
    const target = snap.staffProfiles.find((s) => s.id === id);
    if (!target) throw new Error('Staff member not found.');
    Object.assign(target, input, { updatedAt: new Date().toISOString() });
    await saveSnapshot(snap);
    return target;
  },

  async listMessages(user?: AuthUser): Promise<PatientMessageRecord[]> {
    if (user && user.role === 'ADMIN') throw new Error('Patient messages are restricted to care team roles.');
    const snap = await loadSnapshot();
    return snap.messages;
  },
  async createMessage(input: CreatePatientMessageInput, user?: AuthUser): Promise<PatientMessageRecord> {
    if (user && user.role === 'ADMIN') throw new Error('Patient messages are restricted to care team roles.');
    const snap = await loadSnapshot();
    const p = snap.patients.find((x) => x.id === input.patientId);
    if (!p) throw new Error('Patient not found.');
    const msg: PatientMessageRecord = {
      id: `msg-${Date.now()}`,
      patientId: p.id,
      patientName: `${p.lastName}, ${p.firstName}`,
      patientMrn: p.mrn,
      category: input.category,
      subject: input.subject,
      body: input.body,
      senderName: user?.fullName ?? 'Care Team',
      senderType: 'STAFF',
      status: 'OPEN',
      replyBody: null,
      repliedByName: null,
      repliedAt: null,
      facilityId: user?.facilityId ?? 'fac-central',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    snap.messages.unshift(msg);
    await saveSnapshot(snap);
    return msg;
  },
  async updateMessageStatus(id: string, input: UpdateMessageStatusInput, user?: AuthUser): Promise<PatientMessageRecord> {
    if (user && user.role === 'ADMIN') throw new Error('Patient messages are restricted to care team roles.');
    const snap = await loadSnapshot();
    const target = snap.messages.find((m) => m.id === id);
    if (!target) throw new Error('Message not found.');
    target.status = input.status;
    if (input.replyBody?.trim()) {
      target.replyBody = input.replyBody.trim();
      target.repliedByName = user?.fullName ?? 'Care Team';
      target.repliedAt = new Date().toISOString();
    }
    target.updatedAt = new Date().toISOString();
    await saveSnapshot(snap);
    return target;
  },

  async addImmunization(patientId: string, input: CreateImmunizationInput, user?: AuthUser): Promise<ImmunizationRecord> {
    if (user && user.role !== 'PHYSICIAN' && user.role !== 'NURSE') {
      throw new Error('Only Physicians and Nurses may record immunizations.');
    }
    const snap = await loadSnapshot();
    const p = snap.patients.find((x) => x.id === patientId);
    if (!p) throw new Error('Patient not found.');
    const imm: ImmunizationRecord = {
      id: `imm-${Date.now()}`,
      patientId,
      vaccineName: input.vaccineName,
      cvxCode: input.cvxCode,
      doseLabel: input.doseLabel,
      status: input.status,
      administeredDate: input.administeredDate ?? (input.status === 'ADMINISTERED' ? new Date().toISOString().slice(0, 10) : null),
      dueDate: input.dueDate ?? null,
      lotNumber: input.lotNumber ?? null,
      administeredBy: input.status === 'ADMINISTERED' ? user?.fullName ?? 'Clinician' : null,
      facilityId: user?.facilityId ?? 'fac-central',
      createdAt: new Date().toISOString(),
    };
    p.immunizations = [imm, ...(p.immunizations ?? [])];
    await saveSnapshot(snap);
    return imm;
  },
};


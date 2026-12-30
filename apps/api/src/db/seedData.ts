import bcrypt from 'bcryptjs';
import { checkPrescriptionSafety, flagLabResult } from '@caresync/shared';
import type { PrismaClient } from '@prisma/client';

export const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'CareSync2026!';

export async function seedDatabase(prisma: PrismaClient): Promise<void> {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const now = new Date('2026-12-28T14:00:00.000Z');
  const daysAgo = (d: number, hourOffset = 0) =>
    new Date(now.getTime() - d * 86_400_000 + hourOffset * 3_600_000);

  const facilities = [
    { id: 'fac-central', code: 'CGH', name: 'Central General Hospital', city: 'Accra', type: 'HOSPITAL', syncStatus: 'ONLINE', lastSyncedAt: daysAgo(0, 0) },
    { id: 'fac-westside', code: 'WCC', name: 'Westside Community Clinic', city: 'Tema', type: 'CLINIC', syncStatus: 'DEGRADED', lastSyncedAt: daysAgo(0, -1) },
    { id: 'fac-harbor', code: 'HDP', name: 'Harborview District Pharmacy', city: 'Takoradi', type: 'PHARMACY', syncStatus: 'ONLINE', lastSyncedAt: daysAgo(0, 0) },
  ];

  for (const f of facilities) {
    await prisma.facility.upsert({
      where: { id: f.id },
      update: { name: f.name, city: f.city, type: f.type, syncStatus: f.syncStatus, lastSyncedAt: f.lastSyncedAt },
      create: f,
    });
  }

  const users = [
    { id: 'usr-physician', email: 'dr.boateng@caresync.demo', fullName: 'Dr. Kwame Boateng', title: 'Internal Medicine', role: 'PHYSICIAN', facilityId: 'fac-central' },
    { id: 'usr-pharmacist', email: 'e.vasquez@caresync.demo', fullName: 'Elena Vasquez', title: 'Clinical Pharmacist, PharmD', role: 'PHARMACIST', facilityId: 'fac-harbor' },
    { id: 'usr-nurse', email: 'h.lindqvist@caresync.demo', fullName: 'Hannah Lindqvist', title: 'Charge Nurse, RN', role: 'NURSE', facilityId: 'fac-westside' },
    { id: 'usr-mva', email: 'm.osei@caresync.demo', fullName: 'Maya Osei', title: 'Medical Virtual Assistant', role: 'MEDICAL_VA', facilityId: 'fac-central' },
    { id: 'usr-admin', email: 's.adeyemi@caresync.demo', fullName: 'Samuel Adeyemi', title: 'Clinical Operations Admin', role: 'ADMIN', facilityId: 'fac-central' },
  ];

  for (const u of users) {
    await prisma.user.upsert({
      where: { id: u.id },
      update: { fullName: u.fullName, title: u.title, role: u.role, facilityId: u.facilityId, passwordHash },
      create: { ...u, passwordHash },
    });
  }

  const patients = [
    {
      id: 'pat-mensah',
      mrn: 'MRN-048291',
      firstName: 'Ama',
      lastName: 'Mensah',
      sex: 'F',
      dob: '1972-04-11',
      phone: '+233 24 555 0142',
      address: '18 Cantonments Road, East Ridge',
      emergencyContact: 'Kojo Mensah (Spouse) · +233 24 555 0143',
      bloodType: 'O+',
      primaryDiagnosis: 'Type 2 diabetes & hypertension',
      primaryFacilityId: 'fac-central',
      version: 3,
      problemsJson: JSON.stringify([
        { code: 'E11.9', label: 'Type 2 diabetes mellitus without complications', onsetDate: '2019-06-12', status: 'ACTIVE' },
        { code: 'I10', label: 'Essential (primary) hypertension', onsetDate: '2018-02-03', status: 'ACTIVE' },
        { code: 'E78.5', label: 'Hyperlipidemia, unspecified', onsetDate: '2021-11-18', status: 'ACTIVE' },
      ]),
    },
    {
      id: 'pat-okafor',
      mrn: 'MRN-051034',
      firstName: 'Robert',
      lastName: 'Okafor',
      sex: 'M',
      dob: '1958-09-23',
      phone: '+233 20 555 0188',
      address: '44 Harbour Lane, Community 6',
      emergencyContact: 'Ada Okafor (Daughter) · +233 20 555 0189',
      bloodType: 'A+',
      primaryDiagnosis: 'Atrial fibrillation on anticoagulation',
      primaryFacilityId: 'fac-central',
      version: 2,
      problemsJson: JSON.stringify([
        { code: 'I48.91', label: 'Unspecified atrial fibrillation', onsetDate: '2022-03-14', status: 'ACTIVE' },
        { code: 'B37.0', label: 'Candidal stomatitis', onsetDate: '2026-12-26', status: 'ACTIVE' },
        { code: 'I50.9', label: 'Heart failure, unspecified', onsetDate: '2023-08-09', status: 'ACTIVE' },
      ]),
    },
    {
      id: 'pat-nair',
      mrn: 'MRN-053812',
      firstName: 'Priya',
      lastName: 'Nair',
      sex: 'F',
      dob: '1989-12-05',
      phone: '+233 24 555 0217',
      address: '9 Labone Crescent',
      emergencyContact: 'Vikram Nair (Brother) · +233 24 555 0218',
      bloodType: 'B+',
      primaryDiagnosis: 'Moderate persistent asthma',
      primaryFacilityId: 'fac-westside',
      version: 2,
      problemsJson: JSON.stringify([
        { code: 'J45.40', label: 'Moderate persistent asthma, uncomplicated', onsetDate: '2016-05-20', status: 'ACTIVE' },
        { code: 'D50.9', label: 'Iron deficiency anemia, unspecified', onsetDate: '2026-10-02', status: 'ACTIVE' },
      ]),
    },
    {
      id: 'pat-kowalski',
      mrn: 'MRN-049770',
      firstName: 'Tomasz',
      lastName: 'Kowalski',
      sex: 'M',
      dob: '1965-02-19',
      phone: '+233 50 555 0391',
      address: '72 Airport West Terrace',
      emergencyContact: 'Marta Kowalski (Spouse) · +233 50 555 0392',
      bloodType: 'AB-',
      primaryDiagnosis: 'Stage 3b chronic kidney disease',
      primaryFacilityId: 'fac-westside',
      version: 1,
      problemsJson: JSON.stringify([
        { code: 'N18.32', label: 'Chronic kidney disease, stage 3b', onsetDate: '2021-04-11', status: 'ACTIVE' },
        { code: 'M10.9', label: 'Gout, unspecified', onsetDate: '2023-01-30', status: 'ACTIVE' },
      ]),
    },
    {
      id: 'pat-almansoor',
      mrn: 'MRN-055190',
      firstName: 'Fatima',
      lastName: 'Al-Mansoor',
      sex: 'F',
      dob: '1981-07-14',
      phone: '+233 27 555 0412',
      address: '301 Ringway Estates',
      emergencyContact: 'Tariq Al-Mansoor (Spouse) · +233 27 555 0413',
      bloodType: 'O-',
      primaryDiagnosis: 'Community-acquired pneumonia (recovering)',
      primaryFacilityId: 'fac-central',
      version: 1,
      problemsJson: JSON.stringify([
        { code: 'J18.9', label: 'Pneumonia, unspecified organism', onsetDate: '2026-12-20', status: 'ACTIVE' },
        { code: 'K21.9', label: 'Gastro-esophageal reflux disease without esophagitis', onsetDate: '2020-09-03', status: 'ACTIVE' },
      ]),
    },
    {
      id: 'pat-chen',
      mrn: 'MRN-056402',
      firstName: 'David',
      lastName: 'Chen',
      sex: 'M',
      dob: '1993-11-28',
      phone: '+233 24 555 0520',
      address: '15 Osu Badu Street',
      emergencyContact: 'Lin Chen (Mother) · +233 24 555 0521',
      bloodType: 'A-',
      primaryDiagnosis: 'Acute upper respiratory infection',
      primaryFacilityId: 'fac-westside',
      version: 1,
      problemsJson: JSON.stringify([
        { code: 'J06.9', label: 'Acute upper respiratory infection, unspecified', onsetDate: '2026-12-27', status: 'ACTIVE' },
      ]),
    },
  ];

  for (const p of patients) {
    await prisma.patient.upsert({ where: { id: p.id }, update: p, create: p });
  }

  const allergies = [
    { id: 'alg-1', patientId: 'pat-mensah', substance: 'Penicillin', substanceClass: 'Beta-lactam Antibiotic', severity: 'SEVERE', reaction: 'Diffuse urticaria and facial angioedema', recordedAt: daysAgo(180), facilityId: 'fac-central' },
    { id: 'alg-2', patientId: 'pat-mensah', substance: 'Sulfa', substanceClass: 'Sulfonamide', severity: 'MODERATE', reaction: 'Morbilliform skin rash with low-grade fever', recordedAt: daysAgo(320), facilityId: 'fac-central' },
    { id: 'alg-3', patientId: 'pat-okafor', substance: 'Aspirin', substanceClass: 'NSAID', severity: 'SEVERE', reaction: 'Upper GI bleeding and bronchospasm', recordedAt: daysAgo(240), facilityId: 'fac-central' },
    { id: 'alg-4', patientId: 'pat-nair', substance: 'Ibuprofen', substanceClass: 'NSAID', severity: 'MODERATE', reaction: 'Acute wheezing exacerbation', recordedAt: daysAgo(400), facilityId: 'fac-westside' },
    { id: 'alg-5', patientId: 'pat-kowalski', substance: 'Codeine', substanceClass: 'Opioid', severity: 'MILD', reaction: 'Nausea and pruritus', recordedAt: daysAgo(510), facilityId: 'fac-westside' },
    { id: 'alg-6', patientId: 'pat-almansoor', substance: 'Penicillin', substanceClass: 'Beta-lactam Antibiotic', severity: 'SEVERE', reaction: 'Anaphylactic reaction (documented 2017)', recordedAt: daysAgo(900), facilityId: 'fac-central' },
  ];

  for (const a of allergies) {
    await prisma.allergy.upsert({ where: { id: a.id }, update: a, create: a });
  }

  const vitals = [
    { id: 'vit-m-1', patientId: 'pat-mensah', systolicBp: 142, diastolicBp: 88, heartRate: 78, respiratoryRate: 16, temperatureC: 36.7, spo2: 98, weightKg: 74.2, recordedAt: daysAgo(0, -1), recordedBy: 'Hannah Lindqvist, RN', facilityId: 'fac-central' },
    { id: 'vit-m-2', patientId: 'pat-mensah', systolicBp: 146, diastolicBp: 90, heartRate: 81, respiratoryRate: 16, temperatureC: 36.8, spo2: 97, weightKg: 74.8, recordedAt: daysAgo(14), recordedBy: 'Hannah Lindqvist, RN', facilityId: 'fac-westside' },
    { id: 'vit-m-3', patientId: 'pat-mensah', systolicBp: 150, diastolicBp: 92, heartRate: 84, respiratoryRate: 17, temperatureC: 36.6, spo2: 98, weightKg: 75.5, recordedAt: daysAgo(35), recordedBy: 'Dr. Kwame Boateng', facilityId: 'fac-central' },
    { id: 'vit-m-4', patientId: 'pat-mensah', systolicBp: 138, diastolicBp: 86, heartRate: 76, respiratoryRate: 15, temperatureC: 36.7, spo2: 99, weightKg: 75.9, recordedAt: daysAgo(62), recordedBy: 'Hannah Lindqvist, RN', facilityId: 'fac-central' },
    { id: 'vit-m-5', patientId: 'pat-mensah', systolicBp: 144, diastolicBp: 89, heartRate: 79, respiratoryRate: 16, temperatureC: 36.9, spo2: 97, weightKg: 76.4, recordedAt: daysAgo(90), recordedBy: 'Hannah Lindqvist, RN', facilityId: 'fac-westside' },
    { id: 'vit-m-6', patientId: 'pat-mensah', systolicBp: 136, diastolicBp: 84, heartRate: 74, respiratoryRate: 16, temperatureC: 36.6, spo2: 98, weightKg: 76.8, recordedAt: daysAgo(120), recordedBy: 'Dr. Kwame Boateng', facilityId: 'fac-central' },
    { id: 'vit-o-1', patientId: 'pat-okafor', systolicBp: 132, diastolicBp: 78, heartRate: 86, respiratoryRate: 18, temperatureC: 36.8, spo2: 96, weightKg: 82.5, recordedAt: daysAgo(0, -2), recordedBy: 'Dr. Kwame Boateng', facilityId: 'fac-central' },
    { id: 'vit-o-2', patientId: 'pat-okafor', systolicBp: 138, diastolicBp: 82, heartRate: 92, respiratoryRate: 18, temperatureC: 36.9, spo2: 95, weightKg: 83.1, recordedAt: daysAgo(10), recordedBy: 'Hannah Lindqvist, RN', facilityId: 'fac-central' },
    { id: 'vit-o-3', patientId: 'pat-okafor', systolicBp: 128, diastolicBp: 76, heartRate: 84, respiratoryRate: 17, temperatureC: 36.7, spo2: 96, weightKg: 82.0, recordedAt: daysAgo(30), recordedBy: 'Hannah Lindqvist, RN', facilityId: 'fac-central' },
    { id: 'vit-o-4', patientId: 'pat-okafor', systolicBp: 140, diastolicBp: 84, heartRate: 95, respiratoryRate: 19, temperatureC: 37.0, spo2: 95, weightKg: 83.8, recordedAt: daysAgo(60), recordedBy: 'Dr. Kwame Boateng', facilityId: 'fac-central' },
    { id: 'vit-n-1', patientId: 'pat-nair', systolicBp: 114, diastolicBp: 72, heartRate: 76, respiratoryRate: 18, temperatureC: 36.8, spo2: 97, weightKg: 58.4, recordedAt: daysAgo(1), recordedBy: 'Hannah Lindqvist, RN', facilityId: 'fac-westside' },
    { id: 'vit-n-2', patientId: 'pat-nair', systolicBp: 118, diastolicBp: 74, heartRate: 80, respiratoryRate: 20, temperatureC: 36.7, spo2: 95, weightKg: 58.6, recordedAt: daysAgo(21), recordedBy: 'Hannah Lindqvist, RN', facilityId: 'fac-westside' },
    { id: 'vit-k-1', patientId: 'pat-kowalski', systolicBp: 138, diastolicBp: 84, heartRate: 70, respiratoryRate: 16, temperatureC: 36.6, spo2: 98, weightKg: 88.0, recordedAt: daysAgo(2), recordedBy: 'Hannah Lindqvist, RN', facilityId: 'fac-westside' },
    { id: 'vit-a-1', patientId: 'pat-almansoor', systolicBp: 122, diastolicBp: 76, heartRate: 88, respiratoryRate: 19, temperatureC: 37.4, spo2: 96, weightKg: 65.2, recordedAt: daysAgo(0, -4), recordedBy: 'Dr. Kwame Boateng', facilityId: 'fac-central' },
    { id: 'vit-c-1', patientId: 'pat-chen', systolicBp: 118, diastolicBp: 76, heartRate: 72, respiratoryRate: 16, temperatureC: 37.2, spo2: 99, weightKg: 71.0, recordedAt: daysAgo(0, -5), recordedBy: 'Hannah Lindqvist, RN', facilityId: 'fac-westside' },
  ];

  for (const v of vitals) {
    await prisma.vitalSign.upsert({ where: { id: v.id }, update: v, create: v });
  }

  const rawLabs = [
    { id: 'lab-m-1', patientId: 'pat-mensah', testCode: 'HBA1C', testName: 'HbA1c', category: 'Endocrine', value: 8.4, unit: '%', refLow: 4.0, refHigh: 5.6, collectedAt: daysAgo(2), facilityId: 'fac-central' },
    { id: 'lab-m-2', patientId: 'pat-mensah', testCode: 'GLU-F', testName: 'Fasting Glucose', category: 'Endocrine', value: 9.2, unit: 'mmol/L', refLow: 3.9, refHigh: 5.5, collectedAt: daysAgo(2), facilityId: 'fac-central' },
    { id: 'lab-m-3', patientId: 'pat-mensah', testCode: 'K', testName: 'Serum Potassium', category: 'BMP', value: 3.2, unit: 'mmol/L', refLow: 3.5, refHigh: 5.1, collectedAt: daysAgo(2), facilityId: 'fac-central' },
    { id: 'lab-m-4', patientId: 'pat-mensah', testCode: 'CR', testName: 'Serum Creatinine', category: 'BMP', value: 0.92, unit: 'mg/dL', refLow: 0.6, refHigh: 1.1, collectedAt: daysAgo(2), facilityId: 'fac-central' },
    { id: 'lab-m-5', patientId: 'pat-mensah', testCode: 'LDL', testName: 'LDL Cholesterol', category: 'Lipids', value: 3.4, unit: 'mmol/L', refLow: 0.0, refHigh: 2.6, collectedAt: daysAgo(30), facilityId: 'fac-westside' },
    { id: 'lab-m-6', patientId: 'pat-mensah', testCode: 'NA', testName: 'Serum Sodium', category: 'BMP', value: 139, unit: 'mmol/L', refLow: 136, refHigh: 145, collectedAt: daysAgo(2), facilityId: 'fac-central' },
    { id: 'lab-o-1', patientId: 'pat-okafor', testCode: 'INR', testName: 'INR (Warfarin)', category: 'Coagulation', value: 3.1, unit: 'ratio', refLow: 2.0, refHigh: 3.0, collectedAt: daysAgo(1), facilityId: 'fac-central' },
    { id: 'lab-o-2', patientId: 'pat-okafor', testCode: 'BNP', testName: 'NT-proBNP', category: 'Cardiac', value: 640, unit: 'pg/mL', refLow: 0, refHigh: 125, collectedAt: daysAgo(1), facilityId: 'fac-central' },
    { id: 'lab-o-3', patientId: 'pat-okafor', testCode: 'K', testName: 'Serum Potassium', category: 'BMP', value: 4.3, unit: 'mmol/L', refLow: 3.5, refHigh: 5.1, collectedAt: daysAgo(1), facilityId: 'fac-central' },
    { id: 'lab-n-1', patientId: 'pat-nair', testCode: 'HGB', testName: 'Hemoglobin', category: 'CBC', value: 10.6, unit: 'g/dL', refLow: 12.0, refHigh: 15.5, collectedAt: daysAgo(5), facilityId: 'fac-westside' },
    { id: 'lab-n-2', patientId: 'pat-nair', testCode: 'FERR', testName: 'Ferritin', category: 'CBC', value: 11, unit: 'ng/mL', refLow: 15, refHigh: 150, collectedAt: daysAgo(5), facilityId: 'fac-westside' },
    { id: 'lab-k-1', patientId: 'pat-kowalski', testCode: 'EGFR', testName: 'eGFR', category: 'Renal', value: 42, unit: 'mL/min', refLow: 60, refHigh: 120, collectedAt: daysAgo(3), facilityId: 'fac-westside' },
    { id: 'lab-k-2', patientId: 'pat-kowalski', testCode: 'CR', testName: 'Serum Creatinine', category: 'Renal', value: 1.78, unit: 'mg/dL', refLow: 0.7, refHigh: 1.3, collectedAt: daysAgo(3), facilityId: 'fac-westside' },
    { id: 'lab-a-1', patientId: 'pat-almansoor', testCode: 'WBC', testName: 'White Blood Cell Count', category: 'CBC', value: 12.4, unit: 'K/uL', refLow: 4.0, refHigh: 11.0, collectedAt: daysAgo(1), facilityId: 'fac-central' },
  ];

  for (const l of rawLabs) {
    const flag = flagLabResult(l.value, l.refLow, l.refHigh);
    await prisma.labResult.upsert({
      where: { id: l.id },
      update: { ...l, flag },
      create: { ...l, flag },
    });
  }

  const encounters = [
    {
      id: 'enc-m-1',
      patientId: 'pat-mensah',
      encounterType: 'FOLLOW_UP',
      chiefComplaint: 'Quarterly diabetes and blood pressure review',
      subjective: 'Reports good medication adherence to metformin and lisinopril. Occasional mild evening thirst; denies chest pain, dyspnea, vision changes, or hypoglycemia episodes.',
      objective: 'BP 142/88 mmHg, HR 78 bpm, SpO2 98%, Wt 74.2 kg. HbA1c 8.4% (H), fasting glucose 9.2 mmol/L (H), potassium 3.2 mmol/L (L). Monofilament foot exam intact bilaterally.',
      assessment: 'Suboptimal glycemic control (E11.9) and persistently elevated clinic blood pressure (I10). Mild hypokalemia noted on BMP.',
      plan: '1. Transition metformin regimen to Glucophage XR 1000 mg daily (generic substitution eligible at pharmacy).\n2. Maintain lisinopril 10 mg QD and recheck BMP in 3 weeks.\n3. Add dietary potassium counselling; repeat HbA1c in 3 months.',
      icd10CodesJson: JSON.stringify(['E11.9', 'I10']),
      status: 'SIGNED',
      authorId: 'usr-physician',
      authorName: 'Dr. Kwame Boateng',
      aiDraftUsed: false,
      clinicianAttested: true,
      signedAt: daysAgo(0, -1),
      facilityId: 'fac-central',
      version: 2,
    },
    {
      id: 'enc-m-2',
      patientId: 'pat-mensah',
      encounterType: 'OUTPATIENT',
      chiefComplaint: 'Lipid and nutrition counselling',
      subjective: 'No myalgias or GI intolerance on current therapy. Walking 25 minutes four times weekly.',
      objective: 'BP 146/90 mmHg, LDL 3.4 mmol/L (H).',
      assessment: 'Persistent hyperlipidemia (E78.5) alongside cardiometabolic risk.',
      plan: 'Continue statin optimization and reinforce low-sodium DASH meal structure.',
      icd10CodesJson: JSON.stringify(['E78.5', 'I10']),
      status: 'SIGNED',
      authorId: 'usr-physician',
      authorName: 'Dr. Kwame Boateng',
      aiDraftUsed: true,
      clinicianAttested: true,
      signedAt: daysAgo(30),
      facilityId: 'fac-westside',
      version: 1,
    },
    {
      id: 'enc-o-1',
      patientId: 'pat-okafor',
      encounterType: 'URGENT',
      chiefComplaint: 'Oral white plaques and dysphagia',
      subjective: '5-day history of sore tongue and white buccal plaques causing mild discomfort with swallowing. Adherent to warfarin 5 mg daily.',
      objective: 'BP 132/78 mmHg, HR 86 bpm irregularly irregular. Oral exam shows removable creamy plaques. INR 3.1 (H).',
      assessment: 'Candidal stomatitis (B37.0) in patient anticoagulated with warfarin for atrial fibrillation (I48.91).',
      plan: 'Oral antifungal considered; pharmacy safety review required due to warfarin-fluconazole CYP2C9 interaction. Evaluate topical nystatin alternative if high bleeding risk.',
      icd10CodesJson: JSON.stringify(['B37.0', 'I48.91']),
      status: 'SIGNED',
      authorId: 'usr-physician',
      authorName: 'Dr. Kwame Boateng',
      aiDraftUsed: false,
      clinicianAttested: true,
      signedAt: daysAgo(1),
      facilityId: 'fac-central',
      version: 1,
    },
    {
      id: 'enc-n-1',
      patientId: 'pat-nair',
      encounterType: 'FOLLOW_UP',
      chiefComplaint: 'Fatigue and mild exertional wheezing',
      subjective: 'Using rescue inhaler twice weekly. Reports fatigue over last 6 weeks.',
      objective: 'SpO2 97%, Hemoglobin 10.6 g/dL (L), Ferritin 11 ng/mL (L). Lungs clear with faint end-expiratory wheeze.',
      assessment: 'Iron deficiency anemia (D50.9) and moderate persistent asthma (J45.40).',
      plan: 'Start oral ferrous sulfate 325 mg daily with vitamin C. Avoid NSAIDs given documented ibuprofen bronchospasm.',
      icd10CodesJson: JSON.stringify(['D50.9', 'J45.40']),
      status: 'SIGNED',
      authorId: 'usr-physician',
      authorName: 'Dr. Kwame Boateng',
      aiDraftUsed: false,
      clinicianAttested: true,
      signedAt: daysAgo(4),
      facilityId: 'fac-westside',
      version: 1,
    },
  ];

  for (const e of encounters) {
    await prisma.encounter.upsert({ where: { id: e.id }, update: e, create: e });
  }

  const okaforAlerts = checkPrescriptionSafety(
    'Fluconazole',
    [{ drugName: 'Warfarin', genericName: 'Warfarin Sodium' }],
    [{ substance: 'Aspirin', substanceClass: 'NSAID', severity: 'SEVERE' }],
  );

  const prescriptions = [
    {
      id: 'rx-1',
      rxNumber: 'RX-2026-4101',
      patientId: 'pat-mensah',
      prescriberId: 'usr-physician',
      prescriberName: 'Dr. Kwame Boateng',
      drugCode: 'RX-GLUXR-1000',
      drugName: 'Glucophage XR',
      genericName: 'Metformin HCl ER',
      substitutedDrug: null,
      dosage: '1000 mg',
      route: 'PO',
      frequency: 'QD',
      durationDays: 30,
      quantity: 30,
      refills: 3,
      instructions: 'Take with evening meal. Swallow whole.',
      status: 'PENDING_VERIFICATION',
      alertsJson: '[]',
      overrideReason: null,
      pharmacistNote: 'Eligible for generic substitution (Metformin HCl ER 1000 mg).',
      verifiedByName: null,
      verifiedAt: null,
      dispensedAt: null,
      counsellingConfirmed: false,
      facilityId: 'fac-harbor',
      version: 1,
      createdAt: daysAgo(0, -2),
    },
    {
      id: 'rx-2',
      rxNumber: 'RX-2026-4102',
      patientId: 'pat-mensah',
      prescriberId: 'usr-physician',
      prescriberName: 'Dr. Kwame Boateng',
      drugCode: 'RX-LIS-10',
      drugName: 'Lisinopril',
      genericName: 'Lisinopril',
      substitutedDrug: null,
      dosage: '10 mg',
      route: 'PO',
      frequency: 'QD',
      durationDays: 30,
      quantity: 30,
      refills: 5,
      instructions: 'Take every morning at consistent time.',
      status: 'DISPENSED',
      alertsJson: '[]',
      overrideReason: null,
      pharmacistNote: 'BP monitoring counselling completed.',
      verifiedByName: 'Elena Vasquez',
      verifiedAt: daysAgo(12),
      dispensedAt: daysAgo(12),
      counsellingConfirmed: true,
      facilityId: 'fac-harbor',
      version: 2,
      createdAt: daysAgo(13),
    },
    {
      id: 'rx-3',
      rxNumber: 'RX-2026-4103',
      patientId: 'pat-okafor',
      prescriberId: 'usr-physician',
      prescriberName: 'Dr. Kwame Boateng',
      drugCode: 'RX-WAR-5',
      drugName: 'Warfarin',
      genericName: 'Warfarin Sodium',
      substitutedDrug: 'Warfarin Sodium 5 mg',
      dosage: '5 mg',
      route: 'PO',
      frequency: 'QD',
      durationDays: 30,
      quantity: 30,
      refills: 2,
      instructions: 'Take in evening. INR target 2.0–3.0.',
      status: 'DISPENSED',
      alertsJson: '[]',
      overrideReason: null,
      pharmacistNote: 'Consistent vitamin K counselling reinforced.',
      verifiedByName: 'Elena Vasquez',
      verifiedAt: daysAgo(18),
      dispensedAt: daysAgo(18),
      counsellingConfirmed: true,
      facilityId: 'fac-harbor',
      version: 2,
      createdAt: daysAgo(20),
    },
    {
      id: 'rx-4',
      rxNumber: 'RX-2026-4104',
      patientId: 'pat-okafor',
      prescriberId: 'usr-physician',
      prescriberName: 'Dr. Kwame Boateng',
      drugCode: 'RX-FLU-150',
      drugName: 'Fluconazole',
      genericName: 'Fluconazole',
      substitutedDrug: null,
      dosage: '150 mg',
      route: 'PO',
      frequency: 'QD',
      durationDays: 7,
      quantity: 7,
      refills: 0,
      instructions: 'For refractory oral candidiasis if topical fails.',
      status: 'FLAGGED_INTERACTION',
      alertsJson: JSON.stringify(okaforAlerts),
      overrideReason: 'Awaiting pharmacist review; INR 3.1 requires dose reduction or topical swap.',
      pharmacistNote: null,
      verifiedByName: null,
      verifiedAt: null,
      dispensedAt: null,
      counsellingConfirmed: false,
      facilityId: 'fac-harbor',
      version: 1,
      createdAt: daysAgo(0, -3),
    },
    {
      id: 'rx-5',
      rxNumber: 'RX-2026-4105',
      patientId: 'pat-nair',
      prescriberId: 'usr-physician',
      prescriberName: 'Dr. Kwame Boateng',
      drugCode: 'RX-FE-325',
      drugName: 'Ferrous Sulfate',
      genericName: 'Ferrous Sulfate',
      substitutedDrug: null,
      dosage: '325 mg',
      route: 'PO',
      frequency: 'QD',
      durationDays: 60,
      quantity: 60,
      refills: 1,
      instructions: 'Take with orange juice or vitamin C tablet.',
      status: 'VERIFIED',
      alertsJson: '[]',
      overrideReason: null,
      pharmacistNote: 'Ready for pickup counselling.',
      verifiedByName: 'Elena Vasquez',
      verifiedAt: daysAgo(0, -5),
      dispensedAt: null,
      counsellingConfirmed: false,
      facilityId: 'fac-harbor',
      version: 2,
      createdAt: daysAgo(1),
    },
    {
      id: 'rx-6',
      rxNumber: 'RX-2026-4106',
      patientId: 'pat-almansoor',
      prescriberId: 'usr-physician',
      prescriberName: 'Dr. Kwame Boateng',
      drugCode: 'RX-AZI-250',
      drugName: 'Azithromycin',
      genericName: 'Azithromycin',
      substitutedDrug: null,
      dosage: '250 mg',
      route: 'PO',
      frequency: 'QD',
      durationDays: 5,
      quantity: 6,
      refills: 0,
      instructions: 'Selected due to severe penicillin allergy.',
      status: 'PENDING_VERIFICATION',
      alertsJson: '[]',
      overrideReason: null,
      pharmacistNote: null,
      verifiedByName: null,
      verifiedAt: null,
      dispensedAt: null,
      counsellingConfirmed: false,
      facilityId: 'fac-harbor',
      version: 1,
      createdAt: daysAgo(0, -1),
    },
  ];

  for (const rx of prescriptions) {
    await prisma.prescription.upsert({ where: { id: rx.id }, update: rx, create: rx });
  }

  const conflicts = [
    {
      id: 'cnf-1',
      entityType: 'PATIENT',
      entityId: 'pat-mensah',
      entityLabel: 'Patient Demographics & Contact',
      patientName: 'Mensah, Ama',
      patientMrn: 'MRN-048291',
      facilityId: 'fac-westside',
      localVersion: 2,
      serverVersion: 3,
      localPayloadJson: JSON.stringify({
        phone: '+233 24 555 9910',
        address: '18 Cantonments Road, East Ridge',
        emergencyContact: 'Kojo Mensah (Spouse) · +233 24 555 0143',
        primaryDiagnosis: 'Type 2 diabetes & hypertension',
      }),
      serverPayloadJson: JSON.stringify({
        phone: '+233 24 555 0142',
        address: '22 Independence Ave, Osu',
        emergencyContact: 'Kojo Mensah (Spouse) · +233 24 555 0143',
        primaryDiagnosis: 'Type 2 diabetes & hypertension',
      }),
      conflictingFieldsJson: JSON.stringify(['phone', 'address']),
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
      localVersion: 1,
      serverVersion: 2,
      localPayloadJson: JSON.stringify({
        dosage: '1000 mg',
        frequency: 'QD',
        quantity: 60,
        instructions: 'Take with dinner. 60-day supply requested at Westside.',
      }),
      serverPayloadJson: JSON.stringify({
        dosage: '1000 mg',
        frequency: 'QD',
        quantity: 30,
        instructions: 'Take with evening meal. Swallow whole.',
      }),
      conflictingFieldsJson: JSON.stringify(['quantity', 'instructions']),
      status: 'OPEN',
      resolutionSummary: null,
      resolvedByName: null,
      resolvedAt: null,
      createdAt: daysAgo(0, -1),
    },
  ];

  for (const c of conflicts) {
    await prisma.syncConflict.upsert({ where: { id: c.id }, update: c, create: c });
  }

  const auditLogs = [
    { id: 'aud-1', actorId: 'usr-physician', actorName: 'Dr. Kwame Boateng', actorRole: 'PHYSICIAN', facilityId: 'fac-central', action: 'ENCOUNTER_SIGNED', entityType: 'ENCOUNTER', entityId: 'enc-m-1', summary: 'Signed follow-up SOAP note for Mensah, Ama (E11.9, I10).', createdAt: daysAgo(0, -1) },
    { id: 'aud-2', actorId: 'usr-physician', actorName: 'Dr. Kwame Boateng', actorRole: 'PHYSICIAN', facilityId: 'fac-central', action: 'RX_FLAGGED', entityType: 'PRESCRIPTION', entityId: 'rx-4', summary: 'Ordered Fluconazole 150 mg for Okafor, Robert — flagged severe interaction with Warfarin.', createdAt: daysAgo(0, -3) },
    { id: 'aud-3', actorId: 'usr-pharmacist', actorName: 'Elena Vasquez', actorRole: 'PHARMACIST', facilityId: 'fac-harbor', action: 'RX_VERIFIED', entityType: 'PRESCRIPTION', entityId: 'rx-5', summary: 'Verified Ferrous Sulfate 325 mg order for Nair, Priya.', createdAt: daysAgo(0, -5) },
    { id: 'aud-4', actorId: 'usr-nurse', actorName: 'Hannah Lindqvist', actorRole: 'NURSE', facilityId: 'fac-westside', action: 'SYNC_CONFLICT_DETECTED', entityType: 'SYNC_CONFLICT', entityId: 'cnf-1', summary: 'Detected multi-site edit conflict on patient demographics for MRN-048291.', createdAt: daysAgo(0, -2) },
  ];

  for (const a of auditLogs) {
    await prisma.auditLog.upsert({ where: { id: a.id }, update: a, create: a });
  }

  const diagnosticOrders = [
    { id: 'ord-1', orderNumber: 'ORD-2026-3001', patientId: 'pat-mensah', orderedById: 'usr-physician', orderedByName: 'Dr. Kwame Boateng', kind: 'LAB', orderCode: 'HBA1C', orderName: 'HbA1c & Fasting Glucose Panel', priority: 'ROUTINE', status: 'ORDERED', notes: 'Fasting specimen required prior to morning meal.', resultSummary: null, facilityId: 'fac-central', createdAt: daysAgo(0, -3) },
    { id: 'ord-2', orderNumber: 'ORD-2026-3002', patientId: 'pat-kowalski', orderedById: 'usr-physician', orderedByName: 'Dr. Kwame Boateng', kind: 'LAB', orderCode: 'BMP-R', orderName: 'Comprehensive Renal Function Panel', priority: 'URGENT', status: 'COLLECTED', notes: 'Assess eGFR trend and serum potassium.', resultSummary: null, facilityId: 'fac-central', createdAt: daysAgo(1) },
    { id: 'ord-3', orderNumber: 'ORD-2026-3003', patientId: 'pat-almansoor', orderedById: 'usr-physician', orderedByName: 'Dr. Kwame Boateng', kind: 'IMAGING', orderCode: 'CXR-PA', orderName: 'Chest X-Ray (PA & Lateral)', priority: 'URGENT', status: 'RESULTED', notes: 'Follow up right lower lobe opacity.', resultSummary: 'Mild right basal airspace consolidation improving vs prior study. No pleural effusion.', facilityId: 'fac-central', createdAt: daysAgo(2) },
    { id: 'ord-4', orderNumber: 'ORD-2026-3004', patientId: 'pat-okafor', orderedById: 'usr-physician', orderedByName: 'Dr. Kwame Boateng', kind: 'LAB', orderCode: 'PT-INR', orderName: 'Coagulation PT / INR', priority: 'STAT', status: 'ORDERED', notes: 'Recheck INR given active warfarin + fluconazole review.', resultSummary: null, facilityId: 'fac-central', createdAt: daysAgo(0, -1) },
  ];

  for (const o of diagnosticOrders) {
    await prisma.diagnosticOrder.upsert({ where: { id: o.id }, update: o, create: o });
  }

  const referrals = [
    { id: 'ref-1', referralNumber: 'REF-2026-101', patientId: 'pat-okafor', specialty: 'Cardiology', referredByName: 'Dr. Kwame Boateng', referredToName: 'Dr. Samuel Mensah-Bonsu', priority: 'URGENT', status: 'PENDING', reason: 'Atrial fibrillation anticoagulation review', clinicalSummary: '68M with AFib (I48.91), INR 3.1 (H), elevated NT-proBNP 640 pg/mL. Needs rhythm & anticoagulation reassessment.', appointmentDate: null, facilityId: 'fac-central', createdAt: daysAgo(1) },
    { id: 'ref-2', referralNumber: 'REF-2026-102', patientId: 'pat-mensah', specialty: 'Endocrinology', referredByName: 'Dr. Kwame Boateng', referredToName: 'Dr. Nadia Owusu', priority: 'ROUTINE', status: 'SCHEDULED', reason: 'Refractory Type 2 diabetes glycemic optimization', clinicalSummary: '54F with HbA1c 8.4% (H) despite metformin titration. Consider GLP-1/SGLT2 optimization and nutrition referral.', appointmentDate: '2027-01-14', facilityId: 'fac-central', createdAt: daysAgo(4) },
    { id: 'ref-3', referralNumber: 'REF-2026-103', patientId: 'pat-nair', specialty: 'Pulmonology', referredByName: 'Dr. Kwame Boateng', referredToName: 'Dr. David Tetteh', priority: 'ROUTINE', status: 'COMPLETED', reason: 'Persistent asthma spirometry evaluation', clinicalSummary: '37F moderate persistent asthma (J45.40). Completed baseline spirometry; controller regimen adjusted.', appointmentDate: '2026-12-20', facilityId: 'fac-westside', createdAt: daysAgo(10) },
  ];

  for (const r of referrals) {
    await prisma.referral.upsert({ where: { id: r.id }, update: r, create: r });
  }

  const invoices = [
    { id: 'inv-1', invoiceNumber: 'INV-2026-8801', patientId: 'pat-mensah', serviceDescription: 'Chronic Disease Follow-Up (Level 4)', cptCode: '99214', icd10Code: 'E11.9', payerName: 'Apex Health Insurance', amount: 185.0, copay: 25.0, status: 'PAID', claimReference: 'CLM-94210', dueDate: '2026-12-20', paidAt: daysAgo(8), facilityId: 'fac-central', createdAt: daysAgo(14) },
    { id: 'inv-2', invoiceNumber: 'INV-2026-8802', patientId: 'pat-okafor', serviceDescription: 'Urgent Visit & ECG Interpretation', cptCode: '93000', icd10Code: 'I48.91', payerName: 'National Care Plan', amount: 260.0, copay: 35.0, status: 'INSURANCE_PENDING', claimReference: 'CLM-94881', dueDate: '2027-01-15', paidAt: null, facilityId: 'fac-central', createdAt: daysAgo(2) },
    { id: 'inv-3', invoiceNumber: 'INV-2026-8803', patientId: 'pat-nair', serviceDescription: 'Outpatient Follow-Up & Iron Panel', cptCode: '99213', icd10Code: 'J45.40', payerName: 'Self-Pay', amount: 120.0, copay: 120.0, status: 'UNPAID', claimReference: null, dueDate: '2027-01-08', paidAt: null, facilityId: 'fac-westside', createdAt: daysAgo(5) },
    { id: 'inv-4', invoiceNumber: 'INV-2026-8804', patientId: 'pat-kowalski', serviceDescription: 'Comprehensive Metabolic & Renal Lab', cptCode: '80053', icd10Code: 'N18.32', payerName: 'Harbor Mutual', amount: 145.0, copay: 20.0, status: 'OVERDUE', claimReference: 'CLM-93104', dueDate: '2026-12-10', paidAt: null, facilityId: 'fac-central', createdAt: daysAgo(24) },
    { id: 'inv-5', invoiceNumber: 'INV-2026-8805', patientId: 'pat-almansoor', serviceDescription: 'Chest X-Ray & Respiratory Evaluation', cptCode: '71046', icd10Code: 'J18.9', payerName: 'Apex Health Insurance', amount: 310.0, copay: 40.0, status: 'INSURANCE_PENDING', claimReference: 'CLM-95012', dueDate: '2027-01-18', paidAt: null, facilityId: 'fac-central', createdAt: daysAgo(1) },
  ];

  for (const inv of invoices) {
    await prisma.billingInvoice.upsert({ where: { id: inv.id }, update: inv, create: inv });
  }

  const staffProfiles = [
    { id: 'stf-1', userId: 'usr-physician', fullName: 'Dr. Kwame Boateng', title: 'Internal Medicine', role: 'PHYSICIAN', department: 'Internal Medicine', facilityId: 'fac-central', shiftHours: '08:00 – 17:00', availability: 'IN_CONSULT', activePatients: 6, capacity: 8, email: 'dr.boateng@caresync.demo', phone: '+233 30 555 0101' },
    { id: 'stf-2', userId: 'usr-pharmacist', fullName: 'Elena Vasquez', title: 'Clinical Pharmacist, PharmD', role: 'PHARMACIST', department: 'Pharmacy & Safety', facilityId: 'fac-harbor', shiftHours: '08:00 – 18:00', availability: 'AVAILABLE', activePatients: 5, capacity: 12, email: 'e.vasquez@caresync.demo', phone: '+233 31 555 0102' },
    { id: 'stf-3', userId: 'usr-nurse', fullName: 'Hannah Lindqvist', title: 'Charge Nurse, RN', role: 'NURSE', department: 'Triage & Outpatient', facilityId: 'fac-westside', shiftHours: '07:30 – 16:30', availability: 'AVAILABLE', activePatients: 8, capacity: 10, email: 'h.lindqvist@caresync.demo', phone: '+233 30 555 0103' },
    { id: 'stf-4', userId: 'usr-mva', fullName: 'Maya Osei', title: 'Medical Virtual Assistant', role: 'MEDICAL_VA', department: 'Care Coordination', facilityId: 'fac-central', shiftHours: '08:30 – 17:30', availability: 'AVAILABLE', activePatients: 11, capacity: 18, email: 'm.osei@caresync.demo', phone: '+233 30 555 0104' },
    { id: 'stf-5', userId: 'usr-admin', fullName: 'Samuel Adeyemi', title: 'Clinical Operations Admin', role: 'ADMIN', department: 'Operations & Billing', facilityId: 'fac-central', shiftHours: '09:00 – 17:00', availability: 'ON_BREAK', activePatients: 0, capacity: 10, email: 's.adeyemi@caresync.demo', phone: '+233 30 555 0105' },
  ];

  for (const s of staffProfiles) {
    await prisma.staffProfile.upsert({ where: { id: s.id }, update: s, create: s });
  }

  const messages = [
    { id: 'msg-1', patientId: 'pat-mensah', category: 'APPOINTMENT', subject: 'Confirming Friday lab draw time', body: 'Hello, can I come in at 8:00 AM instead of 9:30 AM for my fasting blood test?', senderName: 'Ama Mensah', senderType: 'PATIENT', status: 'OPEN', replyBody: null, repliedByName: null, repliedAt: null, facilityId: 'fac-central', createdAt: daysAgo(0, -2) },
    { id: 'msg-2', patientId: 'pat-okafor', category: 'REFILL', subject: 'Warfarin 5 mg refill question', body: 'I have four tablets remaining. Please confirm when my refill will be ready at Harborview.', senderName: 'Robert Okafor', senderType: 'PATIENT', status: 'OPEN', replyBody: null, repliedByName: null, repliedAt: null, facilityId: 'fac-harbor', createdAt: daysAgo(0, -4) },
    { id: 'msg-3', patientId: 'pat-nair', category: 'FOLLOW_UP', subject: 'Asthma inhaler technique check', body: 'Spacer arrived yesterday and morning wheezing has improved.', senderName: 'Priya Nair', senderType: 'PATIENT', status: 'REPLIED', replyBody: 'Glad to hear! Keep logging peak flow twice daily and we will review at your next visit.', repliedByName: 'Hannah Lindqvist', repliedAt: daysAgo(0, -6), facilityId: 'fac-westside', createdAt: daysAgo(1) },
    { id: 'msg-4', patientId: 'pat-kowalski', category: 'GENERAL', subject: 'Insurance card update', body: 'Updated my Harbor Mutual policy number prior to next nephrology follow-up.', senderName: 'Tomasz Kowalski', senderType: 'PATIENT', status: 'RESOLVED', replyBody: 'Thank you, policy details have been updated on your registration record.', repliedByName: 'Maya Osei', repliedAt: daysAgo(2), facilityId: 'fac-central', createdAt: daysAgo(3) },
    { id: 'msg-5', patientId: 'pat-chen', category: 'APPOINTMENT', subject: 'Telehealth link request', body: 'Could you resend the check-in reminder for my afternoon follow-up?', senderName: 'David Chen', senderType: 'PATIENT', status: 'OPEN', replyBody: null, repliedByName: null, repliedAt: null, facilityId: 'fac-westside', createdAt: daysAgo(0, -1) },
  ];

  for (const m of messages) {
    await prisma.patientMessage.upsert({ where: { id: m.id }, update: m, create: m });
  }

  const immunizations = [
    { id: 'imm-1', patientId: 'pat-mensah', vaccineName: 'Influenza (Seasonal 2026)', cvxCode: '150', doseLabel: '0.5 mL IM', status: 'ADMINISTERED', administeredDate: '2026-10-12', dueDate: null, lotNumber: 'FL26-884A', administeredBy: 'Hannah Lindqvist, RN', facilityId: 'fac-central' },
    { id: 'imm-2', patientId: 'pat-mensah', vaccineName: 'Pneumococcal Conjugate (PCV20)', cvxCode: '216', doseLabel: 'Single Dose', status: 'DUE', administeredDate: null, dueDate: '2027-01-30', lotNumber: null, administeredBy: null, facilityId: 'fac-central' },
    { id: 'imm-3', patientId: 'pat-okafor', vaccineName: 'Tdap Booster', cvxCode: '115', doseLabel: '0.5 mL IM', status: 'OVERDUE', administeredDate: null, dueDate: '2026-11-01', lotNumber: null, administeredBy: null, facilityId: 'fac-central' },
    { id: 'imm-4', patientId: 'pat-okafor', vaccineName: 'Influenza (Seasonal 2026)', cvxCode: '150', doseLabel: '0.5 mL IM', status: 'ADMINISTERED', administeredDate: '2026-10-20', dueDate: null, lotNumber: 'FL26-901C', administeredBy: 'Hannah Lindqvist, RN', facilityId: 'fac-central' },
    { id: 'imm-5', patientId: 'pat-nair', vaccineName: 'Hepatitis B (Dose 3 of 3)', cvxCode: '43', doseLabel: '1.0 mL IM', status: 'DUE', administeredDate: null, dueDate: '2027-02-15', lotNumber: null, administeredBy: null, facilityId: 'fac-westside' },
    { id: 'imm-6', patientId: 'pat-nair', vaccineName: 'Influenza (Seasonal 2026)', cvxCode: '150', doseLabel: '0.5 mL IM', status: 'ADMINISTERED', administeredDate: '2026-11-02', dueDate: null, lotNumber: 'FL26-922B', administeredBy: 'Hannah Lindqvist, RN', facilityId: 'fac-westside' },
  ];

  for (const imm of immunizations) {
    await prisma.immunization.upsert({ where: { id: imm.id }, update: imm, create: imm });
  }
}


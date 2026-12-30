import { findFormularyDrug, ICD10_CATALOG } from './clinical-data.js';
import type {
  AbnormalFlag,
  AllergyRecord,
  ChartBrief,
  PatientDetail,
  PatientFollowUp,
  PharmacologyReport,
  PrescriptionRecord,
  SafetyAlert,
  SoapDraftResult,
} from './schemas.js';

export function flagLabResult(value: number, refLow: number, refHigh: number): AbnormalFlag {
  if (value > refHigh) return 'H';
  if (value < refLow) return 'L';
  return 'N';
}

interface AllergyCrossRule {
  allergenKeywords: string[];
  drugKeywords: string[];
  mechanism: string;
  recommendation: string;
}

const ALLERGY_CROSS_RULES: AllergyCrossRule[] = [
  {
    allergenKeywords: ['penicillin', 'beta-lactam', 'amoxicillin', 'ampicillin'],
    drugKeywords: ['amoxicillin', 'ampicillin', 'piperacillin', 'penicillin', 'zosyn', 'augmentin'],
    mechanism: 'Shared beta-lactam ring cross-reactivity carries risk of urticaria, bronchospasm, or anaphylaxis.',
    recommendation: 'Switch to a non-beta-lactam alternative such as Azithromycin or Doxycycline.',
  },
  {
    allergenKeywords: ['sulfa', 'sulfonamide', 'bactrim'],
    drugKeywords: ['sulfamethoxazole', 'tmp-smx', 'bactrim', 'sulfasalazine', 'sulfa'],
    mechanism: 'Sulfonamide antimicrobial hypersensitivity can trigger rash, fever, or severe cutaneous reactions.',
    recommendation: 'Select a non-sulfonamide antimicrobial based on culture and indication.',
  },
  {
    allergenKeywords: ['nsaid', 'aspirin', 'ibuprofen', 'naproxen'],
    drugKeywords: ['ibuprofen', 'naproxen', 'ketorolac', 'diclofenac', 'aspirin', 'meloxicam'],
    mechanism: 'COX-1 inhibition cross-reactivity may precipitate bronchospasm, angioedema, or GI reaction.',
    recommendation: 'Use acetaminophen or non-NSAID analgesic alternatives where clinically suitable.',
  },
  {
    allergenKeywords: ['codeine', 'morphine', 'opioid'],
    drugKeywords: ['codeine', 'morphine', 'hydrocodone', 'oxycodone', 'tramadol'],
    mechanism: 'Documented opioid sensitivity increases risk of severe reaction or intolerance.',
    recommendation: 'Evaluate non-opioid multimodal analgesia or structurally distinct agent.',
  },
];

interface DdiRule {
  drugA: string[];
  drugB: string[];
  severity: 'SEVERE' | 'MODERATE';
  title: string;
  mechanism: string;
  recommendation: string;
}

const DDI_RULES: DdiRule[] = [
  {
    drugA: ['warfarin', 'coumadin'],
    drugB: ['fluconazole', 'diflucan'],
    severity: 'SEVERE',
    title: 'Major bleeding risk: Warfarin + Fluconazole',
    mechanism: 'Fluconazole potently inhibits CYP2C9/CYP3A4, sharply increasing warfarin levels and INR.',
    recommendation: 'Consider topical/alternative antifungal; if unavoidable, reduce warfarin dose empirically and recheck INR in 48–72 hours.',
  },
  {
    drugA: ['warfarin', 'coumadin'],
    drugB: ['ibuprofen', 'naproxen', 'aspirin', 'nsaid'],
    severity: 'SEVERE',
    title: 'Major GI bleeding risk: Warfarin + NSAID',
    mechanism: 'Additive antiplatelet effect and gastric mucosal injury markedly elevate hemorrhage risk.',
    recommendation: 'Avoid concurrent NSAID therapy; use acetaminophen for analgesia where appropriate.',
  },
  {
    drugA: ['warfarin', 'coumadin'],
    drugB: ['amiodarone'],
    severity: 'SEVERE',
    title: 'Elevated INR: Warfarin + Amiodarone',
    mechanism: 'Amiodarone inhibits warfarin clearance with prolonged effect persisting weeks after change.',
    recommendation: 'Reduce warfarin dose by 30–50% and monitor INR closely weekly.',
  },
  {
    drugA: ['simvastatin', 'zocor'],
    drugB: ['clarithromycin'],
    severity: 'SEVERE',
    title: 'Myopathy / rhabdomyolysis risk: Simvastatin + Clarithromycin',
    mechanism: 'Strong CYP3A4 inhibition dramatically raises simvastatin systemic exposure.',
    recommendation: 'Hold simvastatin during clarithromycin therapy or substitute Azithromycin.',
  },
  {
    drugA: ['lisinopril', 'enalapril', 'ramipril'],
    drugB: ['spironolactone', 'potassium chloride', 'kcl'],
    severity: 'MODERATE',
    title: 'Hyperkalemia risk: ACE Inhibitor + Potassium-raising agent',
    mechanism: 'Reduced aldosterone activity decreases renal potassium excretion.',
    recommendation: 'Monitor serum potassium and creatinine within 7–14 days of initiation or dose change.',
  },
  {
    drugA: ['furosemide', 'lasix'],
    drugB: ['ibuprofen', 'naproxen', 'nsaid'],
    severity: 'MODERATE',
    title: 'Reduced diuretic effect & renal risk: Loop Diuretic + NSAID',
    mechanism: 'NSAID-mediated prostaglandin inhibition blunts natriuresis and reduces renal perfusion.',
    recommendation: 'Avoid chronic co-administration; monitor BP, weight, and serum creatinine.',
  },
];

function matchesAny(haystack: string, keywords: string[]): boolean {
  const lower = haystack.toLowerCase();
  return keywords.some((kw) => lower.includes(kw));
}

export function checkPrescriptionSafety(
  drugName: string,
  activeMedications: Array<Pick<PrescriptionRecord, 'drugName' | 'genericName'>>,
  allergies: Array<Pick<AllergyRecord, 'substance' | 'substanceClass' | 'severity'>>,
  excludeDrugId?: string,
  activeWithIds?: Array<Pick<PrescriptionRecord, 'id' | 'drugName' | 'genericName'>>,
): SafetyAlert[] {
  const alerts: SafetyAlert[] = [];
  const seen = new Set<string>();
  const target = drugName.trim().toLowerCase();
  const formulary = findFormularyDrug(drugName);
  const targetCombined = `${target} ${formulary?.genericName ?? ''} ${formulary?.drugClass ?? ''}`.toLowerCase();

  for (const allergy of allergies) {
    const allergenCombined = `${allergy.substance} ${allergy.substanceClass}`.toLowerCase();
    const directMatch =
      targetCombined.includes(allergy.substance.toLowerCase()) ||
      allergenCombined.includes(target);

    if (directMatch) {
      const key = `allergy-direct-${allergy.substance.toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        alerts.push({
          id: key,
          severity: allergy.severity === 'MILD' ? 'MODERATE' : 'SEVERE',
          category: 'ALLERGY',
          title: `Documented allergy conflict: ${allergy.substance}`,
          interactingAgent: `${allergy.substance} (${allergy.severity})`,
          mechanism: `Direct match with documented patient allergy.`,
          recommendation: 'Do not dispense without prescriber reassessment and documented clinical justification.',
        });
      }
      continue;
    }

    for (const rule of ALLERGY_CROSS_RULES) {
      if (matchesAny(allergenCombined, rule.allergenKeywords) && matchesAny(targetCombined, rule.drugKeywords)) {
        const key = `allergy-cross-${rule.allergenKeywords[0]}-${target}`;
        if (!seen.has(key)) {
          seen.add(key);
          alerts.push({
            id: key,
            severity: allergy.severity === 'MILD' ? 'MODERATE' : 'SEVERE',
            category: 'ALLERGY',
            title: `Cross-reactivity alert: ${allergy.substance} allergy`,
            interactingAgent: `${allergy.substance} (${allergy.severity})`,
            mechanism: rule.mechanism,
            recommendation: rule.recommendation,
          });
        }
      }
    }
  }

  const medsToCheck = activeWithIds
    ? activeWithIds.filter((m) => m.id !== excludeDrugId)
    : activeMedications;

  for (const med of medsToCheck) {
    const medCombined = `${med.drugName} ${med.genericName}`.toLowerCase();
    for (const rule of DDI_RULES) {
      const hitAB = matchesAny(targetCombined, rule.drugA) && matchesAny(medCombined, rule.drugB);
      const hitBA = matchesAny(targetCombined, rule.drugB) && matchesAny(medCombined, rule.drugA);
      if (hitAB || hitBA) {
        const key = `ddi-${rule.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
        if (!seen.has(key)) {
          seen.add(key);
          alerts.push({
            id: key,
            severity: rule.severity,
            category: 'DRUG_INTERACTION',
            title: rule.title,
            interactingAgent: med.drugName,
            mechanism: rule.mechanism,
            recommendation: rule.recommendation,
          });
        }
      }
    }
  }

  return alerts;
}

export function buildChartBrief(patient: PatientDetail): ChartBrief {
  const latestVitals = patient.vitals[0];
  const abnormalLabs = patient.labs.filter((l) => l.flag !== 'N');
  const activeMeds = patient.prescriptions.filter((p) => p.status !== 'HELD');
  const watchItems: string[] = [];

  if (patient.severeAllergies.length > 0) {
    watchItems.push(`Severe documented allergy: ${patient.severeAllergies.join(', ')}. Verify cross-reactivity before prescribing.`);
  }
  if (latestVitals && latestVitals.systolicBp >= 140) {
    watchItems.push(`Elevated blood pressure (${latestVitals.systolicBp}/${latestVitals.diastolicBp} mmHg) on latest recording.`);
  }
  for (const lab of abnormalLabs.slice(0, 3)) {
    watchItems.push(`${lab.testName} flagged ${lab.flag} (${lab.value} ${lab.unit}, ref ${lab.refLow}–${lab.refHigh}).`);
  }
  const flaggedRx = activeMeds.filter((r) => r.status === 'FLAGGED_INTERACTION');
  if (flaggedRx.length > 0) {
    watchItems.push(`${flaggedRx.length} prescription(s) currently held for safety review in Pharmacy Queue.`);
  }
  if (watchItems.length === 0) {
    watchItems.push('No acute flags identified on current chart snapshot.');
  }

  return {
    patientId: patient.id,
    generatedAt: new Date().toISOString(),
    headline: `${patient.lastName}, ${patient.firstName} (${patient.age}${patient.sex}) · ${patient.primaryDiagnosis}`,
    activeProblems: patient.problems.filter((p) => p.status === 'ACTIVE').map((p) => `${p.code} — ${p.label}`),
    abnormalHighlights:
      abnormalLabs.length > 0
        ? abnormalLabs.map((l) => `${l.testName}: ${l.value} ${l.unit} [${l.flag}] (ref ${l.refLow}–${l.refHigh})`)
        : ['All recent laboratory results within reference intervals.'],
    medicationSummary:
      activeMeds.length > 0
        ? activeMeds.map((m) => `${m.substitutedDrug ?? m.drugName} ${m.dosage} ${m.route} ${m.frequency}`)
        : ['No active prescriptions documented.'],
    watchItems,
  };
}

export function draftSoapEncounter(
  patient: PatientDetail,
  visitNotes: string,
  focus?: string,
): SoapDraftResult {
  const latestVitals = patient.vitals[0];
  const abnormalLabs = patient.labs.filter((l) => l.flag !== 'N').slice(0, 4);
  const cleanedNotes = visitNotes.trim();
  const focusLower = `${focus ?? ''} ${cleanedNotes}`.toLowerCase();

  const matchedCodes = ICD10_CATALOG.filter((entry) => {
    const labelWords = entry.label.toLowerCase().split(/\W+/).filter((w) => w.length > 4);
    return labelWords.some((word) => focusLower.includes(word));
  })
    .slice(0, 3)
    .map((e) => e.code);

  const fallbackCodes = patient.problems.filter((p) => p.status === 'ACTIVE').slice(0, 2).map((p) => p.code);
  const suggestedIcd10Codes = matchedCodes.length > 0 ? matchedCodes : fallbackCodes.length > 0 ? fallbackCodes : ['R51.9'];

  const vitalsLine = latestVitals
    ? `BP ${latestVitals.systolicBp}/${latestVitals.diastolicBp} mmHg, HR ${latestVitals.heartRate} bpm, RR ${latestVitals.respiratoryRate}/min, Temp ${latestVitals.temperatureC} °C, SpO2 ${latestVitals.spo2}%, Wt ${latestVitals.weightKg} kg.`
    : 'No vitals recorded for today; obtain prior to sign-off.';

  const labLine =
    abnormalLabs.length > 0
      ? `Notable labs: ${abnormalLabs.map((l) => `${l.testName} ${l.value} ${l.unit} (${l.flag})`).join('; ')}.`
      : 'Recent labs unremarkable.';

  const chiefComplaint = focus?.trim()
    ? focus.trim()
    : cleanedNotes.split(/[.!?\n]/)[0]?.slice(0, 90) || `Follow-up for ${patient.primaryDiagnosis}`;

  return {
    chiefComplaint,
    subjective: `Patient ${patient.firstName} ${patient.lastName} (${patient.age}${patient.sex}) presents regarding ${chiefComplaint.toLowerCase()}. Clinician notes: ${cleanedNotes}. Known allergies reviewed: ${patient.allergies.map((a) => `${a.substance} (${a.severity})`).join(', ') || 'NKDA'}.`,
    objective: `${vitalsLine} ${labLine} Active outpatient regimen verified (${patient.prescriptions.length} orders on file).`,
    assessment: `${patient.primaryDiagnosis}. Clinical context suggests ongoing review against current trend data and documented visit findings. Differential and severity require clinician confirmation.`,
    plan: `1. Continue and reconcile active medications; verify allergy and interaction clearance before any new order.\n2. Address today's presentation (${chiefComplaint.toLowerCase()}) and adjust therapy as clinically indicated.\n3. Schedule follow-up laboratory monitoring and return precautions.`,
    suggestedIcd10Codes,
    disclaimer: 'Generated draft only. A licensed clinician must review, edit, and explicitly sign before charting.',
  };
}

export function buildPharmacologyReview(patient: PatientDetail): PharmacologyReport {
  const activeMeds = patient.prescriptions.filter((p) => p.status !== 'HELD');
  const combinedAlerts: SafetyAlert[] = [];
  const seenAlerts = new Set<string>();

  for (const rx of activeMeds) {
    const found = checkPrescriptionSafety(rx.drugName, activeMeds, patient.allergies, rx.id, activeMeds);
    for (const alert of found) {
      if (!seenAlerts.has(alert.id)) {
        seenAlerts.add(alert.id);
        combinedAlerts.push(alert);
      }
    }
  }

  const substitutionOpportunities = activeMeds
    .filter((rx) => !rx.substitutedDrug)
    .map((rx) => {
      const f = findFormularyDrug(rx.drugName);
      if (f?.genericAlternative && f.estimatedSavingsPct > 0) {
        return {
          prescriptionId: rx.id,
          currentDrug: rx.drugName,
          genericAlternative: f.genericAlternative,
          estimatedSavingsPct: f.estimatedSavingsPct,
        };
      }
      return null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const summary =
    combinedAlerts.length > 0
      ? `Detected ${combinedAlerts.length} active safety finding(s) across ${activeMeds.length} medication orders.`
      : `No allergy or drug–drug interactions detected across ${activeMeds.length} medication orders.`;

  return {
    patientId: patient.id,
    checkedAt: new Date().toISOString(),
    activeCount: activeMeds.length,
    alerts: combinedAlerts,
    substitutionOpportunities,
    summary,
  };
}

export function buildPatientFollowUp(patient: PatientDetail): PatientFollowUp {
  const activeMeds = patient.prescriptions.filter((p) => p.status !== 'HELD');
  return {
    patientId: patient.id,
    generatedAt: new Date().toISOString(),
    greeting: `Care summary prepared for ${patient.firstName} ${patient.lastName}`,
    preVisitChecklist: [
      'Bring all current pill bottles, inhalers, and over-the-counter supplements.',
      'Bring any home blood pressure or blood glucose readings from the past 14 days.',
      'Confirm any new side effects, missed doses, or allergic reactions since last visit.',
    ],
    medicationSchedule: activeMeds.map((m) => {
      const f = findFormularyDrug(m.drugName);
      return {
        drugName: m.substitutedDrug ?? m.drugName,
        scheduleText: `${m.dosage} · ${m.route} · ${m.frequency}`,
        note: f?.counsellingPoints[0] ?? 'Take as directed by your clinician and pharmacist.',
      };
    }),
    warningSigns: [
      'Seek immediate medical care for chest pain, severe shortness of breath, or facial/throat swelling.',
      'Contact your clinic or pharmacy for unusual bleeding, severe dizziness, or persistent rash.',
    ],
  };
}


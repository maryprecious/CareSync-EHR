# CareSync EHR

CareSync is a full-stack Electronic Health Record (EHR) platform covering structured patient charts, hospital-to-pharmacy verification, lab and imaging orders, specialist referrals, billing and claims, staff scheduling, patient messaging, immunizations, and offline-first multi-site synchronization.

> **Synthetic Dataset Notice:** All patients, MRNs, facilities, orders, invoices, and staff accounts in this repository are fictional synthetic records created for demonstration and software testing only.

## Modules & Capabilities

1. **Patient Chart & Consultation Workspace**
   - Multi-patient tabs, `Ctrl+K` command palette, compact/comfortable density toggle, and light / neutral graphite dark themes.
   - Pinned patient header with always-visible severe allergies, demographics, blood type, and monospace MRN.
   - Tabbed overview, chronological timeline feed, longitudinal vitals trend charts, lab results with automatic `H`/`L` flagging and visual range bars, ICD-10 coded SOAP notes, medications, allergies, and **Immunizations & Preventive Screening**.
   - 3-column live Consultation screen with session timer, symptom tracker, SOAP editor, diagnosis search, prescription summary, and treatment plan checklist.

2. **Hospital ↔ Pharmacy Workflow**
   - Structured e-prescribing drawer with real-time allergy cross-reactivity and drug–drug interaction checks (for example, Penicillin → Amoxicillin and Warfarin + Fluconazole).
   - Severe alerts require a documented clinical override rationale before signing and routing to the Pharmacy Queue over Server-Sent Events (SSE).
   - Pharmacist verification workspace supporting generic substitution, order holds, dispensing sign-off, and printable patient counselling sheets.

3. **Lab & Imaging Orders (CPOE) + Referrals**
   - Physicians place diagnostic lab and imaging orders (`ORDERED → COLLECTED → RESULTED`); Nurses collect specimens and post results.
   - Specialist referrals track status from `PENDING` to `SCHEDULED` to `COMPLETED`, with clinical summary text redacted for non-licensed care-coordination roles.

4. **Appointments, Billing & Operations**
   - Multi-clinician day schedule with capacity bars, weekly strip, click-to-book modal, mini calendar, and clinician availability heatmap.
   - **Billing & Claims** workspace for CPT/ICD-10 coded invoices, payer claims, copays, payment status updates, and CSV export.
   - **Staff & Shifts** directory with facility filters, workload indicators, and administrator shift/availability controls.
   - **Patient Inbox** for appointment, refill, follow-up, and general message threads.

5. **Role-Based Access Control & Audit Log**
   - Five distinct roles enforced on both the API and UI: Physician, Pharmacist, Nurse, Medical VA, and Operations Admin.
   - Minimum-necessary chart redaction (for example, SOAP notes redacted for Pharmacists; clinical arrays redacted for Administrators and Medical VAs; referral clinical summaries redacted for Medical VAs).
   - Role-filterable activity Audit Log restricted to Operations Admin.

6. **Offline-First Multi-Site Sync**
   - Local browser IndexedDB offline queue (via Dexie.js) so vitals and allergy updates survive connectivity drops and sync idempotently on reconnect.
   - Built-in **Simulate Offline** and **Simulate Conflict** controls plus side-by-side field-level conflict resolution (`Keep Local` vs. `Server Value`).

7. **Docked Clinical Assistant Drawer (`Alt+A`)**
   - Role-scoped right-hand panel supporting Chart Brief, SOAP Note Drafting (Physicians only, requiring explicit clinician review attestation before signing), Pharmacology interaction checks, and Pre-Visit / Medication Follow-Up guides (available to Medical VAs).

## Architecture & Stack

- **Shared Package (`packages/shared`):** Zod validation schemas, ICD-10 & formulary catalogs, role capability matrix, clinical safety checks, and summary helpers.
- **API (`apps/api`):** Node.js, TypeScript, Express, Prisma ORM (SQLite for local dev, PostgreSQL 16 schema included for Docker/CI/production), role guards, rate limiting, audit logging, SSE live updates, and OpenAPI docs at `/docs`.
- **Web (`apps/web`):** React, Vite, TypeScript, Tailwind CSS, TanStack Query, React Hook Form, Dexie.js, Recharts, and `Inter` / `IBM Plex Mono`.

## Quick Start (Local Dev)

```bash
npm install
npm run db:setup
npm run dev
```

- **Web workspace:** http://localhost:5173
- **API health check:** http://localhost:4000/api/health
- **OpenAPI Docs:** http://localhost:4000/docs

### Synthetic Demo Accounts

Password for all demo accounts: `CareSync2026!`

| Name | Role | Email | Facility |
| :--- | :--- | :--- | :--- |
| Dr. Kwame Boateng | Physician | `dr.boateng@caresync.demo` | Central General Hospital |
| Elena Vasquez, PharmD | Pharmacist | `e.vasquez@caresync.demo` | Harborview District Pharmacy |
| Hannah Lindqvist, RN | Nurse | `h.lindqvist@caresync.demo` | Westside Community Clinic |
| Maya Osei | Medical VA | `m.osei@caresync.demo` | Central General Hospital |
| Samuel Adeyemi | Operations Admin | `s.adeyemi@caresync.demo` | Central General Hospital |

## Testing & Verification

```bash
npm run typecheck
npm test
npm run build
npm run build:demo
```

See [qa/TEST_PLAN.md](qa/TEST_PLAN.md), [qa/CLINICAL_WORKFLOWS_QA.md](qa/CLINICAL_WORKFLOWS_QA.md), and [qa/SECURITY_AND_AUDIT.md](qa/SECURITY_AND_AUDIT.md) for QA documentation.

## Docker Compose (PostgreSQL 16)

```bash
docker compose up --build
```

- Web UI: http://localhost:8080
- API: http://localhost:4000

## Static Interactive Demo Build

```bash
npm run build:demo
```

Outputs a self-contained browser demo under `apps/web/dist-demo` powered by the local IndexedDB engine so reviewers can explore workflows on GitHub Pages without a backend server.

## License

Apache License 2.0 — see [LICENSE](LICENSE).

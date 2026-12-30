# Clinical Workflows QA Checklist

## Scenario A — 4-Zone Patient Chart & Pinned Safety Banner
- **Precondition:** Signed in as Physician (`dr.boateng@caresync.demo`).
- **Checks:**
  1. Patient banner stays pinned across Summary, Vitals & Labs, SOAP Encounters, Medications, and Allergies.
  2. Severe allergies (`Penicillin · Severe`) remain visibly highlighted alongside monospace MRN (`MRN-048291`).
  3. Switching tabs between `Mensah, A.` and `Okafor, R.` updates vitals, labs, allergies, and assistant context immediately.
  4. `Ctrl+K` opens the command palette and filters patients by name or MRN.

## Scenario B — E-Prescribing Safety Checks → Pharmacy Queue
- **Precondition:** Open `Mensah, Ama` (Penicillin allergy) or `Okafor, Robert` (active Warfarin).
- **Checks:**
  1. Selecting `Amoxicillin` for Ama Mensah triggers a **Severe Cross-Reactivity Alert** and disables signing until an override rationale (≥ 8 chars) is documented.
  2. Selecting `Fluconazole` for Robert Okafor triggers **Major bleeding risk: Warfarin + Fluconazole** (`422` enforced server-side without rationale).
  3. Submitting a valid prescription immediately appears in the **Pharmacy Queue** via Server-Sent Events without a manual page refresh.
  4. Signing in as Pharmacist (`e.vasquez@caresync.demo`) enables **Substitute & Verify** (e.g., `Glucophage XR` → `Metformin HCl ER 1000 mg`), **Dispense & Confirm Counselling**, and printable **Counselling Sheet**.

## Scenario C — Offline-First Queue & Multi-Site Conflict Resolution
- **Checks:**
  1. Enabling **Simulate Offline** and recording vitals stores the mutation in IndexedDB and increments the quiet static sync counter in the top bar.
  2. Disabling Offline Mode and clicking **Sync Now** flushes the batch idempotently (replays return `DUPLICATE`).
  3. Selecting an open conflict on **Sync & Conflicts** displays `Local Change` vs. `Server Value` side-by-side, allows per-field selection, and bumps the record version on merge.

## Scenario D — Embedded Clinical Assistant (Explicit Sign-Off)
- **Checks:**
  1. Toggle **Clinical Assistant** from the pinned patient banner (`Alt+A`) — opens as a docked right-hand panel, never a floating bubble.
  2. Generating a SOAP draft in the `SOAP` tab opens the main SOAP Editor prefilled with a mandatory attestation checkbox before signing is permitted.


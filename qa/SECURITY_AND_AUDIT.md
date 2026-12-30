# Security & Audit Controls

This document summarizes the engineering controls implemented for the CareSync EHR synthetic demonstration platform.

- **Authentication & Password Storage:** Passwords are salted and hashed with `bcryptjs` (cost factor 10). Sessions issue signed short-lived tokens verified on every protected REST and SSE route.
- **Role-Based Access Control (RBAC):** Server-side middleware enforces role permissions (`PHYSICIAN`, `PHARMACIST`, `NURSE`, `ADMIN`) independently of UI visibility:
  - Prescribing requires `PHYSICIAN` or `ADMIN`.
  - Pharmacy verification, generic substitution, holding, and dispensing require `PHARMACIST` or `ADMIN`.
  - Vitals and encounter documentation allow `PHYSICIAN`, `NURSE`, or `ADMIN`.
- **Rate Limiting & Transport Headers:** Express routes apply `helmet` security headers and `express-rate-limit` throttling (bypassed in automated test runs).
- **Input Validation:** Shared Zod schemas validate every API request and offline sync batch payload on both client and server.
- **Clinical Audit Trail:** Sign-ins, vitals, labs, allergies, signed encounters, prescription safety overrides, pharmacy verification/dispensing actions, and sync conflict resolutions append records to `AuditLog`.
- **Synthetic Data Notice:** All patient charts, MRNs, facilities, and clinician accounts are entirely fictional synthetic records generated for demonstration only.


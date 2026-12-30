# CareSync EHR — QA Test Plan

## 1. Scope
This test plan covers the core clinical, pharmacological, offline synchronization, and access-control workflows of CareSync EHR across the shared package (`@caresync/shared`), REST API (`@caresync/api`), and web client (`@caresync/web`).

## 2. Test Layers
| Layer | Tooling | Coverage Focus |
| :--- | :--- | :--- |
| API & Sync Engine | Vitest + Supertest | Auth/RBAC, patient chart serialization, lab `H`/`L`/`N` flagging, SOAP signing attestation, allergy & DDI safety checks, pharmacy verification/dispensing, idempotent sync push, field-level conflict merge |
| Frontend Clinical UI | Vitest + React Testing Library + `fake-indexeddb` | Pinned patient banner, `Ctrl+K` command palette, live e-Rx safety warning & override guard, IndexedDB offline mutation queue, side-by-side conflict resolver |
| Static Type Safety | TypeScript `tsc --noEmit` | Strict contract alignment via shared Zod schemas across API and Web |
| Build & Demo Parity | Vite + `tsc` | Full-stack production build + standalone static demo build (`dist-demo`) |

## 3. Running Tests
```bash
npm run db:setup
npm run typecheck
npm test
```

## 4. Exit Criteria
- All automated API and UI tests pass with zero failures.
- Zero TypeScript errors across `@caresync/shared`, `@caresync/api`, and `@caresync/web`.
- Live visual review confirms crisp rendering in both Light Mode and Graphite Dark Mode across Patient Chart, E-Prescribe, Pharmacy Queue, Sync Monitor, and Clinical Assistant drawer.


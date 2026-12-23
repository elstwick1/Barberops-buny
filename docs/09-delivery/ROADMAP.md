# Delivery Roadmap

Phases are dependency-based; dates are not promised until capacity and account setup are confirmed.

## Phase 0 — Foundation & validation
- [x] Create repository and documentation baseline.
- [ ] Confirm official shop spelling (Bini/Buni/Buny).
- [ ] Confirm account emails privately and map invitations.
- [ ] Resolve shop coordinates and approve geofence radius.
- [ ] Confirm capster device model: personal phones or shared shop device.
- [ ] Confirm opening hours, shift rules, weekly period, transaction-entry policy.

Exit: decisions recorded; no personal emails or secrets committed.

## Phase 1 — Secure application skeleton
- [ ] PWA shell and responsive navigation.
- [ ] Clerk Google login.
- [ ] D1 user/membership/role mapping.
- [ ] Worker session verification and server-side authorization.
- [ ] Founder/Owner/Capster permission tests.
- [ ] Environment separation and secret setup.

Exit: invited users sign in; privilege escalation and cross-user reads blocked.

## Phase 2 — Attendance MVP
- [ ] Check-in/out state machine.
- [ ] Camera selfie capture.
- [ ] GPS capture with accuracy metadata.
- [ ] Private R2 evidence storage.
- [ ] Owner needs-review queue and correction audit.
- [ ] Retention/privacy notice.

Exit: attendance completes and can be reviewed on real phones.

## Phase 3 — Service ledger & split
- [ ] Rate defaults Rp13.000 / Rp7.500 / Rp5.500.
- [ ] Service create and idempotency.
- [ ] Capster history and commission view.
- [ ] Owner daily and weekly reports.
- [ ] Void/reversal and audit flow.

Exit: ledger reconciles and duplicate submissions are prevented.

## Phase 4 — Shop pilot
- [ ] Onboard Owner, Founder, Iqbal, Sofian.
- [ ] Keep parallel manual record for a short pilot.
- [ ] Compare attendance, haircut counts, and cash totals.
- [ ] Fix usability and operational gaps.
- [ ] Owner accepts process before replacing manual records.

Exit: real-world acceptance and reconciliation signed off.

## Phase 5 — Optional enhancements
QR check-in, offline queue, customer booking, inventory, expenses, multi-branch, notifications, advanced fraud detection — only after MVP proves value.

## Release principles
No paid provider without explicit approval. No production migration without backup and explicit approval. Manual deploy is acceptable; CI/CD is not required. Every phase needs acceptance evidence.

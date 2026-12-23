# QA & Test Plan

## Test layers
Unit: split calculation, time windows, geofence distance, validation.
API integration: auth, role scopes, idempotency, D1 writes, R2 access.
UI: mobile layout, permission states, active-account clarity.
Security: IDOR, privilege escalation, token expiry, upload validation.
Pilot: real devices and daily shop operations.

## Business tests
1. One haircut: gross Rp13.000, capster Rp7.500, shop Rp5.500.
2. Ten haircuts: gross Rp130.000, capster Rp75.000, shop Rp55.000.
3. Multiple capsters: totals aggregate by capster and shop.
4. Rate change does not mutate historical transaction snapshots.
5. Voided service is excluded from net totals but retained in audit.
6. Daily/weekly boundaries use Asia/Jakarta.

## Authorization tests
- Capster A cannot read Capster B attendance, services, or commission.
- Owner cannot access an unrelated shop.
- Owner cannot grant Founder.
- Founder grants are audited.
- Uninvited Google account cannot access operational data.
- Expired/revoked session is rejected.

## Attendance tests
Camera+GPS success; camera denied; GPS denied; low accuracy/outside geofence; R2 upload failure; D1 failure; duplicate check-in; checkout without active shift; unauthorized evidence access.

## Reliability & usability
Slow connection/retry; double tap; session expiry during form; 360px screen; Android Chrome camera permission and secure context; clear accepted/needs-review/failed feedback.

## Release gate
No production release until critical authorization tests pass, financial reconciliation passes, photo access is private, backup/recovery is understood, and Owner approves pilot.

# UI/UX Specification

## Principles
Mobile-first, one-handed use, large touch targets, readable in daylight, Indonesian language, minimal steps, explicit permission and network feedback. Role-specific navigation is convenience only; backend permissions are mandatory.

## Navigation
### Capster
Beranda · Absensi · Catat layanan (if enabled) · Komisi saya · Profil

### Owner
Dashboard · Kehadiran · Transaksi · Capster · Laporan · Pengaturan toko

### Founder
System overview · Shops · Users & roles · Provider/config status · Audit & security · Global settings

## Key screens
1. Sign in — BarberOps wordmark, Continue with Google, no public role picker.
2. Access pending — explain account not invited/approved and show signed-in email.
3. Capster home — attendance state, check-in/out action, haircut count, commission.
4. Check-in — permission explainer, camera preview, capture selfie, GPS/accuracy, confirm.
5. Attendance result — accepted / needs review / failed, reason and next step.
6. Service entry — authorized capster, quantity, calculated split, confirm, idempotency.
7. Owner dashboard — present today, haircut count, gross allocation, needs-review queue.
8. Attendance review — private evidence preview, GPS accuracy/distance, reason field, decision.
9. Reports — daily/weekly filters, per-capster breakdown, shop share.
10. Founder console — role grants, provider config status, audit trail.

## Interaction states
Loading, empty, success, warning, error, offline, permission denied, expired session, needs review. Do not show success until server confirms persistence. Retry reuses idempotency key. Display active email and role prominently to avoid wrong-account use (Founder Gmail A vs Capster Gmail B). Confirm void, role grant, deactivation, and rate changes.

## Visual direction
Clean, professional, warm, confident; restrained charcoal/cream palette with one accent. Avoid decorative dashboards. Use clear contrast, visible focus, labels for icons, and 44px touch targets where practical.

## Responsive
Design for 360px mobile width first. Tablet/desktop may use tables; mobile uses cards.

## UX acceptance
Capster reaches check-in from home in one obvious action. Active Google email is visible. Permission denial has recovery guidance. Owner can identify needs-review records quickly. Money and report periods are explicit.

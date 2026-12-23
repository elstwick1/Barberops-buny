# Architecture Decision Records

## ADR-001 — Mobile-first PWA
Status: Proposed. Use responsive installable web app instead of native Android app for MVP. Reduces distribution/maintenance overhead. Camera and GPS require HTTPS, browser support, and permission.

## ADR-002 — Clerk for Google authentication
Status: Proposed. Keep Clerk with Google OAuth. Backend still owns application authorization and shop scoping.

## ADR-003 — D1 as authoritative role store
Status: Proposed. D1 user-role-shop mapping is authoritative; Clerk metadata is UI hint only. Worker resolves permissions server-side.

## ADR-004 — Native device APIs for location and camera
Status: Proposed. Browser Geolocation and MediaDevices for GPS/selfie; no paid geolocation vendor. Permission denial, accuracy, and spoofing must be handled.

## ADR-005 — Private R2 for evidence
Status: Proposed. Private R2 bucket; authorized retrieval and retention controls required.

## ADR-006 — No biometric recognition in MVP
Status: Proposed. Selfie is manual-review evidence, not face matching/liveness. Owner review handles exceptions.

## ADR-007 — Immutable financial snapshots
Status: Proposed. Snapshot unit price and shares in each transaction; correct by reversal/void with audit. Historical totals must not change after rate updates.

## ADR-008 — Provider approval gate
Status: Proposed. Optional/paid providers are not integrated without documented need and explicit approval. Rp0-first prevents accidental recurring costs.

# System Architecture

Status: Proposed. Pattern: mobile-first PWA + serverless API. Cost posture: Rp0-first.

## High-level topology
~~~mermaid
flowchart TD
  U[Capster / Owner / Founder phones] --> PWA[BarberOps PWA]
  PWA --> CL[Clerk Google OAuth / session]
  PWA -->|HTTPS + session token| W[Cloudflare Worker API]
  W --> AUTH[Verify Clerk token + D1 authorization]
  AUTH --> D1[(Cloudflare D1)]
  W --> R2[(Private Cloudflare R2)]
  PWA --> GPS[Browser Geolocation]
  PWA --> CAM[Camera / MediaDevices]
  PWA --> QR[Optional local QR library]
~~~

## Components
- **PWA**: responsive interface; no trusted business rules in client.
- **Clerk**: Google sign-in and session issuance. Application backend enforces invite/approval.
- **Cloudflare Worker**: validates Clerk session JWT, authorization, inputs, and business rules.
- **D1**: authoritative users, shop membership, roles, shifts, attendance, services, rates, audit.
- **R2**: private selfie evidence. No public bucket/object URL.
- **Browser APIs**: Geolocation, MediaDevices/getUserMedia, Web Crypto.
- **QR**: optional; not a substitute for authenticated identity and server checks.

## Check-in data flow
1. User signs in via Clerk.
2. PWA starts check-in request.
3. Browser requests camera and location permissions.
4. PWA captures selfie and geolocation.
5. Image uploads through an authorized short-lived path or Worker.
6. Worker verifies session, role, shop, payload limits, timestamp, idempotency.
7. Worker stores private R2 object and D1 metadata.
8. Owner review UI reads status through authorized API.

## Service transaction flow
Authorized user creates service with capster and idempotency key. Worker loads active rate from D1, snapshots price/share values, inserts transaction and audit event. Corrections use void/reversal, not silent overwrites.

## Location / geofence
Shop reference: https://maps.app.goo.gl/JPRiN5kXs9KsNTLB6
Coordinates are **not verified** from the short URL. Geofence requires confirmed latitude/longitude and approved radius. Distance can be calculated in code; no Google Maps API key is required. GPS can be spoofed and is not proof of identity.

## Environment separation
Development and production use separate Worker bindings, D1 databases, R2 buckets, and Clerk keys/instances where feasible. No production migration without backup and explicit approval. Manual deployment is acceptable initially; CI/CD is not required.

## Failure handling
Clerk unavailable → authenticated actions stop safely. R2 upload fails → attendance incomplete/needs-review. D1 write fails → retryable error with idempotency semantics. Store UTC server timestamps; display Asia/Jakarta.

# Security & Privacy Baseline

## Identity
- Clerk Google OAuth authenticates; app maps Clerk user ID to D1 user.
- Founder Gmail A; founder-as-Capster Gmail B; Owner and capsters use their own accounts.
- Invite/approval only; no self-service role escalation.
- Enable MFA/passkeys for Founder and Owner where available.
- Worker verifies Clerk JWT/session server-side: signature, issuer, expiry, and audience/authorized-party claims as applicable.
- D1 is authoritative for effective role and shop scope.

## Authorization
Deny by default. Check permissions on every API request and object read/write. Capster sees own records; Owner is shop-scoped; Founder is global and audited. Owner cannot grant Founder. Privileged actions require reason and audit event.

## Attendance evidence
Explain purpose before camera/location request. Capture selfie from live camera; do not call it face recognition. Record GPS accuracy and validation result; do not claim anti-spoof guarantee. Private R2 bucket, random object keys, short-lived authorized retrieval. No public image URLs, face matching, or biometric templates. Define retention and deletion before launch. Restrict evidence visibility and log access.

## Data protection
Collect only data needed for attendance, commission, and audit. Avoid passwords, Google credentials, unnecessary device identifiers, or continuous location. Restrict production database access. HTTPS; validate and size-limit uploads; validate MIME and file signatures. Keep secrets outside source control. Separate dev/prod. Back up before production migrations/bulk corrections.

## Audit and recovery
Audit role grants, attendance review, transaction voids, rate changes, membership changes, and security settings. Avoid hard deletes. Provide session revocation for lost devices. Monitor repeated check-ins, duplicate transactions, and role changes.

## Privacy notice checklist
Communicate data collected (selfie, GPS, timestamp, account), purpose, who can view it, retention, correction/deletion route, behavior if permission denied, and infrastructure processors (Clerk/Cloudflare).

## Threats to test
Capster changes user ID to view another capster; Owner accesses another shop; user edits client metadata; replayed requests; oversized/non-image upload; unauthorized R2 access; expired/revoked session; Owner attempts Founder grant; concurrent duplicate service requests.

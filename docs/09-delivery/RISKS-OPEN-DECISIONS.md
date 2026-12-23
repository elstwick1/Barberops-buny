# Risks & Open Decisions

## Risks
| Risk | Impact | Mitigation |
|---|---|---|
| Wrong shop spelling | Brand inconsistency | Confirm Bini/Buni/Buny |
| Unverified GPS coordinates | Incorrect geofence | Resolve Maps pin and verify onsite |
| GPS spoofing | False attendance confidence | GPS is a signal; Owner review |
| Shared device | Device GPS does not prove which staff is present | Individual login; assess personal phones |
| Photo privacy exposure | Sensitive data leak | Private R2, least privilege, short-lived access, retention |
| Duplicate service submissions | Incorrect pay/revenue | Idempotency and DB constraints |
| Role escalation | Unauthorized access | D1 roles, server checks, audit |
| Internet outage | Incomplete records | Explicit retry/needs-review; offline queue deferred |
| Provider pricing changes | Unexpected costs | Rp0-first and approval gate |
| Overengineering | Delayed useful system | Ship attendance + ledger before optional integrations |

## Decisions needed
1. Official name: Bini Barber Shop, Buni Barber Shop, or Buny Barber Shop?
2. Confirm shop coordinates and geofence radius. A 100m radius may be tested but is not approved.
3. Capsters use personal phones or shared shop phone?
4. Who creates haircut records: capster, Owner, or both?
5. Opening hours, shift expectations, late tolerance, check-out rules?
6. Weekly report Monday–Sunday acceptable?
7. Selfie evidence retention duration?
8. Is QR check-in needed, or is account + selfie + GPS enough?

## Current assumptions
Timezone Asia/Jakarta; one shop for MVP; default rate split as documented; cash/manual payment; Iqbal and Sofian initial capsters; separate Founder and Capster founder accounts; no biometric recognition; no paid API without approval.

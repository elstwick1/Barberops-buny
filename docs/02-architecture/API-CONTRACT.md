# API Contract — Initial Draft

Base path: /api/v1. All endpoints use HTTPS and require a valid Clerk session unless explicitly public (no public operational endpoints). Routes are proposed, not yet implemented.

## Conventions
- JSON request/response.
- Server derives actor identity from verified token; never trust client-supplied actor ID.
- Scope every resource by shop and permission.
- Use Idempotency-Key for retriable creates.
- Error format: { error: { code, message, requestId } }.
- Never return private R2 object keys or long-lived public photo URLs.

## Identity
| Method | Route | Purpose | Access |
|---|---|---|---|
| GET | /me | Current profile and roles | Authenticated |
| GET | /me/permissions | UI capability hints | Authenticated |

## Attendance
| Method | Route | Purpose | Access |
|---|---|---|---|
| POST | /attendance/check-in | Start attendance with evidence metadata | Capster |
| POST | /attendance/check-out | End active attendance | Own Capster / Owner |
| GET | /attendance/mine | Own attendance history | Capster |
| GET | /shops/:shopId/attendance | Shop attendance overview | Owner / Founder |
| POST | /attendance/:id/review | Accept/reject/flag with reason | Owner / Founder |
| GET | /attendance/:id/evidence | Short-lived authorized evidence access | Owner / Founder |

## Services and reports
| Method | Route | Purpose | Access |
|---|---|---|---|
| POST | /services | Record completed haircut | Owner; Capster if enabled |
| GET | /services/mine | Own service history | Capster |
| GET | /shops/:shopId/services | Shop ledger | Owner / Founder |
| POST | /services/:id/void | Reverse/correct with reason | Owner / Founder |
| GET | /shops/:shopId/reports/daily | Daily report | Owner / Founder |
| GET | /shops/:shopId/reports/weekly | Weekly report | Owner / Founder |

## Administration
| Method | Route | Purpose | Access |
|---|---|---|---|
| GET | /shops/:shopId/members | Roster | Owner / Founder |
| POST | /shops/:shopId/invitations | Invite member | Owner; cannot grant Founder |
| PATCH | /members/:id/status | Activate/deactivate | Owner / Founder |
| POST | /admin/roles | Grant/revoke roles | Founder only, audited |
| GET | /admin/audit | Audit log | Founder; Owner scoped |

## Validation
- Money is integer IDR.
- Default rate: price=13000, capster_share=7500, shop_share=5500.
- Enforce price = capster_share + shop_share.
- Reject negative amounts, unknown shop IDs, inactive memberships, and conflicting idempotency reuse.
- Check-in/out are state transitions; duplicate active check-in is rejected or sent to review.
- Review, void, rate, role, and membership changes require reasons where appropriate.

## Security
Worker verifies Clerk JWT signature, issuer, expiry, and audience/authorized-party claims as applicable. Resolve authoritative roles/shop scope server-side from D1. Never authorize solely from frontend state or untrusted metadata.

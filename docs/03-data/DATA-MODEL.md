# Data Model — D1 Proposal

All tables use stable UUID/ULID IDs, timestamps, foreign keys, and indexes. Exact SQL migrations will be authored during implementation.

## Core entities
### shops
id, name, timezone (Asia/Jakarta), address_label, latitude, longitude, geofence_radius_m, status, created_at, updated_at. Coordinates stay null until verified.

### users
id, clerk_user_id (unique), email_normalized, display_name, status, created_at, updated_at. Never store Google password/OAuth credentials.

### shop_memberships
id, shop_id, user_id, status, joined_at, created_at.

### roles / user_roles
Roles: founder, owner, capster. user_roles: user_id, role, shop_id nullable for global Founder, granted_by, granted_at, revoked_at. D1 is authoritative; Clerk metadata is UI hint only.

### attendance
id, shop_id, user_id, check_in_at, check_out_at, status, gps_lat, gps_lng, gps_accuracy_m, distance_from_shop_m, geofence_result, evidence_object_key, evidence_status, review_reason, reviewed_by, reviewed_at, idempotency_key, created_at, updated_at.

### service_transactions
id, shop_id, capster_user_id, recorded_by_user_id, service_type, quantity, unit_price_idr, capster_share_idr, shop_share_idr, status, occurred_at, idempotency_key, correction_of_id, created_at.

### rate_cards
id, shop_id, service_type, unit_price_idr, capster_share_idr, shop_share_idr, effective_from, effective_to, created_by, created_at. Validate unit_price = capster_share + shop_share.

### audit_logs
id, shop_id nullable, actor_user_id, action, entity_type, entity_id, before_json, after_json, reason, request_id, created_at. Do not store selfie bytes, secrets, or unnecessary personal data.

### invitations
id, shop_id, email_normalized, intended_role, token_hash, expires_at, accepted_at, created_by, created_at. Store token hash, not raw token.

## Relationships
User ↔ Shop through memberships. User ↔ Role through user_roles. Attendance belongs to user and shop. Transaction references capster and recorder. Rate snapshots are copied into transactions. Audit log references actor and entity.

## Indexes
Unique users(clerk_user_id); shop_memberships(shop_id,user_id,status); user_roles(user_id,shop_id,role,revoked_at); attendance(shop_id,check_in_at) and (user_id,check_in_at); service_transactions(shop_id,occurred_at) and (capster_user_id,occurred_at); audit_logs(shop_id,created_at) and (entity_type,entity_id); unique idempotency key scoped to endpoint/shop.

## Data integrity
Use integer IDR, UTC timestamps rendered in Asia/Jakarta, immutable price/share snapshots, reversal/correction rows, private R2 object keys, and separate retention policy for evidence.

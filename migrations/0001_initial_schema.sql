-- BarberOps initial schema (D1 / SQLite)
-- Conventions:
--   * IDs are UUID strings (TEXT).
--   * Money is INTEGER Indonesian Rupiah (no decimals).
--   * Timestamps are UTC ISO-8601 strings (e.g. 2026-12-23T05:00:00.000Z).
--   * Display / report grouping uses Asia/Jakarta (UTC+7) in application code.

CREATE TABLE IF NOT EXISTS shops (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Jakarta',
  address_label TEXT,
  -- Geofence stays disabled until coordinates + radius are verified & approved.
  latitude REAL,
  longitude REAL,
  geofence_radius_m INTEGER,
  geofence_enabled INTEGER NOT NULL DEFAULT 0 CHECK (geofence_enabled IN (0, 1)),
  -- Operational policy flags (Owner-editable, Founder-visible)
  allow_capster_record INTEGER NOT NULL DEFAULT 0 CHECK (allow_capster_record IN (0, 1)),
  evidence_retention_days INTEGER NOT NULL DEFAULT 30,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  clerk_user_id TEXT UNIQUE,
  email_normalized TEXT NOT NULL UNIQUE,
  display_name TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'deactivated')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shop_memberships (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  joined_at TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (shop_id, user_id)
);

CREATE TABLE IF NOT EXISTS user_roles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  role TEXT NOT NULL CHECK (role IN ('founder', 'owner', 'capster')),
  -- NULL shop_id = global role (Founder). Shop roles reference a shop.
  shop_id TEXT REFERENCES shops(id),
  granted_by TEXT REFERENCES users(id),
  granted_at TEXT NOT NULL,
  revoked_at TEXT,
  revoked_by TEXT REFERENCES users(id),
  CHECK (
    (role = 'founder' AND shop_id IS NULL) OR
    (role IN ('owner', 'capster') AND shop_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_roles_active_unique
  ON user_roles (user_id, role, COALESCE(shop_id, ''))
  WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_user_roles_user ON user_roles (user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_shop ON user_roles (shop_id);

CREATE TABLE IF NOT EXISTS invitations (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops(id),
  email_normalized TEXT NOT NULL,
  intended_role TEXT NOT NULL CHECK (intended_role IN ('owner', 'capster')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  accepted_at TEXT,
  accepted_by TEXT REFERENCES users(id),
  revoked_at TEXT,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_invitations_open_unique
  ON invitations (email_normalized, shop_id)
  WHERE accepted_at IS NULL AND revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS attendance (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  check_in_at TEXT NOT NULL,
  check_out_at TEXT,
  status TEXT NOT NULL DEFAULT 'accepted'
    CHECK (status IN ('accepted', 'needs_review', 'failed')),
  gps_lat REAL,
  gps_lng REAL,
  gps_accuracy_m REAL,
  distance_from_shop_m REAL,
  geofence_result TEXT CHECK (geofence_result IN ('disabled', 'inside', 'outside', 'unknown')),
  client_captured_at TEXT,
  evidence_object_key TEXT,
  evidence_status TEXT NOT NULL DEFAULT 'stored'
    CHECK (evidence_status IN ('stored', 'failed', 'missing', 'purged')),
  review_reason TEXT,
  reviewed_by TEXT REFERENCES users(id),
  reviewed_at TEXT,
  idempotency_key TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, idempotency_key)
);

-- At most one open (active) attendance slip per user.
CREATE UNIQUE INDEX IF NOT EXISTS idx_attendance_one_open_per_user
  ON attendance (user_id)
  WHERE check_out_at IS NULL AND status <> 'failed';

CREATE INDEX IF NOT EXISTS idx_attendance_shop_checkin ON attendance (shop_id, check_in_at);
CREATE INDEX IF NOT EXISTS idx_attendance_user_checkin ON attendance (user_id, check_in_at);

CREATE TABLE IF NOT EXISTS rate_cards (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops(id),
  service_type TEXT NOT NULL DEFAULT 'haircut',
  unit_price_idr INTEGER NOT NULL CHECK (unit_price_idr > 0),
  capster_share_idr INTEGER NOT NULL CHECK (capster_share_idr >= 0),
  shop_share_idr INTEGER NOT NULL CHECK (shop_share_idr >= 0),
  effective_from TEXT NOT NULL,
  effective_to TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL,
  CHECK (unit_price_idr = capster_share_idr + shop_share_idr)
);

CREATE INDEX IF NOT EXISTS idx_rate_cards_lookup
  ON rate_cards (shop_id, service_type, effective_from);

CREATE TABLE IF NOT EXISTS service_transactions (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops(id),
  capster_user_id TEXT NOT NULL REFERENCES users(id),
  recorded_by_user_id TEXT NOT NULL REFERENCES users(id),
  service_type TEXT NOT NULL DEFAULT 'haircut',
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  -- Immutable snapshots copied from the rate card at creation time.
  unit_price_idr INTEGER NOT NULL CHECK (unit_price_idr > 0),
  capster_share_idr INTEGER NOT NULL CHECK (capster_share_idr >= 0),
  shop_share_idr INTEGER NOT NULL CHECK (shop_share_idr >= 0),
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'voided')),
  occurred_at TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  void_reason TEXT,
  voided_by TEXT REFERENCES users(id),
  voided_at TEXT,
  created_at TEXT NOT NULL,
  CHECK (unit_price_idr = capster_share_idr + shop_share_idr),
  UNIQUE (shop_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_services_shop_occurred ON service_transactions (shop_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_services_capster_occurred ON service_transactions (capster_user_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_services_status ON service_transactions (shop_id, status);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  shop_id TEXT,
  actor_user_id TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  before_json TEXT,
  after_json TEXT,
  reason TEXT,
  request_id TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_shop_created ON audit_logs (shop_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs (created_at);

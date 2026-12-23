-- BarberOps DEVELOPMENT-ONLY seed data.
-- Contains FAKE identities for local testing. Never commit real personal emails here.
-- Real production accounts are provisioned privately via the admin flow (see runbook).

INSERT OR IGNORE INTO shops (id, name, timezone, address_label, geofence_enabled, allow_capster_record, evidence_retention_days, status, created_at, updated_at)
VALUES (
  'shop-buny-001',
  'Buny Barber Shop',
  'Asia/Jakarta',
  'Referensi lokasi: https://maps.app.goo.gl/JPRiN5kXs9KsNTLB6 (koordinat belum diverifikasi)',
  0,
  0,
  30,
  'active',
  '2026-12-23T00:00:00.000Z',
  '2026-12-23T00:00:00.000Z'
);

-- Fake dev users (dev@example.com etc.)
INSERT OR IGNORE INTO users (id, clerk_user_id, email_normalized, display_name, status, created_at, updated_at) VALUES
  ('usr-founder',  'user_dev_founder',  'founder@example.com',  'Founder Dev',          'active', '2026-12-23T00:00:00.000Z', '2026-12-23T00:00:00.000Z'),
  ('usr-capfounder', 'user_dev_capfounder', 'founder.capster@example.com', 'Founder (Capster) Dev', 'active', '2026-12-23T00:00:00.000Z', '2026-12-23T00:00:00.000Z'),
  ('usr-owner',    'user_dev_owner',    'owner@example.com',    'Owner Dev',            'active', '2026-12-23T00:00:00.000Z', '2026-12-23T00:00:00.000Z'),
  ('usr-iqbal',    'user_dev_iqbal',    'iqbal@example.com',    'Iqbal',                'active', '2026-12-23T00:00:00.000Z', '2026-12-23T00:00:00.000Z'),
  ('usr-sofian',   'user_dev_sofian',   'sofian@example.com',   'Sofian',               'active', '2026-12-23T00:00:00.000Z', '2026-12-23T00:00:00.000Z'),
  ('usr-pending',  'user_dev_pending',  'uninvited@example.com','Uninvited Dev',        'pending', '2026-12-23T00:00:00.000Z', '2026-12-23T00:00:00.000Z');

INSERT OR IGNORE INTO shop_memberships (id, shop_id, user_id, status, joined_at, created_at) VALUES
  ('mem-founder',    'shop-buny-001', 'usr-founder',    'active', '2026-12-23T00:00:00.000Z', '2026-12-23T00:00:00.000Z'),
  ('mem-capfounder', 'shop-buny-001', 'usr-capfounder', 'active', '2026-12-23T00:00:00.000Z', '2026-12-23T00:00:00.000Z'),
  ('mem-owner',      'shop-buny-001', 'usr-owner',      'active', '2026-12-23T00:00:00.000Z', '2026-12-23T00:00:00.000Z'),
  ('mem-iqbal',      'shop-buny-001', 'usr-iqbal',      'active', '2026-12-23T00:00:00.000Z', '2026-12-23T00:00:00.000Z'),
  ('mem-sofian',     'shop-buny-001', 'usr-sofian',     'active', '2026-12-23T00:00:00.000Z', '2026-12-23T00:00:00.000Z');

INSERT OR IGNORE INTO user_roles (id, user_id, role, shop_id, granted_by, granted_at, revoked_at, revoked_by) VALUES
  ('role-founder',    'usr-founder',    'founder', NULL,            'usr-founder', '2026-12-23T00:00:00.000Z', NULL, NULL),
  ('role-capfounder', 'usr-capfounder', 'capster', 'shop-buny-001', 'usr-founder', '2026-12-23T00:00:00.000Z', NULL, NULL),
  ('role-owner',      'usr-owner',      'owner',   'shop-buny-001', 'usr-founder', '2026-12-23T00:00:00.000Z', NULL, NULL),
  ('role-iqbal',      'usr-iqbal',      'capster', 'shop-buny-001', 'usr-owner',   '2026-12-23T00:00:00.000Z', NULL, NULL),
  ('role-sofian',     'usr-sofian',     'capster', 'shop-buny-001', 'usr-owner',   '2026-12-23T00:00:00.000Z', NULL, NULL);

INSERT OR IGNORE INTO rate_cards (id, shop_id, service_type, unit_price_idr, capster_share_idr, shop_share_idr, effective_from, effective_to, created_by, created_at) VALUES
  ('rate-haircut-001', 'shop-buny-001', 'haircut', 13000, 7500, 5500, '2026-01-01T00:00:00.000Z', NULL, 'usr-founder', '2026-12-23T00:00:00.000Z');

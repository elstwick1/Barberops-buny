import type { Env } from './types'
import { nowIso } from './time'

export interface AuditInput {
  shopId?: string | null
  actorUserId?: string | null
  action: string
  entityType: string
  entityId?: string | null
  before?: unknown
  after?: unknown
  reason?: string | null
  requestId?: string | null
}

/** Writes an audit event. Never pass secrets, passwords, or raw selfie bytes here. */
export async function writeAudit(env: Env, input: AuditInput): Promise<void> {
  const id = crypto.randomUUID()
  await env.DB.prepare(
    `INSERT INTO audit_logs (id, shop_id, actor_user_id, action, entity_type, entity_id, before_json, after_json, reason, request_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      input.shopId ?? null,
      input.actorUserId ?? null,
      input.action,
      input.entityType,
      input.entityId ?? null,
      input.before === undefined ? null : JSON.stringify(input.before),
      input.after === undefined ? null : JSON.stringify(input.after),
      input.reason ?? null,
      input.requestId ?? null,
      nowIso()
    )
    .run()
}

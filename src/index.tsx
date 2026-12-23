import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { secureHeaders } from 'hono/secure-headers'
import type { AppVariables, Env } from './lib/types'
import { HttpError } from './lib/types'
import { authMiddleware } from './middleware/auth'
import { meRoutes } from './routes/me'
import { attendanceRoutes } from './routes/attendance'
import { servicesRoutes } from './routes/services'
import { reportsRoutes } from './routes/reports'
import { adminRoutes } from './routes/admin'
import { landingPage } from './pages/landing'

const app = new Hono<{ Bindings: Env; Variables: AppVariables }>()

app.use('*', secureHeaders({ crossOriginEmbedderPolicy: false }))

// CORS only for same-origin API use; permissive origin is avoided.
app.use('/api/*', cors({ origin: (origin) => origin, allowHeaders: ['content-type', 'authorization', 'x-dev-clerk-user', 'idempotency-key'], allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'] }))

// Request id for every API call (echoed back in x-request-id).
app.use('/api/*', async (c, next) => {
  const requestId = c.req.header('x-request-id') || crypto.randomUUID()
  c.set('requestId', requestId)
  c.header('x-request-id', requestId)
  await next()
})

// Central error envelope. Hono routes thrown errors here (not through middleware try/catch).
app.onError((err, c) => {
  const requestId = (c.get('requestId') as string) || crypto.randomUUID()
  if (err instanceof HttpError) {
    return c.json({ error: { code: err.code, message: err.message, requestId } }, err.status as any)
  }
  console.error('Unhandled API error', requestId, err)
  return c.json({ error: { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan server.', requestId } }, 500)
})

// Auth applies to all API routes except a tiny public health check.
app.use('/api/v1/*', async (c, next) => {
  if (c.req.path === '/api/v1/health' || c.req.path === '/api/v1/public-config') return next()
  return authMiddleware(c, next)
})

app.get('/api/v1/health', (c) => c.json({ ok: true, service: 'barberops', time: new Date().toISOString() }))

app.route('/api/v1', meRoutes)
app.route('/api/v1', attendanceRoutes)
app.route('/api/v1', servicesRoutes)
app.route('/api/v1', reportsRoutes)
app.route('/api/v1', adminRoutes)

// Public config endpoint (publishable key only — safe for frontend).
app.get('/api/v1/public-config', (c) => {
  return c.json({
    clerkPublishableKey: c.env.CLERK_PUBLISHABLE_KEY || null,
    devAuth: c.env.ALLOW_DEV_AUTH === 'true',
  })
})

// Landing page + PWA shell.
app.get('/', (c) => c.html(landingPage()))
app.get('/app', (c) => c.html(landingPage()))
app.get('/app/*', (c) => c.html(landingPage()))

app.notFound((c) => {
  if (c.req.path.startsWith('/api/')) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'Endpoint tidak ditemukan.' } }, 404)
  }
  return c.html(landingPage(), 404)
})

export default app

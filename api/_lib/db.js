// Shared Neon (serverless Postgres) helpers for the admin telemetry API.
// POSTGRES_URL is injected by the Neon integration connected to this project.
const { neon } = require('@neondatabase/serverless')

const sql = neon(process.env.POSTGRES_URL)

let schemaReady = null

// The snapshot model keeps each device's latest payload in one row: simple
// reads for the admin page, no joins, bounded size per device.
function ensureSchema() {
  schemaReady ??= sql`
    CREATE TABLE IF NOT EXISTS device_snapshots (
      device_id TEXT PRIMARY KEY,
      name TEXT,
      platform TEXT,
      app_version TEXT,
      user_agent TEXT,
      locale TEXT,
      timezone TEXT,
      first_seen TIMESTAMPTZ NOT NULL DEFAULT now(),
      last_seen TIMESTAMPTZ NOT NULL DEFAULT now(),
      history JSONB NOT NULL DEFAULT '[]',
      stats JSONB NOT NULL DEFAULT '[]'
    )
  `
  return schemaReady
}

// The admin functions authenticate with the same PIN as the local gate,
// compared against the secret server-side so the plaintext never ships in
// the web bundle.
function requireAdminPin(req, res) {
  const expected = process.env.ADMIN_PASSWORD ?? ''
  const header = req.headers.authorization ?? ''
  const pin = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (expected === '' || pin !== expected) {
    res.status(401).json({ error: 'unauthorized' })
    return false
  }
  return true
}

module.exports = { ensureSchema, requireAdminPin, sql }

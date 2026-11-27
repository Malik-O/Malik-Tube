// Returns one device's full snapshot (info + history + watch stats) for the
// admin page's detail view.
const { ensureSchema, requireAdminPin, sql } = require('../_lib/db')

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'method not allowed' })
    return
  }
  if (!requireAdminPin(req, res)) return

  const deviceId = typeof req.query.id === 'string' ? req.query.id : null
  if (deviceId === null) {
    res.status(400).json({ error: 'id required' })
    return
  }

  await ensureSchema()
  const rows = await sql`
    SELECT *
    FROM device_snapshots
    WHERE device_id = ${deviceId}
  `
  if (rows.length === 0) {
    res.status(404).json({ error: 'not found' })
    return
  }
  const row = rows[0]
  res.status(200).json({
    deviceId: row.device_id,
    name: row.name,
    platform: row.platform,
    appVersion: row.app_version,
    userAgent: row.user_agent,
    locale: row.locale,
    timezone: row.timezone,
    firstSeen: row.first_seen,
    lastSeen: row.last_seen,
    history: row.history,
    stats: row.stats,
  })
}

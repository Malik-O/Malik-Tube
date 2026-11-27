// Lists every device that has reported a snapshot, for the admin page's
// device picker. History/stats payloads stay in api/admin/device.js.
const { ensureSchema, requireAdminPin, sql } = require('../_lib/db')

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'method not allowed' })
    return
  }
  if (!requireAdminPin(req, res)) return

  await ensureSchema()
  const rows = await sql`
    SELECT
      device_id,
      name,
      platform,
      app_version,
      user_agent,
      locale,
      timezone,
      first_seen,
      last_seen,
      jsonb_array_length(history) AS history_count,
      COALESCE((SELECT sum((day->>'seconds')::numeric)
        FROM jsonb_array_elements(stats) AS day
        WHERE (day->>'removedAt') IS NULL), 0) AS watch_seconds
    FROM device_snapshots
    ORDER BY last_seen DESC
  `
  res.status(200).json({
    devices: rows.map(row => ({
      deviceId: row.device_id,
      name: row.name,
      platform: row.platform,
      appVersion: row.app_version,
      userAgent: row.user_agent,
      locale: row.locale,
      timezone: row.timezone,
      firstSeen: row.first_seen,
      lastSeen: row.last_seen,
      historyCount: row.history_count,
      watchSeconds: Number(row.watch_seconds),
    })),
  })
}

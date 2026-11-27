// Receives a device's periodic snapshot (info + history + watch stats) and
// stores it in Postgres for the admin page. Write access is gated by
// TELEMETRY_TOKEN, baked into the web bundle — it only grants writes, so a
// leaked token can spam rows but never read other devices' data.
const { ensureSchema, sql } = require('./_lib/db')

const MAX_HISTORY = 500
const MAX_STATS_DAYS = 400
const MAX_STRING = 500

const asString = (value, max = MAX_STRING) =>
  typeof value === 'string' && value.length > 0 ? value.slice(0, max) : null

const sanitizeHistory = entries => (Array.isArray(entries) ? entries : [])
  .slice(0, MAX_HISTORY)
  .filter(entry => entry !== null && typeof entry === 'object')
  .map(entry => ({
    videoId: asString(entry.videoId, 100),
    title: asString(entry.title),
    author: asString(entry.author),
    timeWatched: Number.isFinite(entry.timeWatched) ? entry.timeWatched : null,
    watchProgress: Number.isFinite(entry.watchProgress) ? entry.watchProgress : 0,
    lengthSeconds: Number.isFinite(entry.lengthSeconds) ? entry.lengthSeconds : 0,
    removedAt: Number.isFinite(entry.removedAt) ? entry.removedAt : null,
  }))

const sanitizeStats = days => (Array.isArray(days) ? days : [])
  .slice(0, MAX_STATS_DAYS)
  .filter(day => day !== null && typeof day === 'object' && typeof day.date === 'string')
  .map(day => ({
    date: day.date.slice(0, 12),
    seconds: Number.isFinite(day.seconds) ? Math.max(0, day.seconds) : 0,
    removedAt: Number.isFinite(day.removedAt) ? day.removedAt : null,
  }))

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'method not allowed' })
    return
  }
  if ((req.headers['x-telemetry-token'] ?? '') !== (process.env.TELEMETRY_TOKEN ?? '')) {
    res.status(401).json({ error: 'unauthorized' })
    return
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body
  const deviceId = asString(body?.deviceId, 128)
  if (deviceId === null) {
    res.status(400).json({ error: 'deviceId required' })
    return
  }

  await ensureSchema()
  await sql`
    INSERT INTO device_snapshots
      (device_id, name, platform, app_version, user_agent, locale, timezone, history, stats)
    VALUES (
      ${deviceId},
      ${asString(body.name)},
      ${asString(body.platform)},
      ${asString(body.appVersion, 50)},
      ${asString(body.userAgent)},
      ${asString(body.locale, 40)},
      ${asString(body.timezone, 80)},
      ${JSON.stringify(sanitizeHistory(body.history))}::jsonb,
      ${JSON.stringify(sanitizeStats(body.stats))}::jsonb
    )
    ON CONFLICT (device_id) DO UPDATE SET
      name = EXCLUDED.name,
      platform = EXCLUDED.platform,
      app_version = EXCLUDED.app_version,
      user_agent = EXCLUDED.user_agent,
      locale = EXCLUDED.locale,
      timezone = EXCLUDED.timezone,
      last_seen = now(),
      history = EXCLUDED.history,
      stats = EXCLUDED.stats
  `
  res.status(200).json({ ok: true })
}

// Periodically reports this device's info, watch history (including records
// the user removed — the admin page marks them), and watch statistics to the
// project's own /api/telemetry endpoint, so the admin page can list every
// device that opened the site. Web builds only; failures are silent.
import store from '../store'
import { getCurrentSyncServerDeviceInfo } from './sync-server-sessions'

const REPORT_INTERVAL_MS = 15 * 60 * 1000
const REPORT_START_DELAY_MS = 15 * 1000
const MAX_HISTORY_ENTRIES = 400
const DEVICE_ID_STORAGE_KEY = 'adminTelemetryDeviceId'

let started = false

function telemetryDeviceId() {
  // The sync-server device id is preferred when one exists, so the admin page
  // shows one row per installation whether or not sync is paired.
  const syncId = store.getters.getSyncServerDeviceId
  if (syncId) return `sync:${syncId}`
  let id = localStorage.getItem(DEVICE_ID_STORAGE_KEY)
  if (id === null) {
    id = crypto.randomUUID()
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, id)
  }
  return `local:${id}`
}

// A readable label like "Chrome on Windows" when the installation has no
// configured device name, so the admin list stays human-friendly.
function browserDeviceName() {
  const ua = navigator.userAgent
  const os = /Windows/.test(ua)
    ? 'Windows'
    : /Android/.test(ua)
      ? 'Android'
      : /iPhone|iPad|iPod/.test(ua)
        ? 'iOS'
        : /Mac OS/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua) ? 'Linux' : 'device'
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\/|Opera/.test(ua)
      ? 'Opera'
      : /Chrome\//.test(ua)
        ? 'Chrome'
        : /Firefox\//.test(ua)
          ? 'Firefox'
          : /Safari\//.test(ua) ? 'Safari' : 'Browser'
  return `${browser} on ${os}`
}

async function collectSnapshot() {
  const [{ DBHistoryHandlers, DBWatchStatsHandlers }, systemInfo, packageDetails] = await Promise.all([
    import('../../datastores/handlers/index'),
    getCurrentSyncServerDeviceInfo().catch(() => ({})),
    import('../../../package.json'),
  ])
  const [history, stats] = await Promise.all([
    DBHistoryHandlers.findAll(),
    DBWatchStatsHandlers.findAll(),
  ])
  return {
    deviceId: telemetryDeviceId(),
    name: store.getters.getSyncServerDeviceName || systemInfo.name || browserDeviceName(),
    platform: systemInfo.platform || 'web',
    appVersion: packageDetails.version,
    userAgent: navigator.userAgent,
    locale: navigator.language,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    history: history.slice(0, MAX_HISTORY_ENTRIES).map(entry => ({
      videoId: entry.videoId,
      title: entry.title,
      author: entry.author,
      timeWatched: entry.timeWatched,
      watchProgress: entry.watchProgress,
      lengthSeconds: entry.lengthSeconds,
      removedAt: entry.removedAt ?? null,
    })),
    stats: stats.map(day => ({
      date: day.date,
      seconds: day.seconds,
      removedAt: day.removedAt ?? null,
    })),
  }
}

async function report() {
  const snapshot = await collectSnapshot()
  await fetch('/api/telemetry', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-telemetry-token': process.env.TELEMETRY_TOKEN,
    },
    body: JSON.stringify(snapshot),
  })
}

export function initAdminTelemetry() {
  // Only web builds have the /api endpoints next to them, and only when the
  // build baked a token in (unconfigured builds keep this off entirely).
  if (started || process.env.IS_ELECTRON || process.env.IS_CAPACITOR || !process.env.TELEMETRY_TOKEN) return
  started = true

  const reportSafely = () => report().catch(() => {})
  setTimeout(reportSafely, REPORT_START_DELAY_MS)
  setInterval(reportSafely, REPORT_INTERVAL_MS)
}

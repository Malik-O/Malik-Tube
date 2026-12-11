<template>
  <div>
    <FtCard
      v-if="!unlocked"
      class="adminGate"
    >
      <h2 class="pageTitle">
        <FtIcon
          :icon="['fas', 'lock']"
          class="headingIcon"
        />
        {{ t('Admin.Admin') }}
      </h2>

      <p
        v-if="!adminConfigured"
        class="gateMessage"
      >
        {{ t('Admin.Not configured') }}
      </p>
      <template v-else>
        <FtInput
          ref="pinInput"
          :label="t('Admin.Enter PIN')"
          :icon="['fas', 'lock']"
          :placeholder="t('Admin.Enter PIN')"
          :show-action-button="false"
          input-type="password"
          class="pinInput"
          :class="{ invalid: invalidPin }"
          :value="pin"
          @input="handlePinChange"
          @keydown.enter="unlock"
        />
        <div
          class="pinPad"
          dir="ltr"
        >
          <button
            v-for="digit in pinPadDigits"
            :key="digit"
            type="button"
            class="pinPadKey"
            @click="appendDigit(digit)"
          >
            {{ digit }}
          </button>
          <button
            type="button"
            class="pinPadKey pinPadBackspace"
            :aria-label="t('Admin.Backspace')"
            @click="pin = pin.slice(0, -1)"
          >
            <FtIcon
              :icon="['fas', 'delete-left']"
              aria-hidden="true"
            />
          </button>
        </div>
        <p
          v-if="invalidPin"
          class="pinError"
          role="alert"
        >
          {{ t('Admin.Incorrect PIN') }}
        </p>
        <FtButton
          class="unlockButton"
          theme="primary"
          :icon="['fas', 'lock']"
          :label="verifying ? t('Admin.Unlocking') : t('Admin.Unlock')"
          :disabled="pin === '' || verifying"
          @click="unlock"
        />
      </template>
    </FtCard>

    <template v-else>
      <FtCard class="adminCard">
        <div class="adminHeader">
          <h2 class="pageTitle">
            <FtIcon
              :icon="['fas', 'user-shield']"
              class="headingIcon"
            />
            {{ t('Admin.Admin') }}
          </h2>
          <FtButton
            :icon="['fas', 'lock']"
            :label="t('Admin.Lock')"
            @click="lock"
          />
        </div>
      </FtCard>

      <FtCard
        v-if="availableAppUpdate"
        class="adminCard updateBanner"
      >
        <div class="updateBannerRow">
          <FtIcon
            :icon="['fas', 'triangle-exclamation']"
            class="updateBannerIcon"
            aria-hidden="true"
          />
          <div class="updateBannerBody">
            <h3 class="updateBannerTitle">
              {{ t('Version {versionNumber} is now available.', { versionNumber: availableAppUpdate.versionNumber }) }}
            </h3>
            <p class="updateBannerText">
              {{ t('Update to {version}', { version: availableAppUpdate.tagName }) }}
            </p>
          </div>
          <FtButton
            :label="t('See changes and update')"
            :icon="['fas', 'file-lines']"
            @click="openAppUpdateReleaseNotes"
          />
        </div>
      </FtCard>

      <FtCard class="adminCard">
        <h3 class="sectionTitle">
          {{ t('Admin.This device') }}
        </h3>
        <dl class="deviceInfoList">
          <template
            v-for="row in deviceInfoRows"
            :key="row.label"
          >
            <dt class="deviceInfoLabel">
              {{ row.label }}
            </dt>
            <dd class="deviceInfoValue">
              {{ row.value }}
            </dd>
          </template>
        </dl>
      </FtCard>

      <FtCard class="adminCard">
        <h3 class="sectionTitle">
          {{ t('Admin.Watch statistics') }}
          <span
            v-if="selectedDevice !== null"
            class="selectedDeviceTag"
          >{{ selectedDevice.name || selectedDevice.deviceId }}</span>
        </h3>
        <div class="summaryGrid">
          <article
            v-for="summary in summaries"
            :key="summary.label"
            class="summaryCard"
          >
            <span class="summaryLabel">{{ summary.label }}</span>
            <strong class="summaryValue">{{ summary.value }}</strong>
          </article>
        </div>

        <h4 class="sectionTitle">
          {{ t('Admin.Devices') }}
        </h4>
        <p
          v-if="serverDevicesFailed"
          class="serverHint"
          role="status"
        >
          {{ t('Admin.Server devices unavailable') }}
        </p>
        <div class="deviceTableWrapper">
          <table class="deviceTable">
            <thead>
              <tr>
                <th>{{ t('Admin.Device name') }}</th>
                <th>{{ t('Admin.Platform') }}</th>
                <th>{{ t('Admin.Videos watched') }}</th>
                <th>{{ t('Stats.Total watch time') }}</th>
                <th>{{ t('Admin.Last active') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="device in deviceRows"
                :key="device.id"
                :class="{
                  selectable: device.selectable || device.id === 'local',
                  selected: selectedDevice !== null ? device.id === selectedDevice.deviceId : device.id === 'local',
                }"
                @click="selectDevice(device)"
              >
                <td>
                  <FtIcon
                    :icon="deviceIcon(device.platform)"
                    class="deviceIcon"
                    aria-hidden="true"
                  />
                  {{ device.name }}
                  <span
                    v-if="device.isCurrent"
                    class="currentDeviceBadge"
                  >{{ t('Admin.This device') }}</span>
                </td>
                <td>{{ device.platform }}</td>
                <td>{{ device.historyCount ?? '—' }}</td>
                <td>{{ formatSeconds(device.totalSeconds) }}</td>
                <td>{{ device.lastActive }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <template v-if="removedStatDays.length > 0">
          <h4 class="sectionTitle">
            {{ t('Admin.Removed statistics') }}
          </h4>
          <div class="deviceTableWrapper">
            <table class="deviceTable">
              <thead>
                <tr>
                  <th>{{ t('Admin.Date') }}</th>
                  <th>{{ t('Stats.Total watch time') }}</th>
                  <th>{{ t('Admin.Removed at') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="day in removedStatDays"
                  :key="day.date"
                >
                  <td>
                    {{ day.date }}
                    <span class="removedBadge">{{ t('Admin.Removed') }}</span>
                  </td>
                  <td>{{ formatSeconds(day.seconds ?? 0) }}</td>
                  <td>{{ formatWatchedAt(day.removedAt) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </FtCard>

      <FtCard class="adminCard">
        <div class="historyHeader">
          <h3 class="sectionTitle">
            {{ t('Admin.Video history') }}
            <span class="historyCount">{{ filteredHistory.length }}</span>
            <span
              v-if="selectedDevice !== null"
              class="selectedDeviceTag"
            >{{ selectedDevice.name || selectedDevice.deviceId }}</span>
          </h3>
          <FtSelect
            :placeholder="t('Admin.Show')"
            :value="historyFilter"
            :select-names="historyFilterNames"
            :select-values="historyFilterValues"
            size-to-content
            class="historyFilter"
            @change="historyFilter = $event"
          />
          <FtInput
            :placeholder="t('Admin.Search history')"
            :icon="['fas', 'filter']"
            :is-search="true"
            :show-action-button="false"
            class="historySearch"
            :value="historyQuery"
            @input="historyQuery = $event"
          />
        </div>
        <div
          v-if="filteredHistory.length === 0"
          class="emptyMessage"
        >
          {{ t('Admin.No history entries') }}
        </div>
        <div
          v-else
          v-overlay-scrollbars
          class="historyList"
        >
          <div class="historyGrid">
            <div
              v-for="entry in filteredHistory"
              :key="entry.videoId ?? entry.timeWatched"
              class="historyCard"
              :class="{ removed: entry.removedAt != null }"
            >
              <component
                :is="entry.videoId ? 'router-link' : 'div'"
                class="historyThumbWrap"
                :to="entry.videoId ? { path: `/watch/${entry.videoId}` } : undefined"
              >
                <img
                  v-if="entry.videoId"
                  class="historyThumb"
                  :src="historyThumbnail(entry)"
                  :alt="entry.title || entry.videoId"
                  loading="lazy"
                  @error="onThumbnailError"
                >
                <div
                  v-else
                  class="historyThumb historyThumbEmpty"
                >
                  <FtIcon :icon="['fas', 'film']" />
                </div>
                <span
                  v-if="entry.removedAt != null"
                  class="removedBadge thumbBadge"
                >{{ t('Admin.Removed') }}</span>
                <FtEmbeddedProgress
                  v-if="entry.watchProgress > 0 && entry.lengthSeconds > 0"
                  :progress="Math.min(100, Math.round(entry.watchProgress / entry.lengthSeconds * 100))"
                  :corner-radius="8"
                />
              </component>
              <div class="historyCardBody">
                <router-link
                  v-if="entry.videoId"
                  class="historyTitle"
                  :to="{ path: `/watch/${entry.videoId}` }"
                >
                  {{ entry.title || entry.videoId }}
                </router-link>
                <span
                  v-else
                  class="historyTitle"
                >{{ entry.title }}</span>
                <span class="historyChannel">{{ entry.author }}</span>
                <span class="historyCardMeta">{{ formatWatchedAt(entry.timeWatched) }}</span>
                <span
                  v-if="entry.removedAt != null"
                  class="historyCardMeta removedMeta"
                >{{ formatRemovedAt(entry.removedAt) }}</span>
              </div>
            </div>
          </div>
        </div>
      </FtCard>
    </template>
  </div>
</template>

<script setup>
import { FtIcon } from '@opentubex/icons'
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import FtButton from '../../components/FtButton/FtButton.vue'
import FtCard from '../../components/ft-card/ft-card.vue'
import FtEmbeddedProgress from '../../components/FtEmbeddedProgress/FtEmbeddedProgress.vue'
import FtInput from '../../components/FtInput/FtInput.vue'
import FtSelect from '../../components/FtSelect/FtSelect.vue'

import store from '../../store'
import { DBHistoryHandlers, DBWatchStatsHandlers } from '../../../datastores/handlers/index'
import { verifyPassword } from '../../helpers/passwords'
import { formatShortDateTime } from '../../helpers/dateFormat'
import { formatWholeMinutes, localDateKey } from '../../helpers/digitalWellbeing'
import {
  containsWatchStatsDevice,
} from '../../helpers/sync-watch-stats'
import {
  getCurrentSyncServerDeviceInfo,
  getSyncServerDeviceIcon,
} from '../../helpers/sync-server-sessions'
import { availableAppUpdate, openAppUpdateReleaseNotes } from '../../helpers/appUpdate'
import packageDetails from '../../../../package.json'

const { locale, t } = useI18n()

// The build bakes in a pbkdf2-sha256$iterations$salt$hash string — never the
// plaintext ADMIN_PASSWORD (see _scripts/adminPassword.js). An empty value
// means no password was configured for this build.
const adminPasswordHash = process.env.ADMIN_PASSWORD
const adminConfigured = adminPasswordHash !== ''

const pinPadDigits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']

const pin = ref('')
const invalidPin = ref(false)
const verifying = ref(false)
const unlocked = ref(false)
const pinInput = useTemplateRef('pinInput')

const systemInfo = ref({})

onMounted(() => {
  pinInput.value?.focus()
})

function appendDigit(digit) {
  pin.value += digit
  invalidPin.value = false
}

function handlePinChange(value) {
  pin.value = value
  invalidPin.value = false
}

// Kept in memory only to authorize the admin API calls; cleared on lock.
const authPin = ref('')

async function unlock() {
  if (verifying.value || pin.value === '') return
  invalidPin.value = false
  verifying.value = true

  try {
    if (await verifyPassword(pin.value, adminPasswordHash)) {
      authPin.value = pin.value
      unlocked.value = true
      pin.value = ''
      loadDeviceInfo()
      loadRemovedRecords()
      loadServerDevices()
    } else {
      invalidPin.value = true
      pinInput.value?.select()
    }
  } finally {
    verifying.value = false
  }
}

function lock() {
  unlocked.value = false
  pin.value = ''
  authPin.value = ''
  invalidPin.value = false
  selectedDevice.value = null
  serverDevices.value = []
}

async function loadDeviceInfo() {
  systemInfo.value = await getCurrentSyncServerDeviceInfo()
}

const allHistory = ref([])
const allStatDays = ref([])

async function loadRemovedRecords() {
  const [historyRecords, statDays] = await Promise.all([
    DBHistoryHandlers.findAll(),
    DBWatchStatsHandlers.findAll(),
  ])
  allHistory.value = historyRecords
  allStatDays.value = statDays
}

const platformLabel = computed(() => {
  if (process.env.IS_ELECTRON) return `Electron (${process.platform})`
  if (process.env.IS_CAPACITOR) return `Capacitor (${systemInfo.value.platform || 'mobile'})`
  return 'Web'
})

const deviceInfoRows = computed(() => [
  { label: t('Admin.Device name'), value: store.getters.getSyncServerDeviceName || systemInfo.value.name || '—' },
  { label: t('Admin.Device ID'), value: store.getters.getSyncServerDeviceId || '—' },
  { label: t('Admin.Platform'), value: platformLabel.value },
  { label: t('Admin.App version'), value: `v${packageDetails.version}` },
  { label: t('Admin.Browser'), value: navigator.userAgent },
  { label: t('Admin.Language'), value: locale.value },
  { label: t('Admin.Time zone'), value: Intl.DateTimeFormat().resolvedOptions().timeZone },
].filter(row => row.value !== '—' || row.label === t('Admin.Device name')))

const localDays = computed(() => store.getters.getWatchSecondsByDate)
const syncedDevices = computed(() => store.getters.getSyncedWatchStats)
const currentDeviceId = computed(() => store.getters.getSyncServerDeviceId)
const currentDeviceName = computed(() => store.getters.getSyncServerDeviceName)

const allDaysMerged = computed(() => {
  // A selected remote device's stats come as day records; local days already
  // arrive as a { date: seconds } map merged with synced devices.
  if (selectedDevice.value !== null) {
    const days = {}
    for (const day of selectedDevice.value.stats ?? []) {
      if (day.removedAt != null) continue
      days[day.date] = (days[day.date] ?? 0) + day.seconds
    }
    return days
  }
  const merged = { ...localDays.value }
  for (const device of syncedDevices.value) {
    for (const [date, seconds] of Object.entries(device.days ?? {})) {
      merged[date] = (merged[date] ?? 0) + seconds
    }
  }
  return merged
})

function sumDays(days) {
  return Object.values(days ?? {}).reduce((total, seconds) => total + seconds, 0)
}

function lastActiveDay(days) {
  const dates = Object.keys(days ?? {}).sort()
  return dates.length === 0 ? '—' : dates[dates.length - 1]
}

// Devices that opened the site, reported to the server-side admin API.
// The selected one feeds the statistics and history sections below.
const serverDevices = ref([])
const serverDevicesFailed = ref(false)
const selectedDevice = ref(null)

async function loadServerDevices() {
  try {
    const response = await fetch('/api/admin/devices', {
      headers: { authorization: `Bearer ${authPin.value}` },
    })
    if (!response.ok) throw new Error(String(response.status))
    serverDevices.value = (await response.json()).devices ?? []
    serverDevicesFailed.value = false
  } catch {
    serverDevices.value = []
    serverDevicesFailed.value = true
  }
}

async function selectDevice(device) {
  if (device.id === 'local') {
    selectedDevice.value = null
    return
  }
  try {
    const response = await fetch(`/api/admin/device?id=${encodeURIComponent(device.id)}`, {
      headers: { authorization: `Bearer ${authPin.value}` },
    })
    if (!response.ok) throw new Error(String(response.status))
    selectedDevice.value = await response.json()
  } catch {
    selectedDevice.value = null
  }
}

const deviceRows = computed(() => {
  const ownEntry = syncedDevices.value.find(device => containsWatchStatsDevice(device, currentDeviceId.value))
  const rows = [{
    id: 'local',
    name: currentDeviceName.value || systemInfo.value.name || t('Admin.This device'),
    platform: systemInfo.value.platform || platformLabel.value,
    isCurrent: true,
    totalSeconds: Math.max(sumDays(localDays.value), sumDays(ownEntry?.days)),
    lastActive: lastActiveDay({ ...ownEntry?.days, ...localDays.value }),
  }]
  if (serverDevices.value.length > 0) {
    for (const device of serverDevices.value) {
      rows.push({
        id: device.deviceId,
        name: device.name || device.deviceId,
        platform: device.platform || '—',
        isCurrent: false,
        selectable: true,
        totalSeconds: device.watchSeconds,
        lastActive: formatWatchedAt(Date.parse(device.lastSeen)),
        historyCount: device.historyCount,
      })
    }
    return rows
  }
  for (const device of syncedDevices.value) {
    if (containsWatchStatsDevice(device, currentDeviceId.value)) continue
    rows.push({
      id: device.deviceId,
      name: device.deviceName || device.deviceId,
      platform: device.platform || '—',
      isCurrent: false,
      totalSeconds: sumDays(device.days),
      lastActive: lastActiveDay(device.days),
    })
  }
  return rows
})

function deviceIcon(platform) {
  return platform ? getSyncServerDeviceIcon(platform) : ['fas', 'display']
}

const displayStatDays = computed(() => selectedDevice.value?.stats ?? allStatDays.value)

const historyEntries = computed(() => selectedDevice.value?.history ?? allHistory.value)
const historyQuery = ref('')
const historyFilter = ref('all')
const historyFilterValues = ['all', 'visible', 'removed']
const historyFilterNames = computed(() => [t('Admin.All'), t('Admin.Visible'), t('Admin.Removed')])

const filteredHistory = computed(() => {
  let entries = historyEntries.value
  if (historyFilter.value === 'visible') entries = entries.filter(entry => entry.removedAt == null)
  else if (historyFilter.value === 'removed') entries = entries.filter(entry => entry.removedAt != null)
  const query = historyQuery.value.trim().toLowerCase()
  if (query) {
    entries = entries.filter(entry =>
      (entry.title ?? '').toLowerCase().includes(query) ||
      (entry.author ?? '').toLowerCase().includes(query))
  }
  return entries.slice(0, 500)
})

const removedStatDays = computed(() => displayStatDays.value.filter(day => day.removedAt != null))

const todaySeconds = computed(() => allDaysMerged.value[localDateKey(Date.now())] ?? 0)

const last7DaysSeconds = computed(() => {
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - 6)
  const cutoffKey = localDateKey(cutoff.getTime())
  return Object.entries(allDaysMerged.value)
    .reduce((total, [date, seconds]) => date >= cutoffKey ? total + seconds : total, 0)
})

const totalSeconds = computed(() => sumDays(allDaysMerged.value))

const summaries = computed(() => [
  { label: t('Stats.Today'), value: formatSeconds(todaySeconds.value) },
  { label: t('Admin.Last 7 days'), value: formatSeconds(last7DaysSeconds.value) },
  { label: t('Stats.Total watch time'), value: formatSeconds(totalSeconds.value) },
  { label: t('Admin.Videos watched'), value: String(historyEntries.value.length) },
])

function formatSeconds(seconds) {
  if (seconds <= 0) return formatWholeMinutes(t, 0)
  if (seconds < 60) return t('Stats.Less than a minute')
  return formatWholeMinutes(t, Math.round(seconds / 60))
}

function formatWatchedAt(timeWatched) {
  if (!Number.isFinite(timeWatched)) return '—'
  return formatShortDateTime(new Date(timeWatched), locale.value)
}

function formatRemovedAt(removedAt) {
  return `${t('Admin.Removed at')} ${formatWatchedAt(removedAt)}`
}

// mqdefault exists for every YouTube video, unlike maxresdefault.
function historyThumbnail(entry) {
  return `https://i.ytimg.com/vi/${entry.videoId}/mqdefault.jpg`
}

// Videos deleted upstream still have an hqdefault fallback; hide otherwise.
function onThumbnailError(event) {
  const img = event.target
  if (img.src.endsWith('/mqdefault.jpg')) {
    img.src = img.src.replace('/mqdefault.jpg', '/hqdefault.jpg')
  } else {
    img.remove()
  }
}
</script>

<style scoped src="./Admin.css" />

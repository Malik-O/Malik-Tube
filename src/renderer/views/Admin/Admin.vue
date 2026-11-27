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
        <div class="deviceTableWrapper">
          <table class="deviceTable">
            <thead>
              <tr>
                <th>{{ t('Admin.Device name') }}</th>
                <th>{{ t('Admin.Platform') }}</th>
                <th>{{ t('Stats.Total watch time') }}</th>
                <th>{{ t('Admin.Last active') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="device in deviceRows"
                :key="device.id"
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
                <td>{{ formatSeconds(device.totalSeconds) }}</td>
                <td>{{ device.lastActive }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </FtCard>

      <FtCard class="adminCard">
        <div class="historyHeader">
          <h3 class="sectionTitle">
            {{ t('Admin.Video history') }}
            <span class="historyCount">{{ historyEntries.length }}</span>
          </h3>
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
          <div class="historyListInner">
            <div
              v-for="entry in filteredHistory"
              :key="entry.videoId ?? entry.timeWatched"
              class="historyRow"
            >
              <div class="historyRowMain">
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
              </div>
              <div class="historyRowMeta">
                <span>{{ formatWatchedAt(entry.timeWatched) }}</span>
                <span v-if="entry.watchProgress > 0 && entry.lengthSeconds > 0">
                  {{ formatProgress(entry) }}
                </span>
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
import FtInput from '../../components/FtInput/FtInput.vue'

import store from '../../store'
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

async function unlock() {
  if (verifying.value || pin.value === '') return
  invalidPin.value = false
  verifying.value = true

  try {
    if (await verifyPassword(pin.value, adminPasswordHash)) {
      unlocked.value = true
      pin.value = ''
      loadDeviceInfo()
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
  invalidPin.value = false
}

async function loadDeviceInfo() {
  systemInfo.value = await getCurrentSyncServerDeviceInfo()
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

const historyEntries = computed(() => store.getters.getHistoryCacheSorted)
const historyQuery = ref('')

const filteredHistory = computed(() => {
  const query = historyQuery.value.trim().toLowerCase()
  const entries = query
    ? historyEntries.value.filter(entry =>
        (entry.title ?? '').toLowerCase().includes(query) ||
        (entry.author ?? '').toLowerCase().includes(query))
    : historyEntries.value
  return entries.slice(0, 500)
})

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

function formatProgress(entry) {
  return `${Math.round(entry.watchProgress / entry.lengthSeconds * 100)}%`
}
</script>

<style scoped src="./Admin.css" />

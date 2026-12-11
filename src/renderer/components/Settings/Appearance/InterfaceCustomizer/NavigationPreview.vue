<template>
  <div
    class="navigationPreview"
    :class="[layout, { compactLabels: navigationBarLabels === 'none', activeLabelOnly: navigationBarLabels === 'active', hiddenLabels: layout === 'desktop' && hideLabelsSideBar }]"
  >
    <div class="previewWindow">
      <header class="previewTopBar">
        <span class="previewTopBarStart">
          <FtIcon
            v-if="layout === 'desktop'"
            class="previewTopBarIcon"
            :icon="['fas', 'bars']"
            aria-hidden="true"
          />
          <FtLogoFull class="previewLogo" />
        </span>
        <span class="previewSearch">
          <FtIcon
            :icon="['fas', 'magnifying-glass']"
            aria-hidden="true"
          />
        </span>
        <span
          class="previewProfile"
          :style="{ background: activeProfile.bgColor, color: activeProfile.textColor }"
        >
          <FtProfileIcon
            class="previewProfileIcon"
            :profile="activeProfile"
            :fallback="profileInitial"
          />
        </span>
      </header>
      <div class="previewBody">
        <nav
          v-if="layout === 'desktop'"
          class="previewRail"
        >
          <div
            v-for="(item, index) in items"
            :key="item.id"
            class="previewNavItem"
            :class="{ active: index === 0 }"
            :data-preview-navigation-item="item.id"
          >
            <span class="previewNavIcon">
              <FtIcon
                :icon="item.icon"
                aria-hidden="true"
              />
            </span>
            <span class="previewNavLabel">{{ item.label }}</span>
          </div>
        </nav>
        <div class="previewPage">
          <div
            v-for="card in 6"
            :key="card"
            class="previewCard"
          >
            <span class="previewThumbnail" />
            <span class="previewLine" />
            <span class="previewLine short" />
          </div>
        </div>
      </div>
      <nav
        v-if="layout === 'mobile'"
        class="previewBottomBar"
      >
        <div
          v-for="(item, index) in mobilePrimaryItems"
          :key="item.id"
          class="previewNavItem"
          :class="{ active: index === 0 }"
          :data-preview-navigation-item="item.id"
        >
          <span class="previewNavIcon">
            <FtIcon
              :icon="item.icon"
              aria-hidden="true"
            />
          </span>
          <span class="previewNavLabel">{{ item.shortLabel }}</span>
        </div>
        <div
          v-if="showMobileMore"
          class="previewNavItem"
          data-preview-navigation-item="more"
        >
          <span class="previewNavIcon">
            <FtIcon
              :icon="['fas', 'ellipsis']"
              aria-hidden="true"
            />
          </span>
          <span class="previewNavLabel">{{ t('More') }}</span>
        </div>
      </nav>
    </div>
  </div>
</template>

<script setup>
import { FtIcon } from '@opentubex/icons'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import FtLogoFull from '../../../FtLogoFull/FtLogoFull.vue'
import FtProfileIcon from '../../../FtProfileIcon/FtProfileIcon.vue'

import store from '../../../../store/index'
import { getFirstCharacter } from '../../../../helpers/strings'
import { translateProfileName } from '../../../../helpers/profileSwitching'
import { supportsYtDlp } from '../../../../helpers/ytDlpCapabilities'
import { filterAvailableNavigationItems } from '../../../../../navigationAvailability'
import { NAVIGATION_ITEM_DEFINITIONS } from '../../../../../navigationItems'

defineProps({
  layout: {
    type: String,
    default: 'desktop',
    validator: value => ['desktop', 'mobile'].includes(value)
  }
})

const { locale, t } = useI18n()

const activeProfile = computed(() => store.getters.getActiveProfile)
const profileInitial = computed(() => activeProfile.value?.name
  ? getFirstCharacter(translateProfileName(activeProfile.value, t), locale.value)
  : '')
const navigationBarLabels = computed(() => store.getters.getNavigationBarLabels)
const hideLabelsSideBar = computed(() => store.getters.getHideLabelsSideBar)

const definitions = new Map(NAVIGATION_ITEM_DEFINITIONS.map(item => [item.id, item]))

// Use the same availability rules as the side navigation.
const items = computed(() => filterAvailableNavigationItems(store.getters.getNavigationItems, {
  supportsLocalApi: !!process.env.SUPPORTS_LOCAL_API,
  backendPreference: store.getters.getBackendPreference,
  backendFallback: store.getters.getBackendFallback,
  showWatchStats: store.getters.getRememberHistory && store.getters.getEnableWatchStats,
  supportsYtDlp,
  enableTwitchPage: store.getters.getEnableTwitchPage,
})
  .map(id => definitions.get(id))
  .filter(item => item != null)
  .map(item => ({
    ...item,
    // eslint-disable-next-line @intlify/vue-i18n/no-dynamic-keys
    label: t(item.labelKey),
    // eslint-disable-next-line @intlify/vue-i18n/no-dynamic-keys
    shortLabel: t(`Mobile Navigation.${item.id}`),
  })))

// Like the side navigation, pins move the fifth destination into More.
const hasPins = computed(() => {
  if (store.getters.getPinnedChannels.some(channel => supportsYtDlp || !channel.platform)) return true
  const pinnedIds = new Set(store.getters.getPinnedPlaylistIds)
  return pinnedIds.size > 0 && store.getters.getAllPlaylists.some(playlist => pinnedIds.has(playlist._id))
})
const showMobileMore = computed(() => items.value.length > 5 || hasPins.value)
const mobilePrimaryItems = computed(() => showMobileMore.value ? items.value.slice(0, 4) : items.value)
</script>

<style scoped src="./NavigationPreview.css" />

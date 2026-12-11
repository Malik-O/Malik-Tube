import { ref } from 'vue'

/**
 * The newest release newer than the installed build. Only the admin page
 * shows it; everyone else gets no update alerts.
 * @type {import('vue').Ref<{ tagName: string, versionNumber: string } | null>}
 */
export const availableAppUpdate = ref(null)

/** @type {(() => void) | null} opens the release notes of the available update */
let openReleaseNotes = null

/**
 * @param {typeof openReleaseNotes} handler
 */
export function setAppUpdateReleaseNotesHandler(handler) {
  openReleaseNotes = handler
}

/** Opens the release notes prompt of the available update, if any. */
export function openAppUpdateReleaseNotes() {
  if (availableAppUpdate.value !== null) openReleaseNotes?.()
}

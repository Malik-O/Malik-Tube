// Launchers on iOS and Pixel phones show only three shortcuts.
const shortcuts = [
  { id: 'userplaylists', path: '/userplaylists', androidIcon: 'ic_shortcut_playlists', iosIcon: 'bookmark.fill' },
  { id: 'history', path: '/history', androidIcon: 'ic_shortcut_history', iosIcon: 'clock.arrow.circlepath' },
  // Downloads opens in the settings window, so it has no path.
  { id: 'downloads', androidIcon: 'ic_shortcut_downloads', iosIcon: 'arrow.down.to.line' },
]

export function createAppShortcuts(labels) {
  return shortcuts.map(({ path, ...shortcut }) => ({ ...shortcut, title: labels[shortcut.id] }))
}

/**
 * @param {unknown} shortcutId
 * @returns {string | null}
 */
export function getAppShortcutPath(shortcutId) {
  return shortcuts.find(shortcut => shortcut.id === shortcutId)?.path ?? null
}

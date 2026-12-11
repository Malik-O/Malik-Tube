// Safari added AbortSignal.any() in 18.4 and AbortSignal.timeout() in 16.4.
// Older WebViews lack them, so provide them before the app's modules run.
// Imported first by the renderer entry; a no-op where the natives exist.

if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.any !== 'function') {
  /**
   * @param {AbortSignal[]} signals
   * @returns {AbortSignal}
   */
  AbortSignal.any = function any(signals) {
    const controller = new AbortController()
    const sources = []
    const onAbort = (event) => {
      for (const source of sources) source.removeEventListener('abort', onAbort)
      controller.abort(event.target.reason)
    }
    for (const signal of signals) {
      if (!signal) continue
      if (signal.aborted) {
        controller.abort(signal.reason)
        break
      }
      sources.push(signal)
      signal.addEventListener('abort', onAbort, { once: true })
    }
    return controller.signal
  }
}

if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout !== 'function') {
  /**
   * @param {number} milliseconds
   * @returns {AbortSignal}
   */
  AbortSignal.timeout = function timeout(milliseconds) {
    const controller = new AbortController()
    setTimeout(() => controller.abort(new DOMException('The operation timed out', 'TimeoutError')), milliseconds)
    return controller.signal
  }
}

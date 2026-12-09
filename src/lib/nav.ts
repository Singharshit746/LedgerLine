export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function navigate(to: string): void {
  const url = new URL(to, window.location.origin)
  window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`)
  window.dispatchEvent(new PopStateEvent('popstate'))
  const motion = prefersReducedMotion() ? 'auto' : 'smooth'
  window.setTimeout(() => {
    if (url.hash) {
      const target = document.querySelector(url.hash)
      if (target instanceof HTMLElement) {
        target.scrollIntoView({ behavior: motion, block: 'start' })
        return
      }
    }
    window.scrollTo({ top: 0, behavior: motion })
  }, 0)
}

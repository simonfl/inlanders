type MapActions = {
  locate: (e: PointerEvent) => number
  hover: (site: number) => void
  select: (site: number) => void
  pan: (dx: number, dy: number) => void
  scale: (factor: number) => void
}

// One map lives for the lifetime of a level page. Keep its contacts local:
// a missed release must never turn the next swipe into half of a pinch.
export function mapGestures(surface: HTMLElement, actions: MapActions) {
  const contacts = new Map<number, { x: number; y: number }>()
  let tap: number | null = null
  let span = 0
  let pinching = false
  const slop = 9 // CSS pixels of drift for taps and overlapping swipes

  function separation() {
    const [a, b] = contacts.values()
    return Math.hypot(a.x - b.x, a.y - b.y)
  }

  function resetPinch() {
    pinching = false
    span = contacts.size === 2 ? separation() : 0
  }

  function reset() {
    contacts.clear()
    tap = null
    resetPinch()
    actions.hover(-1)
  }

  surface.onpointerdown = e => {
    if (e.button !== 0) return
    // A new primary touch means the browser has no earlier touches down.
    if (e.isPrimary && contacts.size) reset()
    if ((e.target as Element).closest('#zoom')) return
    surface.setPointerCapture(e.pointerId)
    tap = contacts.size ? null : actions.locate(e)
    contacts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    resetPinch()
  }
  surface.onpointerleave = () => actions.hover(-1)
  surface.onpointermove = e => {
    const prev = contacts.get(e.pointerId)
    if (!prev) {
      actions.hover(e.pointerType === 'mouse' ? actions.locate(e) : -1)
      return
    }
    const dx = e.clientX - prev.x
    const dy = e.clientY - prev.y
    if (tap !== null && Math.hypot(dx, dy) < slop) return
    tap = null
    actions.hover(-1)
    prev.x = e.clientX
    prev.y = e.clientY
    if (contacts.size === 1) {
      actions.pan(dx, dy)
    } else if (contacts.size === 2) {
      const next = separation()
      if (!pinching && Math.abs(next - span) < slop) return
      // Near coincident contacts magnify tiny movements into huge jumps.
      const floor = 32
      actions.scale(Math.max(floor, next) / Math.max(floor, span))
      span = next
      pinching = true
    }
  }

  function finish(e: PointerEvent) {
    if (!contacts.delete(e.pointerId)) return
    const target = tap
    tap = null
    resetPinch()
    if (e.type === 'pointerup' && target !== null) actions.select(target)
  }
  surface.onpointerup = surface.onpointercancel = finish
  // After a pinch and a level change, mobile Chrome emulation can deliver
  // only a click to the new map. Listening at the window restores the full
  // touch stream. Clear any mouse hover but leave all gestures to pointers.
  window.addEventListener('touchstart', () => actions.hover(-1), { capture: true, passive: true })
  // pointerup already selects a lot. A touch browser can then send a click
  // to the button that just appeared under the finger in the new sheet.
  // Keep native clicks for the zoom strip, which uses ordinary buttons.
  surface.addEventListener('touchend', e => {
    if (!(e.target as Element).closest('#zoom')) e.preventDefault()
  }, { passive: false })
  surface.onlostpointercapture = e => {
    // A child's implicit capture can transfer to the map and bubble here.
    if (e.target === surface) finish(e)
  }
  window.addEventListener('blur', reset)
  window.addEventListener('pagehide', reset)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) reset()
  })
  surface.onwheel = e => {
    e.preventDefault()
    actions.scale(e.deltaY > 0 ? 0.91 : 1.1)
  }
}

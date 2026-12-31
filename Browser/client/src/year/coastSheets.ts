import './coastSheets.css'

// A small two-colour woodcut at the edge of each opening page. No images
// to download when switching to a different village offline.
export function frontispiece(level: 4 | 5 | 6) {
  const mill = '<path d="M9 30l19-16 21 16zm3 2h31v18H12z"/>' +
    '<path d="M18 36h6v6h-6zM31 36h6v14h-6z" fill="#fff5d9"/>' +
    '<circle cx="48" cy="42" r="12" fill="#fff5d9" stroke="currentColor" stroke-width="3"/>' +
    '<path d="M36 42h24M48 30v24M39 33l18 18m-18 0 18-18" stroke="currentColor" stroke-width="2"/>' +
    '<circle cx="48" cy="42" r="3.5"/>'
  const boat = '<path d="M12 48h40l-6 6H19zM33 46V16L15 45zm3-22v21h14z"/><path stroke="currentColor" stroke-width="1.6" d="M34 46V12l11 3-11 2"/>'
  const parish = '<path d="M20 49V29l6-7 6 7v20zm-2-21 8-18 8 18zm13 3h19l9 10H31zm2 11h22v7H33z"/><path stroke="currentColor" stroke-width="1.5" d="M26 6v9m-3-6h6"/>'
  return '<svg aria-hidden="true" class="frontispiece" viewBox="0 0 100 64" fill="currentColor">' +
    '<circle cx="46" cy="24" r="16" fill="#edbc70"/>' +
    '<path fill="#acc1a0" d="M0 45Q22 28 36 33T66 31T100 20V49H0z"/>' +
    '<path d="M50 53Q70 40 100 43v10zM66 47l8-24 8 24zm11 0 9-34 9 34zm-22 3 6-17 6 17z"/>' +
    (level === 6 ? mill : level === 5 ? boat : parish) +
    '<path d="M7 57h35m4 1h23m-42 3h29m19-5h17" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"/></svg>'
}

export function soundSwitch(label: string, on: boolean, change: (value: boolean) => void) {
  const button = document.createElement('button')
  button.setAttribute('role', 'switch')
  button.className = 'sound-switch'
  button.textContent = label
  const state = document.createElement('span')
  state.setAttribute('aria-hidden', 'true')
  button.append(state)
  function paint(active: boolean) {
    button.setAttribute('aria-checked', String(active))
    state.textContent = active ? 'On' : 'Off'
  }
  paint(on)
  button.onclick = () => {
    on = !on
    change(on)
    paint(on)
  }
  return {
    button,
    mute(muted: boolean) {
      button.disabled = muted
      paint(!muted && on)
    },
  }
}

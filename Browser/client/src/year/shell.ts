// Shared settlement shell utilities used by all six chapters and the St. Lawrence campaign map.
import { preference } from './checkpoint.ts'
import { soundSwitch } from './coastSheets.ts'
import { RiverMusic } from './riverMusic.ts'
import { VillageSound } from '../workSound.ts'

export function stateChecksum(state: unknown) {
  let h = 17
  for (const c of JSON.stringify(state)) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0
  return h.toString(16)
}

export const fmtClock = (s: number) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')

export function uiButton(label: string, sub: string, handler: () => void, disabled = false) {
  const b = document.createElement('button')
  b.textContent = label
  if (sub) {
    const detail = document.createElement('small')
    detail.textContent = sub
    b.append(detail)
  }
  b.disabled = disabled
  b.onclick = handler
  return b
}

// Guard accidental rapid double-taps when a newly exposed action appears under the finger.
export function installTapGuard(root: Element, guardSelector: string) {
  let tap: { x: number; y: number; time: number; button: Element } | undefined
  root.addEventListener(
    'click',
    event => {
      if (!(event instanceof MouseEvent) || !event.detail || !(event.target instanceof Element)) return
      const btn = event.target.closest('button')
      if (!btn) return
      if (
        tap &&
        event.timeStamp - tap.time < 400 &&
        Math.hypot(event.clientX - tap.x, event.clientY - tap.y) < 22 &&
        (btn.id === 'play' || (btn !== tap.button && btn.matches(guardSelector)))
      ) {
        event.stopPropagation()
        return
      }
      tap = { x: event.clientX, y: event.clientY, time: event.timeStamp, button: btn }
    },
    true
  )
}

export function registerOfflineWorker(onReady: () => void, onConnectivity?: () => void) {
  if (onConnectivity) {
    window.addEventListener('online', onConnectivity)
    window.addEventListener('offline', onConnectivity)
  }
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    // The installed worker still serves offline when its update cannot run.
    navigator.serviceWorker.ready.then(onReady).catch(() => {})
    navigator.serviceWorker.register('/seasons/sw.js', { scope: '/seasons/', updateViaCache: 'none' }).catch(() => {})
  }
}

export function createAudioRig() {
  let audio: AudioContext | undefined
  let sounds: VillageSound | undefined
  let music: RiverMusic | undefined
  let enabled = preference('year-audio')
  let scoreOn = preference('year-music')

  function unlock() {
    if (!enabled) return
    audio ??= new AudioContext()
    sounds ??= new VillageSound(audio)
    music ??= new RiverMusic(audio)
    if (audio.state !== 'running') void audio.resume()
  }

  function suspend() {
    void audio?.suspend()
  }

  function controls() {
    const musicSwitch = soundSwitch('Music', scoreOn, value => {
      scoreOn = value
      preference('year-music', scoreOn)
      if (scoreOn) unlock()
    })
    musicSwitch.mute(!enabled)
    const master = soundSwitch('Sound', enabled, value => {
      enabled = value
      musicSwitch.mute(!value)
      preference('year-audio', enabled)
      if (enabled) unlock()
      else suspend()
    })
    return [master.button, musicSwitch.button]
  }

  return {
    get enabled() { return enabled },
    get scoreOn() { return scoreOn },
    get audible() { return scoreOn && enabled && !document.hidden },
    get sounds() { return sounds },
    get music() { return music },
    unlock,
    suspend,
    controls,
  }
}

export function watchFrameActivity(
  surface: Element,
  modal: HTMLDialogElement,
  reducedMotion: MediaQueryList,
  onTouch: () => void
) {
  window.addEventListener('resize', onTouch)
  modal.addEventListener('close', onTouch)
  reducedMotion.addEventListener('change', onTouch)
  surface.addEventListener('pointerdown', onTouch, { passive: true })
  surface.addEventListener('pointermove', onTouch, { passive: true })
  surface.addEventListener('wheel', onTouch, { passive: true })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) onTouch()
  })
}

export function mountOpeningStill(canvas: HTMLCanvasElement, modal: HTMLDialogElement) {
  // Hold a still of the rendered camp while the native modal covers WebGL.
  const still = document.createElement('canvas')
  still.id = 'arrival'
  still.setAttribute('aria-hidden', 'true')
  still.width = canvas.width
  still.height = canvas.height
  const context = still.getContext('2d')
  if (!context) return
  context.drawImage(canvas, 0, 0)
  canvas.after(still)
  modal.addEventListener('close', () => still.remove(), { once: true })
}

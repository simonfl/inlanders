// Run with node --experimental-strip-types Browser/gesture-checks.mjs
import assert from 'node:assert/strict'
import { mapGestures } from './client/src/year/mapGestures.ts'

globalThis.window = new EventTarget()
globalThis.document = new EventTarget()
const map = Object.assign(new EventTarget(), { setPointerCapture() {}, closest: () => null })
const selected = [], pans = [], zooms = []
let hovered = -1
mapGestures(map, {
  locate: () => 0,
  hover(site) { hovered = site },
  select: site => selected.push(site),
  pan: (dx, dy) => pans.push([dx, dy]),
  scale: ratio => zooms.push(ratio)
})
function send(type, pointerId, clientX = 100, isPrimary = true, target = map) {
  map['on' + type]({ type, pointerId, clientX, clientY: 200, pointerType: 'touch', isPrimary, target, button: 0 })
}

// Touch begins after pointerdown. Clearing hover must preserve the new contact.
map.onpointermove({ pointerType: 'mouse', pointerId: 9 })
assert.equal(hovered, 0)
send('pointerdown', 10)
assert.equal(window.dispatchEvent(new Event('touchstart', { cancelable: true })), true)
assert.equal(hovered, -1)
send('pointermove', 10, 153)
send('pointerup', 10, 153)
assert.deepEqual(pans.splice(0), [[53, 0]])

// The browser can lose the release, or even the capture-loss notification.
for (const interruption of ['missing', 'lostpointercapture', 'pointercancel', 'blur', 'pagehide', 'hidden']) {
  send('pointerdown', 1)
  if (interruption === 'hidden') {
    document.hidden = true
    document.dispatchEvent(new Event('visibilitychange'))
    document.hidden = false
  } else if (interruption === 'pagehide' || interruption === 'blur') {
    window.dispatchEvent(new Event(interruption))
  } else if (interruption !== 'missing') {
    send(interruption, 1)
  }
  if (interruption !== 'missing') send('pointerup', 1)
  send('pointerdown', 2, 195)
  send('pointermove', 2, 207)
  send('pointermove', 2, 271)
  send('pointerup', 2, 271)
  assert.deepEqual(pans.splice(0), [[12, 0], [64, 0]], interruption)
  assert.deepEqual(zooms, [], interruption)
  assert.deepEqual(selected, [], interruption)
}

// A second finger cancels tapping, but slight drift does not initiate zoom.
send('pointerdown', 3)
send('pointerdown', 4, 200, false)
send('pointermove', 4, 205, false)
assert.deepEqual(zooms, [])
send('pointermove', 4, 240, false)
send('pointermove', 4, 170, false)
assert.deepEqual(zooms, [1.4, 0.5])
send('lostpointercapture', 3)
send('pointermove', 4, 185, false)
send('pointerup', 4, 185, false)
assert.deepEqual(pans, [[15, 0]])
assert.deepEqual(selected, [])

// A pin transferring capture to its parent must not cancel a valid tap.
send('pointerdown', 5)
send('lostpointercapture', 5, 100, true, {})
send('pointermove', 5, 105)
send('pointerup', 5, 105)
send('lostpointercapture', 5)
send('pointerdown', 6, 100, true, { closest: () => true })
send('pointerup', 6)
assert.deepEqual(selected, [0])
// Opening a sheet must not activate a button within it on the same touch.
const release = () => map.dispatchEvent(new Event('touchend', { cancelable: true }))
assert.equal(release(), false)
map.closest = selector => selector === '#zoom' ? map : null
assert.equal(release(), true)
console.log('Map gestures passed: interruption recovery, pinch, pan, tap and controls')

import type { LotGame, LotJob, LotResource } from './longLots.ts'

// A small illustrated key for the coast. Keep the words beside the drawings.
const marks = {
  food: '<path d="M2 5l5 3Q14 1 22 11Q15 21 7 14l-5 3 1-6z" fill="#75a7a1"/><path d="M16 7q-4 4 0 8M9 10l2 1-2 1"/><circle cx="18" cy="10" r=".75"/>',
  logs: '<path d="M4 10l12-7q7-1 6 8l-13 9z" fill="#a5693f"/><ellipse cx="7" cy="15" rx="5" ry="6" fill="#e8b576"/><path d="M6 13q4 0 2 4m3-6 8-5"/>',
  grain: '<path d="M5 22L18 4"/><path fill="#e4ad45" d="M9 17q-7-2-5-8 6 2 5 8 4-5 9-3-2 5-9 3zm4-6q-6-3-4-8 5 2 4 8 3-5 9-3-2 5-9 3zm2-4q0-6 6-6-1 6-6 6z"/>',
  planks: '<path d="M2 13L14 4l8 3v4l-12 9-8-3z" fill="#daa464"/><path d="M2 13l8 3 12-9-8-3z" fill="#f6c986"/><path d="M10 16v4M7 13l7-5"/>',
  stone: '<path d="M2 16l4-9 9-3 6 6 1 7-12 3z" fill="#a0afb4"/><path d="M6 7l7 5 8-2M13 12l-3 8" fill="#748687"/>',
  water: '<path d="M2 9q2-4 5 0t5 0t5 0t5 0M2 16q2-4 5 0t5 0t5 0t5 0"/>',
  hill: '<path d="M1 19l9-15 5 8 3-4 5 11zm5-8 4 1 3-2M10 19l5-7"/>',
  pine: '<path d="M12 2L6 10h3l-6 8h18l-6-8h3z" fill="currentColor"/><path d="M12 18v4"/>',
  boat: '<path d="M2 16h20l-4 5H6z" fill="currentColor"/><path d="M11 3v10H3zM14 6v7h6z"/>',
  paper: '<path d="M4 3h15q4 0 3 5h-5m1-5v15H7l-2 3V4M2 17h13q0 5 3 4H5q-3 0-3-4zM8 8h6m-6 4h4"/>',
  sun: '<circle cx="12" cy="12" r="5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  home: '<path d="M2 11l10-9 10 9M5 9v12h5v-7h4v7h5V9"/>',
  flag: '<path d="M5 22V3c4-4 8 4 15 0v10c-7 4-11-4-15 0"/>',
}

function icon(key: keyof typeof marks) {
  return '<svg class="engraving" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">' + marks[key] + '</svg>'
}

export function decorateCoast(root: Element) {
  const home = root.querySelector('#zoom button:last-child')!
  home.innerHTML = icon('home')
  root.querySelector('#mark')!.innerHTML = icon('flag') + ' Mark'
  root.querySelector('#news')!.setAttribute('role', 'status')
}

export function markRoutes(buttons: HTMLButtonElement[], headland: boolean, sleep: boolean) {
  const keys = ['water', 'hill', 'pine', sleep ? 'sun' : headland ? 'boat' : 'paper'] as const
  buttons.forEach((b, i) => b.insertAdjacentHTML('afterbegin', icon(keys[i])))
}

// Keep stock numerals stable as the clock advances. Animate a delivery once,
// even when several people come home during a single accelerated frame.
export function stockDisplay(stores: HTMLElement) {
  const keys: LotResource[] = ['food', 'logs', 'grain', 'planks', 'stone']
  const entries = keys.map(key => {
    const cell = document.createElement('span')
    cell.innerHTML = '<span class="stock-label">' + icon(key) + key + '</span><b></b>'
    stores.append(cell)
    return { key, cell, amount: cell.querySelector('b')!, previous: Infinity }
  })
  return (game: LotGame, food: number, logs: number, holding: boolean, animate: boolean) => {
    for (const entry of entries) {
      const { key, amount, cell } = entry
      const value = game.stock[key]
      const target = key === 'food' ? food : key === 'logs' ? logs : 0
      const reserve = target ? '<span class="target">/' + target + '</span>' : ''
      const held = holding && key === 'grain' ? '<span class="held" aria-label="Hold four grain"> · hold 4</span>' : ''
      const label = value + reserve + held
      if (amount.innerHTML !== label) amount.innerHTML = label
      amount.classList.toggle('low', value < target)
      if (animate && value > entry.previous) {
        cell.getAnimations().forEach(a => a.cancel())
        cell.animate([{ backgroundColor: '#ffcf68' }, { backgroundColor: 'transparent' }], { duration: 840, easing: 'ease-out' })
      }
      entry.previous = value
    }
  }
}

export function workProgress(job: LotJob) {
  return Math.round(100 * job.age / (job.work + 2 * job.walk)) + '%'
}

import type { LotBuilding, LotGame, LotPlot, LotResource, LotSite } from './longLots.ts'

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
  anchor: '<circle cx="12" cy="5" r="3"/><path d="M12 8v13M7 10h10M2 14q10 14 20 0M2 18v-5l5 1m15 4v-5l-5 1"/>',
  fertile: '<path d="M12 2q2 8 10 10-8 2-10 10-2-8-10-10Q10 10 12 2Z" fill="currentColor"/>',
  rock: '<path d="M2 17l4-9 8-4 8 9-3 6H5zM6 8l7 4 5-3m-5 3-2 7"/>',
  open: '<path d="M12 4v16M4 12h16" stroke-width="2.6"/>',
  oven: '<path d="M2 20v-6a10 10 0 0 1 20 0v6zM8 20v-5a4 4 0 0 1 8 0v5"/>',
  work: '<path d="M5 3h14M5 21h14M7 3v5l10 8v5M17 3v5L7 16v5"/>',
  route: '<path d="M4 19l5-14 6 6 5-7"/><circle cx="4" cy="19" r="1.5" fill="currentColor"/><circle cx="20" cy="4" r="1.5" fill="currentColor"/>',
  beds: '<path d="M3 18v-7h18v7M3 14h18M6 11V9h5v2"/>',
  wheel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M12 2v20M2 12h20M5 5l14 14M5 19 19 5"/>',
  bridge: '<path d="M2 14h20M4 20V6m16 14V6M4 8q8 4 16 0M7 19q5-8 10 0M12 10v4"/>',
}

export type EngravingKey = keyof typeof marks

export function engraving(key: EngravingKey) {
  return '<svg class="engraving" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">' + marks[key] + '</svg>'
}

const buildings: Record<LotBuilding, keyof typeof marks> = {
  pier: 'water', wharf: 'anchor', yard: 'pine', field: 'grain', oven: 'oven',
  mill: 'planks', granary: 'home', house: 'home', quarry: 'rock', hall: 'flag',
  waterMill: 'planks', gristMill: 'grain', bridge: 'bridge',
}

function siteMark(site: LotSite, plot: LotPlot): keyof typeof marks {
  if (plot.building) return buildings[plot.building]
  if (site.terrain === 'camp') return 'home'
  if (site.terrain === 'chute') return 'wheel'
  if (site.terrain === 'span') return 'bridge'
  if (site.terrain === 'landing') return 'boat'
  if (site.terrain === 'shore') return site.shoal ? 'water' : 'anchor'
  if (site.terrain === 'rock') return 'rock'
  if (site.terrain === 'woods' && !plot.cleared) return 'pine'
  return site.fertile ? 'fertile' : 'open'
}

// Quiet pins are still keyboard targets. Keep ink monochrome so they
// disappear with currentColor and reappear on focus, even on iOS.
export function markSite(pin: HTMLButtonElement, site: LotSite, plot: LotPlot, busy: boolean) {
  const symbol = busy ? 'work' : siteMark(site, plot)
  if (pin.dataset.symbol === symbol) return
  pin.innerHTML = engraving(symbol)
  pin.dataset.symbol = symbol
}

export function decorateCoast(root: Element) {
  const home = root.querySelector('#zoom button:last-child')!
  home.innerHTML = engraving('home')
  root.querySelector('#mark')!.innerHTML = engraving('flag') + ' Mark'
  root.querySelector('#news')!.setAttribute('role', 'status')
}

export function markRoutes(buttons: HTMLButtonElement[], level: 4 | 5 | 6, sleep: boolean) {
  const keys = ['water', level === 6 ? 'wheel' : 'hill', 'pine', sleep ? 'sun' : level === 4 ? 'paper' : 'boat'] as const
  buttons.forEach((b, i) => b.insertAdjacentHTML('afterbegin', engraving(keys[i])))
}

type Stores = { food: number; logs: number }

// A winter target is a reserve for the remaining nights, never a storage cap.
// Use the same key on phones, in the desktop sidebar and in the plan.
export function winterTarget(target: number) {
  return target ? '<span class="target" role="img" aria-label="Winter target ' + target + '">❄︎' + target + '</span>' : ''
}

export function winterStrip(stock: Stores, food: number, logs: number, beds?: number) {
  const item = (name: string, amount: number, target: number) =>
    '<b class="' + (amount >= target ? 'ready' : '') + '">' + name + ' ' + amount + winterTarget(target) + '</b>'
  return [item('Food', stock.food, food), item('Logs', stock.logs, logs), ...(beds === undefined ? [] : [beds + ' beds'])].join(' &nbsp; · &nbsp; ')
}

// A policy changes future dispatches. Never imply a load already on the
// road was upgraded, refunded or paid for a second time.
export function quarryNotice(shoring: boolean) {
  return shoring ? 'Shoring on · 4 planks per larger load' : 'Shoring off · No planks on future trips'
}

export function winterPlanHeader(stock: Stores, food: number, logs: number) {
  const amounts = (f: number, l: number) => f + ' food · ' + l + (l === 1 ? ' log' : ' logs')
  return '<b>In store · ' + amounts(stock.food, stock.logs) + '</b><br>' +
    '<b class="winter-goal">❄︎ Winter target · ' + amounts(food, logs) + '</b><br>'
}

// Keep stock numerals stable as the clock advances. Animate a delivery once,
// even when several people come home during a single accelerated frame.
export function stockDisplay(stores: HTMLElement) {
  const keys: LotResource[] = ['food', 'logs', 'grain', 'planks', 'stone']
  const entries = keys.map(key => {
    const cell = document.createElement('span')
    cell.innerHTML = '<span class="stock-label">' + engraving(key) + key + '</span><b></b>'
    stores.append(cell)
    return { key, cell, amount: cell.querySelector('b')!, previous: Infinity }
  })
  return (game: LotGame, food: number, logs: number, holding: boolean, animate: boolean) => {
    for (const entry of entries) {
      const { key, amount, cell } = entry
      const value = game.stock[key]
      const target = key === 'food' ? food : key === 'logs' ? logs : 0
      const held = holding && key === 'grain' ? '<span class="held" aria-label="Hold four grain"> · hold 4</span>' : ''
      const label = value + winterTarget(target) + held
      if (amount.innerHTML !== label) amount.innerHTML = label
      amount.classList.toggle('low', value < target)
      if (animate && value > entry.previous) pulseStore(cell)
      entry.previous = value
    }
  }
}

export function workProgress(job: { age: number; work: number; walk: number }) {
  return Math.round(100 * job.age / (job.work + 2 * job.walk)) + '%'
}

export function pulseStore(cell: HTMLElement) {
  cell.getAnimations().forEach(a => a.cancel())
  cell.animate([{ backgroundColor: '#ffcf68' }, { backgroundColor: 'transparent' }], { duration: 840, easing: 'ease-out' })
}

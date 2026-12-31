import type { LotGame, LotGoods, LotResource } from './longLots.ts'
import { engraving } from './coastHud.ts'
import './convoySheet.css'

// Show the cargo itself. Food set aside at home cannot also fill a canoe.
export function cargoTallies(game: LotGame, cargo: LotGoods) {
  const row = document.createElement('span')
  row.className = 'cargo-tallies'
  for (const key of Object.keys(cargo) as LotResource[]) {
    const need = cargo[key]
    if (!need) continue
    const available = Math.max(0, game.stock[key] - (key === 'food' ? game.population : 0))
    const item = document.createElement('span')
    item.className = available >= need ? 'packed' : 'short'
    item.style.setProperty('--loaded', Math.min(100, 100 * available / need) + '%')
    item.innerHTML = engraving(key) + '<b>' + Math.min(need, available) + '/' + need + '</b><small>' + key + '</small>'
    row.append(item)
  }
  return row
}

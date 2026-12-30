import { headlandSites, hearthLot, lotDist, type LotPoint } from './longLots.ts'

// South is negative Z. The central tongue is broad enough for a gathering on the
// shingle. The flanks level out before the far edge of the ground mesh.
export function headlandShoreZ(x: number) {
  const ax = Math.abs(x)
  const flank = Math.max(0, Math.min(1, (ax - 9.3) / 7))
  const point = 4.45 * Math.exp(-Math.pow((x + 0.12) / 3.38, 4))
  const arms = 2.25 * Math.exp(-Math.pow((ax - 9.45) / 1.65, 2))
  return -5.1 - 0.3 * Math.sin(x * 0.3) + 0.08 * Math.cos(x * 2.52) -
    point - arms + 12 * flank * flank * (3 - 2 * flank)
}

export const pointFork = { x: -0.18, z: -3.25 }

export function landingSpot(i: number) {
  return { x: ((i % 4) - 1.5) * 0.68, z: headlandSites[hearthLot].z + 1.65 + Math.floor(i / 4) * 0.52 }
}

// Keep workers on the point until their route branches to one of the coves.
export function coastWalk(a: LotPoint, b: LotPoint, pct: number) {
  const via = pointFork
  const bend = lotDist(a, via) / (lotDist(a, via) + lotDist(via, b))
  const [from, to, t] = pct < bend ? [a, via, pct / bend] : [via, b, (pct - bend) / (1 - bend)]
  return {
    x: from.x + (to.x - from.x) * t,
    z: from.z + (to.z - from.z) * t,
    yaw: Math.atan2(to.x - from.x, to.z - from.z),
  }
}

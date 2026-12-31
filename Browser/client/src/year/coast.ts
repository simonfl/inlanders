import { headlandSites, hearthLot, lotDist, rapidsLandingLot, rapidsSites, type LotMap, type LotPoint, type LotSite } from './longLots.ts'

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
export const terraceShoreZ = (x: number) => -5.3 + 0.45 * Math.sin(x * 0.28)
export const terraceRoad = (x: number) => ({ x, z: -1.96 + 0.13 * Math.sin(x * 0.72) })
export const rapidsShoreZ = (x: number) =>
  -5.6 - 1.9 * Math.exp(-Math.pow(x / 3.4, 2)) + 0.32 * Math.sin(x * 0.42)

// Pairs gather along the basin road, leaving a lane in front of the store.
const basinSpots = [
  [-1.42, -5.1], [-0.7, -4.95], [0.65, -5.0], [1.45, -5.18],
  [-3.32, -5.28], [-2.67, -5.62], [2.65, -5.32], [3.36, -4.98],
  [-2.16, -4.18], [-1.36, -4.02], [1.48, -4.02], [2.26, -4.15],
]

export function landingSpot(i: number, mode: boolean | LotMap = true) {
  if (mode === 'rapids') {
    const [x, z] = basinSpots[i]
    return { x, z }
  }
  const row = Math.floor(i / 4)
  const baseZ = mode === true || mode === 'headland' ? headlandSites[hearthLot].z + 1.65 : -3.15
  return {
    x: ((i % 4) - 1.5) * 0.69 + (row % 2 ? 0.19 : 0),
    z: baseZ + row * 0.55 + 0.1 * Math.sin(i * 2),
  }
}

// Both routes start just uphill of the camp. The bridge is in the gap
// between Mill green and East pine. The portage goes around the entire rim.
const lowerFork = { x: 0, z: -3.4 }
const southTurn = { x: 2.4, z: -3.1 }
const northTurn = { x: 2.4, z: 3.4 }
export const portage = [lowerFork, southTurn, { x: 6.4, z: -2.55 },
  { x: 8.6, z: 0.2 }, { x: 8.8, z: 2.9 }, { x: 5.2, z: 3.4 }]
const crossing = [lowerFork, southTurn, northTurn]

// The first carrier has already crossed. Take the last bundle to the end
// of the dock while the other neighbors line up along the upper bank.
export const dockArrival = 2.1
export const castOff = dockArrival + 0.55
// One half-turn per dip. Alternate the two canoes, or sweep a single
// steering oar more slowly. The sound and the rig share wall-clock time.
export function paddleStroke(elapsed: number, raft: boolean) {
  return (elapsed - castOff) / (raft ? 1.34 : 0.86)
}

export function convoyWalk(i: number, elapsed: number) {
  const u = rapidsSites[rapidsLandingLot]
  if (i === 0) {
    const t = Math.min(1, elapsed / dockArrival)
    return { t, ...followApproach({ x: -0.9, z: 3.4 }, [
      { x: u.x - 0.12, z: 3.4 }, { x: u.x - 0.2, z: u.z + 0.15 }, { x: u.x - 1.48, z: u.z + 0.15 },
    ], t) }
  }
  const lane = i % 2 ? -0.28 : 0.28
  const x = northTurn.x + lane
  const end = { x: u.x + Math.floor((i - 1) / 2) * 0.56, z: u.z - 2 + (i % 2 ? 0 : 0.84) }
  const t = Math.min(1, elapsed / (1.52 + 0.1 * i))
  const progress = 1 - (1 - t) * (0.64 + i * 0.03)
  return { t, ...followApproach({ x, z: southTurn.z }, [
    { x, z: northTurn.z + 0.36 + lane }, { x: end.x + 0.18, z: northTurn.z + 0.36 + lane }, end,
  ], progress) }
}

// Height above the bridge's center support, including the approach steps.
export function bridgeDeck(z: number) {
  const u = z - 1.5
  if (u < -1.12) return 0.53 + (u + 1.12) * 0.8
  if (u > 1.12) return 0.53 - (u - 1.12) * 0.3
  return 0.53 + 0.24 * Math.cos(u * Math.PI / 2.24)
}

export function rapidsApproach(site: LotSite, bridgeBuilt: boolean): LotPoint[] {
  const { x, z } = site
  if (site.terrain === 'camp') return [site]
  if (site.terrain === 'shore') return [{ x: 0, z: -3.8 }, { x: x * 0.72, z: -3.8 }, site]
  const door = { x, z: z - 1.15 }
  if (z < 1) return [lowerFork, { x: x * 0.75, z: -3.0 }, door]
  if (z < 3) return [lowerFork, { x, z: -3.1 }, { x, z: 0.32 }]
  const entry = bridgeBuilt ? crossing : portage
  if (z < 6.5) return [...entry, { x, z: 3.4 }, door]
  const lane = x < 0 ? -3.5 : 4.8
  return [...entry, { x: lane, z: 3.4 }, { x: lane, z: 7.45 }, { x, z: 7.65 }, door]
}

// Granary shortcuts can join the road from either side. A straight line
// through the mill would put the carrier in the river before the bridge opens.
export function granaryTrip(hub: LotSite, site: LotSite, bridge: boolean) {
  const from = rapidsApproach(hub, bridge)
  const to = rapidsApproach(site, bridge)
  const start = from.pop()!
  const hubUp = hub.z > 3, siteUp = site.z > 3
  if (hubUp === siteUp) {
    if (!hubUp && site.z < 1) return [start, to.at(-1)!]
    if (hubUp && hub.z > 7 && site.z > 7) return [start, from.at(-1)!, ...to.slice(-2)]
    const branch = hubUp ? (bridge ? crossing : portage).length : 1
    return [start, ...from.slice(branch).reverse(), ...to.slice(branch)]
  }
  return [start, ...from.reverse(), ...to.slice(1)]
}

// The road passes between the long lots. On the point the fork runs up
// the spine instead. End on the apron where a worker is visible from above.
export function approach(site: LotSite, headland: boolean): LotPoint[] {
  const {x, z} = site
  if (site.terrain === 'camp') return [site]
  if (site.terrain === 'shore') return headland ? [pointFork, site] : [terraceRoad(x), {x: x + 0.1, z: -2.3}, site]
  const sign = Math.sign(x) || 1
  const door = {x, z: z - 1.21}
  if (z < 1) return headland
    ? [{x: 0, z: -1.95}, {x: x * 0.8, z: -1.87}, door]
    : [terraceRoad(x), door]
  const lane = headland ? 0 : sign * (Math.abs(x) > 5 ? 6.32 : 1.96)
  const path = [headland ? {x: lane, z: -1.95} : terraceRoad(lane), {x: lane + 0.12, z: 0.7}]
  if (z < 6) {
    if (x !== 0) path.push({x: lane, z: 1.8}, {x: x - sign * 0.35, z: 2.07})
  } else {
    const climb = headland ? sign * 2.05 : lane
    path.push({x: climb, z: 2.34}, {x: climb + 0.1, z: 4.3}, {x: climb, z: 5.8},
      {x: x * 0.8 + climb * 0.2, z: 6.6})
  }
  return [...path, door]
}

// Distance along the drawn route determines the pose, never the duration.
export function followApproach(start: LotPoint, path: LotPoint[], fraction: number) {
  let length = lotDist(start, path[0])
  for (let i = 1; i < path.length; i++) length += lotDist(path[i - 1], path[i])
  let remaining = length * fraction
  let a = start
  for (let i = 0; i < path.length; i++) {
    const b = path[i]
    const d = lotDist(a, b)
    if (remaining <= d || i === path.length - 1) {
      const f = d ? Math.min(1, Math.max(0, remaining / d)) : 1
      return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, yaw: Math.atan2(b.x - a.x, b.z - a.z) }
    }
    remaining -= d
    a = b
  }
  throw Error('Empty approach')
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

import './riverMap.css'
import {
  campaignStops,
  chapterLabel,
  chapterUrl,
  lastPlayed,
  nextChapter,
  routeStops,
  sideStops,
  stopMeta,
  type ChapterId,
  type StopMeta,
} from './levels.ts'
import { registerOfflineWorker, stateChecksum } from './shell.ts'
import { fresh, replay, season, seasons, year, type Game, type Trace } from './game.ts'
import { describe, previousGatherings } from './gatherings.ts'
import { roadDay, roadReplay, openOutpostCount, type RoadGame, type RoadTrace } from './winterRoad.ts'
import { lotHoused, lotPillarsDone, lotReplay, lotSeason, lotSeasons, lotYear, type LotGame, type LotTrace } from './longLots.ts'
import { cargoName } from './headland.ts'
import { convoyName } from './rapids.ts'
import { familiesMeta, seigBookedCount, seigQty, seigReplay, seigSeason, seigSeasons, seigYear, type SeigGame, type SeigTrace } from './seigneury.ts'

export type ChapterState = 'unsettled' | 'active' | 'done'

export type ChapterSummary = {
  id: ChapterId
  level: ChapterId
  routeStep?: number
  kind: 'route' | 'side'
  title: string
  detail: string
  unlocks: string
  ruleNote?: string
  state: ChapterState
  badge: string
  stamp: string
  hint?: string
  revision: number
}

// Pin positions (% of 640x240 river valley SVG) tracing west-to-east upriver along the St. Lawrence.
// Spacing guarantees zero 44x44 touch-target overlap down to 375px phone width.
const pinCoords: Record<ChapterId, { x: number; y: number }> = {
  1: { x: 9, y: 74 },
  2: { x: 20, y: 34 },
  4: { x: 31, y: 66 },
  5: { x: 47, y: 74 },
  6: { x: 61, y: 44 },
  3: { x: 75, y: 26 },
  seigneury: { x: 89, y: 62 },
}

function readRaw(key: string): Record<string, unknown> | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw) as Record<string, unknown>
  } catch {
    return null
  }
}

function readStop(stop: StopMeta): ChapterSummary {
  const base: ChapterSummary = {
    id: stop.id,
    level: stop.id,
    routeStep: stop.routeStep,
    kind: stop.kind,
    title: stop.title,
    detail: stop.detail,
    unlocks: stop.unlocks,
    ruleNote: stop.ruleNote,
    state: 'unsettled',
    badge: stop.kind === 'side' ? 'Optional' : 'Unsettled',
    stamp: '',
    revision: 0,
  }
  const saved = readRaw(stop.storage)

  if (stop.id === 1 || stop.id === 2) {
    let g: Game | undefined
    if (saved && saved.trace && typeof saved.time === 'number') {
      try {
        const candidate = replay(saved.trace as Trace, saved.time)
        if (!!candidate.upriver === (stop.id === 2) && stateChecksum(candidate) === saved.sum) g = candidate
      } catch { /* ignore stale or incompatible save */ }
    }
    const rev = typeof saved?.revision === 'number' ? saved.revision : 0
    if (g?.celebrated) {
      const meal = g.meal === 'loaves' ? 'Fresh loaves' : g.meal === 'shared' ? 'Shared catch' : 'Harvest supper'
      const shore = stop.id === 1 ? (g.hallAt === 16 ? 'Island hall' : 'Hearth hall') + ' · ' + meal : 'Bell rung · Year ' + year(g)
      return { ...base, state: 'done', badge: 'Settled', stamp: shore, revision: rev }
    }
    if (g && (g.time > 0 || rev > 0)) {
      return {
        ...base,
        state: 'active',
        badge: 'Year ' + year(g) + ' · ' + seasons[season(g)],
        stamp: g.population + ' neighbors',
        revision: rev,
      }
    }
    if (stop.id === 1) {
      const history = previousGatherings(fresh(false))
      if (history.length) {
        return {
          ...base,
          state: 'done',
          badge: 'Settled',
          stamp: 'Last table · ' + describe(history[0]),
          hint: history.length > 1 ? history.length + ' gatherings remembered' : undefined,
          revision: 0,
        }
      }
    }
    return base
  }

  if (stop.id === 3) {
    let g: RoadGame | undefined
    if (saved && saved.trace && typeof saved.time === 'number') {
      try {
        const candidate = roadReplay(saved.trace as RoadTrace, saved.time)
        if (candidate.road && stateChecksum(candidate) === saved.sum) g = candidate
      } catch { /* ignore stale save */ }
    }
    const rev = typeof saved?.revision === 'number' ? saved.revision : 0
    if (g?.celebrated) {
      const method = g.plan === 'ride' ? 'Sled rescue' : 'Walked home'
      return { ...base, state: 'done', badge: 'Homecoming', stamp: '4 travelers home · ' + method, revision: rev }
    }
    if (g && (g.time > 0 || rev > 0)) {
      return {
        ...base,
        state: 'active',
        badge: 'Day ' + roadDay(g),
        stamp: openOutpostCount(g) + '/3 outposts open',
        revision: rev,
      }
    }
    return base
  }

  if (stop.id === 'seigneury') {
    let g: SeigGame | undefined
    if (saved && saved.trace && typeof saved.time === 'number') {
      try {
        const candidate = seigReplay(saved.trace as SeigTrace, saved.time)
        if (candidate.seigneury && stateChecksum(candidate) === saved.sum) g = candidate
      } catch { /* ignore stale save */ }
    }
    const rev = typeof saved?.revision === 'number' ? saved.revision : 0
    if (g?.celebrated && g.arrival) {
      const pair = g.arrival.families.map(id => familiesMeta[id].title).join(' & ')
      return {
        ...base,
        state: 'done',
        badge: g.arrival.warmWinter ? 'Warm Thaw' : 'Joined',
        stamp: pair + ' · ' + seigQty(g.arrival.sledTrips, 'ice sleds'),
        revision: rev,
      }
    }
    if (g && (g.time > 0 || rev > 0)) {
      return {
        ...base,
        state: 'active',
        badge: 'Year ' + seigYear(g) + ' · ' + seigSeasons[seigSeason(g)],
        stamp: seigBookedCount(g) + '/2 craft households',
        revision: rev,
      }
    }
    return base
  }

  // Levels 4, 5, 6 (longLots engine)
  const expectedMap = stop.id === 6 ? 'rapids' : stop.id === 5 ? 'headland' : undefined
  let g: LotGame | undefined
  if (saved && saved.trace && typeof saved.time === 'number') {
    try {
      const candidate = lotReplay(saved.trace as LotTrace, saved.time)
      if (candidate.lots && candidate.map === expectedMap && stateChecksum(candidate) === saved.sum) g = candidate
    } catch { /* ignore stale save */ }
  }
  const rev = typeof saved?.revision === 'number' ? saved.revision : 0
  if (g?.celebrated) {
    if (stop.id === 4) {
      const pillars = g.arrival?.pillars.length ?? lotPillarsDone(g)
      return {
        ...base,
        state: 'done',
        badge: 'Chartered',
        stamp: 'La Fête des Côtes · ' + pillars + '/3 pillars',
        revision: rev,
      }
    }
    if (stop.id === 5) {
      const sent = (g.boats ?? []).map(b => cargoName(b.action)).join(' & ')
      return {
        ...base,
        state: 'done',
        badge: 'Relieved',
        stamp: sent || 'Two sails sent',
        revision: rev,
      }
    }
    const mill = g.convoy?.mill === 'gristMill' ? 'Gristmill' : 'Water sawmill'
    const convoy = g.convoy ? convoyName(g.convoy.action) : 'Convoy launched'
    const other = g.convoy?.mill === 'gristMill' ? 'Try the water sawmill next' : 'Try the gristmill & log wharf next'
    return {
      ...base,
      state: 'done',
      badge: 'Launched',
      stamp: mill + ' · ' + convoy,
      hint: other,
      revision: rev,
    }
  }
  if (g && (g.time > 0 || rev > 0)) {
    const progress = stop.id === 5
      ? (g.boats?.length ?? 0) + '/2 boats · ' + lotHoused(g) + ' housed'
      : lotHoused(g) + '/10 housed'
    return {
      ...base,
      state: 'active',
      badge: 'Year ' + lotYear(g) + ' · ' + lotSeasons[lotSeason(g)],
      stamp: progress,
      revision: rev,
    }
  }
  return base
}

function riverValleySvg() {
  const fir = (x: number, y: number, s: number, fill: string) =>
    `<path fill="${fill}" transform="translate(${x} ${y}) scale(${s})" d="M0-18L-7-5h4l-6 10h18l-6-10h4z"/>`
  const trees = [
    [28, 128, 1.05, '#294e3f'], [92, 114, 0.9, '#294e3f'], [166, 98, 0.95, '#315947'],
    [224, 112, 0.9, '#294e3f'], [274, 118, 0.95, '#294e3f'], [342, 116, 1.0, '#294e3f'],
    [422, 86, 0.95, '#3b6458'], [492, 92, 1.0, '#3b6458'], [546, 96, 0.95, '#24473a'],
    [608, 100, 0.9, '#24473a'], [122, 214, 1.0, '#1f4034'], [254, 218, 0.95, '#1f4034'],
    [418, 222, 1.0, '#1f4034'], [598, 212, 0.95, '#1f4034'],
  ].map(([x, y, s, c]) => fir(x as number, y as number, s as number, c as string)).join('')

  // Main route curve through pins 1(58,178) -> 4(198,158) -> 5(301,178) -> 6(390,106) -> 3(480,62) -> seig(570,149)
  // Plus side-charter spur from 1(58,178) -> 2(128,82)
  return `<svg class="valley-art" viewBox="0 0 640 240" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f7dfb0"/>
        <stop offset="100%" stop-color="#e9c88b"/>
      </linearGradient>
      <linearGradient id="water" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#357d88"/>
        <stop offset="55%" stop-color="#439398"/>
        <stop offset="100%" stop-color="#53a7ab"/>
      </linearGradient>
    </defs>
    <rect width="640" height="240" fill="url(#sky)"/>
    <circle cx="516" cy="44" r="26" fill="#ed964a" opacity=".88"/>
    <path fill="#a9bc9d" d="M0 78Q92 42 184 62T368 48T544 62L640 44V130H0z"/>
    <path fill="#7a9b80" d="M0 104Q88 74 176 92T364 82T548 84L640 70V165H0z"/>
    <path fill="#dce8ef" d="M432 56Q482 32 536 60Q504 82 464 78z" opacity=".88"/>
    <path fill="#8ea967" d="M0 120Q130 104 268 118T518 104L640 94V240H0z"/>
    <path fill="#c29e5a" d="M168 134l70-12 10 38-72 12z" opacity=".48"/>
    <path stroke="#b48a4b" stroke-width="1.4" d="M184 132l8 36m18-40l8 36m18-39l8 36" opacity=".5"/>
    <path fill="url(#water)" d="M0 198Q98 164 188 166T368 182T522 152Q562 122 640 96V128Q568 158 528 190T362 218T184 202T0 236z"/>
    <path fill="#d8f6f0" d="M366 106l34-12 8 11-36 14z" opacity=".88"/>
    <path fill="#e2f2f5" d="M532 146Q570 132 612 144Q574 166 532 162z" opacity=".68"/>
    <path stroke="#bceee6" stroke-width="2" stroke-linecap="round" fill="none" opacity=".65"
      d="M42 204h34m72-22h28m84 14h32m74 4h28m126-44h28"/>
    <path fill="none" stroke="#9d8358" stroke-width="1.8" stroke-dasharray="3 4" opacity=".78"
      d="M58 178Q92 124 128 82"/>
    <path fill="none" stroke="#c89e64" stroke-width="2.4" stroke-dasharray="5 5" opacity=".88"
      d="M58 178Q126 168 198 158Q252 168 301 178Q350 144 390 106Q436 80 480 62Q528 104 570 149"/>
    ${trees}
  </svg>`
}

function chooseHeroTarget(summaries: ChapterSummary[], recent: ChapterId | null) {
  const byId = new Map(summaries.map(s => [s.id, s]))
  const routeSummaries = routeStops.map(s => byId.get(s.id)!)

  if (recent) {
    const last = byId.get(recent)
    if (last?.state === 'active') {
      return {
        target: last,
        label: 'Continue ' + last.title,
        sub: last.badge + ' · ' + last.stamp,
      }
    }
    if (last?.state === 'done') {
      const nextId = nextChapter(last.id)
      if (nextId !== 'map') {
        const next = byId.get(nextId)!
        if (next.state === 'active') {
          return {
            target: next,
            label: 'Continue ' + next.title,
            sub: next.badge + ' · ' + next.stamp,
          }
        }
        if (next.state === 'unsettled') {
          return {
            target: next,
            label: 'Next · ' + next.title,
            sub: chapterLabel(next.id) + ' · ' + next.unlocks,
          }
        }
      }
    }
  }

  const activeRoute = routeSummaries.find(s => s.state === 'active')
  if (activeRoute) {
    return {
      target: activeRoute,
      label: 'Continue ' + activeRoute.title,
      sub: activeRoute.badge + ' · ' + activeRoute.stamp,
    }
  }

  const activeSide = summaries.find(s => s.kind === 'side' && s.state === 'active')
  if (activeSide) {
    return {
      target: activeSide,
      label: 'Continue ' + activeSide.title,
      sub: activeSide.badge + ' · ' + activeSide.stamp,
    }
  }

  const nextUnsettled = routeSummaries.find(s => s.state === 'unsettled')
  if (nextUnsettled) {
    return {
      target: nextUnsettled,
      label: 'Settle ' + nextUnsettled.title,
      sub: chapterLabel(nextUnsettled.id) + ' · ' + nextUnsettled.unlocks,
    }
  }

  const latest = (recent ? byId.get(recent) : undefined) ?? routeSummaries[routeSummaries.length - 1]
  return {
    target: latest,
    label: 'Revisit ' + latest.title,
    sub: 'All six St. Lawrence route chapters settled',
  }
}

export function startRiverMap(root: Element) {
  document.title = 'Les Habitants · St. Lawrence Route'
  root.className = 'campaign-map'
  const build = document.documentElement.dataset.build || 'dev'
  const summaries = campaignStops.map(readStop)
  const byId = new Map(summaries.map(s => [s.id, s]))
  const routeSummaries = routeStops.map(s => byId.get(s.id)!)
  const sideSummaries = sideStops.map(s => byId.get(s.id)!)
  const routeCompleted = routeSummaries.filter(s => s.state === 'done').length
  const sideCompleted = sideSummaries.filter(s => s.state === 'done').length
  const recent = lastPlayed()
  const hero = chooseHeroTarget(summaries, recent)

  let offlineReady = false
  root.innerHTML = `
    <div class="map-shell">
      <div class="map-top" role="banner">
        <div>
          <span class="map-kicker">NEW FRANCE · ST. LAWRENCE VALLEY</span>
          <h1>Les Habitants</h1>
        </div>
        <div class="map-tally" aria-label="${routeCompleted} of ${routeSummaries.length} route chapters settled">
          <b>${routeCompleted}/${routeSummaries.length}</b>
          <small>${sideCompleted ? 'route · +' + sideCompleted + ' side' : 'settled'}</small>
        </div>
      </div>

      <section class="valley-frame" aria-label="St. Lawrence river map">
        ${riverValleySvg()}
        <div class="valley-pins">
          ${summaries
            .map(s => {
              const p = pinCoords[s.id]
              const meta = stopMeta(s.id)
              const mark = s.state === 'done' ? '✓' : s.routeStep !== undefined ? String(s.routeStep) : '★'
              const pinClass = `valley-pin ${s.state}${s.kind === 'side' ? ' side' : ''}`
              return `<button class="${pinClass}" data-map-level="${s.id}" style="left:${p.x}%;top:${p.y}%" aria-label="${chapterLabel(s.id)} (${s.badge})">
                <span class="pin-dot">${mark}</span>
                <span class="pin-tag">${meta.short}</span>
              </button>`
            })
            .join('')}
        </div>
      </section>

      <section class="map-hero">
        <button class="hero-btn" data-open-level="${hero.target.id}"${hero.target.id === 'seigneury' ? ' data-open-seigneury="true"' : ''}>
          <span>${hero.label}</span>
          <small>${hero.sub}</small>
        </button>
      </section>

      <section class="chapter-grid" aria-label="St. Lawrence route">
        ${routeSummaries
          .map(
            s => `<button class="chapter-card ${s.state}${recent === s.id ? ' recent' : ''}" data-open-level="${s.id}"${s.id === 'seigneury' ? ' data-open-seigneury="true"' : ''}>
              <div class="card-head">
                <span class="card-num">Chapter ${s.routeStep}</span>
                <span class="card-badge ${s.state}">${s.state === 'done' ? '✓ ' : ''}${s.badge}</span>
              </div>
              <h2>${s.title}</h2>
              <p class="card-detail">${s.detail}</p>
              <p class="card-unlock"><b>New here:</b> ${s.unlocks}</p>
              ${s.ruleNote ? `<p class="card-rule">${s.ruleNote}</p>` : ''}
              ${s.stamp ? `<p class="card-stamp">${s.stamp}</p>` : ''}
              ${s.hint ? `<p class="card-hint">${s.hint}</p>` : ''}
            </button>`
          )
          .join('')}
      </section>

      <section class="side-section" aria-label="Optional side charter">
        <div class="side-heading">Optional Side Charter · Play any time</div>
        ${sideSummaries
          .map(
            s => `<button class="chapter-card side-card ${s.state}${recent === s.id ? ' recent' : ''}" data-open-level="${s.id}">
              <div class="side-main">
                <div class="card-head">
                  <span class="card-num">★ Side charter · Recommended after Two shores</span>
                  <span class="card-badge ${s.state}">${s.state === 'done' ? '✓ ' : ''}${s.badge}</span>
                </div>
                <h2>${s.title}</h2>
                <p class="card-detail">${s.detail}</p>
                <p class="card-unlock"><b>Adds:</b> ${s.unlocks}</p>
                ${s.stamp ? `<p class="card-stamp">${s.stamp}</p>` : ''}
              </div>
            </button>`
          )
          .join('')}
      </section>

      <div class="map-foot" role="contentinfo">
        <span id="map-status">All chapters open · Saves stay on this device · Build ${build}</span>
        <button id="earlier-link" class="link-btn">Earlier prototypes</button>
      </div>
    </div>
  `

  const parseId = (raw: string | undefined): ChapterId =>
    raw === 'seigneury' ? 'seigneury' : (Number(raw) as ChapterId)

  const openStop = (id: ChapterId) => location.assign(chapterUrl(id))
  root.querySelectorAll<HTMLButtonElement>('[data-open-level]').forEach(btn => {
    btn.onclick = () => openStop(parseId(btn.dataset.openLevel))
  })
  root.querySelectorAll<HTMLButtonElement>('[data-map-level]').forEach(pin => {
    const id = parseId(pin.dataset.mapLevel)
    pin.onclick = () => openStop(id)
    pin.onmouseenter = () => {
      root.querySelector<HTMLElement>(`.chapter-card[data-open-level="${id}"]`)?.classList.add('lit')
    }
    pin.onmouseleave = () => {
      root.querySelector<HTMLElement>(`.chapter-card[data-open-level="${id}"]`)?.classList.remove('lit')
    }
  })

  const earlier = root.querySelector<HTMLButtonElement>('#earlier-link')!
  const statusEl = root.querySelector<HTMLElement>('#map-status')!
  const updateStatus = () => {
    earlier.disabled = !navigator.onLine
    statusEl.textContent =
      (offlineReady ? 'Ready offline' : 'All chapters open · Saves stay on this device') +
      (navigator.onLine ? '' : ' · Offline') +
      ' · Build ' +
      build
  }
  earlier.onclick = () => location.assign('/?scenario=camp-home')
  updateStatus()
  registerOfflineWorker(
    () => {
      offlineReady = true
      updateStatus()
    },
    updateStatus
  )

  Object.assign(window, {
    inlandersMap: {
      summary: () => structuredClone(summaries),
      heroTarget: () => hero.target.id,
      lastPlayed: () => recent,
    },
  })

  root.removeAttribute('inert')
  document.getElementById('loading')?.remove()
}

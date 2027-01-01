import './riverMap.css'
import { chapters, chapterUrl, type ChapterLevel } from './levels.ts'
import { registerOfflineWorker, stateChecksum } from './shell.ts'
import { fresh, replay, season, seasons, year, type Game, type Trace } from './game.ts'
import { describe, previousGatherings } from './gatherings.ts'
import { roadDay, roadReplay, openOutpostCount, type RoadGame, type RoadTrace } from './winterRoad.ts'
import { lotHoused, lotPillarsDone, lotReplay, lotSeason, lotSeasons, lotYear, type LotGame, type LotTrace } from './longLots.ts'
import { cargoName } from './headland.ts'
import { convoyName } from './rapids.ts'
import { familiesMeta, seigBookedCount, seigQty, seigReplay, seigSeason, seigSeasons, seigYear, type SeigGame, type SeigTrace } from './seigneury.ts'
import { seigneuryStorage } from './seigneuryController.ts'

export type ChapterState = 'unsettled' | 'active' | 'done'

export type ChapterSummary = {
  level: ChapterLevel
  title: string
  detail: string
  state: ChapterState
  badge: string
  stamp: string
  hint?: string
  revision: number
}

// Pin positions (% of 640x240 river valley SVG) tracing west-to-east upriver along the St. Lawrence.
const pinCoords: Record<ChapterLevel, { x: number; y: number; short: string }> = {
  1: { x: 14, y: 71, short: 'Two shores' },
  2: { x: 28, y: 55, short: 'Cap aux Pins' },
  3: { x: 42, y: 31, short: 'Winter road' },
  4: { x: 56, y: 63, short: 'Long lots' },
  5: { x: 72, y: 69, short: 'Pointe-aux-Roches' },
  6: { x: 86, y: 44, short: 'Sault-au-Moulin' },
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

function readChapter(level: ChapterLevel, title: string, detail: string, storage: string): ChapterSummary {
  const base: ChapterSummary = { level, title, detail, state: 'unsettled', badge: 'Unsettled', stamp: '', revision: 0 }
  const saved = readRaw(storage)

  if (level === 1 || level === 2) {
    let g: Game | undefined
    if (saved && saved.trace && typeof saved.time === 'number') {
      try {
        const candidate = replay(saved.trace as Trace, saved.time)
        if (!!candidate.upriver === (level === 2) && stateChecksum(candidate) === saved.sum) g = candidate
      } catch { /* ignore stale or incompatible save */ }
    }
    const rev = typeof saved?.revision === 'number' ? saved.revision : 0
    if (g?.celebrated) {
      const meal = g.meal === 'loaves' ? 'Fresh loaves' : g.meal === 'shared' ? 'Shared catch' : 'Harvest supper'
      const shore = level === 1 ? (g.hallAt === 16 ? 'Island hall' : 'Hearth hall') + ' · ' + meal : 'Bell rung · Year ' + year(g)
      return { level, title, detail, state: 'done', badge: 'Settled', stamp: shore, revision: rev }
    }
    if (g && (g.time > 0 || rev > 0)) {
      return {
        level, title, detail, state: 'active',
        badge: 'Year ' + year(g) + ' · ' + seasons[season(g)],
        stamp: g.population + ' neighbors',
        revision: rev,
      }
    }
    if (level === 1) {
      const history = previousGatherings(fresh(false))
      if (history.length) {
        return {
          level, title, detail, state: 'done', badge: 'Settled',
          stamp: 'Last table · ' + describe(history[0]),
          hint: history.length > 1 ? history.length + ' gatherings remembered' : undefined,
          revision: 0,
        }
      }
    }
    return base
  }

  if (level === 3) {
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
      return { level, title, detail, state: 'done', badge: 'Homecoming', stamp: '4 travelers home · ' + method, revision: rev }
    }
    if (g && (g.time > 0 || rev > 0)) {
      return {
        level, title, detail, state: 'active',
        badge: 'Day ' + roadDay(g),
        stamp: openOutpostCount(g) + '/3 outposts open',
        revision: rev,
      }
    }
    return base
  }

  // Levels 4, 5, 6 (longLots engine)
  const expectedMap = level === 6 ? 'rapids' : level === 5 ? 'headland' : undefined
  let g: LotGame | undefined
  if (saved && saved.trace && typeof saved.time === 'number') {
    try {
      const candidate = lotReplay(saved.trace as LotTrace, saved.time)
      if (candidate.lots && candidate.map === expectedMap && stateChecksum(candidate) === saved.sum) g = candidate
    } catch { /* ignore stale save */ }
  }
  const rev = typeof saved?.revision === 'number' ? saved.revision : 0
  if (g?.celebrated) {
    if (level === 4) {
      const pillars = g.arrival?.pillars.length ?? lotPillarsDone(g)
      return {
        level, title, detail, state: 'done', badge: 'Chartered',
        stamp: 'La Fête des Côtes · ' + pillars + '/3 pillars',
        revision: rev,
      }
    }
    if (level === 5) {
      const sent = (g.boats ?? []).map(b => cargoName(b.action)).join(' & ')
      return {
        level, title, detail, state: 'done', badge: 'Relieved',
        stamp: sent || 'Two sails sent',
        revision: rev,
      }
    }
    const mill = g.convoy?.mill === 'gristMill' ? 'Gristmill' : 'Water sawmill'
    const convoy = g.convoy ? convoyName(g.convoy.action) : 'Convoy launched'
    const other = g.convoy?.mill === 'gristMill' ? 'Try the water sawmill next' : 'Try the gristmill & log wharf next'
    return {
      level, title, detail, state: 'done', badge: 'Launched',
      stamp: mill + ' · ' + convoy,
      hint: other,
      revision: rev,
    }
  }
  if (g && (g.time > 0 || rev > 0)) {
    const progress = level === 5
      ? (g.boats?.length ?? 0) + '/2 boats · ' + lotHoused(g) + ' housed'
      : lotHoused(g) + '/10 housed'
    return {
      level, title, detail, state: 'active',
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
    [38, 128, 1.1, '#294e3f'], [56, 134, 0.85, '#294e3f'], [122, 108, 1.0, '#294e3f'],
    [154, 100, 0.9, '#315947'], [208, 86, 1.05, '#294e3f'], [238, 66, 0.95, '#3b6458'],
    [298, 72, 1.0, '#3b6458'], [334, 114, 0.95, '#294e3f'], [414, 116, 1.05, '#294e3f'],
    [496, 114, 0.95, '#294e3f'], [528, 86, 1.05, '#24473a'], [586, 84, 1.1, '#24473a'],
    [608, 100, 0.9, '#24473a'], [96, 214, 1.0, '#1f4034'], [246, 218, 0.95, '#1f4034'],
    [402, 224, 1.05, '#1f4034'], [576, 212, 1.0, '#1f4034'],
  ].map(([x, y, s, c]) => fir(x as number, y as number, s as number, c as string)).join('')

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
    <circle cx="496" cy="48" r="28" fill="#ed964a" opacity=".88"/>
    <path fill="#a9bc9d" d="M0 78Q92 42 184 62T368 48T544 62L640 44V130H0z"/>
    <path fill="#7a9b80" d="M0 104Q88 74 176 92T364 82T548 84L640 70V165H0z"/>
    <path fill="#dce8ef" d="M214 78Q264 50 318 76Q282 94 248 92z" opacity=".85"/>
    <path fill="#8ea967" d="M0 120Q130 104 268 118T518 104L640 94V240H0z"/>
    <path fill="#c29e5a" d="M318 134l76-12 10 38-78 12z" opacity=".48"/>
    <path stroke="#b48a4b" stroke-width="1.4" d="M336 132l8 36m18-40l8 36m18-39l8 36" opacity=".5"/>
    <path fill="url(#water)" d="M0 198Q98 164 188 166T368 182T522 152Q562 122 640 96V128Q568 158 528 190T362 218T184 202T0 236z"/>
    <path fill="#d8f6f0" d="M530 116l34-12 8 11-36 14z" opacity=".88"/>
    <path stroke="#bceee6" stroke-width="2" stroke-linecap="round" fill="none" opacity=".65"
      d="M42 204h34m62-22h28m84 14h32m74 4h28m86-16h34m90-54h22"/>
    <path fill="none" stroke="#c89e64" stroke-width="2.4" stroke-dasharray="5 5" opacity=".82"
      d="M90 170Q136 146 179 132Q222 108 269 74Q316 112 358 151Q410 162 461 166Q508 142 550 106"/>
    ${trees}
    <path fill="#d9f0e9" opacity=".32" d="M558 104c10-4 22-3 28 3-8 6-20 8-30 4z"/>
  </svg>`
}

function readSeigneury() {
  const saved = readRaw(seigneuryStorage)
  let g: SeigGame | undefined
  if (saved && saved.trace && typeof saved.time === 'number') {
    try {
      const candidate = seigReplay(saved.trace as SeigTrace, saved.time)
      if (candidate.seigneury && stateChecksum(candidate) === saved.sum) g = candidate
    } catch { /* ignore stale save */ }
  }
  if (g?.celebrated && g.arrival) {
    const pair = g.arrival.families.map(id => familiesMeta[id].title).join(' & ')
    return {
      state: 'done' as ChapterState,
      badge: g.arrival.warmWinter ? 'Warm Thaw' : 'Joined',
      stamp: pair + ' · ' + seigQty(g.arrival.sledTrips, 'ice sleds'),
    }
  }
  if (g && (g.time > 0 || (typeof saved?.revision === 'number' && saved.revision > 0))) {
    return {
      state: 'active' as ChapterState,
      badge: 'Year ' + seigYear(g) + ' · ' + seigSeasons[seigSeason(g)],
      stamp: seigBookedCount(g) + '/2 craft households',
    }
  }
  return {
    state: 'unsettled' as ChapterState,
    badge: 'New mode',
    stamp: 'Choose 2 of 4 craft families · Active winter ice road',
  }
}

export function startRiverMap(root: Element) {
  document.title = 'Les Habitants · St. Lawrence Settlements'
  root.className = 'campaign-map'
  const build = document.documentElement.dataset.build || 'dev'
  const summaries = chapters.map(([level, title, detail, storage]) => readChapter(level, title, detail, storage))
  const seig = readSeigneury()
  const completed = summaries.filter(s => s.state === 'done').length
  const inProgress = [...summaries].filter(s => s.state === 'active').sort((a, b) => b.revision - a.revision)[0]
  const nextUnsettled = summaries.find(s => s.state === 'unsettled')
  const heroTarget = inProgress ?? nextUnsettled ?? summaries[summaries.length - 1]
  const heroLabel = inProgress
    ? 'Continue ' + inProgress.title
    : nextUnsettled
      ? 'Settle ' + nextUnsettled.title
      : 'Revisit ' + heroTarget.title
  const heroSub = inProgress
    ? inProgress.badge + ' · ' + inProgress.stamp
    : nextUnsettled
      ? 'Chapter ' + nextUnsettled.level + ' · ' + nextUnsettled.detail
      : 'All six St. Lawrence settlements established'

  let offlineReady = false
  root.innerHTML = `
    <div class="map-shell">
      <div class="map-top" role="banner">
        <div>
          <span class="map-kicker">NEW FRANCE · ST. LAWRENCE VALLEY</span>
          <h1>Les Habitants</h1>
        </div>
        <div class="map-tally" aria-label="${completed} of ${summaries.length} settlements completed">
          <b>${completed}/${summaries.length}</b>
          <small>settled</small>
        </div>
      </div>

      <section class="valley-frame" aria-label="St. Lawrence river map">
        ${riverValleySvg()}
        <div class="valley-pins">
          ${summaries
            .map(s => {
              const p = pinCoords[s.level]
              const mark = s.state === 'done' ? '✓' : String(s.level)
              return `<button class="valley-pin ${s.state}" data-map-level="${s.level}" style="left:${p.x}%;top:${p.y}%" aria-label="Level ${s.level}: ${s.title} (${s.badge})">
                <span class="pin-dot">${mark}</span>
                <span class="pin-tag">${p.short}</span>
              </button>`
            })
            .join('')}
        </div>
      </section>

      <section class="map-hero">
        <button class="hero-btn" data-open-level="${heroTarget.level}">
          <span>${heroLabel}</span>
          <small>${heroSub}</small>
        </button>
        <button class="seigneury-banner ${seig.state}" data-open-seigneury="true">
          <div class="card-head">
            <span class="card-num">NEW EXPERIMENT · PERSISTENT VILLAGE</span>
            <span class="card-badge ${seig.state}">${seig.state === 'done' ? '✓ ' : ''}${seig.badge}</span>
          </div>
          <strong>La Seigneurie</strong>
          <small>${seig.stamp}</small>
        </button>
      </section>

      <section class="chapter-grid" aria-label="Settlements">
        ${summaries
          .map(
            s => `<button class="chapter-card ${s.state}" data-open-level="${s.level}">
              <div class="card-head">
                <span class="card-num">Chapter ${s.level}</span>
                <span class="card-badge ${s.state}">${s.state === 'done' ? '✓ ' : ''}${s.badge}</span>
              </div>
              <h2>${s.title}</h2>
              <p class="card-detail">${s.detail}</p>
              ${s.stamp ? `<p class="card-stamp">${s.stamp}</p>` : ''}
              ${s.hint ? `<p class="card-hint">${s.hint}</p>` : ''}
            </button>`
          )
          .join('')}
      </section>

      <div class="map-foot" role="contentinfo">
        <span id="map-status">Saves stay on this device · Build ${build}</span>
        <button id="earlier-link" class="link-btn">Earlier prototypes</button>
      </div>
    </div>
  `

  const openLevel = (level: ChapterLevel) => location.assign(chapterUrl(level))
  root.querySelector<HTMLButtonElement>('[data-open-seigneury]')!.onclick = () => location.assign(chapterUrl('seigneury'))
  root.querySelectorAll<HTMLButtonElement>('[data-open-level]').forEach(btn => {
    btn.onclick = () => openLevel(Number(btn.dataset.openLevel) as ChapterLevel)
  })
  root.querySelectorAll<HTMLButtonElement>('[data-map-level]').forEach(pin => {
    const level = Number(pin.dataset.mapLevel) as ChapterLevel
    pin.onclick = () => openLevel(level)
    pin.onmouseenter = () => {
      root.querySelector<HTMLElement>(`.chapter-card[data-open-level="${level}"]`)?.classList.add('lit')
    }
    pin.onmouseleave = () => {
      root.querySelector<HTMLElement>(`.chapter-card[data-open-level="${level}"]`)?.classList.remove('lit')
    }
  })

  const earlier = root.querySelector<HTMLButtonElement>('#earlier-link')!
  const statusEl = root.querySelector<HTMLElement>('#map-status')!
  const updateStatus = () => {
    earlier.disabled = !navigator.onLine
    statusEl.textContent =
      (offlineReady ? 'Ready offline' : 'Saves stay on this device') +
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
    },
  })

  root.removeAttribute('inert')
  document.getElementById('loading')?.remove()
}

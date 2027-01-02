import './riverMap.css'
import { nextDestination, readStop, type ChapterSummary } from './campaignProgress.ts'
import {
  campaignStops,
  chapterLabel,
  chapterUrl,
  lastPlayed,
  routeStops,
  sideStops,
  stopMeta,
  type ChapterId,
} from './levels.ts'
import { registerOfflineWorker } from './shell.ts'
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
  const play = (target: ChapterSummary, start = 'Settle ') => {
    const resume = target.state === 'active'
    const step = resume ? target.stamp : 'Chapter ' + target.routeStep
    const label = (resume ? 'Continue ' : start) + target.title
    const trade = byId.get(5)!.state === 'done' && target.islandTradeWindow
    if (trade === 'open') return { target, label, sub: step + ' · Island trade at Basin landing' }
    if (trade === 'thaw') return { target, label, sub: step + ' · Island trade at thaw' }
    const sub = resume ? target.badge + ' · ' + step : step + ' · ' + stopMeta(target.id).invitation
    return { target, label, sub }
  }

  if (recent) {
    const last = byId.get(recent)
    if (last?.state === 'active') return play(last)
    if (last?.state === 'done') {
      const next = nextDestination(last.id, { read: id => byId.get(id)! })
      if (next) return play(next, 'Next · ')
    }
  }

  const pending = routeSummaries.find(s => s.state === 'active')
    ?? summaries.find(s => s.kind === 'side' && s.state === 'active')
    ?? routeSummaries.find(s => s.state === 'unsettled')
  if (pending) return play(pending)

  const latest = (recent ? byId.get(recent) : undefined) ?? routeSummaries[routeSummaries.length - 1]
  return {
    target: latest,
    label: 'Revisit ' + latest.title,
    sub: 'All six St. Lawrence route chapters settled',
  }
}

function renderMap(root: Element, build: string) {
  const summaries = campaignStops.map(readStop)
  const byId = new Map(summaries.map(s => [s.id, s]))
  const falls = byId.get(6)!
  if (byId.get(5)!.state === 'done' && falls.islandTradeWindow) {
    falls.hint = {
      open: 'Earned at Pointe · Trade once at Basin landing.',
      thaw: 'Island trade at thaw · See offers at Basin landing.',
      replay: 'Story & replay · Start anew for the island trade.',
    }[falls.islandTradeWindow]
  }
  const routeSummaries = routeStops.map(s => byId.get(s.id)!)
  const sideSummaries = sideStops.map(s => byId.get(s.id)!)
  const routeCompleted = routeSummaries.filter(s => s.state === 'done').length
  const sideCompleted = sideSummaries.filter(s => s.state === 'done').length
  const recent = lastPlayed()
  const hero = chooseHeroTarget(summaries, recent)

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
              const mark = s.routeStep !== undefined ? String(s.routeStep) : '★'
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
              ${s.state !== 'done' ? `<p class="card-detail">${s.detail}</p>` : ''}
              <p class="card-unlock"><b>New here:</b> ${s.unlocks}</p>
              ${s.ruleNote && s.state !== 'done' ? `<p class="card-rule">${s.ruleNote}</p>` : ''}
              ${s.stamp ? `<p class="card-stamp">${s.stamp}</p>` : ''}
              ${s.hint ? `<p class="card-hint">${s.hint}</p>` : ''}
            </button>`
          )
          .join('')}
      </section>

      <section class="side-section" aria-label="Optional side charter">
        <div class="side-heading">Optional · Try after Two shores</div>
        ${sideSummaries
          .map(
            s => `<button class="chapter-card side-card ${s.state}${recent === s.id ? ' recent' : ''}" data-open-level="${s.id}">
              <div class="side-main">
                <div class="card-head">
                  <span class="card-num">★ Bell charter</span>
                  <span class="card-badge ${s.state}">${s.state === 'done' ? '✓ ' : ''}${s.badge}</span>
                </div>
                <h2>${s.title}</h2>
                ${s.state !== 'done' ? `<p class="card-detail">${s.detail}</p>` : ''}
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
  earlier.onclick = () => location.assign('/?scenario=camp-home')
  Object.assign(window, {
    inlandersMap: {
      summary: () => structuredClone(summaries),
      heroTarget: () => hero.target.id,
      lastPlayed: () => recent,
    },
  })
}

export function startRiverMap(root: Element) {
  document.title = 'Les Habitants · St. Lawrence Route'
  root.className = 'campaign-map'
  const build = document.documentElement.dataset.build || 'dev'
  let offlineReady = false
  const updateStatus = () => {
    const earlier = root.querySelector<HTMLButtonElement>('#earlier-link')!
    const statusEl = root.querySelector<HTMLElement>('#map-status')!
    earlier.disabled = !navigator.onLine
    statusEl.textContent =
      (offlineReady ? 'Ready offline' : 'All chapters open · Saves stay on this device') +
      (navigator.onLine ? '' : ' · Offline') +
      ' · Build ' +
      build
  }
  let dirty = false
  const refresh = () => {
    dirty = false
    renderMap(root, build)
    updateStatus()
  }
  refresh()

  // Browser Back can revive the old map without running the entry point.
  // Re-read progress on return, without re-registering the offline worker
  // or replaying all seven settlements for every save in a different tab.
  window.addEventListener('storage', () => { dirty = true })
  window.addEventListener('pageshow', event => {
    if (event.persisted) refresh()
  })
  window.addEventListener('focus', () => {
    if (dirty) refresh()
  })
  registerOfflineWorker(
    () => {
      offlineReady = true
      updateStatus()
    },
    updateStatus
  )

  root.removeAttribute('inert')
  document.getElementById('loading')?.remove()
}

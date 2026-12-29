import {
  activeWorkerIds,
  barnSite,
  centerDrift,
  eastDrift,
  freshRoad,
  hasBarn,
  iceSite,
  ironRunners,
  millSite,
  openOutpostCount,
  outpostList,
  outpostMeta,
  passSite,
  relaySite,
  roadApply,
  roadAvailable,
  roadBusy,
  roadConvoyPreview,
  roadConvoyReady,
  roadDay,
  roadIssue,
  roadNames,
  roadNeeds,
  roadNextStep,
  roadOptions,
  roadPhase,
  roadPlans,
  roadPrice,
  roadQty,
  roadReplay,
  roadSites,
  roadTitle,
  spruceSite,
  tetheredCount,
  timberWarm,
  totalPopulation,
  turnLength,
  untilCold,
  warmOutpostCount,
  westDrift,
  roadTick,
  type OutpostKind,
  type RoadAction,
  type RoadBuilding,
  type RoadGame,
  type RoadOrder,
  type RoadTrace,
} from './winterRoad.ts'
import { RoadView } from './roadView.ts'
import { openCheckpoint, preference } from './checkpoint.ts'
import { reviewMirror } from './mirror.ts'
import { RiverMusic } from './riverMusic.ts'
import { VillageSound } from '../workSound.ts'

type ViewEvent = { time: number; view: string; zoom: number; x: number; z: number }
type RoadRecord = {
  id: string
  revision: number
  trace: RoadTrace
  time: number
  events: ViewEvent[]
  marks: number[]
  sum: string
  gathering?: boolean
}

const storage = 'inlanders-road-1'

function checksum(g: RoadGame) {
  let h = 17
  for (const c of JSON.stringify(g)) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0
  return h.toString(16)
}

export function startWinterRoad(root: Element) {
  const el = (id: string) => document.getElementById(id)!
  const modal = document.querySelector('dialog')!
  root.classList.add('road')
  document.title = roadTitle + ' · Les Habitants'
  el('ledger').textContent = 'Road plan'

  const view = new RoadView(document.querySelector('canvas')!)
  let game = freshRoad()
  const newRun = (): RoadRecord => ({
    id: crypto.randomUUID(),
    revision: 0,
    trace: { version: 1, base: freshRoad(), orders: [] },
    time: 0,
    events: [],
    marks: [],
    sum: '',
  })
  let run = newRun()
  let restored = false
  let resetting = false

  const checkpoint = openCheckpoint(storage, raw => {
    const saved = JSON.parse(raw) as RoadRecord
    const candidate = roadReplay(saved.trace, saved.time)
    if (
      !candidate.road ||
      checksum(candidate) !== saved.sum ||
      !Array.isArray(saved.marks) ||
      !Array.isArray(saved.events) ||
      !Number.isSafeInteger(saved.revision) ||
      typeof saved.id !== 'string'
    ) {
      throw Error('Invalid road save')
    }
    return { saved, candidate }
  })
  if (checkpoint.value) {
    run = checkpoint.value.saved
    game = checkpoint.value.candidate
    restored = true
  }

  let savedOk = !checkpoint.unavailable
  let stale = false
  let flushed = false
  const mirror = location.search.includes('test') ? undefined : reviewMirror(run.id, updateMenuStatus)

  function checkTab() {
    if (stale || resetting || !checkpoint.changed()) return
    stale = true
    paused = true
    mirror?.stop()
    void audio?.suspend()
    sheet('Road changed in another tab', '<p>This tab has paused to protect the newer save.</p>', [
      button('Load latest road', '', () => location.reload()),
    ])
    modal.oncancel = e => e.preventDefault()
  }
  window.addEventListener('storage', e => {
    if (!e.key || e.key === storage) checkTab()
  })

  function save(leaving = false) {
    if (resetting || stale) return
    run.gathering = view.gathering
    run.revision++
    run.time = game.time
    run.sum = checksum(game)
    if (run.events.length > 80) run.events = run.events.slice(-80)
    if (run.trace.orders.length > 180 || game.time - run.trace.base.time >= 1800) {
      run.trace = { version: 1, base: structuredClone(game), orders: [] }
      run.events = []
    }
    if (run.marks.length > 60) run.marks = run.marks.slice(-60)
    const payload = JSON.stringify(run)
    const result = checkpoint.write(payload)
    if (result === 'stale') {
      checkTab()
      return
    }
    savedOk = result === 'ok'
    mirror?.queue(payload, leaving)
  }

  let paused = true
  let speed = 1
  let selected = -1
  let building: RoadBuilding | null = null
  let offline = false
  let watchedJob: RoadGame['jobs'][number] | undefined
  let part = 0
  let last = performance.now()
  let message = ''
  let hideAt = 0
  let audio: AudioContext | undefined
  let sounds: VillageSound | undefined
  let music: RiverMusic | undefined
  let scoreOn = preference('year-music')
  let enabled = preference('year-audio')

  function unlock() {
    if (!enabled) return
    audio ??= new AudioContext()
    sounds ??= new VillageSound(audio)
    music ??= new RiverMusic(audio)
    if (audio.state !== 'running') void audio.resume()
  }

  function record(label: string) {
    const { x, z } = view.camera.target
    run.events.push({ time: game.time, view: label, zoom: view.zoom, x, z })
    if (run.events.length > 120) run.events.shift()
  }

  function say(s: string) {
    message = s
    hideAt = performance.now() + 3600
  }

  const fmt = (s: number) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
  const resources = (goods: object) =>
    Object.entries(goods)
      .map(([k, n]) => roadQty(n, k))
      .join(' + ')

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
        (btn.id === 'play' ||
          (btn !== tap.button &&
            btn.matches('footer button,[data-action=pause],[data-action=cancel],[data-confirm-plan],#sheet [data-reset]')))
      ) {
        event.stopPropagation()
        return
      }
      tap = { x: event.clientX, y: event.clientY, time: event.timeStamp, button: btn }
    },
    true
  )

  function button(label: string, sub: string, handler: () => void, disabled = false) {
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

  function sheet(title: string, text: string, buttons: HTMLButtonElement[]) {
    record('sheet ' + title)
    modal.dataset.sheet = title
    modal.scrollTop = 0
    el('sheet').innerHTML = '<small>LES HABITANTS   /   ' + roadPhase(game).toUpperCase() + '</small><h1>' + title + '</h1>' + text
    el('sheet').append(...buttons)
    if (!modal.open) modal.showModal()
  }

  const back = () => button('Back to the road', '', () => modal.close())

  function leaveVillage(link: URL | string) {
    if (run.revision || restored) {
      save()
      if (stale) return
      if (!savedOk) {
        sheet('Leave without saving?', '<p>This browser could not save your latest progress. Stay here to keep playing.</p>', [
          button('Stay here', '', () => modal.close()),
          button('Leave anyway', 'Unsaved work will be lost', () => location.assign(link)),
        ])
        return
      }
    }
    location.assign(link)
  }

  function goToLevel(level: 1 | 2) {
    const link = new URL(location.href)
    if (level === 1) link.searchParams.delete('level')
    else link.searchParams.set('level', '2')
    leaveVillage(link)
  }

  const level1Btn = () =>
    button('Level 1 · Two shores', savedOk ? 'Separate village · saves stay here' : 'Local save unavailable', () => goToLevel(1))
  const level2Btn = () =>
    button('Level 2 · Cap aux Pins', savedOk ? 'Separate village · saves stay here' : 'Local save unavailable', () => goToLevel(2))

  function crewStatus(g: RoadGame) {
    const ready = roadAvailable(g)
    if (!g.passBooked) return ready + ' free' + (tetheredCount(g) ? ' · ' + tetheredCount(g) + ' at cold stove' : '')
    return 'High pass crew · ' + Math.min(4, ready) + '/4 ready'
  }

  function workerButtons() {
    const active = new Set(activeWorkerIds(game))
    const buttons: HTMLButtonElement[] = []
    for (let i = 0; i < 10; i++) {
      let open = i < 4
      let tetheredAt = -1
      for (const kind of ['mill', 'timber', 'forge'] as const) {
        const meta = outpostMeta[kind]
        const st = game.outposts[kind]
        if (meta.pair[0] === i) open = st.open
        if (meta.pair[1] === i) {
          open = st.open
          if (st.tethered) tetheredAt = meta.site
        }
      }
      if (!open) continue
      const j = game.jobs.find(job => job.id === i)
      const at = j?.at ?? (tetheredAt >= 0 ? tetheredAt : game.passBooked ? passSite : relaySite)
      const detail =
        tetheredAt >= 0
          ? 'Tending cold stove · ' + roadSites[tetheredAt].name
          : j
            ? (j.kind === 'rescue' ? 'Relief · ' : '') + j.what + ' · ' + (j.work + 2 * j.walk - j.age) + 's'
            : game.passBooked && active.has(i)
              ? 'Waiting · High pass crew'
              : 'Free · Relay post'
      const b = button(roadNames[i], detail, () => {
        if (modal.open) modal.close()
        select(at, j)
        if (j && el('hands').offsetWidth && view.canvas.clientHeight >= view.canvas.clientWidth * 0.65) {
          view.watch(at)
          record('watch ' + roadNames[i])
          return
        }
        const p = view.project(roadSites[at])
        const { clientWidth: w, clientHeight: h } = view.canvas
        if (p.x < 24 || p.y < 50 || p.x > w - 24 || p.y > h - 24) view.camera.target.set(roadSites[at].x, 0, roadSites[at].z)
      })
      b.dataset.worker = String(i)
      buttons.push(b)
    }
    return buttons
  }

  function neighbors() {
    sheet(
      'Neighbors',
      '<p>' +
        crewStatus(game) +
        (game.passBooked
          ? '<br>High pass timber held. New orders can delay the crew.'
          : tetheredCount(game)
            ? '<br>Relieve any cold outpost to bring its neighbor back to the road.'
            : ' · Select a neighbor to watch their trip.') +
        '</p>',
      [back(), ...workerButtons()]
    )
  }

  function menuStatus() {
    return (
      (savedOk ? 'Saved here' : 'Local save unavailable') +
      ' · ' +
      (offline ? 'Ready offline' : 'Offline copy pending') +
      (mirror?.status ? ' · ' + mirror.status : '')
    )
  }

  function updateMenuStatus() {
    const status = el('save-status')
    if (!status) return
    status.textContent = menuStatus()
    const earlier = el('sheet').querySelector<HTMLButtonElement>('button:last-child')
    if (earlier) earlier.disabled = !navigator.onLine
  }

  const menu = () =>
    sheet(
      'Your village',
      '<p>' +
        totalPopulation(game) +
        ' neighbors · ' +
        openOutpostCount(game) +
        '/3 outposts · Cold turn ' +
        roadDay(game) +
        '</p>' +
        '<p class="fine"><span id="save-status">' +
        menuStatus() +
        '</span><br>Orders, view and marks sync to your playtest laptop.<br>Build ' +
        document.documentElement.dataset.build +
        '</p>',
      [
        back(),
        level1Btn(),
        level2Btn(),
        button('Neighbors', crewStatus(game), neighbors),
        button('Road goal', roadTitle, goal),
        button('Find a place', 'All sites', directory),
        button(enabled ? 'Mute sounds' : 'Enable sounds', '', () => {
          enabled = !enabled
          preference('year-audio', enabled)
          if (enabled) unlock()
          else void audio?.suspend()
          menu()
        }),
        button(scoreOn ? 'Music off' : 'Music on', scoreOn ? 'Plucked strings and flute' : 'Keep effects only', () => {
          scoreOn = !scoreOn
          preference('year-music', scoreOn)
          if (scoreOn) unlock()
          menu()
        }),
        button(game.celebrated ? 'New winter road' : 'Start over', '', () => confirmReset(false)),
        button('Earlier villages', 'Leave for older prototypes', () => leaveVillage('/?scenario=camp-home'), !navigator.onLine),
      ]
    )

  function confirmReset(fromStory: boolean) {
    const cancel = fromStory ? button('Back to our story', '', story) : back()
    const start = button('Make a fresh road', '', () => {
      checkTab()
      if (stale) return
      const result = checkpoint.write(null)
      if (result === 'stale') {
        checkTab()
        return
      }
      if (result === 'unavailable' && (game.celebrated || restored || savedOk)) {
        sheet('Cannot start over', '<p>Storage is unavailable. Your current road is still open.</p>', [cancel])
        return
      }
      resetting = true
      mirror?.stop()
      location.reload()
    })
    start.dataset.reset = 'confirm'
    sheet(game.celebrated ? 'Begin a new winter road?' : 'Start over?', '<p>Replace this winter road on this device.</p>', [cancel, start])
  }

  function directory() {
    sheet('Along the winter road', '', [
      back(),
      ...roadSites.map((s, i) =>
        button(s.name, caption(i), () => {
          modal.close()
          select(i)
        })
      ),
    ])
  }

  function outpostLine(kind: OutpostKind) {
    const st = game.outposts[kind]
    const meta = outpostMeta[kind]
    const name = roadSites[meta.site].name
    if (!st.open) return '○ ' + name + ' · Snowed in · Reopen: ' + resources(meta.openCost) + ' (' + meta.shortPerk + ')'
    if (st.warmth === 0) return '❄ ' + name + ' · COLD (0/3) · 1 hand tending stove · Needs relief!'
    return '✓ ' + name + ' · Warm (' + st.warmth + '/3) · ' + meta.shortPerk
  }

  function convoyMenu() {
    const preview = roadConvoyPreview(game)
    const n = roadNeeds(game)
    const o: RoadOrder = { at: passSite, action: 'convoy' }
    const why = roadIssue(game, o)
    const launch = button(
      'Lead the convoy home · 10 food + 6 logs',
      preview ? preview.food + ' food and ' + roadQty(preview.logs, 'logs') + ' left at Relay post' : why || '',
      () => {
        modal.close()
        execute(o)
      },
      !preview
    )
    launch.dataset.action = 'convoy'
    if (preview) {
      const tag = document.createElement('strong')
      const risk = preview.shortage
      tag.textContent = risk
        ? (risk === 'both' ? 'Food & fuel short' : risk === 'food' ? 'Food short' : 'Fuel short') + ' in ' + fmt(preview.inSeconds!)
        : 'Relay post stays warm through the next cold turn'
      launch.className = risk ? 'lean' : 'primary'
      launch.append(tag)
    }
    const wait = button('Keep preparing', '', () => modal.close())
    wait.className = 'secondary'
    sheet(
      'Lead the convoy home',
      '<p>Next cold turn in ' +
        fmt(n.until) +
        ' needs ' +
        n.turnFood +
        ' food and ' +
        roadQty(n.turnLogs, 'logs') +
        '.<br>All three valley lanterns are lit to guide the sleds down the High pass.</p>',
      [wait, launch]
    )
  }

  function goal() {
    if (game.celebrated) {
      revisit()
      return
    }
    const step = roadNextStep(game)
    const go = (i: number) => () => {
      modal.close()
      select(i)
    }
    const buttons: HTMLButtonElement[] = [
      button(step.label, roadSites[step.at]?.name || 'Road', () => {
        modal.close()
        if (step.at === passSite && roadConvoyReady(game)) convoyMenu()
        else select(step.at)
      }),
      back(),
    ]
    if (!hasBarn(game) && step.at !== barnSite) buttons.push(button('Sled barn', caption(barnSite), go(barnSite)))
    for (const kind of ['mill', 'timber', 'forge'] as const) {
      const at = outpostMeta[kind].site
      if (step.at !== at) buttons.push(button(roadSites[at].name, caption(at), go(at)))
    }
    buttons.push(button('Road plan', 'Cold turn & outposts', report))
    sheet(
      roadTitle,
      '<p>' +
        outpostLine('mill') +
        '<br>' +
        outpostLine('timber') +
        '<br>' +
        outpostLine('forge') +
        '</p><p>' +
        (hasBarn(game) ? '✓ Sled barn built' : '○ Build Sled barn for fast sled runs & Auto-sled') +
        '<br>' +
        (game.passCleared ? '✓ High pass cleared' : '○ Clear High pass (Center drift + 6 logs + 4 hands)') +
        '</p>',
      buttons
    )
  }

  function report() {
    const n = roadNeeds(game)
    const aidFood =
      (game.outposts.mill.open && game.outposts.mill.warmth > 0 ? 4 : 0) +
      (game.outposts.forge.open && game.outposts.forge.warmth > 0 ? 1 : 0)
    const aidLogs =
      (game.outposts.timber.open && game.outposts.timber.warmth > 0 ? 5 : 0) +
      (game.outposts.forge.open && game.outposts.forge.warmth > 0 ? 1 : 0)
    const owed = [game.hunger ? game.hunger + ' food' : '', game.cold ? roadQty(game.cold, 'logs') : ''].filter(Boolean).join(' + ')
    sheet(
      'Road plan',
      '<p><b>Food ' +
        game.stock.food +
        ' / ' +
        n.food +
        ' · Logs ' +
        game.stock.logs +
        ' / ' +
        n.logs +
        '</b><br>Next cold turn in ' +
        fmt(n.until) +
        ' · needs ' +
        n.turnFood +
        ' food & ' +
        roadQty(n.turnLogs, 'logs') +
        (owed ? '<br>Includes ' + owed + ' owed now' : '') +
        (aidFood || aidLogs ? '<br>Warm outposts will send +' + aidFood + ' food, +' + aidLogs + ' logs' : '') +
        '</p><p>' +
        outpostLine('mill') +
        '<br>' +
        outpostLine('timber') +
        '<br>' +
        outpostLine('forge') +
        '</p><details><summary>Winter road tips & recent news</summary><p>Every 60s a cold turn settles Relay post upkeep and drops each reopened outpost by 1 warmth. At 0/3 an outpost goes cold and 1 neighbor stays home tending the stove until relieved. Build the Sled barn for fast sled runs and Auto-sled patrol.</p><p>' +
        game.log.slice(0, 4).join('<br>') +
        '</p></details>',
      [
        back(),
        button('Sled barn', caption(barnSite), () => {
          modal.close()
          select(barnSite)
        }),
        button('High pass', caption(passSite), () => {
          modal.close()
          select(passSite)
        }),
      ]
    )
  }

  function revisit() {
    if (stale || !game.celebrated) return
    modal.close()
    unlock()
    if (enabled) sounds?.cue('sled')
    ending(true)
    record('revisit convoy')
    save()
  }

  function ending(animate = false) {
    view.partyStart = animate ? performance.now() : -9000
    paused = true
    view.gathering = true
    root.classList.add('gathering')
    view.canvas.parentElement!.inert = true
    view.home()
    el('supper').querySelector('h1')!.textContent = 'The winter road is open'
    const first = game.firstOutpost ? roadSites[outpostMeta[game.firstOutpost].site].name : 'the valley'
    el('supper').querySelector('p')!.textContent = 'The convoy rolled home past three lit outposts · first reopened: ' + first
    el('supperYear').textContent = 'Winter road open · Cold turn ' + (Math.floor(game.celebrated / turnLength) + 1)
    el('supper').querySelector('h1')!.focus({ preventScroll: true })
    render()
  }

  function story() {
    const first = game.firstOutpost ? roadSites[outpostMeta[game.firstOutpost].site].name : 'the first outpost'
    const coldNote =
      game.coldEvents === 0
        ? 'Not a single reopened hearth went dark along the valley.'
        : game.coldRecoveries >= game.coldEvents
          ? 'When the cold snapped, the road crew rallied and relit ' + roadQty(game.coldRecoveries, 'hearths') + '.'
          : 'You fought through ' + roadQty(game.coldEvents, 'cold snaps') + ' to keep the valley open.'
    const stores = game.convoyStores
    const margin = stores?.shortage
      ? 'You brought the convoy in lean, leaving ' + stores.food + ' food and ' + roadQty(stores.logs, 'logs') + ' at the post.'
      : 'With ' + (stores?.food ?? game.stock.food) + ' food and ' + roadQty(stores?.logs ?? game.stock.logs, 'logs') + ' left in store, the Relay post stayed warm.'
    sheet(
      'The winter convoy came home',
      '<p>You broke trail first to <b>' +
        first +
        '</b>, earned the winter sled, and lit all three outposts before bringing the stranded sleds down from High pass.</p><p>' +
        coldNote +
        ' ' +
        margin +
        '</p><p>Completed at ' +
        fmt(game.celebrated) +
        ' · ' +
        totalPopulation(game) +
        ' neighbors on the road</p>',
      [
        button('Back to the convoy', '', () => modal.close()),
        level1Btn(),
        level2Btn(),
        button('Begin a new winter road', 'Try opening another outpost first', () => confirmReset(true)),
      ]
    )
  }

  el('recap').onclick = story
  el('tend').onclick = () => {
    leaveParty()
    unlock()
    paused = false
    record('keep tending')
    render()
    save()
  }

  function leaveParty() {
    if (!view.gathering) return
    root.classList.remove('gathering')
    view.canvas.parentElement!.inert = false
    view.gathering = false
    view.home()
  }

  function caption(i: number) {
    const site = roadSites[i]
    const p = game.plots[i]
    const j = roadBusy(game, i)
    if (j) return j.what + ' · ' + (j.work + 2 * j.walk - j.age) + 's'
    if (site.terrain === 'relay') {
      const n = roadNeeds(game)
      return totalPopulation(game) + ' neighbors · next cold turn: ' + n.turnFood + ' food, ' + roadQty(n.turnLogs, 'logs')
    }
    if (site.terrain === 'trees') {
      if (p.building === 'shed') return p.rest ? 'Paused' : 'Auto · +4 logs up to 18'
      return 'Manual +4 logs · or build Wood shed (6 logs)'
    }
    if (site.terrain === 'fish') {
      if (p.building === 'shanty') return p.rest ? 'Paused' : 'Auto · +4 food up to 18'
      return 'Manual +4 food · or build Ice shanty (6 logs)'
    }
    if (site.terrain === 'barn') {
      if (p.building === 'barn') {
        return (p.autoSled ? 'Auto-sled ON · keeps outposts warm' : 'Manual sled runs only') + (ironRunners(game) ? ' · Iron runners' : '')
      }
      const cost = roadPrice(game, barnSite, 'barn').logs!
      return 'Build for ' + cost + ' logs · fast sled runs & Auto-sled' + (game.outposts.forge.open ? ' (Forge discount!)' : '')
    }
    if (site.terrain === 'drift') {
      if (p.cleared) return 'Road packed & open'
      return 'Snowdrift blocking trail · ' + (timberWarm(game) ? '8s (Timber bonus)' : '16s') + ' to break'
    }
    if (site.terrain === 'outpost' && site.outpost) {
      const st = game.outposts[site.outpost]
      const meta = outpostMeta[site.outpost]
      const blocked = site.drift !== undefined && !game.plots[site.drift].cleared
      if (!st.open) {
        return (blocked ? 'Break ' + roadSites[site.drift!].name + ' first · ' : 'Reopen: ' + resources(meta.openCost) + ' · ') + meta.perk
      }
      if (st.warmth === 0) return 'COLD (0/3) · 1 hand tending stove · Relieve for ' + resources(roadPrice(game, i, 'resupply'))
      return 'Warm (' + st.warmth + '/3) · ' + meta.shortPerk + (st.warmth < 3 ? ' · Top up: ' + resources(roadPrice(game, i, 'resupply')) : '')
    }
    if (site.terrain === 'pass') {
      if (game.celebrated) return 'Winter convoy brought home!'
      if (game.passBooked) return crewStatus(game)
      if (!game.passCleared) return 'Ice drift · needs Center drift, 6 logs & 4 hands'
      return roadConvoyReady(game)
        ? 'Ready! Lead the convoy home (10 food + 6 logs)'
        : roadIssue(game, { at: passSite, action: 'convoy' }) || 'Prepare 10 food + 6 logs'
    }
    return ''
  }

  function select(i: number, watch?: RoadGame['jobs'][number]) {
    if (i >= 0 && enabled) {
      unlock()
      sounds?.cue('select')
    }
    leaveParty()
    view.leaveWatch()
    watchedJob = watch
    selected = i
    view.selected = i
    building = null
    record('site ' + i)
    render()
    if (i >= 0 && !watch) {
      const p = view.project(roadSites[i])
      if (p.x < 22 || p.y < 44 || p.x > view.canvas.clientWidth - 22 || p.y > view.canvas.clientHeight - 22) {
        view.camera.target.set(roadSites[i].x, 0, roadSites[i].z)
      }
    }
    if (i === passSite && !watch && roadConvoyReady(game)) convoyMenu()
  }

  function execute(o: RoadOrder) {
    if (stale || modal.open) return false
    leaveParty()
    if (!roadApply(game, o)) {
      say(roadIssue(game, o) || 'Unavailable')
      render()
      return false
    }
    view.leaveWatch()
    watchedJob = undefined
    run.trace.orders.push({ ...o, time: game.time })
    if (enabled) {
      unlock()
      sounds?.cue(o.action === 'break' || o.action === 'clearPass' ? 'snow' : o.action === 'convoy' ? 'sled' : 'place')
    }
    say(game.log[0] || 'Order sent · ' + roadSites[o.at].name)
    selected = -1
    view.selected = -1
    building = null
    if (o.action === 'convoy') {
      hideAt = 0
      ending(true)
    }
    save()
    render()
    return true
  }

  function actionBtn(i: number, a: RoadAction) {
    const p = game.plots[i]
    const o: RoadOrder = { at: i, action: a }
    const why = roadIssue(game, o)
    const cost = roadPrice(game, i, a)
    const costStr = resources(cost)
    const isBuild = a === 'shed' || a === 'shanty' || a === 'barn'

    let title = ''
    let sub = why || ''
    if (a === 'cut') {
      title = 'Cut wood'
      sub = why || '+4 logs'
    } else if (a === 'fish') {
      title = 'Ice fish'
      sub = why || '+4 food'
    } else if (isBuild) {
      title = roadPlans[a].name
      sub = why || costStr
    } else if (a === 'break') {
      title = 'Break trail'
      sub = why || (timberWarm(game) ? '8s · Timber bonus' : '16s · open road')
    } else if (a === 'reopen') {
      title = hasBarn(game) ? 'Sled · Reopen' : 'Carry · Reopen'
      sub = why || costStr + ' · +2 hands'
    } else if (a === 'resupply') {
      const st = roadSites[i].outpost ? game.outposts[roadSites[i].outpost!] : undefined
      title = st?.warmth === 0 ? 'Relieve cold' : 'Top up (3/3)'
      sub = why || costStr + (hasBarn(game) ? ' · sled' : ' · on foot')
    } else if (a === 'autoSled' || a === 'stopSled') {
      title = a === 'autoSled' ? 'Auto-sled ON' : 'Auto-sled OFF'
      sub = a === 'autoSled' ? 'Auto-relieve low outposts' : 'Switch to manual runs'
    } else if (a === 'pause') {
      title = p.rest ? 'Resume' : 'Pause'
      sub = p.rest ? 'Restart auto trips' : 'Pause after trip'
    } else if (a === 'clearPass') {
      title = roadAvailable(game) < 4 ? 'Gather 4 hands' : 'Clear High pass'
      sub = why || costStr + ' · 4 hands'
    } else if (a === 'convoy') {
      title = 'Lead convoy home'
      sub = why || costStr
    } else if (a === 'cancel') {
      title = 'Cancel order'
      sub = 'Refund supplies'
    }

    const b = button(
      title,
      sub,
      () => {
        if (isBuild && building !== a) {
          if (enabled) {
            unlock()
            sounds?.cue('select')
          }
          building = a
          render()
          return
        }
        if (a === 'convoy') {
          convoyMenu()
          return
        }
        execute(o)
      },
      !!why && !(isBuild && !building)
    )
    b.dataset.action = a
    if (building === a) {
      b.dataset.confirmPlan = a
      b.className = 'primary'
      b.firstChild!.textContent = 'Build ' + title
    }
    return b
  }

  let key = ''
  function orders() {
    const i = selected
    const relief = watchedJob?.kind === 'rescue' && watchedJob.at === i ? watchedJob : undefined
    const step = roadNextStep(game)
    el('title').textContent = relief
      ? roadNames[relief.id] + ' · ' + (game.jobs.includes(relief) ? 'Relief · ' + relief.what : 'Relief delivered')
      : i < 0
        ? game.passBooked
          ? 'High pass timber held · gathering 4 hands'
          : step.label
        : building
          ? roadPlans[building].name + ' · ' + roadPlans[building].info
          : roadSites[i].name + ' · ' + caption(i)

    const coldOut = outpostList(game).find(o => o.open && o.warmth === 0)
    const actions: HTMLButtonElement[] = relief
      ? [button(roadSites[i].name, 'Site orders', () => select(i)), button('Back', '', () => select(-1))]
      : i < 0
        ? [
            button('Firewood', game.plots[spruceSite].building ? 'Wood shed' : 'Cut +4 logs', () => select(spruceSite)),
            button('Ice hole', game.plots[iceSite].building ? 'Ice shanty' : 'Fish +4 food', () => select(iceSite)),
            coldOut
              ? button('Cold outpost!', roadSites[outpostMeta[coldOut.kind].site].name, () => select(outpostMeta[coldOut.kind].site))
              : button(
                  'Sled barn',
                  hasBarn(game) ? (game.plots[barnSite].autoSled ? 'Auto-sled ON' : 'Manual sled') : roadPrice(game, barnSite, 'barn').logs + ' logs',
                  () => select(barnSite)
                ),
            button('High pass', game.passCleared ? 'Convoy' : '4 hands', () => select(passSite)),
          ]
        : [
            ...(i === passSite && game.celebrated
              ? [button('Revisit the convoy', 'Homecoming', revisit)]
              : (building ? [building] : roadOptions(game, i)).map(a => actionBtn(i, a))),
            ...(roadSites[i].drift !== undefined && !game.plots[roadSites[i].drift!].cleared
              ? [button('Go to ' + roadSites[roadSites[i].drift!].name, 'Break trail first', () => select(roadSites[i].drift!))]
              : []),
            button('Back', '', () => (building ? select(i) : select(-1))),
          ]

    const stamp = [i, building, actions.map(a => a.outerHTML)].join()
    if (stamp !== key) {
      el('actions').replaceChildren(...actions)
      key = stamp
    }
  }

  const pins = roadSites.map((s, i) => {
    const pin = button('', '', () => select(i))
    pin.dataset.site = String(i)
    pin.onclick = e => {
      if (e.detail === 0) select(i)
    }
    el('pins').append(pin)
    return pin
  })

  function render() {
    const g = game
    const n = roadNeeds(g)
    root.setAttribute('data-time', String(g.time))
    root.setAttribute('data-season', 'Winter')
    const step = roadNextStep(g)
    el('goal').textContent = step.label + '\u00a0›'
    el('goal').classList.toggle('ready', !g.celebrated && roadConvoyReady(g))
    el('date').textContent = 'Turn ' + roadDay(g) + '   ·   ' + roadPhase(g)

    const coldCount = outpostList(g).filter(o => o.open && o.warmth === 0).length
    el('stores').innerHTML =
      '<span>food <b class="' +
      (g.stock.food < n.food ? 'low' : '') +
      '">' +
      g.stock.food +
      '<span class="target">/' +
      n.food +
      '</span></b></span>' +
      '<span>logs <b class="' +
      (g.stock.logs < n.logs ? 'low' : '') +
      '">' +
      g.stock.logs +
      '<span class="target">/' +
      n.logs +
      '</span></b></span>' +
      '<span>outposts <b class="' +
      (coldCount ? 'low' : '') +
      '">' +
      warmOutpostCount(g) +
      '/3</b></span>'

    el('aim').textContent = 'Cold in ' + fmt(n.until)
    el('forecast').classList.toggle('warning', coldCount > 0 || g.hunger > 0 || g.cold > 0)
    el('forecast').innerHTML =
      coldCount > 0
        ? '<b>' + coldCount + ' cold outpost · 1 hand tending stove</b>'
        : 'Next cold &nbsp; · &nbsp; <b class="' +
          (g.stock.food >= n.food ? 'ready' : '') +
          '">Food ' +
          g.stock.food +
          '/' +
          n.turnFood +
          '</b> &nbsp; · &nbsp; <b class="' +
          (g.stock.logs >= n.logs ? 'ready' : '') +
          '">Logs ' +
          g.stock.logs +
          '/' +
          n.turnLogs +
          '</b> &nbsp; · &nbsp; ' +
          (hasBarn(g) ? (g.plots[barnSite].autoSled ? 'Auto-sled' : 'Sled') : 'On foot')

    el('track').firstElementChild!.setAttribute('style', 'width:' + (((g.time % turnLength) / turnLength) * 100) + '%')
    el('play').textContent = paused ? '▶ Play' : 'Ⅱ Pause'
    el('speed').textContent = speed + '×'

    const watching = watchedJob && g.jobs.includes(watchedJob) ? watchedJob : undefined
    const job = watching || (selected >= 0 ? roadBusy(g, selected) : g.jobs.find(j => j.sled) || g.jobs[0])
    const free = roadAvailable(g)
    const hands = el('hands')
    const summary = g.passBooked
      ? 'Pass crew · ' + free + '/4'
      : totalPopulation(g) + ' hands · ' + free + ' free' + (tetheredCount(g) ? ' (' + tetheredCount(g) + '❄)' : '')
    const detail = g.passBooked ? 'Gathering' : job ? roadNames[job.id] + ' · ' + (2 * job.walk + job.work - job.age) + 's' : ''
    hands.firstElementChild!.innerHTML = summary + (detail ? '<small>' + detail + '</small>' : '')
    hands.setAttribute('aria-label', crewStatus(g))

    const workers = workerButtons()
    const activity = el('activity')
    if (activity.children.length !== workers.length) activity.replaceChildren(...workers)
    else {
      workers.forEach((b, idx) => {
        const old = activity.children[idx] as HTMLButtonElement
        old.onclick = b.onclick
        old.lastElementChild!.textContent = b.lastElementChild!.textContent
      })
    }

    pins.forEach((pin, i) => {
      const s = roadSites[i]
      const p = g.plots[i]
      const j = roadBusy(g, i)
      const out = s.outpost ? g.outposts[s.outpost] : undefined
      const blocked = s.drift !== undefined && !g.plots[s.drift].cleared
      const quiet = (i === relaySite || (s.terrain === 'drift' && p.cleared) || (out?.open && out.warmth === 3)) && !j && selected !== i
      const isCold = !!out && out.open && out.warmth === 0
      pin.className =
        (isCold ? 'cold ' : '') +
        (quiet ? 'quiet ' : '') +
        (selected === i ? 'active ' : '') +
        (j ? 'working ' : '') +
        (blocked ? 'locked' : '')
      const symbol = j
        ? '•'
        : s.terrain === 'relay'
          ? '⌂'
          : s.terrain === 'trees'
            ? '♠'
            : s.terrain === 'fish'
              ? '≈'
              : s.terrain === 'barn'
                ? p.building === 'barn'
                  ? '🛷'
                  : '+'
                : s.terrain === 'drift'
                  ? p.cleared
                    ? '·'
                    : '❄'
                  : s.terrain === 'outpost' && out
                    ? !out.open
                      ? '✦'
                      : out.warmth === 0
                        ? '!'
                        : String(out.warmth)
                    : g.passCleared
                      ? '★'
                      : '▲'
      if (pin.textContent !== symbol) pin.textContent = symbol
      pin.setAttribute('aria-label', s.name + ' · ' + caption(i))
      pin.title = pin.ariaLabel || s.name
    })

    orders()
  }

  function progress(n: number, stop: boolean) {
    if (modal.open || stale) return
    leaveParty()
    for (let i = 0; i < n; i++) {
      const before = game.log[0]
      const jobs = game.jobs.length
      const opens = openOutpostCount(game) + (game.passCleared ? 1 : 0) + (hasBarn(game) ? 1 : 0)
      roadTick(game)
      const opensAfter = openOutpostCount(game) + (game.passCleared ? 1 : 0) + (hasBarn(game) ? 1 : 0)
      if (enabled && opensAfter > opens) sounds?.cue(hasBarn(game) && opensAfter === opens + 1 ? 'sled' : 'finish')
      if (before !== game.log[0]) say(game.log[0])
      if (stop && (before !== game.log[0] || jobs !== game.jobs.length || game.time % turnLength === 0)) break
    }
    render()
  }

  el('hands').onclick = neighbors
  el('menu').onclick = menu
  el('ledger').onclick = report
  el('goal').onclick = goal
  view.onSelect = select
  el('mark').onclick = () => {
    run.marks.push(game.time)
    record('mark')
    save()
    say('Marked for review · ' + fmt(game.time))
  }
  el('play').onclick = () => {
    leaveParty()
    unlock()
    paused = !paused
    record(paused ? 'pause' : 'play')
    render()
    save()
  }
  el('speed').onclick = () => {
    leaveParty()
    unlock()
    speed = speed === 1 ? 3 : speed === 3 ? 6 : 1
    paused = false
    record('speed ' + speed)
    render()
  }
  el('next').onclick = () => {
    hideAt = 0
    paused = true
    progress(120, true)
    save()
  }
  Array.from(el('zoom').children).forEach((b, idx) => {
    ;(b as HTMLElement).onclick = () => {
      if (idx === 2) view.home()
      else view.scale(idx === 0 ? 1.22 : 1 / 1.22)
      record('camera')
    }
  })
  view.canvas.parentElement!.addEventListener('pointerup', () => record('camera'))

  function flush() {
    if (flushed || resetting || stale || !run.revision) return
    flushed = true
    paused = true
    save(true)
    void audio?.suspend()
    render()
  }
  function resumeUploads() {
    if (document.hidden) return
    flushed = false
    checkTab()
    mirror?.resume()
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? flush() : resumeUploads()))
  window.addEventListener('pagehide', flush)
  window.addEventListener('pageshow', resumeUploads)
  window.addEventListener('online', resumeUploads)
  window.addEventListener('online', updateMenuStatus)
  window.addEventListener('offline', updateMenuStatus)
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    navigator.serviceWorker.ready
      .then(() => {
        offline = true
        updateMenuStatus()
      })
      .catch(() => {})
    navigator.serviceWorker.register('/seasons/sw.js', { scope: '/seasons/', updateViaCache: 'none' }).catch(() => {})
  }

  render()
  view.render(game, 0)
  view.scene.executeWhenReady(() => {
    view.render(game, 0)
    if (!restored) {
      const still = document.createElement('canvas')
      still.id = 'arrival'
      still.setAttribute('aria-hidden', 'true')
      still.width = view.canvas.width
      still.height = view.canvas.height
      const ctx = still.getContext('2d')
      if (ctx) {
        ctx.drawImage(view.canvas, 0, 0)
        view.canvas.after(still)
        modal.addEventListener('close', () => still.remove(), { once: true })
      }
    }
    root.removeAttribute('inert')
    el('loading').remove()
    openRoad()
  })

  function openRoad() {
    Object.assign(window, {
      inlandersYear: {
        observe: () => structuredClone(game),
        trace: () => structuredClone(run),
        preview: (o: RoadOrder) => roadIssue(game, o),
        order: execute,
        advance: (seconds: number) => {
          if (!Number.isInteger(seconds) || seconds < 0 || seconds > 540) return
          paused = true
          progress(seconds, false)
          save()
        },
      },
    })
    checkTab()
    if (stale) return
    if (restored && run.gathering && game.celebrated) ending()
    if (checkpoint.recovered) save()
    else if (restored) mirror?.queue(JSON.stringify(run))
    if (!restored) {
      sheet(
        roadTitle,
        '<p>Your Relay post is already warm, but snowdrifts cut off three inland families and a convoy stranded above High pass. Break trail, choose which outpost to reopen first, earn the winter sled, and bring the convoy home.</p>' +
          '<p class="fine">' +
          (savedOk
            ? 'Orders, view and marks save here and sync to your laptop.'
            : 'Local storage unavailable. Keep this tab open to play.') +
          '</p>',
        [
          button('Open the road', '', () => {
            unlock()
            modal.close()
            paused = false
            save()
            render()
          }),
          level1Btn(),
          level2Btn(),
        ]
      )
    } else {
      say(checkpoint.recovered ? 'Recovered last good save · paused' : 'Winter road restored · paused')
    }
  }

  let lastSave = 0
  let lastCue = 0
  view.engine.runRenderLoop(() => {
    const now = performance.now()
    const dt = Math.min(0.25, (now - last) / 1000)
    last = now
    if (!paused && !modal.open && !document.hidden) {
      part += dt * speed
      if (part >= 1) {
        const n = Math.floor(part)
        part -= n
        progress(n, false)
        if (now - lastSave > 5000) {
          save()
          lastSave = now
        }
        if (enabled && game.jobs.length && now - lastCue > 1150) {
          const working = game.jobs.filter(j => j.age >= j.walk && j.age < j.walk + j.work)
          const activeSled = game.jobs.find(j => j.sled)
          if (activeSled) {
            sounds?.cue('sled')
            lastCue = now
          } else {
            const j = working.find(w => w.at === selected) || working[0]
            if (j) {
              sounds?.cue(
                j.kind === 'build'
                  ? 'hammer'
                  : j.what.includes('Breaking') || j.what.includes('Clearing')
                    ? 'snow'
                    : j.what.includes('firewood') || j.what.includes('deadwood')
                      ? 'wood'
                      : 'step'
              )
              lastCue = now
            }
          }
        }
      }
    }
    const audible = scoreOn && enabled && !document.hidden
    music?.update(audible && (view.gathering || (!paused && !modal.open)), audible && view.gathering, false)
    view.render(game, part)
    if (!view.gathering) {
      const points = roadSites.map((s, i) =>
        view.project(s, pins[i].classList.contains('quiet') ? 0.5 : s.terrain === 'outpost' || s.terrain === 'pass' ? 1.5 : 0.9)
      )
      pins.forEach((pin, i) => {
        const p = points[i]
        pin.style.transform = 'translate(' + Math.round(p.x - 22) + 'px,' + Math.round(p.y - 22) + 'px)'
      })
    }
    const news = view.gathering || now >= hideAt ? '' : message
    if (el('news').textContent !== news) el('news').textContent = news
  })
}

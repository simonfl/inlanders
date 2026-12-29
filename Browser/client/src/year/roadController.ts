import {
  activeWorkerIds,
  barnSite,
  convoySafe,
  freshRoad,
  hasBarn,
  hauledCount,
  iceSite,
  ironRunners,
  maxBreakCrews,
  openOutpostCount,
  outpostList,
  outpostMeta,
  outpostRisks,
  passSite,
  relaySite,
  roadActionDuration,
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
  roadTick,
  roadTitle,
  sledCommitWarning,
  sledInUse,
  sledStatus,
  spruceSite,
  tetheredCount,
  timberWarm,
  totalPopulation,
  turnLength,
  untilCold,
  warmOutpostCount,
  type OutpostKind,
  type RoadAction,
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

const storage = 'inlanders-road-2'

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
  let offline = false
  let announcedReady = false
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
            btn.matches('footer button,[data-action=pause],[data-action=cancel],#sheet [data-reset]')))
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
        '/3 outposts · ' +
        hauledCount(game) +
        '/3 sled cargoes</p>' +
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
    if (!st.open) return '○ ' + name + ' · Snowed in · ' + resources(meta.openCost) + ' (' + meta.shortPerk + ')'
    const cargo = st.hauled ? '✓ ' + meta.haulName : '◆ ' + meta.haulName + ' waiting'
    if (st.warmth === 0) return '❄ ' + name + ' · COLD (0/3) · 1 hand at stove · ' + cargo
    return '✓ ' + name + ' · Warm ' + st.warmth + '/3 · ' + cargo
  }

  function convoyMenu() {
    const preview = roadConvoyPreview(game)
    const n = roadNeeds(game)
    const o: RoadOrder = { at: passSite, action: 'convoy' }
    const why = roadIssue(game, o)
    const launch = button(
      'Lead the convoy home · 8 food + 4 logs',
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
      const coldNames = preview.coldOutposts
      const parts: string[] = []
      if (risk) parts.push((risk === 'both' ? 'Food & fuel short' : risk === 'food' ? 'Food short' : 'Fuel short') + ' in ' + fmt(preview.inSeconds!))
      if (coldNames?.length) parts.push(coldNames.join(' & ') + ' goes cold in ' + fmt(preview.coldIn!))
      tag.textContent = parts.length ? parts.join(' · ') : 'Relay post & all three outposts stay warm'
      launch.className = parts.length ? 'lean' : 'primary'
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
        '.<br>Flour crates, pass stakes, and tow chains are staged at the post, and all three valley lanterns are lit.</p>',
      [wait, launch]
    )
  }

  // Compact goal sheet with zero duplicated rows or buttons.
  function goal() {
    if (game.celebrated) {
      revisit()
      return
    }
    const step = roadNextStep(game)
    const buttons: HTMLButtonElement[] = [
      button(step.label, roadSites[step.at]?.name || 'Road', () => {
        modal.close()
        if (step.at === passSite && roadConvoyReady(game)) convoyMenu()
        else select(step.at)
      }),
      back(),
    ]
    if (!hasBarn(game) && step.at !== barnSite) {
      buttons.push(
        button('Sled barn', roadPrice(game, barnSite, 'barn').logs + ' logs · hauls & Auto-sled', () => {
          modal.close()
          select(barnSite)
        })
      )
    }
    buttons.push(button('Road plan', 'Cold turn & outpost details', report))
    sheet(
      roadTitle,
      '<p>' +
        outpostLine('mill') +
        '<br>' +
        outpostLine('timber') +
        '<br>' +
        outpostLine('forge') +
        '</p><p>' +
        (hasBarn(game) ? '✓ Sled barn built' : '○ Sled barn (' + roadPrice(game, barnSite, 'barn').logs + ' logs)') +
        ' · ' +
        (game.passCleared ? '✓ High pass open' : '○ High pass (pass stakes + 4 logs + 4 hands)') +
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
        '</p><details><summary>Winter road rules & recent news</summary><p>One trail-breaking crew works at a time until Timber camp opens (2 crews at 2× speed). Reopened outposts start at 2/3 warmth and drop 1 every 50s cold turn. At 0/3 an outpost goes cold and 1 neighbor tends the stove until relieved. Build the Sled barn to haul all three rescue cargoes and run Auto-sled patrol.</p><p>' +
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
    el('supper').querySelector('p')!.textContent = 'Four travelers rolled home past three lit outposts · first opened: ' + first
    el('supperYear').textContent = 'Convoy home · Cold turn ' + (Math.floor(game.celebrated / turnLength) + 1)
    el('supper').querySelector('h1')!.focus({ preventScroll: true })
    render()
  }

  function story() {
    const first = game.firstOutpost ? roadSites[outpostMeta[game.firstOutpost].site].name : 'the first outpost'
    const coldNote =
      game.coldEvents === 0
        ? 'Every reopened hearth stayed lit through the cold turns.'
        : game.coldRecoveries >= game.coldEvents
          ? 'When the cold snapped, the crew rallied and relit ' + roadQty(game.coldRecoveries, 'hearths') + '.'
          : 'You fought through ' + roadQty(game.coldEvents, 'cold snaps') + ' to keep the valley open.'
    const stores = game.convoyStores
    const margin = stores?.shortage || stores?.coldOutposts?.length
      ? 'You brought the convoy in under pressure (' +
        [
          stores.food + ' food & ' + roadQty(stores.logs, 'logs') + ' left',
          stores.coldOutposts?.length ? stores.coldOutposts.join(' & ') + ' went cold after departure' : '',
        ]
          .filter(Boolean)
          .join('; ') +
        ').'
      : 'With ' + (stores?.food ?? game.stock.food) + ' food and ' + roadQty(stores?.logs ?? game.stock.logs, 'logs') + ' left, the post and all three outposts stayed warm.'
    sheet(
      'The winter convoy came home',
      '<p>You chose <b>' +
        first +
        '</b> first, earned the sled, hauled flour crates, pass stakes, and tow chains back to the post, and led the four stranded travelers home from High pass.</p><p>' +
        coldNote +
        ' ' +
        margin +
        '</p><p>Completed at ' +
        fmt(game.celebrated) +
        ' · ' +
        totalPopulation(game) +
        ' neighbors & 4 travelers at the hearth</p>',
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
    if (j) {
      const rem = j.work + 2 * j.walk - j.age
      const coldNote =
        j.sled && site.outpost && game.outposts[site.outpost].warmth === 1 && (j.kind === 'auto' || j.what.includes('Relieving'))
          ? rem <= untilCold(game)
            ? ' · arrives in time'
            : ' · LATE (cold in ' + untilCold(game) + 's)'
          : ''
      return j.what + ' · ' + rem + 's left' + coldNote
    }
    if (site.terrain === 'relay') {
      const n = roadNeeds(game)
      return totalPopulation(game) + ' neighbors · next cold: ' + n.turnFood + ' food, ' + roadQty(n.turnLogs, 'logs')
    }
    if (site.terrain === 'trees') {
      if (p.building === 'shed') return p.rest ? 'Paused' : 'Auto · +4 logs up to 18'
      return 'Cut +4 logs (' + roadActionDuration(game, i, 'cut') + 's) · or Wood shed (6 logs)'
    }
    if (site.terrain === 'fish') {
      if (p.building === 'shanty') return p.rest ? 'Paused' : 'Auto · +4 food up to 18'
      return 'Ice fish +4 food (' + roadActionDuration(game, i, 'fish') + 's) · or Ice shanty (6 logs)'
    }
    if (site.terrain === 'barn') {
      if (p.building === 'barn') {
        const sled = sledStatus(game)
        const sledNote = sled.busy
          ? 'Sled → ' + sled.target + ' (' + sled.remaining + 's' + (sled.isRelief ? (sled.landsBeforeCold ? ', in time' : ', LATE') : '') + ')'
          : 'Sled ready at barn'
        return (p.autoSled ? 'Auto-sled ON · ' : 'Manual sled · ') + sledNote + (ironRunners(game) ? ' · iron runners' : '')
      }
      const cost = roadPrice(game, barnSite, 'barn').logs!
      return 'Build for ' + cost + ' logs (' + roadActionDuration(game, i, 'barn') + 's) · hauls rescue cargo & Auto-sled'
    }
    if (site.terrain === 'drift') {
      if (p.cleared) return 'Road packed & open'
      return (
        'Snowdrift blocking trail · ' +
        roadActionDuration(game, i, 'break') +
        's round trip' +
        (maxBreakCrews(game) === 1 ? ' (1 trail crew)' : ' (2 crews · 2×)')
      )
    }
    if (site.terrain === 'outpost' && site.outpost) {
      const st = game.outposts[site.outpost]
      const meta = outpostMeta[site.outpost]
      const blocked = site.drift !== undefined && !game.plots[site.drift].cleared
      if (!st.open) {
        return (blocked ? 'Break ' + roadSites[site.drift!].name + ' first · ' : 'Reopen: ' + resources(meta.openCost) + ' · ') + meta.perk
      }
      if (st.warmth === 0) return 'COLD (0/3) · 1 hand at stove · Relieve for ' + resources(roadPrice(game, i, 'resupply'))
      const cargoNote = st.hauled ? meta.haulName + ' home' : meta.haulName + ' ready for sled'
      const lowNote = st.warmth === 1 ? ' · LOW (cold in ' + untilCold(game) + 's!)' : ''
      return 'Warm ' + st.warmth + '/3' + lowNote + ' · ' + cargoNote + ' · ' + meta.shortPerk
    }
    if (site.terrain === 'pass') {
      if (game.celebrated) return 'Winter convoy brought home!'
      if (game.passBooked) return crewStatus(game)
      if (!game.passCleared) {
        return game.outposts.timber.hauled
          ? 'Ice barrier · 4 logs & 4 hands (' + roadActionDuration(game, i, 'clearPass') + 's round trip)'
          : 'Four travelers stranded · haul pass stakes from Timber camp first'
      }
      return roadConvoyReady(game)
        ? 'Ready! Lead 4 travelers home (8 food + 4 logs)'
        : roadIssue(game, { at: passSite, action: 'convoy' }) || 'Prepare 8 food + 4 logs'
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
      sounds?.cue(o.action === 'break' || o.action === 'clearPass' ? 'snow' : o.action === 'convoy' || o.action === 'haul' ? 'sled' : 'place')
    }
    say(game.log[0] || 'Order sent · ' + roadSites[o.at].name)
    selected = -1
    view.selected = -1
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
    const dur = roadActionDuration(game, i, a)
    const durTag = dur ? ' · ' + dur + 's' : ''
    const commitWarn = why ? null : sledCommitWarning(game, i, a)
    const warnTag = commitWarn ? ' · ' + commitWarn : ''

    let title = ''
    let sub = why || ''
    if (a === 'cut') {
      title = 'Cut wood'
      sub = why || '+4 logs' + durTag
    } else if (a === 'fish') {
      title = 'Ice fish'
      sub = why || '+4 food' + durTag
    } else if (a === 'shed' || a === 'shanty' || a === 'barn') {
      title = 'Build ' + roadPlans[a].name
      sub = why || costStr + durTag
    } else if (a === 'break') {
      title = 'Break trail'
      sub = why || (timberWarm(game) ? '2× speed' : 'Open road') + durTag
    } else if (a === 'reopen') {
      const useSled = hasBarn(game) && !sledInUse(game)
      title = useSled ? 'Sled · Reopen' : 'Carry · Reopen'
      sub = why || costStr + durTag + warnTag
    } else if (a === 'haul') {
      const kind = roadSites[i].outpost!
      const meta = outpostMeta[kind]
      title = meta.haulLabel
      sub = why || '+' + resources(meta.haulGain) + durTag + warnTag
    } else if (a === 'resupply') {
      const st = roadSites[i].outpost ? game.outposts[roadSites[i].outpost!] : undefined
      title = st?.warmth === 0 ? 'Relieve cold' : 'Top up (3/3)'
      sub = why || costStr + durTag + warnTag
    } else if (a === 'autoSled' || a === 'stopSled') {
      title = a === 'autoSled' ? 'Auto-sled ON' : 'Auto-sled OFF'
      sub = a === 'autoSled' ? 'Auto-relieve low outposts' : 'Switch to manual runs'
    } else if (a === 'pause') {
      title = p.rest ? 'Resume' : 'Pause'
      sub = p.rest ? 'Restart auto trips' : 'Pause after trip'
    } else if (a === 'clearPass') {
      title = roadAvailable(game) < 4 ? 'Gather 4 hands' : 'Clear High pass'
      sub = why || costStr + ' · 4 hands' + durTag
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
        if (a === 'convoy') {
          convoyMenu()
          return
        }
        execute(o)
      },
      !!why
    )
    b.dataset.action = a
    if ((a === 'barn' || a === 'haul' || a === 'convoy') && !why && !commitWarn) b.className = 'primary'
    if (commitWarn) b.className = 'lean'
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
        : roadSites[i].name + ' · ' + caption(i)

    const coldOut = outpostList(game).find(o => o.open && o.warmth === 0)
    const haulOut = hasBarn(game) ? outpostList(game).find(o => o.open && !o.hauled && o.warmth > 0 && !roadBusy(game, outpostMeta[o.kind].site)) : undefined
    const actions: HTMLButtonElement[] = relief
      ? [button(roadSites[i].name, 'Site orders', () => select(i)), button('Back', '', () => select(-1))]
      : i < 0
        ? [
            button('Firewood', game.plots[spruceSite].building ? 'Wood shed' : '+4 logs · ' + roadActionDuration(game, spruceSite, 'cut') + 's', () => select(spruceSite)),
            button('Ice hole', game.plots[iceSite].building ? 'Ice shanty' : '+4 food · ' + roadActionDuration(game, iceSite, 'fish') + 's', () => select(iceSite)),
            coldOut
              ? button('Cold outpost!', roadSites[outpostMeta[coldOut.kind].site].name, () => select(outpostMeta[coldOut.kind].site))
              : haulOut
                ? button('Sled haul', outpostMeta[haulOut.kind].haulName, () => select(outpostMeta[haulOut.kind].site))
                : button(
                    'Sled barn',
                    hasBarn(game) ? (game.plots[barnSite].autoSled ? 'Auto-sled ON' : 'Manual sled') : roadPrice(game, barnSite, 'barn').logs + ' logs',
                    () => select(barnSite)
                  ),
            button('High pass', game.passCleared ? 'Convoy' : hauledCount(game) + '/3 cargoes', () => select(passSite)),
          ]
        : [
            ...(i === passSite && game.celebrated
              ? [button('Revisit the convoy', 'Homecoming', revisit)]
              : roadOptions(game, i).map(a => actionBtn(i, a))),
            ...(roadSites[i].drift !== undefined && !game.plots[roadSites[i].drift!].cleared
              ? [button('Go to ' + roadSites[roadSites[i].drift!].name, 'Break trail first', () => select(roadSites[i].drift!))]
              : []),
            button('Back', '', () => select(-1)),
          ]

    const stamp = [i, actions.map(a => a.outerHTML)].join()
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
    const convoyPreview = roadConvoyReady(g) ? roadConvoyPreview(g) : undefined
    const safeLaunch = convoySafe(convoyPreview)
    el('goal').textContent =
      (convoyPreview && !safeLaunch
        ? 'Convoy · ' + (convoyPreview.coldOutposts?.length ? convoyPreview.coldOutposts[0] + ' cold in ' + fmt(convoyPreview.coldIn!) : 'risk of shortage')
        : step.label) + '\u00a0›'
    el('goal').classList.toggle('ready', !g.celebrated && safeLaunch)
    el('date').textContent = 'Turn ' + roadDay(g) + '   ·   ' + roadPhase(g)

    const risks = outpostRisks(g)
    const urgentRisk = risks.find(r => r.status === 'cold' || r.status === 'late' || r.status === 'atRisk')
    const sled = sledStatus(g)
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
      '<span>posts <b class="' +
      (urgentRisk ? 'low' : '') +
      '">' +
      warmOutpostCount(g) +
      '/3</b></span>' +
      '<span>cargo <b>' +
      hauledCount(g) +
      '/3</b></span>'

    el('aim').textContent = 'Cold in ' + fmt(n.until)
    const sledBrief = !hasBarn(g)
      ? 'On foot'
      : sled.busy
        ? 'Sled → ' + sled.target + ' (' + sled.remaining + 's' + (sled.isRelief ? (sled.landsBeforeCold ? ' ✓' : ' late') : '') + ')'
        : g.plots[barnSite].autoSled
          ? 'Auto-sled ready'
          : 'Sled ready'
    el('forecast').classList.toggle('warning', !!urgentRisk || g.hunger > 0 || g.cold > 0)
    el('forecast').innerHTML = urgentRisk
      ? '<b>' +
        (urgentRisk.status === 'cold'
          ? urgentRisk.name + ' cold · 1 hand at stove'
          : urgentRisk.status === 'late'
            ? urgentRisk.name + ' relief late (' + urgentRisk.reliefIn + 's > ' + urgentRisk.coldIn + 's)'
            : urgentRisk.name + ' low · cold in ' + fmt(urgentRisk.coldIn)) +
        (hasBarn(g) ? ' · ' + sledBrief : '') +
        '</b>'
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
        sledBrief

    el('track').firstElementChild!.setAttribute('style', 'width:' + (((g.time % turnLength) / turnLength) * 100) + '%')
    el('play').textContent = paused ? '▶ Play' : 'Ⅱ Pause'
    el('speed').textContent = speed + '×'

    const watching = watchedJob && g.jobs.includes(watchedJob) ? watchedJob : undefined
    const job = watching || (selected >= 0 ? roadBusy(g, selected) : g.jobs.find(j => j.sled) || g.jobs[0])
    const free = roadAvailable(g)
    const hands = el('hands')
    const teth = tetheredCount(g)
    const summary = g.passBooked
      ? 'Pass · ' + free + '/4'
      : teth
        ? totalPopulation(g) + ' · ' + free + ' free · ' + teth + '❄'
        : totalPopulation(g) + ' hands · ' + free + ' free'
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
      const quiet = (i === relaySite || (s.terrain === 'drift' && p.cleared) || (out?.open && out.hauled && out.warmth >= 2)) && !j && selected !== i
      const isCold = !!out && out.open && out.warmth === 0
      const isLow = !!out && out.open && out.warmth === 1
      const hasCargo = !!out && out.open && !out.hauled && out.warmth > 0 && hasBarn(g)
      pin.className =
        (isCold ? 'cold ' : '') +
        (isLow ? 'low ' : '') +
        (hasCargo ? 'fertile ' : '') +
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
                        : !out.hauled
                          ? '◆'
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
      const milestones = openOutpostCount(game) + hauledCount(game) + (game.passCleared ? 1 : 0) + (hasBarn(game) ? 1 : 0)
      const wasReady = roadConvoyReady(game)
      roadTick(game)
      const after = openOutpostCount(game) + hauledCount(game) + (game.passCleared ? 1 : 0) + (hasBarn(game) ? 1 : 0)
      if (enabled && after > milestones) sounds?.cue(hasBarn(game) && hauledCount(game) > 0 ? 'sled' : 'finish')
      if (!wasReady && roadConvoyReady(game) && !announcedReady) {
        announcedReady = true
        paused = true
        say('Convoy ready at High pass · paused to review departure')
        save()
        break
      }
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
        '<p>Four travelers are stranded above High pass, and snowdrifts cut off three inland families. Pick one trail to break first, build the sled barn to haul each household’s rescue cargo, keep the hearths warm through 50s cold turns, and bring the convoy home.</p>' +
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
        view.project(s, pins[i].classList.contains('quiet') ? 0.5 : s.terrain === 'pass' ? 0.45 : s.terrain === 'outpost' ? 1.5 : 0.9)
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

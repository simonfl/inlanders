import { positionPins } from './mapPins.ts'
import { decorateCoast, engraving, pulseStore, workProgress } from './coastHud.ts'
import {
  activeWorkerIds,
  rescuePlans,
  passHands,
  nextCold,
  canChoose,
  millSite,
  barnSite,
  convoySafe,
  freshRoad,
  hasBarn,
  hauledCount,
  iceSite,
  ironRunners,
  openOutpostCount,
  outpostList,
  outpostMeta,
  heatAdvice,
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
  totalPopulation,
  turnLength,
  untilCold,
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

const storage = 'inlanders-road-3'

function checksum(g: RoadGame) {
  let h = 17
  for (const c of JSON.stringify(g)) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0
  return h.toString(16)
}

export function startWinterRoad(root: Element) {
  const el = (id: string) => document.getElementById(id)!
  const modal = document.querySelector('dialog')!
  root.classList.add('road')
  decorateCoast(root)
  el('supper').setAttribute('aria-label', 'Homecoming')
  document.querySelector('canvas')!.setAttribute('aria-label', 'The winter road. Drag to explore and pinch to zoom.')
  document.title = roadTitle + ' · Les Habitants'
  el('ledger').textContent = 'Now → cold'

  const storeCells = (['food', 'logs', 'route'] as const).map(key => {
    const cell = document.createElement('span')
    cell.innerHTML = '<span class="stock-label">' + engraving(key) + key + '</span><b></b>'
    el('stores').append(cell)
    return { key, cell, amount: cell.querySelector('b')!, previous: Infinity }
  })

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
  let frameDirty = true
  let lastInputAt = performance.now()
  let lastFrameAt = 0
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

  function goToLevel(level: 1 | 2 | 4 | 5) {
    const link = new URL(location.href)
    if (level === 1) link.searchParams.delete('level')
    else link.searchParams.set('level', String(level))
    leaveVillage(link)
  }

  const level1Btn = () =>
    button('Level 1 · Two shores', savedOk ? 'Separate village · saves stay here' : 'Local save unavailable', () => goToLevel(1))
  const level2Btn = () =>
    button('Level 2 · Cap aux Pins', savedOk ? 'Separate village · saves stay here' : 'Local save unavailable', () => goToLevel(2))
  const level4Btn = () =>
    button('Level 4 · The long lots', savedOk ? 'Separate coast · saves stay here' : 'Local save unavailable', () => goToLevel(4))
  const level5Btn = () =>
    button('Level 5 · Pointe-aux-Roches', savedOk ? 'Two-cove headland · saves stay here' : 'Local save unavailable', () => goToLevel(5))

  function crewStatus(g: RoadGame) {
    const ready = roadAvailable(g)
    if (!g.passBooked) return ready + ' free' + (tetheredCount(g) ? ' · ' + tetheredCount(g) + ' at cold stove' : '')
    return 'High pass crew · ' + Math.min(passHands(g), ready) + '/' + passHands(g) + ' ready' + (g.plan === 'ride' && sledInUse(g) ? ' · waiting for sled' : '')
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
        tetheredAt >= 0 && !j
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
          ? '<br>Pass supplies reserved. New orders can delay the crew.'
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
        ' families helping · ' + planName() + '</p>' +
        '<p class="fine"><span id="save-status">' +
        menuStatus() +
        '</span><br>Orders, view and marks sync to your playtest laptop.<br>Build ' +
        document.documentElement.dataset.build +
        '</p>',
      [
        back(),
        level1Btn(),
        level2Btn(),
        level4Btn(),
        level5Btn(),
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
    const cargo = (st.hauled ? '✓ ' : '◆ ') + meta.haulName + ' · ' + resources(meta.turnAid) + '/turn'
    if (st.warmth === 0) return '❄ ' + name + ' · COLD (0/3) · 1 hand at stove · ' + cargo
    return '✓ ' + name + ' · Warm ' + st.warmth + '/3 · ' + cargo
  }

  function nightWarning(stores: NonNullable<RoadGame['convoyStores']>) {
    const risks: string[] = []
    if (stores.shortage) risks.push(stores.shortage === 'both' ? 'food and fuel short' : stores.shortage === 'food' ? 'food short' : 'fuel short')
    if (stores.coldOutposts?.length) risks.push(stores.coldOutposts.join(' & ') + ' cold')
    return risks.join(' · ')
  }

  function convoyMenu() {
    const preview = roadConvoyPreview(game)
    const o: RoadOrder = { at: passSite, action: 'convoy' }
    const launch = button(
      'Bring all four home · ' + resources(roadPrice(game, passSite, 'convoy')),
      preview ? preview.food + ' food and ' + roadQty(preview.logs, 'logs') + ' left at home' : roadIssue(game, o) || '',
      () => {
        modal.close()
        execute(o)
      },
      !preview
    )
    launch.dataset.action = 'convoy'
    if (preview) {
      const tag = document.createElement('strong')
      const warning = nightWarning(preview)
      tag.textContent = warning ? 'In ' + fmt(untilCold(game)) + ' · ' + warning : '✓ Ready for the night'
      launch.className = warning ? 'lean' : 'primary'
      launch.append(tag)
    }
    const wait = button('Keep preparing', '', () => { modal.close(); select(-1) })
    wait.className = 'secondary'
    sheet(
      'The way is clear',
      '<p>' + (game.plan === 'walk' ? 'The guides have cut steps through the snow.' : 'The tow chains are in place.') +
        ' Leaving now wins the rescue.</p><p><b>Optional · Ready for the night</b><br>Leave enough for the next meal and keep every open hearth lit.</p>',
      [wait, launch]
    )
  }

  function planName() {
    return game.plan ? rescuePlans[game.plan].name : 'Winter rescue'
  }

  function choosePlan() {
    const choice = (plan: 'walk' | 'ride', detail: string) => {
      const route = rescuePlans[plan]
      const b = button(route.name + ' · ' + route.hands + ' on the pass', detail, () => {
        modal.close()
        execute({ at: passSite, action: plan })
      }, game.plan === plan)
      b.dataset.action = plan
      if (game.plan === plan) b.prepend('✓ ')
      return b
    }
    sheet('How will you bring them home?',
      '<p>Luc and Marie know the pass. You only need <b>one</b> more family to help.</p>' +
      '<p class="fine">You have ' + resources(game.stock) + '. Switch plans until you send the crew.</p>',
      [
        choice('walk', 'Creek mill supplies flour. Pack 8 food + 2 logs. No barn needed.'),
        choice('ride', 'Forge bend makes chains. ' + (hasBarn(game) || roadBusy(game, barnSite) ? 'Use your barn and 8 logs for the pass.' : 'Budget 4 logs for a barn and 8 for the pass.') + ' Keep four more people working.'),
        back(),
      ])
  }

  function goal() {
    if (game.celebrated) return revisit()
    if (canChoose(game) && !game.plan) return choosePlan()
    if (roadConvoyReady(game)) return convoyMenu()
    const step = roadNextStep(game)
    const buttons = [button(step.label, 'Show on map', () => {
      modal.close()
      select(step.at)
    })]
    if (canChoose(game)) buttons.push(button('Change plan', planName(), choosePlan))
    buttons.push(back())
    const check = (done: boolean, label: string) => (done ? '✓ ' : '○ ') + label
    const lines = [
      check(game.outposts.timber.open, 'Reach Luc and Marie at Timber camp'),
      game.plan === 'walk' ? check(game.outposts.mill.hauled, 'Carry flour from Creek mill') :
        game.plan === 'ride' ? check(game.outposts.forge.hauled, 'Bring chains from Forge bend by sled') : '○ Choose a way down',
      check(game.passCleared, game.plan ? 'Send ' + passHands(game) + ' to High pass · ' + resources(roadPrice(game, passSite, 'clearPass')) : 'Open High pass'),
      '○ Bring all four home · ' + resources(roadPrice(game, passSite, 'convoy')),
      '☆ Optional · Leave meals and fires covered',
    ]
    sheet('Four travelers stranded', '<p class="road-list">' + lines.join('<br>') + '</p>', buttons)
  }

  function report() {
    const f = nextCold(game)
    const due = [f.hunger && f.hunger + ' food', f.cold && f.cold + ' logs'].filter(Boolean)
    sheet('Next cold in ' + fmt(untilCold(game)),
      '<p>Now · ' + resources(game.stock) + '<br>Meals and fires · ' + f.need.turnFood + ' food + ' + f.need.turnLogs + ' logs' +
      '<br>Family deliveries · ' + (resources(f.aid) || 'none') +
      '<br><b>After work and meals · ' + resources(f.stock) + '</b>' +
      (due.length ? '<br>Short ' + due.join(' + ') : '') +
      '</p><p>' + outpostList(game).filter(o => o.open).map(o => outpostLine(o.kind)).join('<br>') +
      '</p><details><summary>Warmth & recent news</summary><p>Every 50 seconds, warm families send supplies and spend one flame. If a fire dies, one neighbor stops work to tend it. Send food and logs to relight it. A sled barn sends help when stores allow.</p><p>' +
      game.log.slice(0, 4).join('<br>') + '</p></details>',
      [back(), button('Rescue plan', planName(), goal)])
  }

  function revisit() {
    if (stale || !game.celebrated) return
    modal.close()
    unlock()
    if (enabled) sounds?.cue(game.plan === 'ride' ? 'sled' : 'finish')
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
    el('supper').querySelector('p')!.textContent = game.plan === 'walk'
      ? 'Six neighbors cut steps in the snow. All four travelers walked home by lantern light.'
      : 'Two neighbors secured the chains. The sleds brought all four travelers home.'
    el('supperYear').textContent = planName() + (convoySafe(game.convoyStores) ? ' · Ready for the night' : ' · Rescue complete')
    el('supper').querySelector('h1')!.focus({ preventScroll: true })
    render()
  }

  function story() {
    const arrival = game.arrival!
    const stores = game.convoyStores!
    const help = game.plan === 'walk'
      ? 'Anne and Jacques supplied the flour. Six neighbors carried provisions and carved steps through the drifts.'
      : 'Émile and Margot forged tow chains. Just two drivers could bring the sleds through the pass.'
    const warmth = arrival.relit ? 'Your neighbors relit ' + roadQty(arrival.relit, 'hearths') + '.' : arrival.freezes ? '' : 'No family lost its fire.'
    const night = convoySafe(stores) ? '✓ Ready for the night · meals and fires covered.' :
      'At departure, the forecast for the next cold turn was ' + nightWarning(stores) + '.'
    sheet(
      'Four travelers home',
      '<p>Luc and Marie marked the trail. ' + help + '</p><p>' + warmth +
        ' You had ' + stores.food + ' food and ' + roadQty(stores.logs, 'logs') + ' left.</p><p>' + night + '</p><p>' +
        fmt(game.celebrated) + ' · ' + arrival.people + ' neighbors and four guests</p>',
      [
        button('Back to the convoy', '', () => modal.close()),
        level1Btn(),
        level2Btn(),
        level4Btn(),
        level5Btn(),
        button('Begin a new winter road', 'Try the other way down', () => confirmReset(true)),
      ]
    )
    el('sheet').querySelector('small')!.textContent = 'LES HABITANTS   /   ' + arrival.phase.toUpperCase()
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
      return 'Build for ' + cost + ' logs (' + roadActionDuration(game, i, 'barn') + 's) · tow chains & Auto-sled'
    }
    if (site.terrain === 'drift') {
      if (p.cleared) return 'Road packed & open'
      const target = roadSites.find(s => s.terrain === 'outpost' && s.drift === i)!
      return target.name + ' · ' + (target.outpost === 'timber' ? 'Guides for both routes' :
        target.outpost === 'mill' ? 'Flour for the walking party' : 'Tow chains for the sled')
    }
    if (site.terrain === 'outpost' && site.outpost) {
      const st = game.outposts[site.outpost]
      const meta = outpostMeta[site.outpost]
      const blocked = site.drift !== undefined && !game.plots[site.drift].cleared
      if (!st.open) {
        return (blocked ? 'Break ' + roadSites[site.drift!].name + ' first · ' : 'Reopen: ' + resources(meta.openCost) + ' · ') + meta.perk
      }
      if (st.warmth === 0) return 'COLD (0/3) · 1 hand at stove · Relieve for ' + resources(roadPrice(game, i, 'resupply'))
      const cargoNote = st.hauled ? meta.haulName + ' home' : meta.haulName + (i === millSite ? ' ready to carry' : ' ready for sled')
      const lowNote = st.warmth === 1 ? ' · LOW (cold in ' + untilCold(game) + 's!)' : ''
      return 'Fire ' + st.warmth + '/3' + lowNote + ' · ' + cargoNote + ' · ' + meta.shortPerk
    }
    if (site.terrain === 'pass') {
      if (game.celebrated) return 'Winter convoy brought home!'
      if (game.passBooked) return crewStatus(game)
      if (!game.plan) return game.outposts.timber.open ? 'Choose a way down' : 'Four stranded · reach Timber camp for guides'
      if (!game.passCleared) {
        const plan = {at: i, action: 'clearPass'} as const
        if (roadIssue(game, plan)) return planName() + ' · ' + resources(roadPrice(game, i, 'clearPass'))
        const copy = structuredClone(game)
        roadApply(copy, plan)
        const f = nextCold(copy)
        const crew = copy.passBooked ? 'Wait for ' + passHands(game) + ' free hands' :
          roadAvailable(copy) + ' free during climb'
        const risk = f.hunger || f.cold ? ' · short ' + [f.hunger && f.hunger + ' food', f.cold && f.cold + ' logs'].filter(Boolean).join(' + ') + ' next cold' : ''
        return planName() + ' · ' + crew + risk
      }
      return roadIssue(game, { at: passSite, action: 'convoy' }) || 'Ready for the journey home'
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
    if (i === passSite && !watch && !game.plan && canChoose(game)) choosePlan()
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
      sounds?.cue(o.action === 'break' || o.action === 'clearPass' ? 'snow' : (o.action === 'convoy' && game.plan === 'ride') || (o.action === 'haul' && o.at !== millSite) ? 'sled' : 'place')
    }
    const assigned = roadBusy(game, o.at)
    say(o.action === 'cancel' ? 'Order canceled · supplies returned' :
      assigned ? assigned.what + ' · ' + roadNames[assigned.id] : game.log[0] || roadSites[o.at].name)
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
      title = 'Clear trail'
      sub = why || '1 hand' + durTag
    } else if (a === 'reopen') {
      const useSled = hasBarn(game) && !sledInUse(game)
      title = useSled ? 'Send by sled' : 'Bring supplies'
      sub = why || costStr + durTag + warnTag
    } else if (a === 'haul') {
      const kind = roadSites[i].outpost!
      const meta = outpostMeta[kind]
      title = meta.haulLabel
      sub = why || '+' + resources(meta.haulGain) + durTag + warnTag
    } else if (a === 'resupply') {
      const st = roadSites[i].outpost ? game.outposts[roadSites[i].outpost!] : undefined
      title = st?.warmth === 0 ? 'Relight fire' : 'Refill fire'
      sub = why || costStr + durTag + warnTag
    } else if (a === 'autoSled' || a === 'stopSled') {
      title = a === 'autoSled' ? 'Auto-sled ON' : 'Auto-sled OFF'
      sub = a === 'autoSled' ? 'Auto-relieve low outposts' : 'Switch to manual runs'
    } else if (a === 'pause') {
      title = p.rest ? 'Resume' : 'Pause'
      sub = p.rest ? 'Restart auto trips' : 'Pause after trip'
    } else if (a === 'clearPass') {
      title = game.plan ? 'Send ' + passHands(game) + ' neighbors' : 'Open High pass'
      sub = why || costStr + durTag + warnTag
    } else if (a === 'walk' || a === 'ride') {
      title = game.plan ? 'Change plan' : 'Choose plan'
      sub = 'Compare routes'
    } else if (a === 'convoy') {
      title = 'Bring all four home'
      sub = why || costStr
    } else if (a === 'cancel') {
      title = 'Cancel order'
      sub = 'Refund supplies'
    }

    const b = button(
      title,
      sub,
      () => {
        if (a === 'walk' || a === 'ride') return choosePlan()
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
          ? crewStatus(game)
          : step.label
        : roadSites[i].name + ' · ' + caption(i)

    const help = heatAdvice(game).target
    const destination = step.at
    const pending = roadBusy(game, destination)
    const focus = !game.plan && canChoose(game) ? button('Choose plan', 'Foot or sled', choosePlan)
      : game.celebrated ? button('Revisit', 'Homecoming', revisit)
      : button(roadSites[destination].name, pending ? 'In progress' : roadConvoyReady(game) ? 'Go home' : 'View orders', () => select(destination))
    focus.className = 'primary'
    const actions: HTMLButtonElement[] = relief
      ? [button(roadSites[i].name, 'Site orders', () => select(i)), button('Back', '', () => select(-1))]
      : i < 0
        ? [
            ...(destination === spruceSite ? [] : [button('Firewood', game.plots[spruceSite].building ? 'Wood shed' : '+4 logs', () => select(spruceSite))]),
            ...(destination === iceSite ? [] : [button('Ice hole', game.plots[iceSite].building ? 'Ice shanty' : '+4 food', () => select(iceSite))]),
            ...(help && destination !== help.site ? [button('Send heat', help.name, () => select(help.site))] : []),
            focus,
          ]
        : [
            ...(i === passSite && game.celebrated
              ? [button('Revisit the convoy', 'Homecoming', revisit)]
              : i === passSite && !game.plan ? [button('Rescue plan', 'See what to do', goal)]
              : roadOptions(game, i).map(a => actionBtn(i, a))),
            ...(roadSites[i].drift !== undefined && !game.plots[roadSites[i].drift!].cleared
              ? [button('Go to ' + roadSites[roadSites[i].drift!].name, 'Break trail first', () => select(roadSites[i].drift!))]
              : []),
            button('Back', '', () => select(-1)),
          ]

    // A similarly named button can point to a different site after a cold turn.
    const stamp = [i, destination, help?.kind, actions.map(a => a.outerHTML)].join()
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
    frameDirty = true
    const g = game
    const n = roadNeeds(g)
    root.setAttribute('data-time', String(g.time))
    root.setAttribute('data-season', 'Winter')
    const step = roadNextStep(g)
    const convoyPreview = roadConvoyReady(g) ? roadConvoyPreview(g) : undefined
    const safeLaunch = convoySafe(convoyPreview)
    const stage = !g.outposts.timber.open ? 1 : !g.plan || !g.outposts[rescuePlans[g.plan].partner].hauled ? 2 : !g.passCleared ? 3 : 4
    const stageName = ['Reach Timber camp', g.plan === 'walk' ? 'Bring flour' : g.plan === 'ride' ? 'Fetch tow chains' : 'Choose a route', 'Open High pass', 'Bring four home'][stage - 1]
    el('goal').textContent = g.celebrated ? 'Four home · Revisit ›' : 'Rescue ' + stage + '/4 · ' + stageName + ' ›'
    el('goal').classList.toggle('ready', !g.celebrated && safeLaunch)
    el('date').textContent = 'Turn ' + roadDay(g) + '   ·   ' + roadPhase(g)

    const { warning } = heatAdvice(g)
    const sled = sledStatus(g)
    const forecast = nextCold(g)
    const animate = !paused && !modal.open && !reducedMotion.matches
    for (const entry of storeCells) {
      if (entry.key === 'route') {
        const label = g.plan ? planName() : '—'
        if (entry.amount.textContent !== label) entry.amount.textContent = label
        continue
      }
      const debt = entry.key === 'food' ? forecast.hunger : forecast.cold
      const value = g.stock[entry.key]
      const html = value + '<span class="target"> → ' + (debt ? '−' + debt : forecast.stock[entry.key]) + '</span>'
      if (entry.amount.innerHTML !== html) entry.amount.innerHTML = html
      entry.amount.classList.toggle('low', !!debt)
      if (animate && value > entry.previous) pulseStore(entry.cell)
      entry.previous = value
    }
    el('aim').textContent = 'Cold in ' + fmt(n.until)
    const sledBrief = sled.busy && !sled.isRelief ? 'Sled → ' + sled.target + ' (' + sled.remaining + 's)' : ''
    const emergency = [g.hunger && g.hunger + ' food', g.cold && roadQty(g.cold, 'logs')].filter(Boolean).join(' + ')
    const rescuers = g.jobs.filter(j => j.kind === 'rescue').length
    el('forecast').classList.toggle('warning', !!warning || !!emergency || !!forecast.hunger || !!forecast.cold)
    const short = forecast.hunger || forecast.cold ? 'Short ' + [forecast.hunger && forecast.hunger + ' food', forecast.cold && forecast.cold + ' logs'].filter(Boolean).join(', ') : ''
    const relief = emergency ? 'Owed now · ' + emergency + (rescuers ? ' · ' + rescuers + ' gathering relief' : ' · delivery needed') : ''
    el('forecast').textContent = [relief || short, warning, !short && !relief ? sledBrief : ''].filter(Boolean).join(' · ') || 'Now → after the next cold turn'

    el('track').firstElementChild!.setAttribute('style', 'width:' + (((g.time % turnLength) / turnLength) * 100) + '%')
    el('play').textContent = paused ? '▶ Play' : 'Ⅱ Pause'
    el('speed').textContent = speed + '×'

    const watching = watchedJob && g.jobs.includes(watchedJob) ? watchedJob : undefined
    const job = watching || (selected >= 0 ? roadBusy(g, selected) : g.jobs.find(j => j.sled) || g.jobs[0])
    const free = roadAvailable(g)
    const hands = el('hands')
    const teth = tetheredCount(g)
    const summary = g.passBooked
      ? 'Pass · ' + free + '/' + passHands(g)
      : teth
        ? totalPopulation(g) + ' · ' + free + ' free · ' + teth + '❄'
        : totalPopulation(g) + ' hands · ' + free + ' free'
    const detail = g.passBooked ? 'Gathering' : job ? roadNames[job.id] + ' · ' + (2 * job.walk + job.work - job.age) + 's' : ''
    hands.firstElementChild!.innerHTML = summary + (detail ? '<small>' + detail + '</small>' : '')
    hands.setAttribute('aria-label', crewStatus(g))

    const workers = workerButtons()
    const activeIds = activeWorkerIds(g)
    const activity = el('activity')
    if (activity.children.length !== workers.length) activity.replaceChildren(...workers)
    else {
      workers.forEach((b, idx) => {
        const old = activity.children[idx] as HTMLButtonElement
        old.onclick = b.onclick
        old.lastElementChild!.textContent = b.lastElementChild!.textContent
      })
    }
    Array.from(activity.children).forEach((child, idx) => {
      const wJob = g.jobs.find(job => job.id === activeIds[idx])
      ;(child as HTMLElement).style.setProperty('--done', wJob ? workProgress(wJob) : '0%')
    })

    pins.forEach((pin, i) => {
      const s = roadSites[i]
      const p = g.plots[i]
      const j = roadBusy(g, i)
      const out = s.outpost ? g.outposts[s.outpost] : undefined
      const blocked = s.drift !== undefined && !g.plots[s.drift].cleared
      const quiet = (i === relaySite || (s.terrain === 'drift' && p.cleared) || (out?.open && out.hauled && out.warmth >= 2)) && !j && selected !== i
      const isCold = !!out && out.open && out.warmth === 0
      const isLow = !!out && out.open && out.warmth === 1
      const hasCargo = !!out && out.open && !out.hauled && out.warmth > 0 && (s.outpost === 'mill' || hasBarn(g))
      pin.className =
        (isCold ? 'cold ' : '') +
        (isLow ? 'low ' : '') +
        (hasCargo ? 'fertile ' : '') +
        (quiet ? 'quiet ' : '') +
        (step.at === i && !g.celebrated && selected !== i && !j ? 'linked ' : '') +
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
      if (j) pin.style.setProperty('--done', workProgress(j))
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
      const hadGuides = game.outposts.timber.open
      const hadBarn = hasBarn(game)
      const hadChains = game.outposts.forge.hauled
      const wasReady = roadConvoyReady(game)
      roadTick(game)
      const after = openOutpostCount(game) + hauledCount(game) + (game.passCleared ? 1 : 0) + (hasBarn(game) ? 1 : 0)
      if (enabled && after > milestones) sounds?.cue((!hadBarn && hasBarn(game)) || (!hadChains && game.outposts.forge.hauled) ? 'sled' : 'finish')
      if (!hadGuides && game.outposts.timber.open && !game.plan) {
        paused = true
        save()
        choosePlan()
        break
      }
      if (!wasReady && roadConvoyReady(game) && !announcedReady) {
        announcedReady = true
        paused = true
        say('Ready · check supplies before leaving')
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
    unlock()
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
        '<p>Four travelers are stranded above High pass. Luc and Marie know the way.</p>' +
          '<p><b>First, clear the center trail.</b> Bring 4 food to Timber camp. Then choose how to bring everyone home.</p>' +
          (savedOk ? '' : '<p>Local storage unavailable. Keep this tab open.</p>'),
        [
          button('Find the guides', 'Timber camp · center trail', () => {
            unlock()
            modal.close()
            paused = false
            save()
            render()
          }),
          level1Btn(),
          level2Btn(),
          level4Btn(),
          level5Btn(),
        ]
      )
    } else {
      say(checkpoint.recovered ? 'Recovered last good save · paused' : 'Winter road restored · paused')
    }
  }

  let lastSave = 0
  let lastCue = 0
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const touchFrame = () => {
    frameDirty = true
    lastInputAt = performance.now()
  }
  window.addEventListener('resize', touchFrame)
  modal.addEventListener('close', touchFrame)
  reducedMotion.addEventListener('change', touchFrame)
  view.canvas.parentElement!.addEventListener('pointerdown', touchFrame, { passive: true })
  view.canvas.parentElement!.addEventListener('pointermove', touchFrame, { passive: true })
  view.canvas.parentElement!.addEventListener('wheel', touchFrame, { passive: true })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) touchFrame()
  })
  view.engine.runRenderLoop(() => {
    const now = performance.now()
    const dt = Math.min(0.25, (now - last) / 1000)
    last = now
    const audible = scoreOn && enabled && !document.hidden
    if (document.hidden) {
      sounds?.shoreline(false, true)
      music?.update(false, false, false, 3)
      return
    }
    if (!paused && !modal.open) {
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
          if (activeSled && (activeSled.age < activeSled.walk || activeSled.age >= activeSled.walk + activeSled.work) && now - lastCue >= 2600) {
            sounds?.cue('sled', roadSites[activeSled.at].x / 12)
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
                      : 'step',
                roadSites[j.at].x / 12
              )
              lastCue = now
            }
          }
        }
      }
    }
    const ambientOn = enabled && !document.hidden && (view.gathering || (!paused && !modal.open))
    sounds?.shoreline(ambientOn, true)
    music?.update(audible && (view.gathering || (!paused && !modal.open)), audible && view.gathering, false, 3)
    const news = view.gathering || now >= hideAt ? '' : message
    if (el('news').textContent !== news) el('news').textContent = news
    const active = !paused || view.gathering
    if (!active && !frameDirty && now - lastInputAt >= 450) {
      if (modal.open || reducedMotion.matches || now - lastFrameAt < 125) return
    }
    frameDirty = false
    lastFrameAt = now
    view.render(game, part)
    if (!view.gathering) {
      const points = roadSites.map((s, i) =>
        view.project(s, pins[i].classList.contains('quiet') ? 0.5 : s.terrain === 'pass' ? 0.45 : s.terrain === 'outpost' ? 1.5 : 0.9)
      )
      positionPins(pins, points)
    }
  })
}

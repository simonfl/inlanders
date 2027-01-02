import {
  cancelStopsSaw,
  charterStamp,
  housingProgress,
  freshLots,
  lotBluffFor,
  lotSitesFor,
  lotBridgeBuilt,
  lotBridgePreview,
  lotWaterMillType,
  isConvoy,
  rapidsChuteLot,
  rapidsLandingLot,
  rapidsSpanLot,
  rapidsTitle,
  type ConvoyAction,
  headlandTitle,
  hearthLot,
  isRelief,
  isShelteredHouse,
  isTrade,
  isIslandReturn,
  type IslandReturnAction,
  isStandingWood,
  lotApply,
  lotAvailable,
  lotBeds,
  lotHoused,
  lotBuildingName,
  lotBuildLimit,
  lotBuilt,
  lotBusy,
  lotCharterReady,
  lotClearImpact,
  lotDay,
  lotDismantlePreview,
  lotDist,
  lotFishYield,
  lotFrozen,
  lotGrainYield,
  lotGranaryPreview,
  lotHallSite,
  lotHouseHeatPreview,
  lotIssue,
  lotNames,
  lotNearWheat,
  lotNearestHub,
  lotNeeds,
  lotNightFuel,
  lotOptions,
  lotPierPreview,
  lotPillars,
  lotPillarsDone,
  lotPlans,
  lotPrice,
  lotQty,
  lotQuarryTarget,
  lotSalvage,
  lotSawReserve,
  lotSawTarget,
  lotSeason,
  lotSeasons,
  lotTick,
  lotTradeReturn,
  lotWalk,
  lotWinterForecast,
  lotYardYield,
  lotYear,
  lotYearLength,
  lotsTitle,
  needsDriftwoodFallback,
  reliefGoal,
  type ReliefAction,
  type LotAction,
  type LotArrival,
  type LotBuilding,
  type LotGame,
  type LotOrder,
  type LotResource,
  type LotTrace,
} from './longLots.ts'
import {
  aidStatus, canWelcome, cargoes, cargoName, cargoOffer, catchStatus, crewStatus, firstLetter, goodsText as resources,
  foodWorkStatus, homeReserve, island, islandEnding, islandOutcome, islandStory, jobLabel, landingHint, loadingForecast,
} from './headland.ts'
import { markPlayed, riverMapButton, stopMeta } from './levels.ts'
import { installOnward, openingLabel } from './journey.ts'
import { paddleStroke } from './coast.ts'
import { cargoTallies } from './convoySheet.ts'
import {
  convoyChoices, convoyForecast, convoyName, convoyOffer, convoyRisk, convoyWork, fallsCaption, fallsStage, millReceipt, launchOptions, loadedConvoy, chuteStatus, rapidsEnding,
  rapidsOutcome, rapidsStages, rapidsStatus, rapidsStory, upriverVillage,
  islandReturnChoices, islandReturnName, islandReturnOffer, islandReturnForecast, islandVisitJob,
} from './rapids.ts'
import { LotsView } from './lotsView.ts'
import { positionPins } from './mapPins.ts'
import { frontispiece } from './coastSheets.ts'
import { riverPrint } from './rapidsPrint.ts'
import { decorateCoast, markRoutes, markSite, quarryNotice, stockDisplay, winterPlanHeader, winterStrip, workProgress } from './coastHud.ts'
import { openLotsSave, relievedIsland, stateChecksum as checksum, type VillageRecord } from './villageSave.ts'
import { reviewMirror } from './mirror.ts'
import {
  createAudioRig,
  fmtClock as fmt,
  installTapGuard,
  mountOpeningStill,
  registerOfflineWorker,
  uiButton as button,
  watchFrameActivity,
} from './shell.ts'

type LotRecord = VillageRecord<LotTrace> & { offeredLaunch?: boolean }

export function startLongLots(root: Element, level: 4 | 5 | 6) {
  const rapids = level === 6
  const headland = level === 5
  const mode = rapids ? 'rapids' : headland ? 'headland' : false
  let game = freshLots(mode)
  const sites = lotSitesFor(game)
  const bluff = lotBluffFor(game)
  const pageTitle = rapids ? rapidsTitle : headland ? headlandTitle : lotsTitle
  const festival = rapids ? rapidsEnding : headland ? islandEnding : 'La Fête des Côtes'
  const landingName = sites[hearthLot].name

  const el = (id: string) => document.getElementById(id)!
  const modal = document.querySelector('dialog')!
  root.classList.add('lots')
  if (rapids) root.classList.add('rapids')
  if (headland) root.classList.add('headland')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  decorateCoast(root)
  const updateStores = stockDisplay(el('stores'))
  el('supper').setAttribute('aria-label', festival)
  document
    .querySelector('canvas')!
    .setAttribute(
      'aria-label',
      rapids ? 'Sault-au-Moulin. A portage links the basin to the plateau above the falls. Drag to explore and pinch to zoom.' : headland
        ? 'Pointe-aux-Roches rocky headland on the St. Lawrence. Drag to explore and pinch to zoom.'
        : 'The long lots along the St. Lawrence. Drag to explore and pinch to zoom.'
    )
  document.title = pageTitle + ' · Les Habitants'

  const view = new LotsView(document.querySelector('canvas')!, mode)
  const newRun = (): LotRecord => ({
    id: crypto.randomUUID(),
    revision: 0,
    trace: { version: 1, base: freshLots(mode), orders: [] },
    time: 0,
    events: [],
    marks: [],
    sum: '',
  })
  let run = newRun()
  let restored = false
  let resetting = false

  const checkpoint = openLotsSave(level)
  if (checkpoint.value) {
    run = checkpoint.value.saved
    game = checkpoint.value.candidate
    restored = true
  }

  let savedOk = !checkpoint.unavailable
  let stale = false
  let flushed = false
  const mirror = location.search.includes('test') ? undefined : reviewMirror(run.id, updateMenuStatus)

  // Cache for drawing only. A new live exchange checks again. Replaying
  // Sault's recorded orders never consults the other village.
  const pointe = stopMeta(5)
  const unlockHint = 'Send both boats from Pointe to earn an island visit.'
  let islandHelp = rapids && !game.islandVisit && relievedIsland()
  // After launching the convoy, an unused trade belongs to a replay.
  // Keep the tending village intact and point back to its departure.
  const unusedIslandOffer = () => islandHelp && !game.islandVisit && !islandVisitJob(game)
  const islandWaiting = () => !game.celebrated && unusedIslandOffer()
  function exchangeIssue(action: LotAction) {
    if (!isIslandReturn(action) || !rapids || game.islandVisit || islandVisitJob(game)) return null
    islandHelp = relievedIsland()
    return islandHelp ? null : unlockHint
  }

  function checkTab() {
    if (stale || resetting || !checkpoint.changed()) return
    stale = true
    paused = true
    mirror?.stop()
    audioRig.suspend()
    sheet(rapids ? 'Village changed in another tab' : 'Coast changed in another tab', '<p>This tab has paused to protect the newer save.</p>', [
      button('Load latest village', '', () => location.reload()),
    ])
    modal.oncancel = e => e.preventDefault()
  }
  window.addEventListener('storage', e => {
    if (checkpoint.watches(e.key)) checkTab()
    if (rapids && !stale && (!e.key || e.key === pointe.storage || e.key === pointe.storage + '-old')) {
      const available = relievedIsland()
      if (available !== islandHelp) {
        islandHelp = available
        if (modal.open && modal.querySelector('[data-exchange]')) modal.close()
        render()
      }
    }
  })

  function save(leaving = false) {
    if (resetting || stale) return
    run.gathering = view.gathering
    run.revision++
    run.time = game.time
    run.sum = checksum(game)
    if (run.events.length > 80) run.events = run.events.slice(-80)
    if (run.trace.orders.length > 190 || game.time - run.trace.base.time >= 2000) {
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
  let revealSite = -1
  let frameDirty = true
  let lastInputAt = performance.now()
  let lastFrameAt = 0
  let previewAction: LotBuilding | 'clear' | null = null
  let confirmRemove = false
  let offline = false
  let watchedJob: LotGame['jobs'][number] | undefined
  let part = 0
  let last = performance.now()
  let message = ''
  let hideAt = 0
  let delivery = ''
  let deliverySeconds = 0

  // Never replace a player's tap target just to show a brief delivery.
  function updateFallsCaption() {
    const caption = el('actions').querySelector<HTMLElement>('[data-falls] small')
    if (!caption) return
    const text = delivery || fallsCaption(game)
    if (caption.textContent !== text) caption.textContent = text
    caption.classList.toggle('mill-receipt', !!delivery)
  }
  let islandReply = ''
  const audioRig = createAudioRig()

  function unlock() {
    audioRig.unlock()
  }

  function record(label: string) {
    const { x, z } = view.camera.target
    run.events.push({ time: game.time, view: label, zoom: view.zoom, x, z })
    if (run.events.length > 120) run.events.shift()
  }

  // The replay log uses the same entry for regular meals and relief.
  const newsText = (entry: string) => entry === 'Everyone fed and warm again' ? 'Everyone is fed and warm'
    : entry.endsWith(' · 1 shipments') ? entry.slice(0, -1)
    : rapids ? entry.replace('settled on the coast', 'settled at the falls') : entry

  function say(s: string) {
    message = newsText(s)
    hideAt = performance.now() + 3600
  }

  const owed = (g: LotGame) => [g.hunger ? g.hunger + ' food' : '', g.cold ? lotQty(g.cold, 'logs') : ''].filter(Boolean).join(' + ')

  installTapGuard(root, 'footer button,[data-action=pause],[data-action=remove],[data-action=cancel],[data-action=brace],[data-action=conserve],[data-confirm-plan],#sheet [data-reset]')

  function sheet(title: string, text: string, buttons: HTMLButtonElement[]) {
    record('sheet ' + title)
    modal.dataset.sheet = title
    modal.toggleAttribute('data-opening', title === pageTitle)
    modal.toggleAttribute('data-story', title === festival)
    modal.scrollTop = 0
    el('sheet').innerHTML = '<small>LES HABITANTS   /   ' + lotSeasons[lotSeason(game)].toUpperCase() + '</small><h1>' + title + '</h1>' + text
    const heading = el('sheet').querySelector('h1')!
    heading.id = 'sheet-title'
    modal.setAttribute('aria-labelledby', heading.id)
    el('sheet').append(...buttons)
    if (!modal.open) modal.showModal()
    else buttons.find(b => !b.disabled)?.focus({ preventScroll: true })
  }

  const back = () => button(rapids ? 'Back to the falls' : headland ? 'Back to the headland' : 'Back to the coast', '', () => modal.close())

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

  const mapButton = () => riverMapButton(button, leaveVillage, savedOk)

  function workerButtons() {
    return lotNames.slice(0, game.population).map((name, i) => {
      const j = game.jobs.find(job => job.id === i)
      const at = j?.at ?? hearthLot
      const hubNote = j && j.hub !== hearthLot ? ' via ' + sites[j.hub].name.split(' ')[0] : ''
      const detail = j
        ? (j.kind === 'rescue' ? 'Relief · ' : '') + jobLabel(j) + hubNote + ' · ' + (j.work + 2 * j.walk - j.age) + 's'
        : 'Free · ' + landingName
      const b = button(name, detail, () => {
        if (modal.open) modal.close()
        select(at, j)
        if (j && el('hands').offsetWidth && view.canvas.clientHeight >= view.canvas.clientWidth * 0.65) {
          revealSite = -1
          view.watch(at)
          record('watch ' + name)
        }
      })
      b.dataset.worker = String(i)
      if (j) b.style.setProperty('--done', workProgress(j))
      return b
    })
  }

  function neighbors() {
    const free = lotAvailable(game)
    sheet(
      'Neighbors',
      '<p>' +
        game.population +
        ' neighbors · ' +
        free +
        ' free · ' +
        lotBeds(game) +
        ' beds' +
        ' · Select a neighbor to watch their work.</p>',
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
    const earlier = el('sheet').querySelector<HTMLButtonElement>('[data-earlier]')
    if (earlier) earlier.disabled = !navigator.onLine
  }

  function menu() {
    sheet(
      'Your village',
      '<p>' + game.population + ' neighbors · ' + lotBeds(game) + ' beds · ' + lotQty(game.winters, 'winters') + '</p>',
      [
        back(),
        goalButton(),
        button('Neighbors', lotAvailable(game) + ' free', neighbors),
        button('Find a lot', 'All ' + sites.length + ' sites', directory),
        mapButton(),
        ...audioRig.controls(),
      ]
    )
    const more = document.createElement('details')
    more.innerHTML = '<summary>Save info &amp; restart</summary><p>Orders, camera and marks sync to your playtest laptop.</p>' +
      '<p>Build ' + document.documentElement.dataset.build + '</p>'
    const earlier = button('Earlier villages', 'Leave for older prototypes', () => leaveVillage('/?scenario=camp-home'), !navigator.onLine)
    earlier.dataset.earlier = ''
    const reset = button(game.celebrated ? 'New settlement' : 'Start over', '', () => confirmReset(false))
    reset.dataset.restart = ''
    more.append(reset, earlier)
    const status = document.createElement('p')
    status.className = 'fine'
    status.id = 'save-status'
    status.textContent = menuStatus()
    el('sheet').append(status, more)
  }

  function confirmReset(fromStory: boolean) {
    const cancel = fromStory ? button('Back to our story', '', story) : back()
    const start = button(rapids ? 'Begin at the falls' : 'Begin a fresh coast', '', () => {
      checkTab()
      if (stale) return
      const result = checkpoint.write(null)
      if (result === 'stale') {
        checkTab()
        return
      }
      if (result === 'unavailable' && (game.celebrated || restored || savedOk)) {
        sheet('Cannot start over', '<p>Storage is unavailable. Your current settlement is still open.</p>', [cancel])
        return
      }
      resetting = true
      mirror?.stop()
      location.reload()
    })
    start.dataset.reset = 'confirm'
    const islandWarning = headland && game.celebrated
      ? '<p>Any unused island offer at Sault will close until you send both boats again. Trips underway will finish.</p>'
      : ''
    sheet(game.celebrated ? 'Begin a new settlement?' : 'Start over?', '<p>Replace this river settlement on this device.</p>' + islandWarning, [cancel, start])
  }

  function directory() {
    sheet(rapids ? 'Around the falls' : headland ? 'Along Pointe-aux-Roches' : 'Along the long lots', '', [
      back(),
      ...sites.map((s, i) =>
        button(s.name, caption(i), () => {
          modal.close()
          select(i)
        })
      ),
    ])
  }

  function granaryImpact(at: number) {
    return lotGranaryPreview(game, at)
  }

  function pillarProgress(done: number) {
    return done === 3 ? 'All 3 pillars' : done + '/2 pillars'
  }

  function goalButton() {
    if (rapids) return button('Upriver convoy', game.convoy ? 'Revisit' : housingProgress(game), convoySheet)
    return headland
      ? button('Island relief', game.boats!.length + '/2 boats sent', aidSheet)
      : button('Parish Charter', game.celebrated ? 'Revisit' : pillarProgress(lotPillarsDone(game)), charterSheet)
  }

  function visit(at: number) {
    modal.close()
    select(at)
  }

  function bargeDeal() {
    return resources(lotPrice('tradeFood', game, 2)) + ' for ' + resources(lotTradeReturn('tradeFood'))
  }

  function islandButton() {
    const ready = islandReturnChoices.some(action => !lotIssue(game, { at: hearthLot, action }))
    const b = button('Island boat', lotFrozen(game) ? 'At thaw' : ready ? 'Trade now' : 'See offers', islandSheet)
    b.dataset.exchange = 'island'
    return b
  }

  function islandSheet() {
    if (!islandWaiting()) return visit(hearthLot)
    const offers = islandReturnChoices.map(action => {
      const { gain, issue, detail } = islandReturnOffer(game, action)
      const b = button(islandReturnName(action) + ' → ' + resources(gain),
        issue ? (issue.startsWith('Need') ? detail + ' on hand' : issue) : 'Check winter before sending',
        () => confirmCargo(action), !!issue)
      b.dataset.exchange = action
      return b
    })
    const needsBridge = !lotBridgeBuilt(game) && !game.jobs.some(j => j.plan === 'bridge')
    const bedsPlanned = lotBeds(game) + 2 * game.jobs.filter(j => j.plan === 'house').length
    const projects = [
      needsBridge && 'Bridge · ' + resources(lotPlans.bridge.cost),
      bedsPlanned < game.population && 'House · ' + resources(lotPlans.house.cost) + ' to save firewood',
    ].filter(Boolean)
    sheet('A return favor',
      '<p>You helped ' + island + '. They can make <b>one trade</b> here, without a wharf.</p>' +
      '<p class="fine">' + [...projects, 'Keep ' + game.population + ' food at home.'].join('<br>') + '</p>',
      [...offers, back()])
  }

  function coveSheet() {
    const choices = [1, 2].map(i => {
      const job = lotBusy(game, i)
      const building = game.plots[i].building
      const title = sites[i].name + (building ? ' · ' + lotBuildingName(game, i, building)
        : job?.plan ? ' · ' + lotBuildingName(game, i, job.plan) + ' ordered' : '')
      const detail = job || building || lotFrozen(game) ? caption(i) :
        lotFishYield(game, i) + ' food/trip or wharf for ' + resources(lotPrice('wharf', game, i))
      const cove = button(title, detail, () => visit(i))
      cove.dataset.cove = String(i)
      return cove
    })
    sheet(rapids ? 'Lower basin' : 'Two coves', '<p>' + catchStatus(game) +
      (rapids ? '</p><p class="fine">The west eddy has more fish. At a wharf, trade ' + bargeDeal() + '.</p>' +
        (!game.celebrated && !game.islandVisit && !islandHelp && !islandVisitJob(game) ? '<p class="fine">' + unlockHint + '</p>' : '') :
        '</p><p class="fine">Piers add 4 fish each refill. Export food, stone or logs at a wharf. Dismantle either to change plans.</p>'),
      [...choices, ...(islandWaiting() ? [islandButton()] : []), back()])
  }

  function aidSheet() {
    if (game.celebrated) return revisit()
    const sent = game.boats!.length
    const goal = reliefGoal(game)
    const buttons = cargoes.map(action => {
      const { cargo, detail, issue } = cargoOffer(game, action)
      const b = button(cargoName(action) + ' · ' + resources(cargo), detail, () => confirmCargo(action), !!issue)
      b.dataset.cargo = action
      if (!issue) b.className = 'primary'
      return b
    })
    const debt = owed(game)
    const blocker = lotFrozen(game) ? 'Boats sail at thaw' : debt ? 'Owed at home · ' + debt : crewStatus(game)
    const landing = button('Point landing', game.population + ' neighbors · ' + lotBeds(game) + ' beds', () => visit(hearthLot))
    sheet(sent ? 'Last boat' : 'First boat',
      (sent ? '<p class="letter">' + firstLetter(game.boats![0].action) + ' — ' + island + '</p>' :
        '<p>Send one cargo to <b>' + island + '</b>.</p>') +
      '<p><b>' + housingProgress(game, goal) + '</b> · ' + blocker + '</p>' +
      '<p>Totals include <b>' + homeReserve(game) + ' food</b> kept at home.</p>',
      [...buttons, landing, back()])
  }

  function convoySheet() {
    if (game.celebrated) return revisit()
    const stages = rapidsStages(game)
    const welcome = game.population < 10 && canWelcome(game)
    const steps = stages.map(stage => {
      const [at, title] = stage.key === 'mill'
        ? [rapidsChuteLot, 'Mill'] as const
        : stage.key === 'bridge'
          ? [rapidsSpanLot, 'Bridge'] as const
          : [hearthLot, welcome ? 'Welcome 2' : 'Neighbors'] as const
      const b = button((stage.done ? '✓ ' : '') + title, stage.detail, () => visit(at))
      b.dataset.stage = stage.key
      b.toggleAttribute('data-done', stage.done)
      return b
    })
    const offers = convoyChoices.map(action => {
      const { cargo, issue } = convoyOffer(game, action)
      const after = issue ? null : loadedConvoy(game, action)?.after
      const vessel = action === 'sendTimberRaft' ? 'raft' : 'canoes'
      const label = after
        ? 'Load ' + vessel + ' · ' + (after.nights - after.hardNights) + '/' + after.nights + ' safe nights'
        : convoyName(action)
      const b = button(label, '', () => confirmCargo(action), !!issue)
      b.dataset.convoy = action
      b.toggleAttribute('data-lean', !!after?.hardNights)
      if (!issue) b.className = 'primary'
      b.append(cargoTallies(game, cargo))
      return b
    })
    const debt = owed(game)
    const work = convoyWork(game, islandWaiting())
    const barrier = debt ? 'Owed at home · ' + debt
      : lotFrozen(game) ? 'Launch at thaw.'
      : work ? work.detail
      : !lotWaterMillType(game) ? 'One wheel can cut planks or grind grain.'
      : !lotBridgeBuilt(game) ? 'A bridge opens the upper landing.'
      : lotHoused(game) < 10
        ? welcome ? 'Welcome two at Basin landing.'
          : lotBeds(game) < game.population + 2 ? 'Each house adds two beds.' : 'Welcome families at Basin landing.'
      : game.stock.food < game.population ? 'Keep enough food at home first.'
      : 'Gather the supplies for either boat.'
    const instruction = offers.some(b => !b.disabled)
      ? 'Send <b>one</b> cargo to finish the level.'
      : 'Send <b>one</b> cargo upriver. ' + barrier
    const links = []
    if (work) {
      const site = button(work.label + ' ›', '', () => visit(work.at))
      site.dataset.workplace = String(work.at)
      links.push(site, button('Back', '', () => modal.close()))
    } else {
      links.push(back())
    }
    sheet('Upriver convoy',
      '<p>' + instruction + '</p>' +
      '<p class="home-reserve">Food set aside here · ' + Math.min(game.stock.food, game.population) + '/' + game.population +
      ' · one per neighbor</p>',
      [...steps, ...offers, ...links])
  }

  function confirmCargo(action: ReliefAction | ConvoyAction | IslandReturnAction) {
    const convoy = isConvoy(action)
    const exchange = isIslandReturn(action)
    const forecast = exchange ? islandReturnForecast(game, action)
      : convoy ? convoyForecast(game, action) : loadingForecast(game, action)
    const choose = exchange ? islandSheet : convoy ? convoySheet : aidSheet
    if (!forecast) return choose()
    const { stock, before, after } = forecast
    const safe = (f: typeof after) => (f.nights - f.hardNights) + '/' + f.nights
    const at = convoy ? rapidsLandingLot : hearthLot
    const cargo = lotPrice(action, game, at)
    const rows = (Object.keys(cargo) as LotResource[]).map(k =>
      '<tr><th>' + k[0].toUpperCase() + k.slice(1) + '</th><td>' + game.stock[k] + '</td><td>' + stock[k] + '</td></tr>'
    )
    const risk = convoy || exchange ? convoyRisk(before, after, 280 - lotDay(game)) : undefined
    const note = after.firstShortage !== undefined && after.firstShortage < 280 - lotDay(game)
      ? 'A shortage is likely before freeze.'
      : after.hardNights ? 'Expect ' + lotQty(after.hardNights, 'hard nights') + ' unless plans change.' : 'Everyone should eat and sleep warm.'
    const tone = risk?.tone ?? (after.firstShortage !== undefined ? 'caution' : 'outlook')
    const send = button(exchange ? islandReturnName(action) : 'Send ' + (convoy ? convoyName(action) : cargoName(action)).toLowerCase(),
      exchange ? 'Use this village’s only visit' : resources(cargo), () => {
      modal.close()
      execute({ at, action })
    })
    send.dataset.action = action
    if (exchange) send.dataset.exchange = action
    send.dataset.confirmPlan = 'true'
    const purpose = exchange ? 'The islanders will bring <b>' + resources(islandReturnOffer(game, action).gain) + '</b> in 18s.'
      : action === 'sendTimberRaft' ? 'Help ' + upriverVillage + ' build a bridge of their own.'
      : action === 'sendFlourCanoes' ? 'Feed the families of ' + upriverVillage + ' and warm their hearths.'
      : action === 'sendProvisions' ? 'Food and firewood for island families.' : 'Planks and stone to rebuild their homes.'
    sheet('Cast off?', '<p>' + purpose +
      '</p><table class="load-forecast"><thead><tr><th>At home</th><th>Now</th><th>After loading</th></tr></thead><tbody>' +
      rows.join('') +
      '<tr><th>Safe winter nights</th><td>' + safe(before) + '</td><td>' + safe(after) + '</td></tr>' +
      ('nextLoad' in forecast && forecast.nextLoad ? '<tr><th colspan="3">' + forecast.nextLoad + '</th></tr>' : '') +
      '</tbody></table>' +
      '<p class="' + tone + '">' + (risk?.text ?? note) + '</p>',
      [send, button('Choose another cargo', '', choose), back()])
  }

  function charterSheet() {
    if (game.celebrated) return revisit()
    const pillars = lotPillars(game)
    const done = pillars.filter(p => p.done).length
    const hallAt = lotHallSite(game)
    const ready = lotCharterReady(game)
    const debt = owed(game)
    const feastBlocker = debt
      ? ' · blocked: owed ' + debt
      : game.stock.food < 10 || game.stock.logs < 4
        ? ' · have ' + game.stock.food + ' food, ' + game.stock.logs + ' logs'
        : ''
    const lines = [
      (lotHoused(game) >= 10 ? '✓ ' : '○ ') +
        'House 10 neighbors (' +
        game.population +
        ' settled · ' +
        lotBeds(game) +
        ' beds)',
      (done >= 2 ? '✓ ' : '○ ') +
        'Complete any 2 of 3 Civic Pillars (' +
        (done === 3 ? '3/3 — all earned!' : done + '/2') +
        ')',
      ...pillars.map(p => (p.done ? '  ✓ ' : '  ○ ') + '<b>' + p.name + '</b> · ' + p.detail),
      (hallAt >= 0 ? '✓ ' : '○ ') +
        (hallAt >= 0
          ? 'Parish hall built at ' + sites[hallAt].name
          : 'Build the Parish hall on any open lot (8 planks + 6 logs)'),
      (ready ? '✓ ' : '○ ') + 'Host ' + festival + ' · 10 food + 4 logs' + (ready ? ' · Ready!' : feastBlocker),
    ]
    const btns: HTMLButtonElement[] = []
    if (ready) {
      const host = button('Host ' + festival + ' · 10 food + 4 logs', 'Parish hall at ' + sites[hallAt].name, () => {
        modal.close()
        execute({ at: hallAt, action: 'charter' })
      })
      host.className = 'primary'
      host.dataset.action = 'charter'
      btns.push(host)
    }
    btns.push(back())
    if (!ready && hallAt >= 0) {
      btns.push(
        button('Visit Parish hall', sites[hallAt].name + (feastBlocker || ''), () => {
          modal.close()
          select(hallAt)
        })
      )
    } else if (!ready && lotHoused(game) >= 10 && done >= 2 && hallAt < 0) {
      btns.push(
        button('Choose a lot for Parish hall', '8 planks + 6 logs on any open lot', () => {
          const open = sites.findIndex((s, idx) => (s.terrain === 'land' || game.plots[idx].cleared) && !game.plots[idx].building && !lotBusy(game, idx))
          modal.close()
          if (open >= 0) select(open)
          else directory()
        })
      )
    }
    if (canWelcome(game)) {
      btns.push(
        button('Welcome two neighbors', landingName + ' · ' + game.population + '/10 goal (max 12)', () => {
          modal.close()
          select(hearthLot)
        })
      )
    }
    btns.push(button('Winter plan', 'Check reserves & forecast', report))
    sheet(
      'Parish Charter',
      '<p class="lot-list">' +
        lines.join('<br>') +
        '</p>' +
        (lotHoused(game) < 10
          ? '<p class="fine">Build houses, then welcome pairs at ' + landingName + ' (6 food).</p>'
          : ''),
      btns
    )
  }

  function restUntilThaw() {
    const forecast = lotWinterForecast(game)
    if (stale || !forecast.canSleep) return
    modal.close()
    hideAt = 0
    view.leaveWatch()
    watchedJob = undefined
    selected = view.selected = -1
    previewAction = null
    record('sleep until thaw')
    progress(lotYearLength - lotDay(game), false)
  }

  function report() {
    const n = lotNeeds(game)
    const forecast = lotWinterForecast(game)
    const windbreaks = Math.min(2, game.plots.filter((p, i) => p.building === 'house' && isShelteredHouse(game, i)).length)
    const sleepBtn = forecast.canSleep
      ? [button('Sleep until thaw', lotQty(forecast.nights, 'safe nights') + ' · Workshops stay active', restUntilThaw)]
      : []
    const proj =
      'At thaw · ' +
      forecast.stock.food +
      ' food · ' +
      lotQty(forecast.stock.logs, 'logs') +
      ' · ' +
      forecast.stock.planks +
      ' planks · ' +
      forecast.stock.stone +
      ' stone'
    const pastNote = forecast.pastHardNights ? ' (' + lotQty(forecast.pastHardNights, 'hard nights') + ' earlier this winter)' : ''
    const outlookText = forecast.hardNights
      ? 'Forecast · ' + lotQty(forecast.hardNights, 'future hard nights') + ' if nothing changes' + pastNote
      : 'Forecast · Fed and warm through remaining ' + lotQty(forecast.nights, 'nights') + pastNote
    sheet(
      'Winter plan',
      '<p>' + winterPlanHeader(game.stock, n.winterFood, n.winterLogs) +
        lotQty(n.nights, 'nights') +
        ' · ' +
        game.population +
        ' food and ' +
        lotQty(n.fuel, 'logs') +
        ' each' +
        (windbreaks ? ' (' + lotQty(windbreaks, 'windbreaks') + ' saving heat)' : '') +
        (owed(game) ? '<br>Includes ' + owed(game) + ' owed now' : '') +
        '</p>' +
        (lotFrozen(game)
          ? ''
          : '<p>' + (n.preMeals ? 'Allow ~' + n.preMeals + ' food for meals before freeze. ' : '') +
            (rapids ? 'The wheel, piers, yards, fields and boats pause at freeze.' : 'Piers, yards, fields, and river barges pause at freeze.') + '</p>') +
        '<p><b>' +
        proj +
        '</b><br>' +
        outlookText +
        '</p>' +
        '<details><summary>' + (rapids ? 'Village' : 'Coastal') + ' notes & recent news</summary><p>Granaries shorten walks. Standing woods feed adjacent wood yards and shelter nearby homes. Ovens bake faster beside wheat. ' +
        (rapids ? 'The wheel stops when the falls freeze. Land sawmills and ovens work all winter. ' :
         headland ? 'The west shelf saves stone for a wharf but has the best fishing. ' : 'A wharf adds 1 food per trip to nearby piers. ') +
        'If the woods run out, gather driftwood at ' +
        landingName +
        '.</p><p>' +
        (game.log.slice(0, 4).map(newsText).join('<br>') || 'Calm water along the shore.') +
        '</p></details>',
      [...sleepBtn, back(), goalButton()]
    )
  }

  function milestone() {
    paused = true
    const d = lotDay(game)
    const n = lotNeeds(game)
    const debt = owed(game)
    const title = !d
      ? game.lastHard
        ? 'The river thaws'
        : 'Four warm nights'
      : d === 280
        ? 'The river freezes'
        : d === 200
          ? rapids ? 'Autumn in the gorge' : 'Autumn on the coast'
          : rapids ? 'Summer at the falls' : headland ? 'Summer at the point' : 'Summer along the lots'
    const detail = !d
      ? debt
        ? 'A hard winter. Still owed · ' + debt + '. Fishing and logging can resume.'
        : (game.lastHard ? lotQty(game.lastHard, 'hard nights') + '. Everyone is fed and warm again.' : 'Everyone ate and slept warm all four nights.') +
          (lotBuilt(game, 'field') ? ' Wheat is sprouting.' : '') +
          ' The river is open for fishing, trade barges, and new neighbors.'
      : d === 280
        ? (rapids ? 'The wheel, piers, wood yards and boats stop until spring. ' : 'Fishing piers, wood yards, and barges pause until spring. ') +
          'Four winter nights need ' +
          (n.winterFood - game.hunger) +
          ' food and ' +
          lotQty(n.winterLogs - game.cold, 'logs') +
          '. ' +
          (game.stock.food < n.winterFood
            ? 'Short on food? Ice-fish from a pier or open shore.'
            : rapids ? 'Land sawmills, ovens and the quarry keep running.' : 'Ovens, sawmills, and the quarry keep running.')
        : d === 200
          ? (rapids ? 'The wheel stops and boats dock at freeze in ' : 'Autumn leaves along the bluffs. Bring in ripe wheat and final river cargoes before freeze in ') + fmt(280 - d) + '.'
          : 'Summer shoals have arrived (' + game.catchLeft + ' fish in the river). You have until autumn to plant new wheat fields.'
    sheet(title, '<p>' + detail + '</p>', [
      button('Continue', '', () => {
        modal.close()
        paused = false
        render()
      }),
      button('Look around', 'Stay paused', () => modal.close()),
    ])
  }

  function revisit() {
    if (stale || !game.celebrated) return
    modal.close()
    unlock()
    if (audioRig.enabled) audioRig.sounds?.cue('bell')
    ending(true)
    record(rapids || headland ? 'revisit departure' : 'revisit charter')
    save()
  }

  function parishCelebration(a: LotArrival) {
    const honors = []
    if (a.pillars.includes('harvest')) honors.push('fresh bread')
    if (a.pillars.includes('wharf')) honors.push('river trade')
    if (a.pillars.includes('parish')) honors.push('a warm winter')
    return a.population + ' neighbors at ' + sites[a.hallAt].name + ' celebrate ' + new Intl.ListFormat('en-CA').format(honors) + '.'
  }

  function ending(animate = false) {
    installOnward(level, leaveVillage, record, savedOk)
    delivery = ''
    view.partyStart = animate ? performance.now() : -5000
    paused = true
    view.gathering = true
    root.classList.add('gathering')
    view.canvas.parentElement!.inert = true
    view.home()
    const hallAt = lotHallSite(game)
    if (hallAt >= 0) view.camera.target.set(sites[hallAt].x, 0, sites[hallAt].z - 0.5)
    const a = game.arrival!
    el('supper').querySelector('h1')!.textContent = festival
    if (rapids) el('recap').textContent = 'Story & replay'
    if (rapids && animate && !reducedMotion.matches) view.launch()
    el('supper').querySelector('p')!.textContent = rapids ? rapidsOutcome(game) : headland
      ? islandOutcome(game)
      : parishCelebration(a)
    el('supperYear').textContent = (rapids ? 'Convoy launched' : headland ? 'Relief sent' : 'Parish Chartered') + ' · Year ' + a.year + ' ' + a.season
    el('supper').querySelector('h1')!.focus({ preventScroll: true })
    render()
  }

  function story() {
    const a = game.arrival!
    const replayHint = rapids
      ? unusedIslandOffer() ? 'Try the island trade from Pointe' : 'Try the other mill'
      : headland ? 'Try a different cargo' : 'Try a different pillar route'
    sheet(
      festival,
      rapids ? riverPrint(game.convoy!.action) + rapidsStory(game) : headland ? islandStory(game) : '<p>Year ' +
        a.year +
        ' (' +
        a.season +
        ') · <b>' +
        a.population +
        ' neighbors</b> chartered the parish at <b>' +
        sites[a.hallAt].name +
        '</b>.</p>' +
        '<p><b>Pillars earned ·</b> ' +
        charterStamp(game) +
        '<br>Granaries · ' +
        a.granaries +
        ' · Standing woodlots kept · ' +
        a.woodsKept +
        '<br>Bread baked · ' +
        a.breadBaked +
        ' · Barge shipments · ' +
        a.trades +
        ' · Warm winters · ' +
        a.warmWinters +
        '</p><p class="fine">Stores at charter · ' +
        resources(a.stores) +
        '</p>',
      [
        button(rapids ? 'Back to the convoy' : headland ? 'Back to the boats' : 'Back to the festival', '', () => modal.close()),
        mapButton(),
        button('Begin a new settlement', replayHint, () => confirmReset(true)),
      ]
    )
    el('sheet').querySelector('small')!.textContent = 'LES HABITANTS   /   YEAR ' + a.year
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

  function hubTag(i: number) {
    const hub = lotNearestHub(game, i)
    const w = lotWalk(game, i)
    return hub === hearthLot ? w + 's to ' + landingName.split(' ')[0] : w + 's via ' + sites[hub].name.split(' ')[0] + ' Granary'
  }

  function caption(i: number) {
    const s = sites[i]
    const p = game.plots[i]
    const j = lotBusy(game, i)
    if (j) {
      const rem = 2 * j.walk + j.work - j.age
      const via = j.hub !== hearthLot ? ' → ' + sites[j.hub].name.split(' ')[0] : ''
      if (p.building === 'quarry' && j.gain.stone) {
        const detail = j.cost.planks ? ' · ' + j.cost.planks + '\u00a0planks spent' : p.brace ? ' · Shoring on at 8+ planks' : ''
        return j.gain.stone + ' stone' + via + ' in ' + rem + 's' + detail
      }
      return jobLabel(j) + via + ' · ' + rem + 's'
    }
    if (s.terrain === 'chute') return p.building ? chuteStatus(game)
        : 'One wheel · ' + resources(lotPlans.waterMill.cost) + (lotAvailable(game) ? ' · stops at freeze' : ' · no free hands')
    if (s.terrain === 'span') return lotBridgeBuilt(game) ? 'Upper landing open'
      : resources(lotPlans.bridge.cost) + ' · opens Upper landing'
    if (s.terrain === 'landing') return game.celebrated ? 'Revisit convoy' : 'Choose supplies for ' + upriverVillage
    if (i === hearthLot) {
      if (rapids && game.population < 10 && lotBeds(game) < game.population + 2) {
        return lotBeds(game) + ' beds · Build houses on open lots · 4 planks for 2 beds'
      }
      return (
        game.population +
        ' settled (max 12) · ' +
        lotBeds(game) +
        ' beds · ' +
        lotQty(lotNightFuel(game), 'logs') +
        '/winter night' +
        (needsDriftwoodFallback(game) ? ' · Driftwood fallback available' : '')
      )
    }
    if (p.building) {
      if (p.building === 'house') {
        return 'Sleeps 2 · ' + (isShelteredHouse(game, i) ? 'Windbreak active (beside woods)' : 'Open ground')
      }
      if (p.building === 'granary') {
        const served = sites.filter((_, idx) => idx !== i && idx !== hearthLot && lotNearestHub(game, idx) === i).length
        return 'Local delivery hub · serving ' + lotQty(served, 'lots')
      }
      if (p.building === 'yard') {
        return (lotFrozen(game) ? 'Closed for winter' : p.rest ? 'Paused' : 'Auto · ' + lotYardYield(game, i) + ' logs/run (to 24)') + ' · ' + hubTag(i)
      }
      if (p.building === 'pier' || p.building === 'oven') return foodWorkStatus(game, i)
      if (p.building === 'wharf') {
        const debt = owed(game)
        if (debt && !lotFrozen(game)) return 'All trade paused · Deliver ' + debt + ' at home first'
        return lotFrozen(game)
          ? 'River frozen until spring · ' + lotQty(game.tradesDone, 'shipments')
          : 'Barge docked · ' + lotQty(game.tradesDone, 'shipments') + (headland || rapids ? '' : ' · +1 fish to nearby piers')
      }
      if (p.building === 'field') {
        return p.ripe && !lotFrozen(game)
          ? 'Wheat (' + lotGrainYield(i, game) + ' grain) · ' + Math.max(0, p.ripe - game.time) + 's'
          : 'Replants in spring · ' + lotGrainYield(i, game) + ' grain'
      }
      if (p.building === 'mill') {
        return (p.autoSaw ? 'Auto-saw ON (to ' + lotSawTarget + ', keep ' + lotSawReserve(game) + ' logs)' : 'Manual batches only') + ' · ' + hubTag(i)
      }
      if (p.building === 'quarry') {
        if (p.rest) return 'Paused · ' + hubTag(i)
        if (game.stock.stone >= lotQuarryTarget) return 'Resting · ' + lotQuarryTarget + '+ stone in store'
        if (p.brace) return game.stock.planks >= 8 ? '4 planks for 6 stone per trip' : '3 stone per trip · Shoring on at 8+ planks'
        return 'Auto · 3 stone per trip · ' + hubTag(i)
      }
      if (p.building === 'hall') {
        if (game.celebrated) return festival + ' celebrated!'
        return lotIssue(game, { at: i, action: 'charter' }) || 'Ready to host ' + festival + '!'
      }
    }
    if (s.terrain === 'shore') {
      if (lotFrozen(game)) return lotIssue(game, { at: i, action: 'ice' }) || 'Frozen cove · ice fish +3 food'
      if (headland || rapids) return (s.naturalQuay ? 'Natural quay · ' : '') + lotFishYield(game, i) + ' food/pier trip · ' + game.catchLeft + ' fish shared'
      return (s.shoal ? 'Sheltered shoal cove (+6 food/pier) · ' : 'Riverfront · ') + game.catchLeft + ' fish left'
    }
    if (s.terrain === 'rock') return 'Quarry site · ' + hubTag(i)
    if (s.terrain === 'woods' && !p.cleared) {
      return (lotFrozen(game) ? 'Snowbound · ' : p.stock + ' logs standing · ') + 'Yard here yields ' + lotYardYield(game, i) + ' logs/run'
    }
    const notes: string[] = []
    if (s.fertile) notes.push('Rich loam (14 grain)')
    if (isShelteredHouse(game, i)) notes.push('Windbreak beside woods')
    if (lotNearWheat(game, i)) notes.push('Beside wheat (2× oven)')
    notes.push(hubTag(i))
    return notes.join(' · ')
  }

  function select(i: number, watch?: LotGame['jobs'][number]) {
    islandReply = ''
    if (rapids && i === rapidsLandingLot && !watch) return convoySheet()
    if (i >= 0 && audioRig.enabled) {
      unlock()
      audioRig.sounds?.cue('select')
    }
    leaveParty()
    view.leaveWatch()
    watchedJob = watch
    selected = i
    revealSite = i
    view.selected = i
    previewAction = null
    confirmRemove = false
    record('site ' + i)
    render()
  }

  // Catch the first chance to sail, even between two ticks at 6×. If
  // the player elects to stay, don't stop again after every meal.
  function offerLaunch() {
    if (!rapids || run.offeredLaunch || !launchOptions(game).length) return false
    run.offeredLaunch = true
    paused = true
    say('Convoy ready · Send now or keep preparing')
    if (audioRig.enabled && audioRig.sounds && !document.hidden && !audioRig.sounds.cue('welcome')) audioRig.sounds.cue('finish')
    record('convoy ready')
    return true
  }

  function execute(o: LotOrder) {
    if (stale || modal.open) return false
    const issue = exchangeIssue(o.action)
    if (issue) {
      say(issue)
      render()
      return false
    }
    leaveParty()
    const prevLog = game.log[0]
    const stopSaw = o.action === 'cancel' && cancelStopsSaw(game, o.at)
    if (!lotApply(game, o)) {
      say(lotIssue(game, o) || 'Unavailable')
      render()
      return false
    }
    if (o.at === rapidsChuteLot && o.action === 'remove') delivery = ''
    view.leaveWatch()
    watchedJob = undefined
    run.trace.orders.push({ ...o, time: game.time })
    if (audioRig.enabled) {
      unlock()
      audioRig.sounds?.cue(o.action === 'charter' || isRelief(o.action) || isConvoy(o.action) ? 'bell' : 'place')
    }
    const assigned = lotBusy(game, o.at)
    const quarryChange = o.action === 'brace' || o.action === 'conserve'
    if (quarryChange) say(quarryNotice(o.action === 'brace'))
    else say(
      o.action === 'cancel'
        ? stopSaw ? 'Auto-saw off · 2 logs returned' : 'Order canceled · supplies returned'
        : game.log[0] && game.log[0] !== prevLog
          ? game.log[0]
          : assigned
            ? assigned.what + ' · ' + lotNames[assigned.id]
            : 'Work ordered · ' + sites[o.at].name
    )
    const policy = ['autoSaw', 'stopSaw', 'hold', 'release', 'pause'].includes(o.action)
    if (!quarryChange && !(rapids && (policy || stopSaw))) selected = view.selected = -1
    previewAction = null
    confirmRemove = false
    if (o.action === 'charter' || isConvoy(o.action) || (isRelief(o.action) && game.celebrated)) {
      hideAt = 0
      ending(true)
    } else if (isRelief(o.action)) {
      view.launch()
      islandReply = firstLetter(o.action) + ' — ' + island
      say(lotHoused(game) < 10 ? 'First boat away · House 10 for the last boat' : 'First boat away · One more cargo')
    }
    offerLaunch()
    save()
    render()
    return true
  }

  function dismantleInfo(i: number) {
    const d = lotDismantlePreview(game, i)
    const name = lotBuildingName(game, i, d.building)
    const refund = resources(d.salvage)
    const impacts: string[] = []
    if (d.building === 'house') {
      impacts.push('beds ' + d.bedsBefore + ' → ' + d.bedsAfter)
      if (d.fuelDelta > 0) impacts.push('+' + lotQty(d.fuelDelta, 'winter logs') + '/night')
    } else if (d.building === 'pier') {
      impacts.push('gives up +' + d.pierYield + ' food/run')
      if (headland) impacts.push('4 fewer fish next season')
    } else if (d.building === 'wharf') {
      impacts.push('ends river trade until rebuilt')
    } else if (d.building === 'yard') {
      impacts.push('gives up ' + d.yardYield + ' logs/run')
    } else if (d.building === 'granary') {
      if (d.lotsLengthened) impacts.push('lengthens walks for ' + lotQty(d.lotsLengthened, 'lots'))
      if (d.losesHarvestPillar) impacts.push('loses Granary & Bakery pillar!')
      else if (d.breaksHarvestReq) impacts.push('Granary & Bakery needs 1 granary')
    } else if (d.building === 'field') {
      if (d.losesHarvestPillar) impacts.push('loses Granary & Bakery pillar (' + d.fieldsAfter + '/2 fields)!')
      else if (d.breaksHarvestReq) impacts.push('leaves ' + d.fieldsAfter + '/2 fields for Granary & Bakery')
      if (d.ovenLosesSpeed) impacts.push('nearby oven loses 2× speed')
    } else if (d.building === 'oven') {
      if (d.losesHarvestPillar) impacts.push('loses Granary & Bakery pillar!')
      else if (d.breaksHarvestReq) impacts.push('Granary & Bakery needs 1 oven')
    } else if (d.waterPowerLost) {
      impacts.push('wheel slot freed · rebuild a mill to launch')
    } else if (d.building === 'mill') {
      impacts.push('stops Auto-saw')
    } else if (d.building === 'quarry') {
      impacts.push('stops stone quarrying')
    }
    return 'Dismantle ' + name + ' · Refunds ' + (refund || 'nothing') + (impacts.length ? ' · ' + impacts.join('; ') : '')
  }

  function woodRemovalLosses(i: number) {
    const imp = lotClearImpact(game, i)
    const losses: string[] = []
    for (const y of imp.yards) {
      losses.push(sites[y.site].name.split(' ')[0] + ' yard ' + y.before + ' → ' + y.after + ' logs/run')
    }
    if (imp.windbreakHouses.length) {
      const names = imp.windbreakHouses.map(h => sites[h].name).join(' & ')
      losses.push(
        names +
          ' ' +
          (imp.windbreakHouses.length > 1 ? 'lose windbreak' : 'loses windbreak') +
          (imp.fuelDelta > 0 ? ' (+' + lotQty(imp.fuelDelta, 'winter logs') + '/night)' : '')
      )
    }
    if (imp.exposedLots.length) {
      losses.push('Future homes lose shelter at ' + imp.exposedLots.map(h => sites[h].name).join(' & '))
    }
    return losses
  }

  function previewInfo(i: number, b: LotBuilding | 'clear') {
    if (b === 'clear') {
      const losses = woodRemovalLosses(i)
      return (
        'Clear ' +
        sites[i].name +
        ' · +4 logs & permanent open lot · ' +
        (losses.length ? losses.join(' · ') : 'No nearby yards or windbreaks affected')
      )
    }
    const base = lotPlans[b].name + ' · ' + lotPlans[b].info
    if (b === 'quarry') return 'Cuts 3 stone per trip automatically. Shore up with planks for larger loads.'
    if (b === 'bridge') {
      const { lotsShortened, savedPerTrip } = lotBridgePreview(game)
      return 'Permanent bridge · opens Upper landing' +
        (lotsShortened ? ' · saves up to ' + savedPerTrip + 's/trip for ' + lotQty(lotsShortened, 'lots') : '')
    }
    if (b === 'waterMill') return 'Auto-saw planks for houses, the bridge and the raft.'
    if (b === 'gristMill') return game.logQuay && !game.plots[2].building
      ? 'Auto-grind wheat for food. Trade food for planks at East quay.'
      : 'Auto-grind wheat for food. Get planks from a sawmill or wharf.'
    if (rapids && b === 'wharf') return 'Trade ' + bargeDeal() + ' · replaces fishing here'
    if (headland && b === 'wharf') {
      return 'Trade ' + bargeDeal() + ' · gives up ' + lotFishYield(game, i) + ' food/trip' +
        (sites[i].naturalQuay ? ' · saves 6 stone' : '')
    }
    if (b === 'granary') {
      const imp = granaryImpact(i)
      return imp.helped
        ? 'Granary · Cuts walk for ' + lotQty(imp.helped, 'lots') + ' (saves up to ' + imp.bestSaved + 's at ' + imp.bestName + ')'
        : 'Granary · No nearby lots faster than existing hubs here'
    }
    if (b === 'yard') {
      const y = lotYardYield(game, i, true)
      const losses = woodRemovalLosses(i)
      return (
        'Wood yard · Yields ' +
        y +
        ' logs/run (2 + ' +
        (y - 2) +
        ' adjacent standing woods)' +
        (losses.length ? ' · Trade-off: ' + losses.join('; ') : '')
      )
    }
    if (b === 'house') {
      const h = lotHouseHeatPreview(game, i)
      const bedTag = 'Beds ' + h.bedsBefore + ' → ' + h.bedsAfter
      if (h.fuelSaved > 0) {
        return (
          'Stone-hearth house · ' +
          bedTag +
          ' · saves ' +
          lotQty(h.fuelSaved, 'winter logs') +
          '/night' +
          (h.windbreakActive ? ' (includes windbreak beside woods)' : h.windbreakCapped ? ' (2-house windbreak cap reached)' : '')
        )
      }
      return (
        'Stone-hearth house · ' +
        bedTag +
        ' · ' +
        (h.windbreakCapped
          ? 'already at ' + lotQty(h.fuelAfter, 'logs') + '/night (2-house windbreak cap reached)'
          : h.isWindbreak
            ? 'beside woods (already at minimum ' + lotQty(h.fuelAfter, 'logs') + '/night)'
            : 'shelters 2 neighbors · winter heat stays ' + lotQty(h.fuelAfter, 'logs') + '/night')
      )
    }
    if (b === 'oven') {
      return lotNearWheat(game, i, true)
        ? 'Clay oven · Beside wheat! Bakes in 8s instead of 18s (2 grain + 1 log → 6 food)'
        : 'Clay oven · Auto-bakes 2 grain + 1 log → 6 food (place beside wheat for 2× speed)'
    }
    if (b === 'field') {
      return sites[i].fertile ? 'Wheat field · Rich loam! Yields 14 grain per harvest' : 'Wheat field · Yields 10 grain per harvest'
    }
    if (b === 'pier') {
      const { interval, afterThaw } = lotPierPreview(game, i)
      const rate = lotFishYield(game, i, true) + ' food every ' + interval + 's'
      const work = (afterThaw ? 'First catch after thaw' : 'Auto') + ' · up to ' + rate
      const otherPier = (headland || rapids) && game.plots.some((pl, idx) =>
        idx !== i && (pl.building === 'pier' || lotBusy(game, idx)?.plan === 'pier'))
      return work + ' · +4 fish next refill' +
        (otherPier ? ' · last cove, remove a pier to trade' : sites[i].naturalQuay ? ' · uses the natural quay' : '')
    }
    return base
  }

  // Like Two shores, let players inspect a plan before they can pay.
  // Only the second tap can order work, at the current price and availability.
  function planButton(i: number, action: LotBuilding | 'clear', title: string, detail: string, why: string | null) {
    const confirming = previewAction === action
    const limited = !!why && !!lotBuildLimit(game, action)
    const label = confirming || limited ? title : title + '\u00a0›'
    const btn = button(label, detail, () => {
      if (confirming) return execute({ at: i, action })
      if (audioRig.enabled) audioRig.sounds?.cue('select')
      previewAction = action
      render()
    }, confirming ? !!why : limited)
    btn.dataset.action = action
    if (confirming) {
      btn.dataset.confirmPlan = 'true'
      btn.className = 'primary'
    } else if (!limited) {
      btn.dataset.preview = why ? 'later' : 'ready'
    }
    return btn
  }

  function actionBtn(i: number, a: LotAction) {
    const p = game.plots[i]
    const o: LotOrder = { at: i, action: a }
    const why = lotIssue(game, o)
    if (a in lotPlans) {
      const b = a as LotBuilding
      const cost = lotPrice(b, game, i)
      const costStr = resources(cost)
      const confirming = previewAction === b
      const name = lotBuildingName(game, i, b)
      const title = confirming ? 'Build ' + name : name
      let extra = ''
      if (b === 'granary') {
        const imp = granaryImpact(i)
        extra = imp.helped ? ' · helps ' + imp.helped : ''
      } else if (b === 'yard') {
        extra = ' · ' + lotYardYield(game, i, true) + ' logs/run'
      } else if (b === 'house') {
        const h = lotHouseHeatPreview(game, i)
        extra = h.fuelSaved > 0 ? ' · −' + h.fuelSaved + ' log/night' : h.windbreakCapped ? ' · windbreak cap' : ''
      } else if (b === 'oven' && lotNearWheat(game, i, true)) {
        extra = ' · 2× speed'
      } else if (b === 'field' && sites[i].fertile) {
        extra = ' · 14 grain'
      } else if (b === 'pier' && !confirming) {
        const { interval, afterThaw } = lotPierPreview(game, i)
        extra = afterThaw ? ' · fish\u00a0in\u00a0spring' : ' · ' + lotFishYield(game, i, true) + '\u00a0food/' + interval + 's'
      }
      // Keep both recipes visible even when we can't afford the wheel yet.
      // The construction price is shared and shown above the choices.
      const recipe = b === 'waterMill' ? '2 logs → 6 planks' : b === 'gristMill' ? '2 grain → 8 food · no fuel' : ''
      let detail = recipe && !confirming ? recipe
        : why === 'Everyone is working' ? costStr + ' · no free hands' : why || costStr + extra
      if (confirming && why) {
        detail = costStr + ' · ' + why
        if (why.startsWith('Need ')) {
          const short = Object.entries(cost).flatMap(([k, n]) => {
            const missing = n - game.stock[k as LotResource]
            return missing > 0 ? [lotQty(missing, k)] : []
          }).join(' + ')
          detail = short === costStr ? 'Need ' + costStr : costStr + ' · Short ' + short
        }
      }
      return planButton(i, b, title, detail, why)
    }

    let title = ''
    let sub = why || ''
    const onChange = p.rest ? (game.rapidsRules ? 'Stay paused' : 'Resume work') : ''
    if (a === 'cut') {
      title = 'Cut once'
      sub = why || '+4 logs · ' + (10 + 2 * lotWalk(game, i)) + 's'
    } else if (a === 'clear') {
      const confirming = previewAction === 'clear'
      const imp = lotClearImpact(game, i)
      const lossTags: string[] = []
      if (imp.yards.length) lossTags.push('−1 yard log')
      if (imp.windbreakHouses.length) lossTags.push('−' + imp.windbreakHouses.length + ' windbreak')
      title = confirming ? 'Clear ' + sites[i].name : 'Clear land'
      sub = why || '+4 logs · opens lot' + (lossTags.length ? ' (' + lossTags.join(', ') + ')' : '')
      return planButton(i, a, title, sub, why)
    } else if (a === 'driftwood') {
      title = 'Gather driftwood'
      sub = why || '+2 logs · 26s (coastal fallback)'
    } else if (a === 'fish') {
      title = 'Fish once'
      sub = why || '+' + Math.min(4, game.catchLeft) + ' food · ' + (10 + 2 * lotWalk(game, i)) + 's'
    } else if (a === 'ice') {
      title = 'Ice fish'
      sub = why || '+3 food'
    } else if (a === 'saw') {
      const water = p.building === 'waterMill'
      title = water ? 'Saw 6 planks' : 'Saw 4 planks'
      sub = why || '2 logs · ' + ((water ? 10 : 14) + 2 * lotWalk(game, i)) + 's'
    } else if (a === 'autoSaw') {
      title = 'Start auto-saw'
      sub = 'Keep ' + (p.building === 'waterMill' ? 16 : lotSawTarget) + ' planks, protect fuel'
    } else if (a === 'stopSaw') {
      const batch = lotBusy(game, i)
      title = batch ? 'Finish then stop' : 'Stop auto-saw'
      sub = batch ? 'Deliver ' + resources(batch.gain) : 'Manual batches only'
    } else if (a === 'hold' || a === 'release') {
      title = a === 'hold' ? 'Hold 4 grain' : p.building === 'gristMill' ? 'Grind all grain' : 'Bake all grain'
      sub = onChange || (a === 'hold' ? 'Keep 4 grain reserve' : 'End grain hold')
    } else if (a === 'brace' || a === 'conserve') {
      title = a === 'brace' ? 'Shore up' : 'Save planks'
      sub = [onChange, a === 'brace' ? 'At 8+ planks · 4 for 6 stone/trip' : '3 stone/trip · No planks'].filter(Boolean).join(' · ')
    } else if (a === 'pause') {
      title = p.rest ? 'Resume work' : 'Pause work'
      sub = p.rest ? 'Automatic trips' : lotBusy(game, i) ? 'After this trip' : 'Stop new trips'
    } else if (a === 'remove') {
      const refund = p.building ? resources(lotSalvage(p.building, game, i)) : ''
      title = confirmRemove ? 'Confirm dismantle' : 'Dismantle'
      sub = confirmRemove ? 'Refunds ' + (refund || 'nothing') : 'Refunds ' + (refund || 'half')
    } else if (a === 'cancel') {
      const stop = cancelStopsSaw(game, i)
      title = stop ? 'Cancel & stop' : 'Cancel order'
      sub = stop ? 'Return 2 logs' : 'Refund supplies'
    } else if (rapids && (a === 'invite' || a === 'inviteBread')) {
      const price = lotPrice(a, game, i)
      const reserve = lotNeeds({ ...game, population: game.population + 2 }).winterFood
      title = a === 'invite' ? 'Welcome two' : 'Welcome with bread'
      sub = why || resources(price) + ' · leaves ' + (game.stock.food - (price.food ?? 0)) + '/' + reserve + ' for winter'
    } else if (a === 'invite') {
      title = 'Welcome two'
      sub = why || '6 food · +2 neighbors'
    } else if (a === 'inviteBread') {
      title = 'Warm bread welcome'
      sub = why || resources(lotPrice(a, game, i)) + ' · +2 neighbors'
    } else if (isTrade(a)) {
      title = 'Export ' + resources(lotPrice(a, game, i))
      sub = (why ? why + ' · ' : '') + '→ ' + resources(lotTradeReturn(a))
    } else if (a === 'charter') {
      title = 'Host ' + festival
      sub = why || '10 food + 4 logs · Charter parish!'
    }

    const btn = button(
      title,
      sub,
      () => {
        if (a === 'remove' && !confirmRemove) {
          confirmRemove = true
          render()
          return
        }
        execute(o)
      },
      !!why
    )
    btn.dataset.action = a
    if ((a === 'charter' && !why) || (a === 'remove' && confirmRemove)) btn.className = 'primary'
    return btn
  }

  let key = ''
  function villageCaption() {
    if (game.celebrated) {
      if (unusedIslandOffer()) return 'Island trade · Revisit convoy → Story & replay'
      return festival + ' · Keep tending the ' + (rapids ? 'village' : headland ? 'headland' : 'coast')
    }
    if (islandReply) return islandReply
    // Only announce goods already on the way. Freeze can still cancel
    // fishing, a harvest or a barge before the return leg.
    let next: LotGame['jobs'][number] | undefined
    let soonest = Infinity
    for (const j of game.jobs) {
      if (j.plan || j.age < j.walk + j.work) continue
      const remaining = 2 * j.walk + j.work - j.age
      if (remaining < soonest) {
        next = j
        soonest = remaining
      }
    }
    if (headland && game.stock.planks === 4 && !game.jobs.length && !lotFrozen(game) &&
        !game.boats?.length && !game.plots.some(p => p.building)) {
      return '4 planks · House on dry land or wharf at West cove?'
    }
    // Winter hides the skiff. Keep the earned offer findable after the restore toast fades.
    if (!next && islandWaiting() && lotFrozen(game)) return 'Island boat at thaw · See offers in Basin'
    if (!next) return 'Tap any lot to build or gather'
    const who = next.what === 'Loading island boat' ? 'Island boat' : next.kind === 'trade' ? 'Barge' : lotNames[next.id]
    return who + ' bringing ' + resources(next.gain) + ' · ' + soonest + 's'
  }

  function orders(canSleep: boolean) {
    const i = selected
    const relief = watchedJob?.kind === 'rescue' && watchedJob.at === i ? watchedJob : undefined
    el('title').classList.toggle('letter', !!islandReply && i < 0 && !game.celebrated)
    el('title').classList.toggle('preview', !!previewAction)
    el('title').textContent = relief
      ? lotNames[relief.id] + ' · ' + (game.jobs.includes(relief) ? 'Relief · ' + relief.what : 'Relief delivered')
      : i < 0
        ? villageCaption()
        : confirmRemove && game.plots[i].building
          ? dismantleInfo(i)
          : previewAction
            ? previewInfo(i, previewAction)
            : (game.plots[i].building ? lotBuildingName(game, i, game.plots[i].building!) + ' · ' : '') + sites[i].name + ' · ' + caption(i)

    const done = lotPillarsDone(game)
    const actions: HTMLButtonElement[] = relief
      ? [button(sites[i].name, 'Site orders', () => select(i)), button('Back', '', () => select(-1))]
      : i < 0
        ? [
            headland || rapids ? button(rapids ? 'Basin' : 'Coves', lotFrozen(game) ? 'Ice fish' : game.catchLeft + ' fish left', coveSheet) : button(
              'Shore',
              lotFrozen(game)
                ? 'Ice fish'
                : lotBuilt(game, 'wharf')
                  ? 'Stone wharf'
                  : lotBuilt(game, 'pier')
                    ? 'Fishing pier'
                    : 'Waterfront',
              () => {
                if (lotFrozen(game)) {
                  const pier = game.plots.findIndex(p => p.building === 'pier')
                  const openShore = sites.findIndex((s, idx) => s.terrain === 'shore' && !game.plots[idx].building)
                  select(pier >= 0 ? pier : openShore >= 0 ? openShore : 1)
                  return
                }
                const target =
                  game.plots.findIndex(p => p.building === 'wharf') >= 0
                    ? game.plots.findIndex(p => p.building === 'wharf')
                    : game.plots.findIndex(p => p.building === 'pier') >= 0
                      ? game.plots.findIndex(p => p.building === 'pier')
                      : 1
                select(target)
              }
            ),
            rapids ? button('Falls', fallsStage(game).detail, () => select(rapidsChuteLot)) :
            button(headland ? 'Upland' : 'Terrace', 'Open lots', () => {
              const open = sites.findIndex((s, idx) => (s.terrain === 'land' || game.plots[idx].cleared) && !game.plots[idx].building)
              select(open >= 0 ? open : headland ? 4 : 6)
            }),
            button('Woods', lotBuilt(game, 'yard') ? 'Wood yard' : needsDriftwoodFallback(game) ? 'Driftwood' : headland ? 'Logs & crag' : 'Logs & bluff', () => {
              const target = game.plots.findIndex(p => p.building === 'yard')
              const wood = sites.findIndex((_, idx) => isStandingWood(game, idx))
              select(target >= 0 ? target : wood >= 0 ? wood : needsDriftwoodFallback(game) ? hearthLot : bluff)
            }),
            canSleep
              ? button('To thaw', 'Safe winter sleep', report)
              : rapids
              ? button('Convoy', game.celebrated ? 'Revisit' : game.population < 10 && canWelcome(game) ? 'Welcome 2' : housingProgress(game), convoySheet)
              : headland
              ? button('Landing', landingHint(game), () => select(hearthLot))
              : button('Charter', game.celebrated ? 'Revisit' : done >= 2 && lotHoused(game) >= 10 ? 'Goals met!' : pillarProgress(done), charterSheet),
          ]
        : [
            ...(game.plots[i].building === 'hall' && game.celebrated
              ? [button('Revisit festival', festival, revisit)]
              : (previewAction ? [previewAction] : lotOptions(game, i)).filter(a => !isRelief(a) && !isConvoy(a) && !isIslandReturn(a)).map(a => actionBtn(i, a))),
            ...(i === hearthLot && islandWaiting() ? [islandButton()] : []),
            ...(rapids && i === rapidsSpanLot && lotBridgeBuilt(game) ? [goalButton()] : []),
            ...(headland && i === hearthLot ? [goalButton()] : []),
            button(previewAction ? 'Cancel plan' : 'Back', '', () => {
              if (confirmRemove) {
                confirmRemove = false
                render()
              } else if (previewAction) {
                previewAction = null
                render()
              } else {
                select(-1)
              }
            }),
          ]

    const stamp = [i, previewAction, confirmRemove, canSleep, actions.map(a => a.outerHTML)].join()
    if (stamp !== key) {
      if (i < 0 && !relief) markRoutes(actions, level, canSleep)
      if (rapids && i < 0 && !relief) actions[1].dataset.falls = ''
      el('actions').replaceChildren(...actions)
      key = stamp
    }
    if (rapids && i < 0 && !relief) updateFallsCaption()
  }

  const pins = sites.map((s, i) => {
    const pin = button('', '', () => select(i))
    pin.dataset.site = String(i)
    pin.onclick = e => {
      if (e.detail === 0) select(i)
    }
    el('pins').append(pin)
    return pin
  })

  function isLinkedPin(i: number, clearing?: ReturnType<typeof lotClearImpact>) {
    if (selected < 0 || selected === i) return false
    const selPlot = game.plots[selected]
    const selSite = sites[selected]
    const d = lotDist(selSite, sites[i])
    // Previewing or inspecting a Granary highlights every workplace whose walk it shortens!
    if (previewAction === 'granary' || selPlot.building === 'granary') {
      if (i === hearthLot) return false
      return previewAction === 'granary' ? lotWalk(game, i, selected) < lotWalk(game, i) : lotNearestHub(game, i) === selected
    }
    // Wood yard highlights adjacent standing woodlots feeding the yard!
    if (previewAction === 'yard' || selPlot.building === 'yard') {
      return isStandingWood(game, i) && d <= 6.2
    }
    if (clearing) {
      return clearing.yards.some(y => y.site === i) || clearing.windbreakHouses.includes(i) || clearing.exposedLots.includes(i)
    }
    if (isStandingWood(game, selected)) {
      return (game.plots[i].building === 'yard' || game.plots[i].building === 'house') && d <= 6.2
    }
    // Clay oven highlights nearby wheat fields; wheat field highlights nearby ovens!
    if (previewAction === 'oven' || selPlot.building === 'oven') {
      return game.plots[i].building === 'field' && d <= 6.0
    }
    if (previewAction === 'field' || selPlot.building === 'field') {
      return game.plots[i].building === 'oven' && d <= 6.0
    }
    // Stone-hearth house highlights nearby standing woods providing a windbreak!
    if (previewAction === 'house' || selPlot.building === 'house') {
      return isStandingWood(game, i) && d <= 6.2
    }
    return false
  }

  function render() {
    view.islandWaiting = islandWaiting()
    frameDirty = true
    const g = game
    const n = lotNeeds(g)
    const k = lotSeason(g)
    root.setAttribute('data-time', String(g.time))
    root.setAttribute('data-season', lotSeasons[k])

    const done = lotPillarsDone(g)
    const hallAt = lotHallSite(g)
    const charterReady = lotCharterReady(g)
    const aid = rapids ? rapidsStatus(g) : headland ? aidStatus(g) : undefined
    const debt = owed(g)
    el('goal').textContent = aid ? aid.text : g.celebrated
      ? festival + ' · Revisit ›'
      : charterReady
        ? 'Parish ready · Host ' + festival + ' ›'
        : lotHoused(g) >= 10 && done >= 2 && hallAt >= 0
          ? 'Parish hall ready · ' + (debt ? 'Meet urgent needs' : '10 food + 4 logs to host') + ' ›'
          : lotHoused(g) >= 10 && done >= 2 && hallAt < 0
            ? 'Charter met · Build Parish hall on any open lot ›'
            : 'Charter · ' +
              (lotHoused(g) >= 10 ? '✓ ' : '') +
              housingProgress(g) + ' · ' +
              (done >= 2 ? '✓ ' : '') +
              pillarProgress(done) + ' ›'
    el('goal').classList.toggle('ready', aid ? aid.ready : !g.celebrated && charterReady)
    el('date').textContent = 'Year ' + lotYear(g) + '   ·   ' + lotSeasons[k]

    const holding = g.plots.some(p => (p.building === 'oven' || p.building === 'gristMill') && p.hold)
    updateStores(g, n.winterFood, n.winterLogs, holding, !reducedMotion.matches && !document.hidden && !modal.open)

    el('aim').textContent = lotFrozen(g) ? 'Night in ' + fmt(n.until) : 'Freeze in ' + fmt(n.until)
    const winterOutlook = lotFrozen(g) ? lotWinterForecast(g) : undefined
    el('forecast').classList.toggle('warning', !!debt || (!!winterOutlook && winterOutlook.hardNights > 0))
    el('forecast').innerHTML = debt
      ? '<b>Owed now · ' + debt + '</b>'
      : winterStrip(g.stock, n.winterFood, n.winterLogs, lotBeds(g))

    el('track').firstElementChild!.setAttribute('style', 'width:' + (lotDay(g) / lotYearLength) * 100 + '%')
    el('play').textContent = paused ? '▶ Play' : 'Ⅱ Pause'
    el('speed').textContent = speed + '×'

    const watching = watchedJob && g.jobs.includes(watchedJob) ? watchedJob : undefined
    const job = watching || (selected >= 0 ? lotBusy(g, selected) : g.jobs.find(j => j.kind === 'rescue') || g.jobs[0])
    const free = lotAvailable(g)
    const hands = el('hands')
    const summary = g.population + ' hands · ' + free + ' free'
      const task = job?.plan ? 'Building' : job?.what === 'Loading island boat' ? 'Island boat' : job?.kind === 'trade' ? 'Barge' : job && jobLabel(job).replace('Gathering ', '').replace('Shored quarrying', 'Quarrying')
    const detail = job ? task + ' · ' + (2 * job.walk + job.work - job.age) + 's' : ''
    hands.firstElementChild!.innerHTML = summary + (detail ? '<small>' + detail + '</small>' : '')
    hands.setAttribute('aria-label', summary + (job ? ' · ' + lotNames[job.id] + ' · ' + detail : ''))

    const workers = workerButtons()
    const activity = el('activity')
    if (activity.children.length !== workers.length) activity.replaceChildren(...workers)
    else {
      workers.forEach((b, idx) => {
        const old = activity.children[idx] as HTMLButtonElement
        old.onclick = b.onclick
        old.style.setProperty('--done', b.style.getPropertyValue('--done'))
        old.lastElementChild!.textContent = b.lastElementChild!.textContent
      })
    }

    // Update 3D spatial preview ring for Granary / Wood yard / House / Clear preview.
    view.previewRadius =
      previewAction === 'granary'
        ? 6.8
        : previewAction === 'yard' || previewAction === 'house' || previewAction === 'clear'
          ? 6.2
          : previewAction === 'oven' || previewAction === 'field'
            ? 6.0
            : 0

    const inviteReady = canWelcome(g)
    const driftwoodReady = needsDriftwoodFallback(g)
    const clearing = previewAction === 'clear' && selected >= 0 ? lotClearImpact(g, selected) : undefined
    pins.forEach((pin, i) => {
      const s = sites[i]
      const p = g.plots[i]
      const b = p.building
      const j = lotBusy(g, i)
      const linked = isLinkedPin(i, clearing)
      const hearthActive = i === hearthLot && (inviteReady || driftwoodReady || view.islandWaiting)
      if (j) pin.style.setProperty('--done', workProgress(j))
      else pin.style.removeProperty('--done')
      const quiet = (!!b || (i === hearthLot && !hearthActive)) && !j && !linked
      pin.className =
        (linked ? 'linked ' : '') +
        (((s.fertile || s.shoal) && !b && !j) || (i === hearthLot && inviteReady && !j) ? 'fertile ' : '') +
        (quiet ? 'quiet ' : '') +
        (selected === i ? 'active ' : '') +
        (j ? 'working ' : '')
      markSite(pin, s, p, !!j)
      pin.setAttribute('aria-label', s.name + ' · ' + (b ? lotBuildingName(game, i, b) + ' · ' : '') + caption(i))
      pin.title = pin.ariaLabel || s.name
    })

    orders(!!winterOutlook?.canSleep)
  }

  function progress(n: number, stop: boolean) {
    if (modal.open || stale) return
    leaveParty()
    const tradesBefore = game.tradesDone
    const builtBefore = game.plots.filter(p => p.building).length
    for (let i = 0; i < n; i++) {
      const before = game.log[0]
      const neededRelief = game.hunger > 0 || game.cold > 0
      const jobs = game.jobs.length
      const worker = rapids ? lotBusy(game, rapidsChuteLot) : undefined
      lotTick(game)
      const receipt = millReceipt(worker)
      if (worker && receipt) {
        delivery = receipt.label
        deliverySeconds = 2.6
        if (audioRig.enabled && !document.hidden) audioRig.sounds?.cue(receipt.cue, sites[worker.hub].x / 15)
      }
      if (offerLaunch()) {
        save()
        render()
        return
      }
      if ([0, 100, 200, 280].includes(lotDay(game))) {
        save()
        milestone()
        break
      }
      const meal = !neededRelief && !lotFrozen(game) && lotDay(game) % 40 === 0 && game.log[0] === 'Everyone fed and warm again'
      if (receipt && worker && !neededRelief && !game.hunger && !game.cold)
        say(lotNames[worker.id] + ' · ' + (receipt.cue === 'sack' ? 'Gristmill ' : 'Sawmill ') + receipt.label)
      else if (meal) say('Meal shared · ' + Math.floor(game.population / 2) + ' food')
      else if (before !== game.log[0]) say(game.log[0])
      if (stop && (before !== game.log[0] || jobs !== game.jobs.length || (lotFrozen(game) && (lotDay(game) - 280) % 30 === 0))) break
    }
    if (audioRig.enabled && audioRig.sounds && !document.hidden) {
      if (game.tradesDone > tradesBefore) {
        if (!audioRig.sounds.cue('welcome')) audioRig.sounds.cue('finish')
      } else if (game.plots.filter(p => p.building).length > builtBefore) audioRig.sounds.cue('finish')
    }
    render()
  }

  el('hands').onclick = neighbors
  el('menu').onclick = menu
  el('ledger').onclick = report
  el('goal').onclick = rapids ? convoySheet : headland ? aidSheet : charterSheet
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
    audioRig.sounds?.shoreline(false, false)
    audioRig.suspend()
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
  registerOfflineWorker(() => {
    offline = true
    updateMenuStatus()
  }, updateMenuStatus)

  render()
  view.render(game, 0)
  view.scene.executeWhenReady(() => {
    view.render(game, 0)
    if (!restored) mountOpeningStill(view.canvas, modal)
    root.removeAttribute('inert')
    el('loading').remove()
    openLots()
  })

  function openLots() {
    Object.assign(window, {
      inlandersYear: {
        observe: () => structuredClone(game),
        trace: () => structuredClone(run),
        preview: (o: LotOrder) => exchangeIssue(o.action) || lotIssue(game, o),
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
    if (restored) markPlayed(level)
    if (restored && run.gathering && game.celebrated) ending()
    if (checkpoint.recovered) save()
    else if (restored) mirror?.queue(JSON.stringify(run))
    if (!restored) opening()
    else {
      const status = checkpoint.recovered ? 'Recovered last good save' : 'Settlement restored'
      say(islandWaiting() && !lotFrozen(game) ? status + ' · Island boat at Basin landing' : status)
    }
  }

  function opening() {
    sheet(
      pageTitle,
      (level === 6 ? riverPrint('falls') : frontispiece(level)) + (rapids
        ? '<p>There’s room for <b>one wheel</b> at the falls. Saw logs or grind grain?</p>' +
          '<p>Build your mill, bridge the gorge and house 10 neighbors. Send ' + upriverVillage + ' <b>a raft of supplies or canoes of food.</b></p>' +
          (islandWaiting() ? '<p><b>From Pointe</b> · Tap the boat at Basin landing to trade food or planks.</p>' : '')
        : headland
        ? '<p>A storm struck Île aux Pommiers. <b>Send two boats of aid.</b> House 6 neighbors for the first boat and 10 for the second.</p>' +
          '<p>Four salvaged planks can build a house or a wharf at <b>West cove</b>. You have half the stone for a repair shipment.</p>'
        : '<p><b>Seven open lots.</b> Clear woods for a bakery or quarry stone for a wharf.</p>' +
          '<p>House 10 neighbors and choose two pillars from baking, trade and a warm winter.</p>' +
          '<p>Host the charter at the parish hall with 10 food and 4 logs.</p>') +
        (savedOk ? '' : '<p class="fine">Local storage unavailable. Keep this tab open.</p>'),
      [
        button(rapids ? 'Settle the falls' : headland ? 'Claim the headland' : 'Claim the coast', 'Start in Spring · 4 neighbors', () => {
          unlock()
          modal.close()
          paused = false
          save()
          if (savedOk) markPlayed(level)
          render()
        }),
        mapButton(),
      ]
    )
    el('sheet').querySelector('small')!.textContent = openingLabel(level)
  }

  let lastSave = 0
  let lastCue = 0
  let nextVoice = 0
  watchFrameActivity(view.canvas.parentElement!, modal, reducedMotion, () => {
    frameDirty = true
    lastInputAt = performance.now()
  })
  view.engine.runRenderLoop(() => {
    const now = performance.now()
    const dt = Math.min(0.25, (now - last) / 1000)
    last = now
    const audible = audioRig.audible
    if (document.hidden) {
      audioRig.music?.update(false, false, true)
      return
    }
    // At 6× a season sheet can open just as a load lands. Give players
    // the rest of the read time after dismissal, even if they stay paused.
    if (delivery && !modal.open) {
      deliverySeconds -= dt
      if (deliverySeconds <= 0) {
        delivery = ''
        updateFallsCaption()
      }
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
        if (audioRig.enabled && !paused && !modal.open && game.jobs.length && now - lastCue > 1150) {
          const working = game.jobs.filter(j => j.age >= j.walk && j.age < j.walk + j.work)
          if (working.length) {
            const j = working.find(w => w.at === selected) || working[nextVoice % working.length]
            const millstone = j.what === 'Grinding' && !lotFrozen(game)
            audioRig.sounds?.cue(millstone ? 'millstone' : j.cue, sites[j.at].x / 15)
            nextVoice++
            lastCue = now
          }
        }
      }
    }
    const listening = !modal.open && (!paused || view.gathering)
    if (rapids && view.gathering && view.departing && audioRig.enabled && listening) {
      const elapsed = (now - view.partyStart) / 1000
      const raft = game.convoy?.action === 'sendTimberRaft'
      const stroke = Math.floor(paddleStroke(elapsed, raft))
      if (elapsed < 5.6 && stroke >= 0 && stroke > Math.floor(paddleStroke(elapsed - dt, raft))) {
        audioRig.sounds?.cue('oar', sites[rapidsLandingLot].x / 15)
      }
    }
    audioRig.sounds?.shoreline(audioRig.enabled && listening, lotFrozen(game), rapids)
    audioRig.music?.update(audible && listening, audible && view.gathering, true, lotSeason(game))
    const news = view.gathering || now >= hideAt ? '' : message
    if (el('news').textContent !== news) el('news').textContent = news
    // Once the send-off has settled, the end screen only needs ambient
    // motion. A restored village can stay on this screen indefinitely.
    const procession = view.gathering && !reducedMotion.matches && now - view.partyStart < 6000
    const active = !modal.open && (!paused || procession || view.departing)
    if (!active && !frameDirty && now - lastInputAt >= 450) {
      if (modal.open || reducedMotion.matches || now - lastFrameAt < 125) return
    }
    frameDirty = false
    lastFrameAt = now
    // A different order tray can resize the map before ResizeObserver runs.
    // Check the actual pin in the new projection, never the old ground point.
    const reveal = revealSite >= 0 && revealSite === selected && !view.gathering
    revealSite = -1
    if (reveal) view.resize()
    view.render(game, part)
    if (!view.gathering) {
      const points = sites.map((s, i) => {
        // Keep the waterline below the first row of lots. The point's target
        // stays over the cabin, clear of the tray even on a short phone.
        if (s.terrain === 'shore') return view.project(s, 0.35)
        if (headland && i === hearthLot) return view.project(s, 1.18)
        const quiet = pins[i].classList.contains('quiet')
        return view.project(s, quiet ? 0.5 : s.terrain === 'woods' && !game.plots[i].cleared ? 1.55 : 0.9)
      })
      if (reveal) {
        const { x, y } = points[selected]
        const map = view.canvas.getBoundingClientRect()
        const zoom = el('zoom').getBoundingClientRect()
        const covered = map.left + x >= zoom.left && map.top + y <= zoom.bottom
        if (covered || x < 8 || y < 8 || x > map.width - 8 || y > map.height - 8) {
          view.camera.target.set(sites[selected].x * 0.85, 0, sites[selected].z * 0.85)
          frameDirty = true
        }
      }
      positionPins(pins, points)
    }
  })
}

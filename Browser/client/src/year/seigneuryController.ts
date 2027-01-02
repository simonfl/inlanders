// Mobile-first controller for Track C — La Seigneurie.
// Built on shared shell.ts + SeigneuryView with dual-entry household placement
// preview strip, wish links + check badges, and live winter ice-road readouts.

import './seigneury.css'
import { openSeigneurySave, stateChecksum as checksum, type VillageRecord } from './villageSave.ts'
import { decorateCoast, engraving, pulseStore, workProgress } from './coastHud.ts'
import { markPlayed, riverMapButton } from './levels.ts'
import { installOnward, openingLabel } from './journey.ts'
import { positionPins } from './mapPins.ts'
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
import {
  crossingSite,
  eastCoveSite,
  eastWoodsSite,
  bridgePlanks,
  bridgeStone,
  seigFreezeDay,
  familiesMeta,
  familyOrder,
  farStoneSite,
  farWoodsSite,
  freshSeigneury,
  hearthSite,
  inviteActionFor,
  moveActionFor,
  seigApply,
  seigAvailable,
  seigBookedCount,
  seigBusy,
  seigCanCrossIce,
  seigOpening,
  seigClearImpact,
  seigCrossingBuilt,
  seigCrossingOrdered,
  seigDay,
  seigFrozen,
  seigGoodsText,
  seigHasBonus,
  seigHeavyIceEnd,
  seigIsCottageSheltered,
  seigIssue,
  seigLogYield,
  seigLotBuildable,
  seigLotTradeoff,
  seigNeeds,
  seigOptions,
  seigPendingInvites,
  seigPlans,
  seigPopulation,
  seigPrice,
  seigQty,
  seigRepeatOffer,
  seigSeason,
  seigSeasons,
  seigSites,
  seigSledInfo,
  seigTick,
  seigTitle,
  seigWinterForecast,
  seigWishSource,
  seigWorkerNames,
  seigYear,
  seigYearLength,
  westPineSite,
  type FamilyId,
  type SeigAction,
  type SeigBuilding,
  type SeigGame,
  type SeigOrder,
  type SeigResource,
  type SeigTrace,
} from './seigneury.ts'
import { SeigneuryView } from './seigneuryView.ts'

type SeigRecord = VillageRecord<SeigTrace>


export function startSeigneury(root: Element) {
  const el = (id: string) => document.getElementById(id)!
  const modal = document.querySelector('dialog')!
  root.classList.add('lots', 'seigneury')
  decorateCoast(root)
  document.title = seigTitle + ' · Les Habitants'
  el('supper').setAttribute('aria-label', 'First Thaw')
  document
    .querySelector('canvas')!
    .setAttribute('aria-label', 'La Seigneurie on the St. Lawrence. Drag to explore and pinch to zoom.')

  // Insert compact single-line preview strip right above #orders!
  const previewStrip = document.createElement('div')
  previewStrip.id = 'wish-preview'
  previewStrip.hidden = true
  el('orders').before(previewStrip)

  const storeKeys: SeigResource[] = ['food', 'logs', 'grain', 'planks', 'stone']
  const storeCells = storeKeys.map(key => {
    const cell = document.createElement('span')
    cell.innerHTML = '<span class="stock-label">' + engraving(key) + key + '</span><b></b>'
    el('stores').append(cell)
    return { key, cell, amount: cell.querySelector('b')!, previous: Infinity }
  })

  const view = new SeigneuryView(document.querySelector('canvas')!)
  let game = freshSeigneury()
  const newRun = (): SeigRecord => ({
    id: crypto.randomUUID(),
    revision: 0,
    trace: { version: 1, base: freshSeigneury(), orders: [] },
    time: 0,
    events: [],
    marks: [],
    sum: '',
  })
  let run = newRun()
  let restored = false
  let resetting = false

  const checkpoint = openSeigneurySave()
  if (checkpoint.value) {
    run = checkpoint.value.saved
    game = checkpoint.value.candidate
    restored = true
  }

  let savedOk = !checkpoint.unavailable
  let stale = false
  let flushed = false
  const mirror = location.search.includes('test') ? undefined : reviewMirror(run.id, updateMenuStatus)
  const audioRig = createAudioRig()
  const unlock = () => audioRig.unlock()
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

  function checkTab() {
    if (stale || resetting || !checkpoint.changed()) return
    stale = true
    paused = true
    mirror?.stop()
    audioRig.suspend()
    sheet('Seigneury changed in another tab', '<p>This tab has paused to protect the newer save.</p>', [
      button('Load latest village', '', () => location.reload()),
    ])
    modal.oncancel = e => e.preventDefault()
  }
  window.addEventListener('storage', e => {
    if (checkpoint.watches(e.key)) checkTab()
  })

  function save(leaving = false) {
    if (resetting || stale) return
    run.gathering = view.gathering
    run.revision++
    run.time = game.time
    run.sum = checksum(game)
    if (run.events.length > 80) run.events = run.events.slice(-80)
    if (run.trace.orders.length > 190 || game.time - run.trace.base.time >= 1600) {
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
  const bridgeCost = seigGoodsText(seigPlans.crossing.cost)
  const iceWindow = fmt(seigHeavyIceEnd - seigFreezeDay)
  let previewFamily: { id: FamilyId; mode: 'invite' | 'move'; at: number } | null = null
  let confirmClear = false
  let confirmRemove = false
  let offline = false
  let frameDirty = true
  let lastInputAt = performance.now()
  let lastFrameAt = 0
  let part = 0
  let last = performance.now()
  let message = ''
  let hideAt = 0

  function record(label: string) {
    const { x, z } = view.camera.target
    run.events.push({ time: game.time, view: label, zoom: view.zoom, x, z })
    if (run.events.length > 120) run.events.shift()
  }

  function say(s: string) {
    message = s
    hideAt = performance.now() + 3600
  }

  installTapGuard(root, 'footer button,[data-action=pause],[data-action=remove],[data-action=cancel],[data-confirm-plan],#sheet [data-reset]')

  function sheet(title: string, text: string, buttons: HTMLButtonElement[]) {
    record('sheet ' + title)
    modal.dataset.sheet = title
    modal.toggleAttribute('data-opening', title === seigTitle)
    modal.scrollTop = 0
    el('sheet').innerHTML =
      '<small>LES HABITANTS   /   ' + seigSeasons[seigSeason(game)].toUpperCase() + '</small><h1>' + title + '</h1>' + text
    el('sheet').append(...buttons)
    if (!modal.open) modal.showModal()
  }

  const back = () => button('Back to the bend', '', () => modal.close())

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
    const earlier = button('Earlier villages', 'Leave for older prototypes', () => leaveVillage('/?scenario=camp-home'), !navigator.onLine)
    earlier.dataset.earlier = ''
    sheet(
      'Your village',
      '<p>' +
        seigPopulation(game) +
        ' neighbors · ' +
        game.families.length +
        '/2 craft families · ' +
        seigQty(game.winters, 'winters') +
        '</p>',
      [
        back(),
        button(game.winters ? 'Join the banks' : 'First Thaw goal', seigCrossingBuilt(game) ? 'Crossing built' : game.families.length + '/2 families', goalSheet),
        button('Neighbors', seigAvailable(game) + ' free', neighbors),
        button('Find a place', 'All ' + seigSites.length + ' sites', directory),
        riverMapButton(button, leaveVillage, savedOk),
        ...audioRig.controls(),
      ]
    )
    const more = document.createElement('details')
    more.innerHTML =
      '<summary>Save info &amp; restart</summary><p>Build ' + document.documentElement.dataset.build + '</p>'
    const reset = button(game.celebrated ? 'New seigneury' : 'Start over', '', () => confirmReset(false))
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
    const start = button('Begin a fresh seigneury', '', () => {
      checkTab()
      if (stale) return
      const result = checkpoint.write(null)
      if (result === 'stale') {
        checkTab()
        return
      }
      resetting = true
      mirror?.stop()
      location.reload()
    })
    start.dataset.reset = 'confirm'
    sheet(game.celebrated ? 'Begin a new seigneury?' : 'Start over?', '<p>Replace this La Seigneurie save on this device. Your other villages stay untouched.</p>', [
      cancel,
      start,
    ])
  }

  function taskName(job: SeigGame['jobs'][number]) {
    if (job.sled && seigCrossingBuilt(game)) return job.gain.stone ? 'Carrying stone across' : 'Carrying cedar across'
    return job.what
  }

  function workerButtons() {
    const names = seigWorkerNames(game)
    return names.map((name, i) => {
      const j = game.jobs.find(job => job.id === i)
      const at = j?.at ?? hearthSite
      const detail = j
        ? taskName(j) + ' · ' + (j.walk * 2 + j.work - j.age) + 's'
        : 'Free · ' + seigSites[hearthSite].name
      const b = button(name, detail, () => {
        if (modal.open) modal.close()
        select(at)
      })
      b.dataset.worker = String(i)
      if (j) b.style.setProperty('--done', workProgress(j))
      return b
    })
  }

  function neighbors() {
    sheet(
      'Neighbors',
      '<p>' + seigPopulation(game) + ' settlers · ' + seigAvailable(game) + ' free · Select anyone to inspect their site.</p>',
      [back(), ...workerButtons()]
    )
  }

  function directory() {
    sheet('Around the bend', '', [
      back(),
      ...seigSites.map((s, i) =>
        button(s.name, caption(i), () => {
          modal.close()
          select(i)
        })
      ),
    ])
  }

  function stonePlan() {
    if (seigCrossingBuilt(game) || seigCrossingOrdered(game)) return ''
    const sled = seigSledInfo(game, farStoneSite)
    const inbound = game.jobs.find(j => j.sled)?.gain.stone ?? 0
    const trips = Math.ceil((bridgeStone - game.stock.stone - inbound) / sled.stoneGain)
    if (trips <= 0) return inbound ? 'Last stone load on its way' : 'Stone ready'
    const budget = seigFrozen(game) ? sled.untilIceEnd : seigHeavyIceEnd - seigFreezeDay
    // Repeat begins on the following tick, or immediately upon return.
    const slack = budget - trips * sled.duration - (sled.returnIn || 1)
    const need = seigQty(trips, 'stone trips')
    if (slack === -1 && !sled.returnIn) return need + ' · pull manually now'
    if (slack < 0) return need + ' needed · finish next winter'
    if (game.autoSled === 'stone') return need + ' · repeat on'
    if (sled.returnIn) return need + ' after this load · queue repeat'
    return need + ' · start repeat ' + (seigFrozen(game) ? 'within ' + fmt(slack) : 'by ' + fmt(slack) + ' after freeze')
  }

  function openingHint(opening = seigOpening(game)) {
    if (!opening) return null
    if (opening.ready) return 'Open the Crossing · ' + opening.cost
    const item = opening.logs ? 'logs' : 'food'
    const delivery = game.jobs.find(j => opening.logs ? (j.gain.logs ?? 0) >= opening.logs : j.gain.food)
    const next = delivery
      ? ' · ' + seigQty(delivery.gain[item]!, item) + ' in ' + (delivery.walk * 2 + delivery.work - delivery.age) + 's'
      : opening.logs ? ' · Haul cedar across the bridge' : ''
    return 'To celebrate, bring in ' + opening.missing + next
  }

  function goalSheet() {
    if (game.celebrated) return revisit()
    const pending = seigPendingInvites(game)
    const famParts = [
      ...game.families.map(id => familiesMeta[id].icon + ' ' + familiesMeta[id].title + (seigHasBonus(game, id) ? ' (✓ wish met)' : ' (baseline)')),
      ...pending.map(id => familiesMeta[id].icon + ' ' + familiesMeta[id].title + ' (building…)'),
    ]
    const familiesLine = famParts.length ? famParts.join(' · ') : 'None chosen yet'
    const crossingJob = seigBusy(game, crossingSite)
    const crossingLine = seigCrossingBuilt(game)
      ? '✓ Stone Crossing raised across the bend'
      : crossingJob?.plan === 'crossing'
        ? '○ Building Stone Crossing · ' + (crossingJob.walk * 2 + crossingJob.work - crossingJob.age) + 's left'
        : '○ Raise the Stone Crossing at Crossing Footings (' + bridgeCost + ')'
    const opening = seigOpening(game)
    const thawLine = opening?.ready ? '✓ Food and firewood ready' : opening
      ? '○ ' + openingHint(opening)
      : game.winters ? '✓ Reached thaw' : '○ Reach First Thaw warm and fed'
    const lines = [
      (game.families.length === 2 ? '✓ ' : '○ ') + 'Craft households · ' + game.families.length + '/2 settled' +
        (pending.length ? ' · ' + pending.length + ' moving in' : ''),
      '  ' + familiesLine,
      crossingLine,
      stonePlan(),
      thawLine,
    ].filter(Boolean)
    const btns = [
      back(),
      button('Winter plan', 'Check cold nights & sleds', report),
      opening?.ready ? actionBtn(crossingSite, 'openCrossing', true) : button(
        opening?.logs ? 'Far Cedar Stand' : 'Crossing Footings',
        opening?.logs ? 'Across the bridge' : opening ? opening.missing + ' short' : seigCrossingBuilt(game) ? 'Complete' : bridgeCost,
        () => {
          modal.close()
          select(opening?.logs ? farWoodsSite : crossingSite)
        }
      ),
    ]
    sheet(
      game.winters ? 'Join the banks' : 'First Thaw Charter',
      '<p class="lot-list">' +
        lines.join('<br>') +
        '</p><p class="fine">' + (seigCrossingBuilt(game)
          ? 'The Stone Crossing keeps both banks connected year-round.'
          : 'Thick ice lasts ' + iceWindow + '. The founders can make 3 trips, or waterfront Voyageurs can make 5. The bridge stays open year-round.') + '</p>',
      btns
    )
  }

  function restUntilThaw() {
    const f = seigWinterForecast(game)
    if (stale || !f.canSleep) return
    modal.close()
    hideAt = 0
    selected = view.selected = -1
    clearPreview()
    record('sleep until thaw')
    progress(seigYearLength - seigDay(game), false)
  }

  function report() {
    const n = seigNeeds(game)
    const f = seigWinterForecast(game)
    const sledStone = seigSledInfo(game, farStoneSite)
    const sleep = f.canSleep
      ? [
          button(
            f.skipsIceWindow ? 'Skip ice window (' + game.stock.stone + '/' + bridgeStone + ' stone)' : 'Sleep until thaw',
            f.skipsIceWindow
              ? 'Warning · skips winter stone hauling!'
              : seigQty(f.nights, 'safe nights') + ' · all sleds home',
            restUntilThaw
          ),
        ]
      : []
    const debt = [game.hunger && game.hunger + ' food', game.cold && seigQty(game.cold, 'logs')].filter(Boolean).join(' + ')
    const shortLine = f.firstShort
      ? '<b>Short ' + f.firstShort.what + ' on Night ' + f.firstShort.night + ' (in ' + fmt(f.firstShort.inSeconds) + ')</b> · ' + seigQty(f.hardNights, 'hard nights') + ' projected.'
      : 'Every hearth stays warm and fed through thaw.'
    const crossing = seigCrossingBuilt(game)
    const clock = seigFrozen(game) ? 'Next cold night in ' : 'River freezes in '
    const route = sledStone.maxRunsLeft === null
      ? 'Open all year'
      : !seigFrozen(game)
        ? 'Thick ice lasts ' + iceWindow
        : sledStone.returnIn
          ? 'Sled back in ' + fmt(sledStone.returnIn) + ' · ' + seigQty(sledStone.maxRunsLeft - 1, 'trips') + ' left'
          : sledStone.maxRunsLeft
            ? 'Thick ice ' + fmt(sledStone.untilIceEnd) + ' · ' + seigQty(sledStone.maxRunsLeft, 'trips') + ' left'
            : 'No more ice trips · thaw in ' + fmt(sledStone.untilThaw)
    sheet(
      'Winter plan',
      '<p><b>Food ' +
        game.stock.food +
        ' / ' +
        n.winterFood +
        ' · Logs ' +
        game.stock.logs +
        ' / ' +
        n.winterLogs +
        '</b><br>' +
        seigQty(n.nights, 'nights') +
        ' · ' +
        seigPopulation(game) +
        ' food and ' +
        seigQty(n.fuel, 'logs') +
        ' each' +
        (debt ? '<br>Owed now · ' + debt : '') +
        '</p><p><b>' + (crossing ? 'Stone Crossing open' : 'Lone ice sled') + ' · ' +
        sledStone.duration +
        's round-trip</b> (+' +
        sledStone.stoneGain +
        ' stone or +' +
        sledStone.logsGain +
        ' cedar logs)' +
        '<br>' + clock + fmt(n.until) + ' · ' + route +
        (crossing || seigCrossingOrdered(game) ? '' : '<br>' + stonePlan()) +
        '</p><p><b>At thaw · ' +
        f.stock.food +
        ' food · ' +
        seigQty(f.stock.logs, 'logs') +
        ' · ' +
        f.stock.stone +
        ' stone</b><br>' +
        shortLine +
        '</p>',
      [...sleep, back(), button(game.winters ? 'Join the banks' : 'First Thaw goal', '', goalSheet)]
    )
  }

  function milestone() {
    paused = true
    const d = seigDay(game)
    if (d === 0 && game.celebrated === game.time) {
      ending(true)
      return
    }
    const n = seigNeeds(game)
    const title =
      d === 0
        ? game.winters === 1 && !game.lastHard
          ? 'First Thaw · Four warm nights'
          : 'The river thaws'
        : d === 240
          ? 'The St. Lawrence freezes'
          : d === 160
            ? 'Autumn along the bend'
            : 'Summer shoals arrive'
    const detail =
      d === 240
        ? (seigCrossingBuilt(game) ? 'The Stone Crossing stays open all winter. ' :
          'Thick ice lasts ' + iceWindow + '. ' + stonePlan() + '.<br>') +
          'Four cold nights need ' +
          n.winterFood +
          ' food and ' +
          seigQty(n.winterLogs, 'logs') +
          '.'
        : d === 0
          ? (game.lastHard ? seigQty(game.lastHard, 'hard nights') + ' behind you. ' : 'Everyone ate and slept warm all four nights. ') +
            (openingHint() ?? (seigCrossingBuilt(game)
                ? 'Your Stone Crossing holds strong across the thaw.'
                : 'Build the Stone Crossing (' + bridgeCost + ') to unite both banks.'))
          : d === 160
            ? 'Freeze in ' + fmt(seigFreezeDay - d) + '. ' +
              (seigCrossingBuilt(game) ? 'Stock food and firewood.' : 'Prepare ' + bridgePlanks + ' planks. ' + stonePlan() + '.')
            : 'River fish have returned (20 in the cove).' + (seigBookedCount(game) < 2 ? ' Choose your households before winter freeze.' : '')
    sheet(title, '<p>' + detail + '</p>', [
      ...(d === seigFreezeDay && !seigCrossingBuilt(game) && game.stock.stone < bridgeStone
        ? [button('Plan stone trips', 'Far Slate Bluff · stay paused', () => {
            modal.close()
            select(farStoneSite)
          })]
        : []),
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
    record('revisit thaw')
    save()
  }

  function ending(animate = false) {
    installOnward('seigneury', leaveVillage, record)
    view.partyStart = animate ? performance.now() : -5000
    paused = true
    view.gathering = true
    root.classList.add('gathering')
    view.canvas.parentElement!.inert = true
    view.celebrate()
    const a = game.arrival!
    const famNames = a.families.map(id => familiesMeta[id].title).join(' & ')
    el('supper').querySelector('h1')!.textContent = a.warmWinter ? 'Both banks joined at thaw' : 'Crossing open across the bend'
    el('supper').querySelector('p')!.textContent =
      famNames +
      ' · ' +
      seigQty(a.sledTrips, 'trips') +
      ' (' +
      seigQty(a.stoneTrips, 'stone loads') +
      ', ' +
      seigQty(a.woodTrips, 'cedar loads') +
      ')'
    el('supperYear').textContent = (a.warmWinter ? (a.year === 2 ? 'Warm First Thaw' : 'Warm thaw') : 'Recovered & Joined') + ' · Year ' + a.year
    el('supper').querySelector('h1')!.focus({ preventScroll: true })
    render()
  }

  function story() {
    const a = game.arrival!
    const famList = a.families
      .map(id => {
        const m = familiesMeta[id]
        const bonus = a.bonuses.includes(id)
        return m.icon + ' <b>' + m.names.join(' & ') + ' (' + m.title + ')</b> · ' + (bonus ? 'Site wish met' : 'Baseline craft')
      })
      .join('<br>')
    const others = familyOrder
      .filter(id => !a.families.includes(id))
      .map(id => familiesMeta[id].title)
      .join(' or ')
    sheet(
      a.warmWinter ? 'Both banks joined at thaw' : 'Crossing open across the bend',
      '<p>' +
        famList +
        '</p><p>Far bank · <b>' +
        seigQty(a.stoneTrips, 'stone loads') +
        '</b> and <b>' +
        seigQty(a.woodTrips, 'cedar loads') +
        '</b>' +
        (a.moves ? ' · ' + seigQty(a.moves, 'cottage moves') : '') +
        '<br>' +
        (a.warmWinter
          ? 'All four winter nights warm and fed.'
          : seigQty(a.hardNights, 'hard winter nights') + ', recovered cleanly to open the crossing.') +
        '</p><p class="fine">Try settling ' +
        others +
        ' next time on the same river bend.</p>',
      [
        button('Back to the crossing', '', () => modal.close()),
        riverMapButton(button, leaveVillage, savedOk),
        button('Begin a new seigneury', 'Try another pair of families', () => confirmReset(true)),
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

  function clearPreview() {
    previewFamily = null
    confirmClear = false
    confirmRemove = false
    view.previewSite = -1
    view.previewLinkTo = -1
  }

  function compareHouseholds(lot = -1) {
    const pending = seigPendingInvites(game)
    const available = familyOrder.filter(id => !game.families.includes(id) && !pending.includes(id))
    const here = (id: FamilyId) => lot >= 0 && seigWishSource(game, id, lot) >= 0
    const cards = available.slice().sort((a, b) => Number(here(b)) - Number(here(a))).map(id => {
      const m = familiesMeta[id]
      const matches = seigSites.filter(site => seigLotBuildable(game, site.id) &&
        !seigBusy(game, site.id) && seigWishSource(game, id, site.id) >= 0)
      const card = button('', '', () => {
        modal.close()
        startFamilyPreview(id, 'invite', lot)
      })
      card.dataset.pickFamily = id
      const lots = here(id) ? '✓ Here' : matches.length ? matches.map(s => s.name).join(', ') : 'No matching lot open'
      card.innerHTML = '<strong>' + m.icon + ' ' + m.title + '</strong><span>' + m.baselineText +
        '</span><span class="family-perk"><b>' + lots + '</b> · ' + m.bonusText + '</span>'
      return card
    })
    if (!available.length) return
    const price = seigGoodsText(seigPrice(game, inviteActionFor(available[0])))
    const nextNote = seigBookedCount(game) === 0 ? ' (2nd: 6 logs + 6 food)' : ''
    sheet(lot >= 0 ? seigSites[lot].name : 'Choose a household',
      '<p>Tap to preview · ' + price + ' to settle' + nextNote + '</p>', [...cards, back()])
  }

  function bestLotFor(id: FamilyId, preferred = -1): number {
    if (preferred >= 0 && seigLotBuildable(game, preferred)) return preferred
    const open = seigSites.map((_, idx) => idx).filter(idx => seigLotBuildable(game, idx) && !seigBusy(game, idx))
    const match = open.find(idx => seigWishSource(game, id, idx) >= 0)
    return match ?? open[0] ?? -1
  }

  function startFamilyPreview(id: FamilyId, mode: 'invite' | 'move', preferredLot = -1) {
    const lot = bestLotFor(id, preferredLot)
    if (lot < 0) {
      say('No open lot available · clear woods or dismantle a building first')
      clearPreview()
      render()
      return
    }
    confirmClear = false
    confirmRemove = false
    previewFamily = { id, mode, at: lot }
    selected = lot
    view.selected = lot
    if (audioRig.enabled) {
      unlock()
      audioRig.sounds?.cue('select')
    }
    render()
  }

  function select(i: number) {
    leaveParty()
    // If already previewing a household placement/move, tapping another buildable lot updates the preview immediately!
    if (previewFamily && i >= 0 && seigLotBuildable(game, i)) {
      previewFamily = { ...previewFamily, at: i }
      selected = i
      view.selected = i
      if (audioRig.enabled) {
        unlock()
        audioRig.sounds?.cue('select')
      }
      render()
      return
    }
    clearPreview()
    selected = i
    view.selected = i
    if (i >= 0 && audioRig.enabled) {
      unlock()
      audioRig.sounds?.cue('select')
    }
    record('site ' + i)
    render()
  }

  function preview(o: SeigOrder, repeat = seigRepeatOffer(game, o.action)) {
    return seigIssue(game, o) || (repeat?.blocked ? repeat.text : null)
  }

  function execute(o: SeigOrder) {
    if (stale || modal.open) return false
    leaveParty()
    const why = preview(o)
    if (why || !seigApply(game, o)) {
      say(why || 'Unavailable')
      render()
      return false
    }
    run.trace.orders.push({ ...o, time: game.time })
    if (audioRig.enabled) {
      unlock()
      audioRig.sounds?.cue(
        o.action === 'openCrossing' ? 'bell' : o.action === 'sledStone' || o.action === 'sledLogs' ? 'sled' : 'place'
      )
    }
    say(game.log[0] || seigSites[o.at].name)
    clearPreview()
    selected = -1
    view.selected = -1
    if (o.action === 'openCrossing' && game.celebrated) {
      hideAt = 0
      ending(true)
    }
    save()
    render()
    return true
  }

  function caption(i: number) {
    const s = seigSites[i]
    const p = game.plots[i]
    const j = seigBusy(game, i)
    if (j) return taskName(j) + ' · ' + (j.walk * 2 + j.work - j.age) + 's left'
    if (i === hearthSite) return seigPopulation(game) + ' settlers · ' + seigNeeds(game).fuel + ' logs/winter night'
    if (i === crossingSite) {
      if (p.building === 'crossing') {
        return openingHint() ?? 'Permanent stone crossing open'
      }
      return bridgeCost + ' · joins both banks'
    }
    if (i === farStoneSite || i === farWoodsSite) {
      const info = seigSledInfo(game, i)
      const yieldStr = i === farStoneSite ? '+' + info.stoneGain + ' stone' : '+' + info.logsGain + ' logs'
      if (!seigCanCrossIce(game)) return yieldStr + ' · opens when river freezes in ' + fmt(info.untilNight)
      if (info.returnIn) return 'Sled back in ' + fmt(info.returnIn)
      if (!info.fitsBeforeThaw) return 'No more ice trips · wait for crossing or next winter'
      return (
        yieldStr +
        ' · ' +
        info.duration +
        's · ' +
        (seigCrossingBuilt(game) ? 'via crossing' : fmt(info.untilIceEnd) + ' thick ice left')
      )
    }
    if (s.terrain === 'stream') return 'Fast water · boosts Millers on Mill Flat'
    if (p.family) {
      const m = familiesMeta[p.family]
      const bonus = seigHasBonus(game, p.family)
      const shelter = seigIsCottageSheltered(game, i) ? ' · sheltered (1 log)' : ' · exposed (2 logs)'
      const modeNote = p.family === 'millers' ? ' · ' + (p.mode === 'flour' ? 'Flour mode' : 'Planks mode') : ''
      const sledNote =
        p.family === 'voyageurs' && bonus
          ? ' · Auto-sled: ' + (game.autoSled ? game.autoSled : 'off')
          : ''
      return m.names.join(' & ') + ' · ' + (bonus ? '✓ ' + m.wishLabel : 'Baseline') + modeNote + sledNote + shelter
    }
    if (p.building) {
      if (p.building === 'field') return p.ripe && !seigFrozen(game) ? 'Wheat · ' + Math.max(0, p.ripe - game.time) + 's' : 'Replants in spring'
      if (p.building === 'yard') {
        const regrow = p.stock === 0 ? ' · regrows in ' + Math.max(1, p.next - game.time) + 's' : ' · ' + p.stock + ' left'
        return (seigFrozen(game) ? 'Snowbound' : p.rest ? 'Paused' : 'Auto +' + seigLogYield(game, true) + ' logs/run') + regrow
      }
      return (p.rest ? 'Paused · ' : 'Active · ') + seigPlans[p.building].info
    }
    if (s.terrain === 'woods' && !p.cleared) {
      if (p.stock === 0) return 'Regrowing · ' + Math.max(1, p.next - game.time) + 's · still shelters nearby homes'
      return (seigFrozen(game) ? 'Snowbound · ' : p.stock + ' logs (+' + seigLogYield(game, false) + '/cut) · ') + 'Shelters nearby homes'
    }
    const tags: string[] = []
    if (s.waterfront) tags.push('Waterfront')
    if (s.fertile) tags.push('Rich loam (12 grain)')
    if (seigWishSource(game, 'carpenters', i) >= 0) tags.push('Beside woods')
    if (seigWishSource(game, 'millers', i) >= 0) tags.push('Beside stream')
    return tags.join(' · ') || 'Open lot'
  }

  function renderPreviewStrip() {
    if (previewFamily) {
      const { id, mode, at } = previewFamily
      const meta = familiesMeta[id]
      const source = seigWishSource(game, id, at)
      const matched = source >= 0
      view.previewSite = at
      view.previewLinkTo = source
      previewStrip.hidden = false
      previewStrip.className = matched ? 'wish-match' : 'wish-base'
      const lotName = seigSites[at].name
      const changeText = matched ? meta.previewDelta : 'Baseline · ' + meta.baselineText
      const tradeoff = seigLotTradeoff(game, at)
      previewStrip.innerHTML =
        '<span class="wish-badge">' +
        meta.icon +
        ' ' +
        meta.names.join(' & ') +
        '</span>' +
        '<span class="wish-detail">' +
        (matched ? '✓ ' : '') +
        lotName +
        ' · ' +
        changeText +
        ' · ' +
        tradeoff +
        '</span>'
      return
    }
    if (confirmClear && selected >= 0) {
      const imp = seigClearImpact(game, selected)
      view.previewSite = selected
      view.previewLinkTo = -1
      previewStrip.hidden = false
      previewStrip.className = imp.affected.length ? 'wish-warn' : 'wish-base'
      previewStrip.innerHTML =
        '<span class="wish-badge">⚠ Clear ' +
        seigSites[selected].name +
        '</span><span class="wish-detail">' +
        (imp.affected.length ? imp.affected.join(' · ') : '+5 logs & opens buildable lot (no active bonus lost)') +
        '</span>'
      return
    }
    view.previewSite = -1
    view.previewLinkTo = -1
    previewStrip.hidden = true
  }

  function actionBtn(i: number, a: SeigAction, fromSheet = false) {
    const o: SeigOrder = { at: i, action: a }
    const repeat = seigRepeatOffer(game, a)
    const why = preview(o, repeat)
    const p = game.plots[i]
    let label = ''
    let sub = why || ''

    if (a === 'cut') {
      label = 'Cut wood'
      sub = why || '+' + Math.min(p.stock, seigLogYield(game, false)) + ' logs'
    } else if (a === 'clear') {
      label = confirmClear ? 'Confirm: Clear land' : 'Clear land'
      sub = why || '+5 logs · permanent lot'
    } else if (a === 'fish') {
      label = 'Fish once'
      sub = why || '+' + (game.families.includes('voyageurs') ? 4 : 3) + ' food'
    } else if (a === 'ice') {
      label = 'Ice fish'
      sub = why || '+3 food'
    } else if (a === 'driftwood') {
      label = 'Driftwood'
      sub = why || '+2 logs'
    } else if (a === 'sledStone' || a === 'sledLogs') {
      const info = seigSledInfo(game, i)
      const yieldStr = a === 'sledStone' ? '+' + info.stoneGain + ' stone' : '+' + info.logsGain + ' logs'
      label = seigCrossingBuilt(game)
        ? (a === 'sledStone' ? 'Haul stone' : 'Haul cedar')
        : (a === 'sledStone' ? 'Pull stone sled' : 'Pull cedar sled')
      sub = why || yieldStr + ' · ' + info.duration + 's' +
        (seigFrozen(game) ? (info.beforeNextNight ? ' · before night' : ' · after night') : '')
    } else if (a === 'autoSledStone' || a === 'autoSledLogs' || a === 'autoSledOff') {
      const active =
        (a === 'autoSledStone' && game.autoSled === 'stone') ||
        (a === 'autoSledLogs' && game.autoSled === 'logs') ||
        (a === 'autoSledOff' && game.autoSled === null)
      label = a === 'autoSledStone' ? 'Repeat: Stone' : a === 'autoSledLogs' ? 'Repeat: Cedar' : 'Stop repeat'
      sub = active ? (a === 'autoSledOff' ? 'Already off' : 'Active') : why ||
        repeat?.text || (a === 'autoSledOff' ? 'After this trip' : 'Send again automatically')
    } else if (a === 'openCrossing') {
      label = 'Open the Crossing'
      const cost = seigGoodsText(seigPrice(game, a))
      sub = why ? 'Cost ' + cost : cost + ' · celebrate'
    } else if (a === 'modePlanks' || a === 'modeFlour') {
      label = a === 'modeFlour' ? 'Switch to Flour' : 'Switch to Planks'
      sub = a === 'modeFlour' ? 'Grind wheat for food' : 'Saw logs for planks'
    } else if (a === 'saw') {
      const gain = p.family === 'millers' ? (seigHasBonus(game, 'millers') ? 6 : 4) : p.family === 'carpenters' ? 5 : 4
      label = 'Saw ' + gain + ' planks'
      sub = why || '2 logs'
    } else if (a === 'bake') {
      const zero = p.family === 'bakers' && seigHasBonus(game, 'bakers')
      label = 'Bake bread'
      sub = why || (zero ? '2 grain → 8 food' : '2 grain + 1 log → 6 food')
    } else if (a === 'grind') {
      label = 'Grind flour'
      sub = why || (seigHasBonus(game, 'millers') ? '2 grain → 8 food' : '2 grain → 6 food')
    } else if (a === 'pause') {
      label = p.rest ? 'Resume' : 'Pause'
      sub = p.rest ? 'Restart auto work' : 'Stop auto work'
    } else if (a === 'remove') {
      label = confirmRemove ? 'Confirm dismantle' : 'Dismantle'
      sub = 'Refund half'
    } else if (a === 'cancel') {
      label = 'Cancel order'
      sub = 'Refund supplies'
    } else if (a in seigPlans) {
      const b = a as SeigBuilding
      label = seigPlans[b].name
      sub = why || seigGoodsText(seigPrice(game, b))
    }

    const b = button(
      label,
      sub,
      () => {
        if (a === 'clear' && !confirmClear) {
          confirmClear = true
          render()
          return
        }
        if (a === 'remove' && !confirmRemove) {
          confirmRemove = true
          render()
          return
        }
        if (fromSheet) modal.close()
        execute(o)
      },
      !!why
    )
    b.dataset.action = a
    if ((a === 'clear' && confirmClear) || (a === 'remove' && confirmRemove) || ((a === 'crossing' || a === 'openCrossing') && !why)) {
      b.className = 'primary'
      b.dataset.confirmPlan = 'true'
    }
    return b
  }

  let key = ''
  function orders() {
    renderPreviewStrip()
    const i = selected
    let actions: HTMLButtonElement[] = []

    if (previewFamily) {
      const { id, mode, at } = previewFamily
      const meta = familiesMeta[id]
      const act = mode === 'invite' ? inviteActionFor(id) : moveActionFor(id)
      const why = seigIssue(game, { at, action: act })
      el('title').textContent = 'Tap any open lot to compare · ✓ marks ' + meta.wishLabel.toLowerCase()
      const confirmBtn = button(
        (mode === 'invite' ? 'Settle ' : 'Move ') + meta.title,
        why || seigSites[at].name + ' · ' + seigGoodsText(seigPrice(game, act)),
        () => execute({ at, action: act }),
        !!why
      )
      confirmBtn.className = 'primary'
      confirmBtn.dataset.action = act
      confirmBtn.dataset.confirmPlan = 'true'
      actions = [
        confirmBtn,
        ...(mode === 'invite'
          ? [
              button('Other family', 'Compare crafts', () => compareHouseholds(at)),
            ]
          : []),
        button('Cancel', '', () => {
          clearPreview()
          render()
        }),
      ]
    } else if (i < 0) {
      const frozen = seigFrozen(game)
      const f = frozen ? seigWinterForecast(game) : undefined
      const sledStone = seigSledInfo(game, farStoneSite)
      const booked = seigBookedCount(game)
      const crossingJob = seigBusy(game, crossingSite)
      const crossing = seigCrossingBuilt(game)
      const opening = seigOpening(game)
      const returning = sledStone.returnIn ? 'Sled back in ' + fmt(sledStone.returnIn) : ''
      const farTrip = (load: string) => {
        if (returning) return returning
        if (!sledStone.fitsBeforeThaw) return 'No more ice trips'
        return '+' + load + ' · ' + sledStone.duration + 's' + (crossing ? ' (crossing)' : '')
      }
      const crossingSub = crossing
        ? opening?.ready
          ? 'Open & celebrate!'
          : opening ? opening.missing + ' short' : 'Built'
        : crossingJob?.plan === 'crossing'
          ? 'Building · ' + (crossingJob.walk * 2 + crossingJob.work - crossingJob.age) + 's'
          : game.stock.stone + '/' + bridgeStone + ' stone'
      el('title').textContent = game.celebrated
        ? 'Both banks joined · Keep tending your persistent seigneury'
        : openingHint(opening) ?? (frozen
            ? crossing
              ? 'Stone Crossing open · ' + sledStone.duration + 's round-trip · Night in ' + fmt(seigNeeds(game).until)
              : sledStone.fitsBeforeThaw || returning
                ? 'Thick ice ' + fmt(sledStone.untilIceEnd) + ' left · Night in ' + fmt(seigNeeds(game).until)
                : 'No more ice trips · Night in ' + fmt(seigNeeds(game).until) + ' · Thaw in ' + fmt(sledStone.untilThaw)
            : crossing
              ? 'Stone Crossing open · Prepare food and logs before freeze'
              : booked < 2
                ? 'Choose ' + (2 - booked) + ' craft ' + (booked === 1 ? 'household' : 'households') + ' before winter freeze'
                : 'Prepare wood, food & ' + bridgePlanks + ' planks before freeze · Thick ice lasts ' + iceWindow)
      actions = [
        booked < 2
          ? button('Households', booked + '/2 chosen', () => compareHouseholds())
          : button('Crossing', crossingSub, () => select(crossingSite)),
        ...(frozen
          ? [
              button('Far stone', farTrip(String(sledStone.stoneGain)), () => select(farStoneSite)),
              button('Far cedar', farTrip(sledStone.logsGain + ' logs'), () => select(farWoodsSite)),
            ]
          : [
              opening?.logs
                ? button('Far cedar', 'Across bridge', () => select(farWoodsSite))
                : button('Woods', 'West Pine', () => select(westPineSite)),
              button('Shore', 'East Cove', () => select(eastCoveSite)),
            ]),
        f?.canSleep
          ? button('To thaw', f.skipsIceWindow ? 'Skips ice!' : seigQty(f.nights, 'safe nights'), report)
          : button('Goal', game.winters ? 'Join banks' : crossing ? 'First Thaw' : 'Charter', goalSheet),
      ]
    } else {
      const p = game.plots[i]
      el('title').textContent = seigSites[i].name + ' · ' + caption(i)
      const siteActions = seigOptions(game, i).map(a => actionBtn(i, a))
      const extra: HTMLButtonElement[] = []
      if (seigLotBuildable(game, i) && seigBookedCount(game) < 2 && !seigBusy(game, i)) {
        const settleBtn = button('Settle family', 'Preview crafts here', () => compareHouseholds(i))
        settleBtn.className = 'primary'
        settleBtn.dataset.settleHere = 'true'
        extra.push(settleBtn)
      }
      if (p.family && !seigBusy(game, i)) {
        const famId = p.family
        const mv = button('Move cottage', '3 logs · keep craft', () => startFamilyPreview(famId, 'move'))
        mv.dataset.moveFamily = famId
        extra.push(mv)
      }
      actions = [
        ...extra,
        ...siteActions,
        button('Back', '', () => {
          if (confirmClear || confirmRemove) {
            confirmClear = false
            confirmRemove = false
            render()
          } else {
            select(-1)
          }
        }),
      ]
    }

    const stamp = [i, previewFamily?.id, previewFamily?.at, confirmClear, confirmRemove, actions.map(a => a.outerHTML)].join()
    if (stamp !== key) {
      el('actions').replaceChildren(...actions)
      key = stamp
    }
  }

  const pins = seigSites.map((s, i) => {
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
    const n = seigNeeds(g)
    const k = seigSeason(g)
    const frozen = seigFrozen(g)
    root.setAttribute('data-time', String(g.time))
    root.setAttribute('data-season', seigSeasons[k])

    const booked = seigBookedCount(g)
    const crossingJob = seigBusy(g, crossingSite)
    const opening = seigOpening(g)
    const crossingTag = seigCrossingBuilt(g)
      ? opening ? (opening.ready ? 'Open Crossing!' : 'Gather ' + opening.missing) : '✓ Crossing'
      : crossingJob?.plan === 'crossing'
        ? 'Building ' + (crossingJob.walk * 2 + crossingJob.work - crossingJob.age) + 's'
        : g.stock.stone + '/' + bridgeStone + ' stone'
    const famTag = g.families.length === 2 ? '2/2 families' : booked + '/2 chosen'
    el('date').textContent = 'Year ' + seigYear(g) + '   ·   ' + seigSeasons[k]
    el('goal').textContent = g.celebrated
      ? 'Both banks joined · Revisit ›'
      : 'Seigneury · ' + famTag + ' · ' + crossingTag + ' ›'
    el('goal').classList.toggle('ready', !!opening?.ready)

    const animate = !paused && !modal.open && !reducedMotion.matches
    for (const entry of storeCells) {
      const v = g.stock[entry.key]
      const target = entry.key === 'food' ? n.winterFood : entry.key === 'logs' ? n.winterLogs : 0
      const html = v + (target ? '<span class="target">/' + target + '</span>' : '')
      if (entry.amount.innerHTML !== html) entry.amount.innerHTML = html
      entry.amount.classList.toggle('low', v < target)
      if (animate && v > entry.previous) pulseStore(entry.cell)
      entry.previous = v
    }

    el('aim').textContent = frozen ? 'Night in ' + fmt(n.until) : 'Freeze in ' + fmt(n.until)
    const debt = [g.hunger && g.hunger + ' food', g.cold && seigQty(g.cold, 'logs')].filter(Boolean).join(' + ')
    el('forecast').classList.toggle('warning', !!debt)
    el('forecast').innerHTML = debt
      ? '<b>Owed now · ' + debt + '</b>'
      : 'Winter &nbsp; · &nbsp; <b class="' +
        (g.stock.food >= n.winterFood ? 'ready' : '') +
        '">Food ' +
        g.stock.food +
        '/' +
        n.winterFood +
        '</b> &nbsp; · &nbsp; <b class="' +
        (g.stock.logs >= n.winterLogs ? 'ready' : '') +
        '">Logs ' +
        g.stock.logs +
        '/' +
        n.winterLogs +
        '</b>'

    el('track').firstElementChild!.setAttribute('style', 'width:' + (seigDay(g) / seigYearLength) * 100 + '%')
    el('play').textContent = paused ? '▶ Play' : 'Ⅱ Pause'
    el('speed').textContent = speed + '×'

    const free = seigAvailable(g)
    const job = (selected >= 0 ? seigBusy(g, selected) : undefined) || g.jobs[0]
    const names = seigWorkerNames(g)
    const summary = seigPopulation(g) + ' hands · ' + free + ' free'
    const detail = job ? names[job.id] + ' · ' + (job.walk * 2 + job.work - job.age) + 's' : ''
    el('hands').firstElementChild!.innerHTML = summary + (detail ? '<small>' + detail + '</small>' : '')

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

    pins.forEach((pin, i) => {
      const s = seigSites[i]
      const p = g.plots[i]
      const j = seigBusy(g, i)
      const isFar = i === farStoneSite || i === farWoodsSite
      const locked = isFar && !seigCanCrossIce(g)
      const previewMatch =
        !!previewFamily && seigLotBuildable(g, i) && seigWishSource(g, previewFamily.id, i) >= 0
      const previewSource =
        !!previewFamily && seigWishSource(g, previewFamily.id, previewFamily.at) === i && i !== previewFamily.at
      const quiet = !previewFamily && (i === hearthSite || s.terrain === 'stream' || (!!p.building && !j)) && selected !== i
      pin.className =
        (previewMatch ? 'wish-ok ' : '') +
        (previewSource ? 'linked ' : '') +
        (s.fertile && !p.building && !p.family && !j ? 'fertile ' : '') +
        (quiet ? 'quiet ' : '') +
        (selected === i ? 'active ' : '') +
        (j ? 'working ' : '') +
        (locked ? 'locked' : '')

      let symbol = '+'
      if (previewMatch) symbol = '✓'
      else if (j) symbol = '•'
      else if (p.family) symbol = familiesMeta[p.family].icon
      else if (p.building) {
        symbol = { yard: '♠', pier: '≈', field: 'W', sawmill: '▤', oven: '♨', crossing: '=' }[p.building]
      } else if (s.terrain === 'hearth') symbol = '⌂'
      else if (s.terrain === 'woods') symbol = p.cleared ? '+' : '♠'
      else if (s.terrain === 'stream') symbol = '〰'
      else if (s.terrain === 'shore') symbol = '≈'
      else if (s.terrain === 'crossing') symbol = '='
      else if (s.terrain === 'farStone') symbol = '◆'
      else if (s.terrain === 'farWoods') symbol = '♠'

      if (pin.textContent !== symbol) pin.textContent = symbol
      if (j) pin.style.setProperty('--done', workProgress(j))
      else pin.style.removeProperty('--done')
      pin.setAttribute('aria-label', s.name + ' · ' + caption(i))
      pin.title = pin.ariaLabel || s.name
    })

    orders()
  }

  let lastFinishCue = 0
  function progress(n: number, stop: boolean) {
    if (modal.open || stale) return
    leaveParty()
    let majorCue = false
    let minorCue = false
    let autoSledAt = -1
    for (let i = 0; i < n; i++) {
      const before = game.log[0]
      const jobsBefore = game.jobs.length
      const tripsBefore = game.sledTrips
      const famBefore = game.families.length
      const crossBefore = seigCrossingBuilt(game)
      seigTick(game)
      // A repeat can leave in the same tick as the last delivery. Only
      // auto-dispatch creates a new age-zero job here. Manual orders cue in execute().
      const started = game.jobs.find(j => j.sled && j.age === 0)
      if (started) autoSledAt = started.at
      if (game.families.length > famBefore || (!crossBefore && seigCrossingBuilt(game))) {
        majorCue = true
      } else if (game.jobs.length < jobsBefore) {
        minorCue = true
      }
      const d = seigDay(game)
      if (d === seigHeavyIceEnd && !seigCrossingBuilt(game)) {
        say('Heavy ice thinned · sled runs closed until crossing or next winter')
        if (stop) break
        continue
      }
      if ([0, 80, 160, 240].includes(d)) {
        save()
        milestone()
        break
      }
      if (game.celebrated === game.time) {
        save()
        ending(true)
        break
      }
      if (before !== game.log[0]) say(game.log[0])
      if (stop && (before !== game.log[0] || jobsBefore !== game.jobs.length || tripsBefore !== game.sledTrips)) break
    }
    if (audioRig.enabled && !document.hidden) {
      const now = performance.now()
      if (majorCue) {
        audioRig.sounds?.cue('bell')
        lastFinishCue = now
      }
      if (autoSledAt >= 0) {
        audioRig.sounds?.cue('sled', seigSites[autoSledAt].x / 15)
        lastFinishCue = now
      } else if (minorCue && now - lastFinishCue > 1800) {
        audioRig.sounds?.cue('step')
        lastFinishCue = now
      }
    }
    render()
  }

  el('hands').onclick = neighbors
  el('menu').onclick = menu
  el('ledger').onclick = report
  el('goal').onclick = goalSheet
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
    openSeigneury()
  })

  function openSeigneury() {
    Object.assign(window, {
      inlandersYear: {
        observe: () => structuredClone(game),
        trace: () => structuredClone(run),
        preview: (o: SeigOrder) => preview(o),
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
    if (restored) markPlayed('seigneury')
    if (restored && run.gathering && game.celebrated) ending()
    if (checkpoint.recovered) save()
    else if (restored) mirror?.queue(JSON.stringify(run))
    if (!restored) {
      sheet(
        seigTitle,
        '<p><b>Choose two craft households</b> to join Jean and Marie. Find sites that suit their work.</p>' +
          '<p>At freeze your one sled has <b>' + iceWindow + ' on thick ice</b>. Haul stone for the <b>Stone Crossing</b> or cedar for heat. Keep everyone warm and fed until thaw.</p>' +
          (savedOk ? '' : '<p class="fine">Local storage unavailable. Keep this tab open.</p>'),
        [
          button('Settle the bend', 'Spring · Jean & Marie', () => {
            unlock()
            modal.close()
            paused = false
            save()
            if (savedOk) markPlayed('seigneury')
            render()
          }),
          riverMapButton(button, leaveVillage, savedOk),
        ]
      )
      el('sheet').querySelector('small')!.textContent = openingLabel('seigneury')
    } else {
      say(checkpoint.recovered ? 'Recovered last good save' : 'Seigneury restored')
    }
  }

  let lastSave = 0
  let lastCue = 0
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
        if (audioRig.enabled && game.jobs.length && now - lastCue > 1150) {
          // Exclude sleds from the generic loop so sleds cue once per dispatch, never repeating every 1150ms.
          const j = game.jobs.find(j => !j.sled && j.age >= j.walk && j.age < j.walk + j.work)
          if (j) {
            audioRig.sounds?.cue(j.cue, seigSites[j.at].x / 15)
            lastCue = now
          }
        }
      }
    }
    const listening = !modal.open && (!paused || view.gathering)
    audioRig.sounds?.shoreline(audioRig.enabled && listening, seigFrozen(game))
    audioRig.music?.update(audible && listening, audible && view.gathering, true, seigSeason(game))
    const news = view.gathering || now >= hideAt ? '' : message
    if (el('news').textContent !== news) el('news').textContent = news
    const settled = view.gathering && now - view.partyStart > 5000
    const active = !modal.open && (!paused || (view.gathering && !settled && !reducedMotion.matches))
    if (!active && !frameDirty && !view.resizePending && now - lastInputAt >= 450) {
      if (modal.open || reducedMotion.matches || now - lastFrameAt < 125) return
    }
    frameDirty = false
    lastFrameAt = now
    view.render(game, part)
    if (!view.gathering) {
      const points = seigSites.map((s, idx) =>
        view.project(s, pins[idx].classList.contains('quiet') ? 0.5 : s.terrain === 'woods' && !game.plots[idx].cleared ? 1.55 : 0.95)
      )
      positionPins(pins, points)
    }
  })
}

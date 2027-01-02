import { isConvoy, isIslandReturn, lotAdvance, lotApply, lotIssue, lotReplay, lotWinterForecast } from './client/src/year/longLots.ts'
import { convoyChoices, convoyOffer, islandVisitJob, loadedConvoy } from './client/src/year/rapids.ts'

// Could the *same* orders still have been placed at the same times without
// the islanders? Preserve earlier cancellations and re-run automatic work.
// This cannot tell us which other plan a player would have chosen.
export function islandReview(trace, end) {
  const index = trace.orders.findLastIndex(o => o.time <= end.time && isIslandReturn(o.action))
  if (!end.islandVisit) {
    if (islandVisitJob(end)) return { status: 'in transit' }
    if (index >= 0 || islandVisitJob(trace.base)) return { status: 'returned without delivery' }
    return null
  }
  const receipt = { status: 'delivered', sent: end.islandVisit }
  if (index < 0) return { ...receipt, detail: 'Order predates the retained checkpoint' }

  const { time } = trace.orders[index]
  const village = lotReplay({ ...trace, orders: trace.orders.slice(0, index) }, time)
  const through = end.celebrated || end.time
  for (const order of trace.orders.slice(index + 1)) {
    if (order.time > through) break
    lotAdvance(village, order.time - village.time)
    if (!lotApply(village, order)) {
      return { ...receipt, time, through, firstBlockedWithoutTrade: { ...order, issue: lotIssue(village, order) } }
    }
    if (isConvoy(order.action)) break
  }
  return { ...receipt, time, through, firstBlockedWithoutTrade: null }
}

// A mark describes the end of its second. The decision needs the state
// before dispatch, including a barge ordered earlier that same second.
export function departureReview({ trace, time, events }) {
  if (trace.base.convoy) return { detail: 'Departure predates the retained orders' }
  const index = trace.orders.findIndex(o => o.time <= time && isConvoy(o.action))
  if (index < 0) return null

  const send = trace.orders[index]
  const orders = trace.orders.slice(0, index)
  const village = lotReplay({ ...trace, orders }, send.time)
  const last = orders.at(-1)
  const outlook = forecast => ({
    hardNights: forecast.hardNights,
    firstShortageInSeconds: forecast.firstShortage ?? null,
    firstDeficit: forecast.firstDeficit ?? null,
  })
  return {
    time: send.time,
    sent: send.action,
    readyNoticeAt: events?.find(e => e.view === 'convoy ready')?.time ?? null,
    lastOrder: last ?? null,
    secondsSinceLastOrder: last ? send.time - last.time : null,
    stock: village.stock,
    withoutShipment: outlook(lotWinterForecast(village)),
    alternatives: convoyChoices.map(action => {
      const { issue } = convoyOffer(village, action)
      if (issue) return { action, issue }
      const { stock, after } = loadedConvoy(village, action)
      return { action, remaining: stock, forecast: outlook(after) }
    }),
  }
}

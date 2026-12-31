import { isConvoy, lotReplay, lotWinterForecast } from './client/src/year/longLots.ts'
import { convoyChoices, convoyOffer, loadedConvoy } from './client/src/year/rapids.ts'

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

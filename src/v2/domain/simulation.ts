import { D, type GameState, type Plant } from './model'
import { cycleSeconds, ripen, workGarden } from './garden'
import { helperInterval, refreshOrders } from './orders'
import { productionCycle, serviceProduction } from './nursery'

// Use absolute deadlines at microsecond precision, avoiding the drift of
// repeated normalized additions across coarse and fine frame partitions.
const stamp = (time: number) => Math.round(time * 1e6) / 1e6
type Growth = { plant: Plant, bed?: number, cycle: number, due: number }

function growth(s: GameState, nursery: boolean) {
  const events: Growth[] = []
  function add(plant: Plant, cycle: number, bed?: number) {
    events.push({plant, cycle, bed, due: stamp(s.time + (1 - plant.progress) * cycle)})
  }
  for (const [i, b] of s.beds.entries()) {
    if (b.plant?.readyAt === null) add(b.plant, cycleSeconds(s, i), i)
  }
  if (nursery) for (const {plant} of s.slots) {
    if (plant?.readyAt === null) add(plant, productionCycle(s, plant))
  }
  return events
}

export function advance(s: GameState, seconds: number, offline = false) {
  if (!Number.isFinite(seconds) || seconds <= 0) return
  const end = stamp(s.time + seconds)
  const nurseryEnd = offline ? Math.min(end, stamp(s.time + D.nursery.offlineHours[s.nursery] * 3600)) : end
  if (s.time < nurseryEnd) serviceProduction(s)
  while (s.time < end) {
    const nursery = s.time < nurseryEnd
    let next = nursery ? nurseryEnd : end
    const events = growth(s, nursery)
    for (const { due } of events) next = Math.min(due, next)
    if (!offline) {
      let activeDeadline = s.helper ? s.helperAt : Infinity
      for (const o of s.orders) if (!o.lines.length) activeDeadline = Math.min(activeDeadline, o.refreshAt)
      next = Math.min(next, Math.max(s.time, stamp(s.time + activeDeadline - s.active)))
      s.active = stamp(s.active + (next - s.time))
    }
    s.time = next
    for (const {plant, due, cycle} of events) {
      plant.progress = Math.max(0, 1 - (due - next) / cycle)
      // Simultaneous neighbours become adult together, independent of plant ID.
      if (due <= next) plant.mature = true
    }
    for (const e of events) if (e.due <= next) ripen(s, e.plant, e.bed)
    if (nursery) serviceProduction(s)
    if (!offline) {
      if (s.helper && s.helperAt <= s.active + 1e-6) {
        workGarden(s)
        s.helperAt = stamp(s.active + helperInterval(s))
        if (nursery) serviceProduction(s)
      }
      refreshOrders(s)
    }
  }
}

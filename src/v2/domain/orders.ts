import { D, P, allPlants, random, uid, type GameState, type Line, type Order, type Stack } from './model'

export function helperInterval(s: GameState) {
  const skill = D.knowledge.branches.harmony[1]
  return D.helper.intervalSec[s.helper] * (s.knowledge.includes(skill.id) ? skill.intervalMultiplier! : 1)
}

function matches(item: Stack, line: Line) {
  return item.species === line.species && !item.protected &&
    (line.rarity === undefined || item.rarity === line.rarity) &&
    (!line.trait || item.traits.includes(line.trait))
}

// Lock individual units, not stacks. More constrained lines pick first, then
// the cheapest matching fruit is used. Even duplicate lines share one ledger.
function plan(s: GameState, order: Order, held: Map<number, number>) {
  const supplied = order.lines.map(() => 0)
  const taken = new Map<number, number>()
  const pool = s.fruit.slice().sort((a, b) => a.price - b.price || a.id - b.id)
  const rows = order.lines.map((line, i) => ({
    line, i, choices: pool.filter(b => matches(b, line))
  })).sort((a, b) => a.choices.length - b.choices.length || a.i - b.i)
  for (const { line, i, choices } of rows) {
    for (const item of choices) {
      const n = taken.get(item.id) ?? 0
      const available = item.count - n - (held.get(item.id) ?? 0)
      const take = Math.min(available, line.count - supplied[i])
      if (take > 0) {
        supplied[i] += take
        taken.set(item.id, n + take)
      }
      if (supplied[i] === line.count) break
    }
  }
  const complete = order.lines.length > 0 && order.lines.every((line, i) => supplied[i] === line.count)
  return { complete, taken, supplied }
}

export function reservations(s: GameState): Map<number, number> {
  const selected = s.orders.find(o => o.id === s.reserved)
  return selected ? plan(s, selected, new Map()).taken : new Map()
}

export const reserved = (s: GameState, id: number) => reservations(s).get(id) ?? 0

const orderPlan = (s: GameState, o: Order) => plan(s, o, o.id === s.reserved ? new Map() : reservations(s))
export const orderReady = (s: GameState, o: Order) => orderPlan(s, o).complete
export const orderProgress = (s: GameState, o: Order) => orderPlan(s, o).supplied

export function handleOrder(s: GameState, id: number, type: 'order' | 'reject' | 'reserve') {
  const index = s.orders.findIndex(o => o.id === id && o.lines.length)
  if (index < 0) throw Error('stale')
  if (type === 'reserve') {
    s.reserved = s.reserved === id ? null : id
    return
  }
  const order = s.orders[index]
  if (type === 'order') {
    const { complete, taken } = orderPlan(s, order)
    if (!complete) throw Error('order')
    if (!Number.isSafeInteger(s.coins + order.reward)) throw Error('limit')
    for (const item of s.fruit) item.count -= taken.get(item.id) ?? 0
    s.fruit = s.fruit.filter(item => item.count)
    s.coins += order.reward
    s.stats.orders++
    // Delivery counts as the first commercial sale for the lab gate.
    s.stats.sold += order.lines.reduce((n, l) => n + l.count, 0)
    if (!s.helper) {
      s.helper = 1
      s.helperAt = s.active + helperInterval(s)
    }
  }
  if (s.reserved === id) s.reserved = null
  s.orders[index] = {
    id: uid(s), lines: [], reward: 0,
    refreshAt: s.active + (type === 'reject' ? D.orders.refreshSec : 0)
  }
  refreshOrders(s)
}

function newOrder(s: GameState, index: number): Order {
  const plants = allPlants(s)
  const available = s.obtained.filter(species =>
    s.regions.includes(P[species].sourceRegion ?? '') ||
    plants.some(p => p.species === species) || s.seeds.some(b => b.species === species))
  const pick = <T>(a: T[]) => a[Math.floor(random(s) * a.length)]
  const species = !s.stats.orders && index === 1 ? 'strawberry' : pick(available) ?? 'radish'
  const line: Line = { species, count: P[species].fruitCount }
  const lines = [line]
  // Requests for specific traits can only be made against real stock. A new
  // grower can always fill the introductory delivery with ordinary radishes.
  const special = s.fruit.filter(f => !f.protected && f.rarity > 0)
  if (s.stats.orders && special.length && index === 2) {
    const item = pick(special)
    lines[0] = { species: item.species, count: Math.min(item.count, P[item.species].fruitCount),
      rarity: item.rarity, ...(item.traits.length ? {trait: pick(item.traits)} : {}) }
  } else if (index >= D.orders.slotsByRegion[0] && available.length > 1) {
    const other = pick(available.filter(id => id !== species))
    lines.push({species: other, count: P[other].fruitCount})
  } else if (s.stats.orders && index === 0) {
    line.count *= 2
  }
  const value = lines.reduce((n, l) =>
    n + l.count * P[l.species].fruitPrice * D.genetics.fruitPriceMultiplier[l.rarity ?? 0], 0)
  const [low, high] = D.orders.rewardMultiplierRange
  const bonus = D.knowledge.branches.trade[0]
  const reward = Math.round(value * (low + random(s) * (high - low)) *
    (s.knowledge.includes(bonus.id) ? 1 + bonus.rewardBonus! : 1))
  return {id: uid(s), lines, reward, refreshAt: 0}
}

export function refreshOrders(s: GameState) {
  for (let i = 0; i < D.orders.slotsByRegion[s.regions.length - 1]; i++) {
    const order = s.orders[i]
    if (!order || (!order.lines.length && s.active >= order.refreshAt - 1e-6)) s.orders[i] = newOrder(s, i)
  }
}

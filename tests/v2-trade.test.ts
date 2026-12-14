import { beforeEach, describe, expect, it, vi } from 'vitest'
import { execute, newGame, tick } from '../src/v2/application'
import { common, D, P } from '../src/v2/domain/model'
import { language, type View } from '../src/v2/ui/kit'
import { trade, tradeAction } from '../src/v2/ui/trade'

function visit(page: View['page']) {
  const confirm = vi.fn((_text: string, _action: () => void) => {})
  const v: View = {
    page, lang: 'ru', reward: false, s: newGame(), confirm, sow: vi.fn(), place: vi.fn(), toast: vi.fn(),
    go(next, arg) { v.page = next; trade(v, arg) },
    run(command) {
      const result = execute(v.s, command)
      if (!result.ok) throw Error(result.error)
      v.s = result.state
      return true
    }
  }
  const act = (id: string, arg: string | number = '') => tradeAction(v, 't-' + id, String(arg))
  const accept = () => confirm.mock.calls.at(-1)![1]()
  return { v, act, confirm, accept }
}

beforeEach(() => language('ru'))
describe('market, inventory, storage and companion controls', () => {
  it('quotes the same seed package that the command actually buys', () => {
    const { v, act } = visit('market')
    trade(v, 'buy')
    act('select', 'radish')
    act('n', 3)
    const s = structuredClone(v.s)
    const text = trade(v)
    expect(text).toContain('data-act="t-buy" data-arg="radish"')
    expect(text).toContain('value="3"')
    expect(text).not.toContain('data-act="reward"')
    expect(v.s).toEqual(s)
    act('buy', 'radish')
    expect(v.s.coins).toBe(s.coins - 3 * P.radish.seedBuyPrice!)
    expect(v.s.seeds[0].count).toBe(s.seeds[0].count + 3)
  })

  it('keeps the first letter intact under quick sale, then unlocks Leafy on delivery', () => {
    const { v, act } = visit('market')
    v.run({ type: 'plant', genome: common('radish'), beds: [8, 9] })
    tick(v.s, P.radish.firstGrowthSec)
    v.run({ type: 'harvestAll' })
    const letter = v.s.orders[0]
    trade(v, 'orders')
    act('reserve', letter.id)
    act('quick')
    expect(v.s.fruit[0].count).toBe(letter.lines[0].count)
    act('order', letter.id)
    expect(v.s.helper).toBe(1)
    expect(v.s.reserved).toBeNull()
    v.go('helper')
    expect(trade(v)).toContain('Листик')
    act('toggle', 'harvest')
    expect(v.s.helperOptions.harvest).toBe(false)
  })

  it('requires a separate decision before selling a protected stack', () => {
    const { v, act, confirm, accept } = visit('bag')
    trade(v, 'seed')
    const id = v.s.seeds[0].id
    act('protect', id)
    const previous = structuredClone(v.s)
    act('sell', id + ',1')
    expect(confirm).toHaveBeenCalledOnce()
    expect(v.s).toEqual(previous)
    accept()
    expect(v.s.seeds[0].count).toBe(previous.seeds[0].count - 1)
  })

  it('escapes the search query and supports English filters, comparing and planting', () => {
    const { v, act } = visit('bag')
    v.lang = 'en'
    language('en')
    trade(v, 'seed')
    act('search', '"><span data-x="')
    expect(trade(v)).not.toContain('<span data-x=')
    act('clear')
    act('pin', v.s.seeds[0].id)
    act('stack', v.s.seeds[1].id)
    expect(trade(v)).toContain('Stop comparing')
    expect(trade(v)).not.toMatch(/[а-яё]/i)
    act('sow', v.s.seeds[1].id)
    expect(v.sow).toHaveBeenCalledWith(common('strawberry'))
  })

  it('moves an existing plant into a nursery bed, collects, then returns that plant to storage', () => {
    const { v, act, accept } = visit('nursery')
    // Narrow view fixture for a restored nursery. The progression playthrough is separate.
    v.s.lab = 1
    v.s.nursery = 2
    v.s.slots = Array.from({ length: D.nursery.productionBeds[2] },
      () => ({ plant: null, remainder: 0, mode: 'fruit', species: null }))
    v.run({ type: 'plant', beds: [8], genome: common('strawberry') })
    const id = v.s.beds[8].plant!.id
    expect(trade(v, 'work')).toContain('data-act="t-produce"')
    act('produce', '0,' + id + ',fruit')
    accept()
    tick(v.s, P.strawberry.firstGrowthSec * D.nursery.cycleMultiplier)
    expect(v.s.bufferFruit.length).toBe(1)
    act('collect')
    expect(v.s.fruit[0].species).toBe('strawberry')
    act('withdraw', 0)
    expect(v.s.storage[0].id).toBe(id)
    trade(v, 'live')
    act('place', id)
    expect(v.place).toHaveBeenCalledWith(id)
  })
})

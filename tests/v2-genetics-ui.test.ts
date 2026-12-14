import { beforeEach, describe, expect, it, vi } from 'vitest'
import { dayChange, execute, newGame, tick } from '../src/v2/application'
import { D, common } from '../src/v2/domain/model'
import { research, researchAction, resetResearch } from '../src/v2/ui/research'
import { language, type View } from '../src/v2/ui/kit'
import { validState } from '../src/v2/persistence/validation'

function visit(page: View['page']) {
  const v: View = {
    page, lang: 'ru', reward: false, s: newGame(241), place: vi.fn(), confirm: vi.fn(),
    sow: vi.fn(), toast: vi.fn(),
    go(next, arg) { v.page = next; research(v, arg) },
    run(command) {
      const result = execute(v.s, command)
      if (!result.ok) throw Error(result.error)
      v.s = result.state
      return true
    }
  }
  dayChange(v.s, 86400000)
  const act = (id: string, arg: string | number = '') => researchAction(v, 'r-' + id, String(arg))
  const grow = (seconds: number) => tick(v.s, seconds)
  return { v, act, grow }
}

beforeEach(() => {
  language('ru')
  resetResearch()
})

describe('V2 research controls', () => {
  it('starts the first recipe with normal resources, hides its name until collection and handles both languages', () => {
    const { v, act, grow } = visit('lab')
    v.run({ type: 'plant', genome: common('radish'), beds: [8, 9] })
    v.run({ type: 'plant', genome: common('strawberry'), beds: [12] })
    v.run({ type: 'plant', genome: common('sunflower'), beds: [13], buy: true })
    grow(41)
    v.run({ type: 'harvestAll' })
    v.run({ type: 'sellAll' })
    while (v.s.coins < D.lab.levelCosts[1] + D.lab.guidedCost) {
      grow(26)
      v.run({ type: 'harvestAll' })
      v.run({ type: 'sellAll' })
    }
    expect(research(v)).toContain('data-act="r-up"')
    act('up')
    expect(research(v)).toContain('data-act="r-start"')
    expect(research(v)).not.toContain('Солнечная клубника')
    act('start')
    expect(validState(v.s)).toBe(true)
    expect(research(v)).toContain('Новый гибрид')
    expect(research(v)).not.toContain('Солнечная клубника')
    grow(D.lab.guidedDurationSec)
    expect(research(v)).toContain('data-act="r-claim"')
    act('claim', v.s.jobs[0].id)
    expect(validState(v.s)).toBe(true)
    act('tree')
    expect(research(v)).toContain('Солнечная клубника')
    language('en')
    expect(research(v)).toContain('Sunberry')
    expect(research(v)).not.toMatch(/[а-яё]/i)
  })

  it('keeps hidden parents hidden until requested and allows starting from either formula', () => {
    const { v, act } = visit('book')
    const initial = structuredClone(v.s)
    act('section', 'tree')
    act('entry', 'honey_clover')
    expect(research(v)).not.toContain('Подсолнечник')
    act('hint')
    expect(research(v)).toContain('Земля')
    expect(research(v)).not.toContain('Подсолнечник')
    act('hint')
    expect(research(v)).toContain('Подсолнечник')
    act('formula', 1)
    expect(research(v)).not.toContain('Янтарный мак')
    act('hint')
    act('hint')
    expect(research(v)).toContain('Янтарный мак')
    act('follow')
    expect(v.page).toBe('lab')
    expect(v.s).toEqual(initial)
  })

  it('never rolls a preview while changing filters, species, chapters or languages', () => {
    const { v, act } = visit('lab')
    v.s.lab = 2
    v.s.nursery = 1
    v.run({ type: 'plant', beds: [8, 9], genome: common('radish') })
    tick(v.s, 15)
    act('mode', 'cross')
    for (const i of [8, 9]) act('pick', v.s.beds[i].plant!.id)
    expect(v.s.beds[8].plant?.protected).toBe(true)
    expect(v.s.beds[9].plant?.protected).toBe(true)
    const initial = structuredClone(v.s)
    act('odds')
    act('filters')
    act('filter-location', 'storage')
    expect(research(v)).toContain('Сбросить фильтры')
    expect(research(v)).toContain('70%')
    expect(research(v)).toContain('1/5')
    act('reset-filters')
    expect(research(v)).toContain('Сумеречный сад')
    language('en')
    expect(research(v)).not.toMatch(/[а-яё]/i)
    v.go('book')
    for (const chapter of ['atlas', 'tree', 'traits', 'rewards']) {
      act('section', chapter)
      expect(research(v)).not.toMatch(/[а-яё]/i)
    }
    expect(v.s).toEqual(initial)
  })
})

import {describe,expect,it} from 'vitest'
import {newGame,execute} from '../src/v2/application'
import {common} from '../src/v2/domain/model'
import {addStack,availableFruit} from '../src/v2/domain/economy'
import {cycleSeconds} from '../src/v2/domain/garden'
import {bedPage,decorPage,seedsFor} from '../src/v2/ui/pages'
import {lobby} from '../src/v2/ui/lobby'

describe('RC2 player interface',()=>{
 it('distinguishes a new garden from a saved one and respects reduced motion',()=>{
  const s=newGame()
  const front=lobby(s,false,true)
  expect(front).toContain('data-act="guide"')
  expect(front).not.toContain('data-act="reset"')
  const resume=lobby(s,true,false)
  expect(resume).toContain('data-act="awards"')
  expect(resume).toContain('4/40')
  expect(resume).not.toContain('class="mote"')
 })
 it('shows only fruit available for a monument, without spending reserved produce',()=>{
  const s=newGame()
  addStack(s,s.fruit,common('radish'),9,4000)
  s.reserved=s.orders[0].id
  expect(availableFruit(s,'radish')).toBe(6)
  s.fruit[0].protected=true
  expect(availableFruit(s,'radish')).toBe(0)
  expect(s.fruit[0].count).toBe(9)
 })
 it('previews the time on the actual bed without mutating the plant or consuming its seed',()=>{
  const s=newGame()
  s.beds[12].level=4
  s.knowledge.push('soil')
  const seed=common('radish')
  const estimate=cycleSeconds(s,12,seed)
  expect(estimate).toBeLessThan(15)
  expect(s.beds[12].plant).toBeNull()
  const planted=execute(s,{type:'plant',beds:[12],genome:seed})
  expect(planted.ok).toBe(true)
  expect(cycleSeconds(planted.state,12)).toBeCloseTo(estimate)
 })
 it('marks a single suggested species and shows a price for missing seeds',()=>{
  const s=newGame()
  const page=bedPage(s,12,[8,9,12,13],seedsFor(s),'radish')
  expect(page.match(/sow-card suggested/g)).toHaveLength(1)
  expect(page).toContain('rc2-coin.webp')
  expect(page).not.toContain('Infinity')
 })
 it('keeps already owned decorations separate from purchasable items',()=>{
  const s=newGame()
  s.decor.push('d0')
  expect(decorPage(s,1)).toContain('data-arg="d0"')
  expect(decorPage(s,2)).not.toContain('data-arg="d0"')
  expect(decorPage(s,0)).toContain('data-arg="d0"')
 })
})

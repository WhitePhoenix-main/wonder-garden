import { expect, it } from 'vitest'
import alpha09 from './fixtures/alpha09.json'
import { advance, execute, initialState } from '../src/game'
import { balance, breedingRecipe, recipeExperiment } from '../src/game/config'
import { initialDevelopment } from '../src/game/development'
import { common } from '../src/game/genetics'
import { experimentQuote } from '../src/game/greenhouse'
import { catchUp } from '../src/game/offline'
import { parseSave } from '../src/persistence/migration'
import { tutorialChapters, tutorialStep } from '../src/ui/onboarding'
import { commit, plantAt, reject } from './helpers'

const intro='solar_strawberry:main'

function preparedGarden() {
  const state=initialState(101)
  state.coins=1200
  state.sold=true
  for (const plot of [4,5]) commit(state,{type:'clear',plot})
  for (const [plot,species] of [[12,'radish'],[8,'strawberry'],[13,'sunflower'],[5,'blueberry']] as const)
    commit(state,{type:'plant',plot,species})
  return state
}

it('snapshots odds and payment, completes offline across reload and claims one seed and the first-cross rewards',()=>{
  const state=preparedGarden()
  const parents=[plantAt(state,8).id,plantAt(state,13).id]
  const terms=recipeExperiment(breedingRecipe(intro)!)
  const coins=state.coins
  state.coins=terms.cost-1
  reject(state,{type:'startCross',recipeId:intro,parents},'noCoins')
  state.coins=coins
  expect(experimentQuote(state,parents,intro)).toMatchObject({quote:{chance:1,cost:terms.cost}})
  expect(state.research.recipes).toEqual({})
  expect(tutorialStep(state,'selection')?.id).toBe('hybrid-parent-0')
  expect(tutorialStep(state,'selection',null,parents)?.id).toBe('hybrid-start')
  commit(state,{type:'startCross',recipeId:intro,parents})
  const cross=state.crosses[0]
  expect(tutorialStep(state,'selection')?.id).toBe('hybrid-running')
  expect(state.coins).toBe(coins-terms.cost)
  expect(state.development.claimed).not.toContain('first-cross')
  expect(state.seeds.solar_strawberry).toBe(0)
  state.passive.checkpoint=10_000
  const restored=parseSave(JSON.stringify(state))
  if (!restored || restored==='future') throw Error('Expected to restore the running experiment')
  expect(catchUp(restored,5000)).toBeNull()
  reject(restored,{type:'collectCross',id:cross.id},'crossNotReady')
  const returned=10_000+terms.seconds*1000
  expect(catchUp(restored,returned)?.experiments).toBe(1)
  expect(catchUp(restored,returned)).toBeNull()
  expect(restored.crosses[0]).toEqual(cross)
  expect(tutorialStep(restored,'selection')?.id).toBe('hybrid-collect')
  commit(restored,{type:'collectCross',id:cross.id})
  expect(restored.seeds.solar_strawberry).toBe(1)
  expect(restored.development.claimed).toEqual(expect.arrayContaining(['first-cross','hybrid:solar_strawberry','research:'+intro]))
  reject(restored,{type:'collectCross',id:cross.id},'itemChanged')
  commit(restored,{type:'plant',plot:4,species:'solar_strawberry',stock:common})
  expect(tutorialChapters(restored)[3]).not.toBe('completed')
  commit(restored,{type:'studyFirstHybrid'})
  expect(tutorialChapters(restored)[3]).toBe('completed')
  expect(parseSave(JSON.stringify(restored))).toEqual(restored)
})

it('quotes Breeder Talent for new crosses and keeps a failed attempt and its guarantee without consuming parents',()=>{
  const state=preparedGarden()
  const recipeId='solar_strawberry:alternate'
  const parents=[plantAt(state,13).id,plantAt(state,8).id]
  const before=experimentQuote(state,parents,recipeId).quote!.chance
  state.development.purchased.push('soil','harvest','seeds','breeder')
  const paid=experimentQuote(state,parents,recipeId).quote!
  expect(paid.chance).toBeGreaterThan(before)
  const seedStock=structuredClone(state.seeds)
  state.rng=1500
  commit(state,{type:'startCross',parents,recipeId})
  const cross=state.crosses[0]
  expect(cross.quote).toEqual(paid)
  expect(cross.profile).toBeNull()
  advance(state,cross.readyAt-state.playTime)
  expect(commit(state,{type:'collectCross',id:cross.id})).toContain('ExperimentFailed')
  expect(state.seeds).toEqual(seedStock)
  expect(state.failures.solar_strawberry).toBe(1)
  expect(state.development.claimed).not.toContain('first-cross')
  expect(tutorialStep(state,'selection')?.id).toBe('hybrid-retry')
  commit(state,{type:'tutorialSeen',id:'hybrid-retry'})
  expect(tutorialStep(state,'selection')?.id).toBe('hybrid-parent-0')
  expect(tutorialChapters(state)[3]).not.toBe('completed')
  commit(state,{type:'skipTutorial'})
  expect(tutorialChapters(state)[3]).toBe('skipped')
  commit(state,{type:'restartTutorial'})
  expect(state.failures.solar_strawberry).toBe(1)
  expect(experimentQuote(state,parents,recipeId).issue).toBeNull()
  expect(parseSave(JSON.stringify(state))).toEqual(state)
})

it('migrates schema 15 with paid work, upgrades and rewards while turning old attempts into one-time results',()=>{
  const legacy={...structuredClone(alpha09),schemaVersion:15,balanceVersion:balance.version,
    development:{...initialDevelopment(),leaves:43,purchased:['soil'],claimed:['first-cross','grown:radish']}}
  const restored=parseSave(JSON.stringify(legacy))
  if (!restored || restored==='future') throw Error('Expected schema 15 migration')
  expect(restored.development).toEqual(legacy.development)
  expect(restored.coins).toBe(legacy.coins)
  expect(restored.rng).toBe(legacy.rng)
  expect(restored.crosses.slice(0,legacy.crosses.length)).toEqual(legacy.crosses)
  const converted=restored.crosses.filter(c=>c.quote?.migrated)
  expect(converted.length).toBeGreaterThan(0)
  expect(restored.basket.every(b=>!b.pollination && b.lots.every(l=>!l.crossPending))).toBe(true)
  expect(parseSave(JSON.stringify(restored))).toEqual(restored)
  for(const cross of converted) {
    const result=execute(restored,{type:'collectCross',id:cross.id})
    expect(result.ok).toBe(true)
    reject(restored,{type:'collectCross',id:cross.id},'itemChanged')
  }
  expect(restored.development.claimed.filter(id=>id==='first-cross')).toHaveLength(1)
})

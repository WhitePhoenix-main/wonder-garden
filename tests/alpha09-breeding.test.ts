import { withoutLegacyPollination } from './helpers'
import { expect, it } from 'vitest'
import alpha08 from './fixtures/alpha08.json'
import { advance, execute, initialState } from '../src/game'
import { breedingRecipes, breedingTier, speciesIds } from '../src/game/config'
import { common, hybridRarityOdds, inherit, nextRandom, rarityGuarantee } from '../src/game/genetics'
import { crossingQuote, experimentQuote } from '../src/game/greenhouse'
import { rarities, type GameState, type Profile } from '../src/game/model'
import { chance, researchStatus } from '../src/game/queries'
import { newPlant } from '../src/game/state'
import { parseSave } from '../src/persistence/migration'
import { commit, plantAt, reject } from './helpers'

function conflictGarden() {
  const state=initialState(42)
  state.coins=1000
  state.sold=true
  commit(state,{type:'clear',plot:4})
  commit(state,{type:'clear',plot:5})
  commit(state,{type:'plant',plot:12,species:'radish',stock:common})
  commit(state,{type:'plant',plot:13,species:'strawberry'})
  commit(state,{type:'plant',plot:8,species:'blueberry'})
  commit(state,{type:'plant',plot:9,species:'moonflower'})
  return state
}

function reload(state:GameState):GameState {
  const restored=parseSave(JSON.stringify(state))
  expect(restored).toEqual(state)
  if (!restored || restored==='future') throw Error('Could not reload the current state')
  return restored
}

it('distinguishes recipes with identical parents and claims only the selected result',()=>{
  let state=conflictGarden()
  const recipeId='moonberry:alternate'
  const parents=[plantAt(state,8).id,plantAt(state,9).id]
  expect(researchStatus(state,'moonberry',recipeId).labelKnown).toBe(false)
  expect(researchStatus(state,'golden_flower').available).toBe(true)
  state.failures.moonberry=breedingTier('moonberry').hardPity-1
  commit(state,{type:'startCross',recipeId,parents})
  const operation=state.crosses[0]
  expect(operation.quote).toMatchObject({recipeId,parentSpecies:['blueberry','moonflower'],chance:1})
  expect(state.revealed).not.toContain('moonberry')
  reject(state,{type:'collectCross',id:operation.id},'crossNotReady')
  commit(state,{type:'move',from:9,to:5})
  state=reload(state)
  advance(state,operation.readyAt-state.playTime)
  expect(execute(state,{type:'collectCross',id:operation.id})).toMatchObject({
    ok:true, events:expect.arrayContaining(['RecipeRevealed:moonberry']),
    breeding:[{kind:'discovery',parents:['blueberry','moonflower'],species:'moonberry',seed:{species:'moonberry',count:1}}]
  })
  expect(state.research.recipes[recipeId]).toEqual({attempts:1,successes:1})
  expect(state.failures.moonberry).toBe(0)
  expect(state.research.recipes['golden_flower:main']).toBeUndefined()
  state=reload(state)
  reject(state,{type:'collectCross',id:operation.id},'itemChanged')
  const profile=state.variants.find(seed=>seed.species==='moonberry')??common
  commit(state,{type:'plant',plot:4,species:'moonberry',stock:profile})
  expect(state.planted).toContain('moonberry')
  expect(reload(state)).toEqual(state)
})

it.each(breedingRecipes)('preserves each configured pairing for $id',recipe=>{
  const state=initialState(42)
  state.planted=speciesIds.filter(species=>species!==recipe.result)
  state.coins=1000
  state.greenhouseLevel=3
  for (const plot of state.plots) plot.open=true
  state.plots[0].level=recipe.minBedLevel
  const species=[recipe.primary,...recipe.neighbors]
  const parents=species.map((id,i)=>{
    const specimen=newPlant(state.nextId++,id)
    state.plots[i*5].plant=specimen
    return specimen.id
  })
  expect(experimentQuote(state,parents,recipe.id)).toMatchObject({issue:null,quote:{parentSpecies:species}})
  commit(state,{type:'startCross',recipeId:recipe.id,parents})
  expect(state.crosses[0]).toMatchObject({parents,quote:{parentSpecies:species,recipeId:recipe.id}})
})

it('shares failures across recipes of a species and applies the configured soft and hard thresholds',()=>{
  const data={revealed:['solar_strawberry'] as GameState['revealed'],failures:initialState(1).failures}
  for (const recipe of breedingRecipes) {
    const tier=breedingTier(recipe.result)
    for (const attempt of [1,tier.softStart-1]) {
      data.failures[recipe.result]=attempt-1
      expect(chance(data,recipe.result,recipe.id)).toBeCloseTo(recipe.baseChance)
    }
    data.failures[recipe.result]=tier.softStart-1
    expect(chance(data,recipe.result,recipe.id)).toBeCloseTo(recipe.baseChance+tier.increment)
    data.failures[recipe.result]=tier.hardPity-1
    expect(chance(data,recipe.result,recipe.id)).toBe(1)
  }
  data.revealed=[]
  data.failures.solar_strawberry=0
  expect(chance(data,'solar_strawberry')).toBe(1)
  expect(chance(data,'solar_strawberry','solar_strawberry:alternate')).toBe(0.25)
})

it('keeps paid rarity escalation separate from hybrid rarity across a large sample',()=>{
  const distribution=[0,0,0,0,0]
  const stream={rng:2026}
  const weights=hybridRarityOdds(common,[common,common])
  for (let sample=0;sample<100_000;sample++) {
    const child=inherit(common,common,()=>nextRandom(stream),'strawberry',undefined,weights)
    distribution[rarities.indexOf(child.rarity)]++
  }
  for (const [index,count] of distribution.entries()) expect(Math.abs(count/1000-weights[index])).toBeLessThan(0.65)

  const state=initialState(1)
  const ordinary=newPlant(1,'radish')
  const epicProfile:Profile={rarity:'epic',plus:['early','fruitful'],minus:null}
  const epic=newPlant(2,'radish',epicProfile), second=newPlant(3,'radish',epicProfile)
  state.rarityProgress['radish/legendary']=rarityGuarantee('legendary')-1
  expect(crossingQuote(state,ordinary,epic)).toMatchObject({key:null,guarantee:0,weights:[34,37,24,5,0]})
  expect(crossingQuote(state,ordinary,ordinary)).toMatchObject({key:'radish/uncommon',guarantee:6,weights:[70,30,0,0,0]})
  expect(crossingQuote(state,epic,second)).toMatchObject({key:'radish/legendary',guarantee:30,weights:[0,0,0,0,5]})
})

it('migrates an Alpha 08 production save with partial harvest, learned recipe, guarantee and paid experiment',()=>{
  const parsed=parseSave(JSON.stringify(alpha08))
  if (!parsed || parsed==='future') throw Error('Alpha 08 save did not migrate')
  expect(parsed.schemaVersion).toBe(16)
  const {schemaVersion,balanceVersion,research,failures,rarityProgress,development,...preserved}=parsed
  const {schemaVersion:oldSchema,balanceVersion:oldBalance,failures:oldFailures,rarityProgress:oldRarity,...old}=alpha08
  expect([schemaVersion,oldSchema,oldBalance]).toEqual([16,12,5])
  expect(balanceVersion).toBeGreaterThanOrEqual(5)
  expect(development.claimed).toContain('research:solar_strawberry:main')
  expect(preserved.crosses[0]).toEqual(old.crosses[0])
  expect(preserved.crosses[1]).toMatchObject({readyAt:old.playTime,collected:false,
    quote:{migrated:true,cost:0,chance:1,failures:5}})
  const {extractPollinated,...settings}=old.automation
  expect(preserved).toEqual(withoutLegacyPollination({...old,nextId:old.nextId+1,crosses:preserved.crosses,
    automation:{...settings,extractBreeding:extractPollinated}}))
  expect(research.recipes).toEqual({'solar_strawberry:main':{attempts:2,successes:1}})
  expect(research.combinations).toBeUndefined()
  expect([oldFailures.solar_strawberry,failures.solar_strawberry]).toEqual([4,0])
  expect([oldRarity['radish/legendary'],rarityProgress['radish/legendary']]).toEqual([9,29])
  expect(chance(parsed,'solar_strawberry')).toBe(breedingTier('solar_strawberry').base)
  expect(reload(parsed)).toEqual(parsed)
  const experiment=parsed.crosses[0]
  advance(parsed,experiment.readyAt)
  const storedRng=parsed.rng
  expect(execute(parsed,{type:'collectCross',id:experiment.id})).toMatchObject({ok:true,obtained:[experiment.profile]})
  expect(parsed.rng).toBe(storedRng)
})

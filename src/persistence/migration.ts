import { backfillDevelopment, initialDevelopment } from '../game/development'
import { saveVersion, type GameState, type Plant } from '../game/model'
import { balance, breedingRecipes, breedingTier, evolution, hybridCounts, isHybrid, recipes } from '../game/config'
import { inactiveAutomation, initialAmenities, initialPassive } from '../game/state'
import { record, integer } from './shape'
import { initialEvolution, newPlant } from '../game/state'
import { canonical, maxLives, nextRandom, rarityGuarantee, rules } from '../game/genetics'
import { milestones, recordPlanting } from '../game/collection'
import { initialMarket, initialTrading } from '../game/market'
import { rarities, type PollinationSnapshot } from '../game/model'
import { legacyBalanceVersion, type AlphaFourState, type AlphaThreeState, type LegacyState, validAlphaNine, validAlphaEight, validAlphaSeven, validAlphaSix, validAlphaFive, validAlphaFour, validAlphaThree, validLegacy, validStageFive, validStageFiveDevelopment, validState } from './validation'
import { unlockProduction } from '../game/nursery'
import { initialResearch } from '../game/queries'
import { combinationKey } from './legacy-research'
import { restoreLockedCross } from '../game/greenhouse'
import { migrateAutomation } from './evolution'

function migrateCrossing(state:GameState):GameState {
  const rng=state.rng
  state.automation=migrateAutomation(state.automation)
  function restore(species:Plant['species'],profile:Plant|NonNullable<GameState['basket'][number]['profile']>,snapshot:PollinationSnapshot) {
    const parents=[{species,...canonical(profile)},snapshot.donor,...snapshot.supporting]
    restoreLockedCross(state,snapshot.result,snapshot.recipeId??snapshot.result+':main',parents)
  }
  for (const batch of state.basket) {
    for (const lot of batch.lots) {
      if (lot.crossPending && batch.pollination && batch.profile) restore(batch.species,batch.profile,batch.pollination)
      delete lot.crossPending
    }
    delete batch.pollination
  }
  for (const plant of [...state.plots.flatMap(p=>p.plant??[]),...state.nursery,...state.passive.beds.flatMap(p=>p.plant??[])]) {
    if (plant.pollination) restore(plant.species,plant,plant.pollination)
    delete plant.pollination
    delete plant.researchDirection
    delete plant.researchDonors
  }
  const combinations=state.research.combinations
  const clues=breedingRecipes.filter(recipe=>combinations?.[combinationKey(recipe.primary,recipe.neighbors)])
  if (clues.length) state.research.recipeClues=clues.map(recipe=>recipe.id)
  delete state.research.combinations
  const oldHints=new Set(['pollination','neighbor-layout','pollinated-fruit','recipe-layout','research'])
  state.tutorialSeen=state.tutorialSeen.filter(id=>!oldHints.has(id))
  state.rng=rng
  return state
}

function migrateResearch(state:GameState):GameState {
  for (const {result} of recipes) {
    if (state.revealed.includes(result)) {
      // Older saves record completion but do not store total attempts.
      state.research.recipes[`${result}:main`]={attempts:1,successes:1}
    }
    // Keep at least as many attempts paid toward the existing guarantee.
    const failures=state.failures[result]
    if (failures>0) state.failures[result]=failures+Math.max(0,breedingTier(result).hardPity-(rules.pity+1))
  }
  for (const [key,failures] of Object.entries(state.rarityProgress)) {
    const target=rarities.find(rarity=>key.endsWith('/'+rarity))
    if (!target) continue
    const limit=rarityGuarantee(target)
    state.rarityProgress[key]=Math.min(limit-1,failures+Math.max(0,limit-evolution.rarityGuarantee))
  }
  return backfillDevelopment(state)
}

// Keep the existing storage key so either snapshot from the first sprint can be recovered.
function migrateFirstSprint(value: Record<string, unknown>): GameState|null {
  if (!integer(value.recipeProgress) || !integer(value.solarSeeds) || value.solarSeeds > 1 ||
      !Array.isArray(value.plots) || !Array.isArray(value.nursery)) return null
  const {solarSeeds, ...legacy} = value
  const migratePlant = (p: unknown) => record(p) ? {...p, propagation:0} : p
  const migrated = {
    ...legacy, ...inactiveAutomation, schemaVersion:3,
    recipeProgress:{...hybridCounts(), solar_strawberry:value.recipeProgress},
    seeds:{...hybridCounts(), solar_strawberry:solarSeeds},
    plots:value.plots.map(p => record(p) ? {...p, plant:migratePlant(p.plant)} : p),
    nursery:value.nursery.map(migratePlant)
  }
  const state = migrateAmenities(migrated)
  if (!validLegacy(state)) return null
  const oldHybrids = [...state.nursery, ...state.plots.map(p => p.plant)].filter(p => p?.species === 'solar_strawberry')
  if (oldHybrids.length + value.solarSeeds !== Number(value.recipeProgress === recipes.find(r => r.result === 'solar_strawberry')!.harvests)) return null
  return upgrade(state)
}

function migrateAmenities(value:Record<string,unknown>) {
  const plots = Array.isArray(value.plots) ? value.plots : []
  const nursery = Array.isArray(value.nursery) ? value.nursery : []
  const basket = Array.isArray(value.basket) ? value.basket : []
  const seeds = record(value.seeds) ? value.seeds : {}
  const plants = [...plots.map(p => record(p) ? p.plant : null), ...nursery].filter(record)
  return {
    ...value, ...initialAmenities, schemaVersion:6, decorations:[],
    firstHarvest:value.sold === true || basket.length > 0,
    firstPropagation:recipes.some(({result}) =>
      Number(seeds[result]) + plants.filter(p => p.species === result).length > 1)
  }
}

function convertBasket(items:AlphaThreeState['basket'], startId:number) {
  const groups = new Map<string,GameState['basket'][number]>()
  let nextId = startId
  for (const {species,valueUnits} of items) {
    const key = species + ':' + valueUnits
    let batch = groups.get(key)
    if (!batch) {
      batch = {id:nextId++,species,valueUnits,count:0,profile:null,pollination:null,lots:[]}
      groups.set(key,batch)
    }
    batch.count++
  }
  const basket = Array.from(groups.values())
  for (const batch of basket) {
    batch.lots.push({size:batch.count,remaining:batch.count,seedYield:0,copyChance:0,copyPending:false,crossPending:false})
  }
  return {basket,nextId}
}

function upgradeAlphaThree(old:AlphaThreeState):GameState {
  function convert(plant:AlphaThreeState['nursery'][number]):Plant {
    const limit = maxLives(plant.species,plant)
    return {...plant, maxLives:limit, lives:Math.min(plant.lives,limit), pollination:null}
  }
  return upgradeAlphaFour({
    ...old, ...convertBasket(old.basket,old.nextId), schemaVersion:8, balanceVersion:2,
    plots:old.plots.map(plot=>({...plot,plant:plot.plant && convert(plot.plant)})),
    nursery:old.nursery.map(convert), firstExtraction:old.firstPropagation, firstSeedPlanting:old.planted.some(isHybrid)
  })
}

function upgradeAlphaFour(old:AlphaFourState):GameState {
  const snapshot=(pollination:PollinationSnapshot|null|undefined):PollinationSnapshot|null|undefined=>pollination && ({
    result:pollination.result,donor:{species:pollination.donor.species,...canonical(pollination.donor)},
    supporting:pollination.supporting.map(parent=>({species:parent.species,...canonical(parent)}))
  })
  const plant=(p:Plant):Plant=>({...p,...canonical(p),pollination:snapshot(p.pollination)})
  return backfill({
    ...old,...initialEvolution(),development:initialDevelopment(),research:initialResearch(),tutorialSeen:[],passive:initialPassive(old.rng),market:initialMarket(),schemaVersion:saveVersion,balanceVersion:balance.version,stallLevel:old.autoSell ? 2 : 1,
    plots:old.plots.map(p=>({...p,plant:p.plant && plant(p.plant)})),
    nursery:old.nursery.map(plant),
    variants:old.variants.map(pack=>({...pack,...canonical(pack)})),
    basket:old.basket.map(b=>({...b,profile:b.profile && canonical(b.profile),pollination:snapshot(b.pollination)}))
  })
}

function backfill(state:GameState):GameState {
  const live=[...state.plots.flatMap(plot=>plot.plant ?? []),...state.nursery]
  for (const plant of live) recordPlanting(state,plant)
  // A common radish was present in every new Alpha 04 garden.
  if (!state.collection.some(r=>r.species==='radish' && r.rarity==='common')) recordPlanting(state,newPlant(0,'radish'))
  milestones(state)
  return migrateResearch(state)
}

function upgrade(old:LegacyState):GameState {
  const migrationSeed=0x3e971ab
  const {recipeProgress,plots,nursery,...rest}=old
  const stream={rng:migrationSeed}
  function convert(p:LegacyState['nursery'][number]){
    const {id,species,progress,readySince,mature}=p
    return {...newPlant(id,species,undefined,nextRandom(stream)),progress,readySince,mature}
  }
  const state:GameState={...rest,...initialEvolution(),development:initialDevelopment(),research:initialResearch(),tutorialSeen:[],passive:initialPassive(migrationSeed),market:initialMarket(),...convertBasket(old.basket,old.nextId),schemaVersion:saveVersion,balanceVersion:balance.version,
    stallLevel:old.autoSell ? 2 : 1,
    revealed:[],tutorialBranch:null,pendingHybrid:null,firstExtraction:old.firstPropagation,firstSeedPlanting:old.planted.some(isHybrid),
    seeds:{radish:0,strawberry:0,sunflower:0,blueberry:0,moonflower:0,clover:0,...old.seeds},variants:[],failures:hybridCounts(),
    plots:plots.map(b=>({...b,plant:b.plant && convert(b.plant)})),nursery:nursery.map(convert),rng:stream.rng}
  for(const r of recipes)if(recipeProgress[r.result]<r.harvests){
    state.failures[r.result]=Math.min(rules.pity,recipeProgress[r.result])
  }else state.revealed.push(r.result)
  return backfill(state)
}
function parsePrevious(value:unknown):GameState|'future'|null {
    if (validStageFiveDevelopment(value)) return {...value,schemaVersion:saveVersion}
    if (record(value) && value.schemaVersion === 1 && value.balanceVersion === legacyBalanceVersion) {
      return migrateFirstSprint(value)
    }
    if (record(value) && (value.schemaVersion === 2 || value.schemaVersion === 3)) {
      const previous = value.schemaVersion === 2 ? {...value,...inactiveAutomation} : value
      const migrated = migrateAmenities(previous)
      if (validLegacy(migrated)) return upgrade(migrated)
    }
    if (record(value) && value.schemaVersion === 4) {
      const migrated = {...value, schemaVersion:6, musicMuted:value.muted, tutorialSkipped:false, occupiedHintShown:false}
      if (validLegacy(migrated)) return upgrade(migrated)
    }
    if (record(value) && value.schemaVersion === 5) {
      const migrated = {...value, schemaVersion:6, occupiedHintShown:false}
      if (validLegacy(migrated)) return upgrade(migrated)
    }
    if (validLegacy(value)) return upgrade(value)
    if (validAlphaThree(value)) return upgradeAlphaThree(value)
    if (validAlphaFour(value)) return upgradeAlphaFour(value)
    if (validStageFive(value) || validAlphaNine(value)) return backfillDevelopment({
      ...value,schemaVersion:saveVersion,balanceVersion:balance.version,development:initialDevelopment()
    })
    if (validAlphaEight(value)) return migrateResearch({
      ...value,schemaVersion:saveVersion,balanceVersion:balance.version,development:initialDevelopment(),research:initialResearch()
    })
    if (validAlphaFive(value) || validAlphaSix(value) || validAlphaSeven(value)) {
      const state:GameState={trading:initialTrading(),clones:[],rarityProgress:{},market:initialMarket(),
        ...value,schemaVersion:saveVersion,balanceVersion:balance.version,
        development:initialDevelopment(),research:initialResearch(),tutorialSeen:[],passive:initialPassive(value.rng),automation:{...value.automation,cleanup:true}}
      unlockProduction(state)
      return migrateResearch(state)
    }
    if (record(value) && (Number(value.schemaVersion) > saveVersion || Number(value.balanceVersion) > balance.version)) return 'future'
  return null
}

export function parseSave(raw: string | null):GameState|'future'|null {
  if (raw===null) return null
  try {
    const value:unknown=JSON.parse(raw)
    if (validState(value)) return value
    const state=parsePrevious(value)
    if (!state || state==='future') return state
    const migrated=migrateCrossing(state)
    return validState(migrated) ? migrated : null
  } catch {
    return null
  }
}

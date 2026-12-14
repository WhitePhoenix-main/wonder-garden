import { canonical, common, plantStats, stockCount, validGenome } from './genetics'
import type { Hybrid, IslandId, Profile, GameState, ResearchState, Species } from './model'
import { adjacent, auras, balance, story, basketLevels, bedLevels, breedingRecipe, breedingTier, crossing, evolution, island, isHybrid, isSpecies, plotCount, plotIndices, plotIsland, speciesInfo, valley } from './config'
import { harvestSaleValue } from './pricing'
import { developmentEffect, type DevelopmentState } from './development'
import { harmonyGrowth } from './decor'
import { availableStock, hasOtherSource, isValuablePlant, protectedProfile } from './stock-policy'

export function basketCapacity(state:Pick<GameState,'basketLevel'> & {development?:DevelopmentState}):number {
  return basketLevels[state.basketLevel].capacity+developmentEffect(state,'storage')
}

export function basketCount(state:Pick<GameState, 'basket'>):number {
  return state.basket.reduce((sum, batch) => sum + batch.count, 0)
}

export function gardenBatchTargets(state:GameState,island:IslandId,kind:'harvest'|'cleanup'):number[] {
  return plotIndices(island).flatMap(index=>{
    const plot=state.plots[index]
    const plant=plot?.plant
    if (!plot?.open || !plant || isValuablePlant(state,plant)) return []
    if (kind==='cleanup') return plant.lives===0 ? [index] : []
    return plant.lives && plant.readySince!==null && plot.policy?.mode!=='support' ? [index] : []
  }).sort((a,b)=>(state.plots[a].plant!.readySince??0)-(state.plots[b].plant!.readySince??0) || a-b)
}

export function canRecoverGarden(state:GameState):boolean {
  return state.coins < speciesInfo.radish.seedPrice! && !state.basket.length && !state.nursery.length &&
    !state.passive.basket.length && !state.passive.seeds.length && state.passive.beds.every(bed=>!bed.plant?.lives) &&
    !state.variants.length && !Object.values(state.seeds).some(Boolean) && state.plots.every(plot => !plot.plant?.lives) &&
    state.plots.some(plot => plot.open)
}

export function isRecipeRevealed(state: GameState): boolean {
  return state.revealed.length>0
}

export function canReplace(state: GameState): boolean {
  return isRecipeRevealed(state) || state.plots.every(plot => plot.open && plot.plant !== null)
}

export function seedUnlocked(state: GameState, species: Species): boolean {
  if (species === 'moonflower') return state.planted.includes('blueberry')
  if (species === 'clover') return isRecipeRevealed(state)
  if (species === 'sunflower' || species === 'blueberry') return state.planted.includes('strawberry')
  if (isHybrid(species)) return state.revealed.includes(species)
  return true
}

export function expansionCost(state: GameState, plot?:number): number | null {
  const id=plot===undefined ? state.activeIsland : plotIsland(plot)
  const open=plotIndices(id).filter(index=>state.plots[index]?.open).length
  return id==='green' ? balance.expansionCosts[open - island.startOpen.length] ?? null :
    evolution.valleyCosts[open-valley.startOpen.length] ?? null
}

export function saleValue(state: GameState): number {
  return state.basket.reduce((sum,batch)=>sum+harvestSaleValue(batch,batch.count,state),0)
}

export function tierProgress(state:GameState, result:Hybrid) {
  const generation = speciesInfo[result].generation
  const required = evolution.tierRequirements[generation]
  const current = {
    species: state.planted.filter(id=>speciesInfo[id].generation < generation).length,
    plots: state.plots.slice(0,plotCount).filter(plot=>plot.open).length,
    greenhouse: state.greenhouseLevel
  }
  const unlocked = current.species>=required.species && current.plots>=required.plots &&
    current.greenhouse>=required.greenhouse
  return {tier:generation+1,current,required,unlocked}
}

export function initialResearch():ResearchState {
  return {recipes:{}}
}

export function auraApplies(target:Species, source:Species, aura:(typeof auras)[number]):boolean {
  return aura.source===source && (aura.targets==='all' ||
    (aura.targets==='hybrids' && isHybrid(target)) ||
    (Array.isArray(aura.targets) && aura.targets.includes(target)))
}

export function researchStatus(state:GameState,result:Hybrid,recipeId=result+':main') {
  const recipe=breedingRecipe(recipeId)!
  const parents=[recipe.primary,...recipe.neighbors]
  const tier=tierProgress(state,result)
  // The letter grants access to this one recipe, without unlocking the rest of tier II.
  const required=recipe.id===crossing.guidedRecipe && state.story?.received.includes('parcel')
    ? story.invitation : tier.required
  const progress={...tier,required,unlocked:tier.current.species>=required.species &&
    tier.current.plots>=required.plots && tier.current.greenhouse>=required.greenhouse}
  const record=state.research.recipes[recipe.id]
  const studied=parents.every(id=>state.planted.includes(id))
  const observed=studied || Boolean(record) || Boolean(state.research.recipeClues?.includes(recipe.id))
  const labelKnown=Boolean(record?.successes) || recipe.id===crossing.guidedRecipe || state.planted.includes(result)
  const bedLevel=state.plots.reduce((level,plot)=>plot.open ? Math.max(level,plot.level) : level,0)
  const available=studied && progress.unlocked && bedLevel>=recipe.minBedLevel
  return {recipe,parents,progress,labelKnown,observed,available,bedLevel,
    chance:chance(state,result,recipe.id),failures:state.failures[result],pity:breedingTier(result).hardPity}
}

export function hybridChance(state:Pick<GameState,'failures'> & {development?:DevelopmentState},result:Hybrid,recipeId:string,guided:boolean) {
  const recipe=breedingRecipe(recipeId)
  if (!recipe || recipe.result!==result) return 0
  const tier=breedingTier(result)
  const attempt=state.failures[result]+1
  if (guided || attempt>=tier.hardPity) return 1
  const base=Math.min(crossing.hybridChanceCap,recipe.baseChance+Math.max(0,attempt-tier.softStart+1)*tier.increment)
  return Math.min(1,base+developmentEffect(state,'breeder')/100)
}

export function chance(state:Pick<GameState,'revealed'|'failures'> & Partial<Pick<GameState,'crosses'|'development'>>,result:Hybrid,recipeId=result+':main') {
  const guided=recipeId===crossing.guidedRecipe && !state.revealed.includes(result) &&
    !state.crosses?.some(c=>c.species===result && c.profile)
  return hybridChance(state,result,recipeId,guided)
}
export function auraBonus(state: GameState, index: number, kind: 'growth' | 'price' | 'propagation'): number {
  const plant = state.plots[index]?.plant
  if (!plant?.lives) return 0
  const {species} = plant
  const neighbors = adjacent(index).flatMap(i=>{
    const neighbor = state.plots[i]?.plant
    return neighbor?.lives ? [neighbor] : []
  })
  let bonus = 0
  for (const aura of auras) {
    if (aura.kind !== kind) continue
    for (const neighbor of neighbors) if (auraApplies(species,neighbor.species,aura)) {
      bonus = Math.max(bonus, aura.bonus*plantStats(neighbor.species,neighbor).auraMultiplier)
    }
  }
  return bonus
}

export function growthMultiplier(state: GameState, index: number): number {
  const plot = state.plots[index]
  if (!plot) return 1
  const plant = plot.plant
  const traitFactor = plant ? speciesInfo[plant.species].cycleSec / plantStats(plant.species, plant).growthSec : 1
  return bedLevels[plot.level].growthMultiplier * (1 + auraBonus(state, index, 'growth')) * traitFactor * harmonyGrowth(state,plotIsland(index)) *
    (1+developmentEffect(state,'soil')/100)
}

export function cycleSeconds(state:GameState, index:number):number {
  const plant = state.plots[index]?.plant
  if (!plant?.lives) return 0
  const data = speciesInfo[plant.species]
  return (plant.mature ? data.regrowSec || data.cycleSec : data.cycleSec) / growthMultiplier(state,index)
}

export function secondsLeft(state:GameState, index:number):number {
  const plant = state.plots[index]?.plant
  return plant?.lives && plant.readySince === null
    ? Math.ceil((1 - plant.progress) * cycleSeconds(state,index)) : 0
}

export function removalIssue(state:GameState, plot:number, expectedId:number, action:'store'|'compost') {
  const plant = state.plots[plot]?.plant
  if (action === 'store' && !isRecipeRevealed(state)) return 'nurseryLocked'
  if (action === 'compost' && !state.sold) return 'firstSale'
  if (!plant || plant.id !== expectedId) return 'stalePlant'
  if (!plant.lives) return 'deadPlant'
  const species = plant.species
  if (action==='compost' && (state.protectedPlants.includes(plant.id) || protectedProfile(state,species,plant))) return 'protectedItem'
  if (action==='compost' && isValuablePlant(state,plant) && !stockCount(state,species,plant) &&
    !hasOtherSource(state,species,plant,expectedId)) return 'lastProfile'
  if (action === 'compost' && isHybrid(species) && !state.seeds[species] && !state.variants.some(v=>v.species===species) &&
      !hasOtherSource(state,species,undefined,expectedId)) return 'lastHybrid'
  return null
}

export function plantingIssue(state:GameState, index:number, species:Species, replaceId?:number, stock?:Profile) {
  const plot = state.plots[index]
  if (!plot?.open) return 'plotClosed'
  if (replaceId !== undefined && plot.plant?.id !== replaceId) return 'stalePlant'
  if (plot.plant?.lives===0) return 'deadPlant'
  if (plot.plant && !canReplace(state)) return 'replacementLocked'
  if (plot.plant && replaceId === undefined) return 'occupied'
  if (!isSpecies(species) || !seedUnlocked(state,species)) return 'seedLocked'
  if (stock && !validGenome(species,stock,true)) return 'invalidProfile'
  if (stock || isHybrid(species)) return stockCount(state,species,stock??common)>0 ? null : 'noSeeds'
  if (state.coins < (speciesInfo[species].seedPrice ?? 0)) return 'noCoins'
  return null
}

export function stockPlantingIssue(state:GameState,index:number,species:Species,profile:Profile) {
  return plantingIssue(state,index,species,undefined,profile) ??
    (protectedProfile(state,species,profile) ? 'protectedItem' : availableStock(state,species,profile)>0 ? null : 'seedReserved')
}

export function oldestReadyPlot(state: GameState): number|null {
  let oldest = Infinity
  let target: number|null = null
  // Row-major iteration keeps the lower plot index on an equal timestamp.
  state.plots.forEach(({plant}, index) => {
    if (plant?.lives && plant.readySince != null && plant.readySince < oldest) {
      oldest = plant.readySince
      target = index
    }
  })
  return target
}

import { breedingRecipe, breedingTier, crossing, evolution, isHybrid, recipeExperiment, speciesInfo } from './config'
import { canonical, changeStock, common, hybridRarityOdds, inherit, knowsProfile, nextRandom, rarityGuarantee, rarityOdds, stockCount } from './genetics'
import { rarities, type CrossSnapshot, type GameState, type GreenhouseCross, type Hybrid, type Plant, type Profile, type Result, type Species } from './model'
import { hybridChance, researchStatus } from './queries'
import { unlockProduction } from './nursery'

export const greenhouseTime=(state:GameState)=>state.playTime+(state.passive?.labSeconds??0)

export function isBusy(state:GameState, id:number):boolean {
  const now=greenhouseTime(state)
  return state.crosses.some(c=>!c.collected && c.readyAt>now && c.parents.includes(id)) ||
    state.clones.some(c=>c.readyAt>now && c.parent===id)
}

export function freeGreenhouseSlots(state:GameState):number {
  return labCapacity(state) - state.crosses.filter(c=>!c.collected && !c.quote?.migrated).length - state.clones.length
}

export const labCapacity=(state:GameState)=>state.greenhouseLevel===1 ? crossing.introSlots : evolution.crossSlots[state.greenhouseLevel-1]

export function crossingQuote(state:GameState,a:Plant,b:Plant) {
  const base=rarityOdds(a.rarity,b.rarity)
  const highestParent=Math.max(rarities.indexOf(a.rarity),rarities.indexOf(b.rarity))
  const higher=base.map((weight,rank)=>rank>highestParent ? weight : 0)
  const target=higher.findIndex(Boolean)
  const key=target<0 ? null : a.species+'/'+rarities[target]
  const guarantee=target<0 ? 0 : rarityGuarantee(rarities[target])
  const failures=key ? state.rarityProgress[key]??0 : 0
  const weights=key && failures>=guarantee-1 ? higher : base
  return {key,highestParent,failures,guarantee,weights,base,...evolution.experiments[speciesInfo[a.species].generation]}
}

export function crossSpecimens(state:GameState,recipeId?:string):Plant[] {
  return recipeId ? [...state.plots.flatMap(p=>p.plant??[]),...state.nursery] : state.nursery
}

export function parentIssue(state:GameState,plant:Plant,ids:readonly (number|null)[],slot:number,recipeId?:string):string|null {
  const recipe=recipeId ? breedingRecipe(recipeId) : undefined
  const expected=recipe ? [recipe.primary,...recipe.neighbors][slot] :
    state.nursery.find(p=>p.id===ids[slot===0?1:0])?.species
  if (!plant.lives || expected && plant.species!==expected) return 'invalidParents'
  if (ids.some((id,i)=>i!==slot && id===plant.id)) return 'sameParent'
  return isBusy(state,plant.id) ? 'parentsBusy' : null
}

type CrossOffer = {issue:string|null; species:Species; parents:Plant[]; quote:CrossSnapshot; seconds:number;
  rarityProgress?:ReturnType<typeof crossingQuote>}

export function experimentQuote(state:GameState,ids:readonly (number|null)[],recipeId?:string):CrossOffer|{issue:string;quote?:undefined} {
  const recipe=recipeId ? breedingRecipe(recipeId) : undefined
  if (recipeId && !recipe) return {issue:'researchUnavailable'}
  if (!recipe && state.greenhouseLevel<2) return {issue:'greenhouseLocked'}
  const sources=crossSpecimens(state,recipeId)
  const parents=ids.flatMap(id=>sources.find(p=>p.id===id)??[])
  if (ids.length!==(recipe ? 1+recipe.neighbors.length : 2) || parents.length!==ids.length) return {issue:'invalidParents'}
  for (const [slot,plant] of parents.entries()) {
    const issue=parentIssue(state,plant,ids,slot,recipeId)
    if (issue) return {issue}
  }
  const [a,b,...support]=parents
  const species=recipe?.result??a.species
  const {cost,seconds}=recipe ? recipeExperiment(recipe) : evolution.experiments[speciesInfo[species].generation]
  const progress=recipe ? researchStatus(state,recipe.result,recipe.id) : null
  const rarityProgress=recipe ? undefined : crossingQuote(state,a,b)
  const guided=recipe && isGuidedCross(state,recipe.id,recipe.result)
  const weights=rarityProgress?.weights??(guided ? rarities.map((_,rank)=>Number(rank===0)) : hybridRarityOdds(a,[b,...support]))
  const quote={recipeId:recipe?.id??null,parentSpecies:parents.map(p=>p.species),cost,
    chance:progress?.chance??1,failures:progress?.failures??rarityProgress?.failures??0,
    guarantee:progress?.pity??rarityProgress?.guarantee??0,weights:[...weights]}
  const issue=progress && !progress.available ? 'researchUnavailable' :
    freeGreenhouseSlots(state)<=0 ? 'crossSlotsFull' : state.coins<cost ? 'noCoins' : null
  return {issue,species,parents,quote,seconds,rarityProgress}
}

export function isGuidedCross(state:GameState,recipeId:string,result:Hybrid) {
  return recipeId===crossing.guidedRecipe && !state.revealed.includes(result) &&
    !state.crosses.some(c=>c.species===result && c.profile)
}

function resolveHybrid(state:GameState,species:Hybrid,parents:Profile[],quote:CrossSnapshot,guided:boolean) {
  const id=quote.recipeId!
  const previous=state.research.recipes[id]
  state.research.recipes[id]={attempts:Math.min(Number.MAX_SAFE_INTEGER,(previous?.attempts??0)+1),successes:previous?.successes??0}
  const random=()=>nextRandom(state)
  const success=random()<quote.chance
  state.failures[species]=success ? 0 : quote.failures+1
  const [a,b,...support]=parents
  return success ? guided ? common : inherit(a,b,random,species,undefined,quote.weights,support) : null
}

export function restoreLockedCross(state:GameState,species:Hybrid,recipeId:string,parents:(Profile&{species:Species})[]) {
  const [a,...donors]=parents
  const guided=isGuidedCross(state,recipeId,species)
  const quote:CrossSnapshot={recipeId,parentSpecies:parents.map(p=>p.species),cost:0,migrated:true,
    chance:hybridChance(state,species,recipeId,guided),failures:state.failures[species],guarantee:breedingTier(species).hardPity,
    weights:guided ? rarities.map((_,rank)=>Number(rank===0)) : [...hybridRarityOdds(a,donors)]}
  const parentProfiles=parents.map(canonical)
  const profile=resolveHybrid(state,species,parentProfiles,quote,guided)
  const time=greenhouseTime(state)
  state.crosses.push({id:state.nextId++,species,parents:[],parentProfiles,quote,profile,startsAt:time,readyAt:time,collected:false})
}

export function startCross(state:GameState, parents:number[],recipeId?:string):Result {
  const offer=experimentQuote(state,parents,recipeId)
  if (!offer.quote || offer.issue) return {ok:false,reason:offer.issue??'invalidParents'}
  if (!Number.isSafeInteger(state.nextId+1)) return {ok:false,reason:'invalidQuantity'}
  const {species,quote,seconds,rarityProgress}=offer
  const snapshots=offer.parents.map(canonical)
  let profile:Profile|null
  if (recipeId && isHybrid(species)) {
    profile=resolveHybrid(state,species,snapshots,quote,isGuidedCross(state,recipeId,species))
  } else {
    profile=inherit(snapshots[0],snapshots[1],()=>nextRandom(state),species,
      state.greenhouseLevel===5 ? evolution.levelFiveInheritance : undefined,quote.weights)
    if (rarityProgress?.key) {
      if (rarities.indexOf(profile.rarity)>rarityProgress.highestParent) delete state.rarityProgress[rarityProgress.key]
      else state.rarityProgress[rarityProgress.key]=rarityProgress.failures+1
    }
  }
  state.coins-=quote.cost
  const startsAt=greenhouseTime(state)
  state.crosses.push({id:state.nextId++,parents:[...parents],species,profile,quote,
    parentProfiles:snapshots,startsAt,readyAt:startsAt+seconds,collected:false})
  return {ok:true,events:['CrossStarted']}
}

export function canClone(plant:Plant):boolean {
  return plant.lives>0 && rarities.indexOf(plant.rarity)>=rarities.indexOf('rare')
}

export function startClone(state:GameState,id:number):Result {
  if (state.greenhouseLevel<3) return {ok:false,reason:'greenhouseLocked'}
  const plant=state.nursery.find(p=>p.id===id)
  if (!plant || !canClone(plant)) return {ok:false,reason:'cloneParent'}
  if (isBusy(state,id)) return {ok:false,reason:'parentsBusy'}
  if (freeGreenhouseSlots(state)<=0) return {ok:false,reason:'crossSlotsFull'}
  const offer=evolution.cloning[speciesInfo[plant.species].generation]
  if (state.coins<offer.cost) return {ok:false,reason:'noCoins'}
  state.coins-=offer.cost
  const startsAt=greenhouseTime(state)
  state.clones.push({id:state.nextId++,parent:id,species:plant.species,profile:canonical(plant),startsAt,readyAt:startsAt+offer.seconds})
  return {ok:true,events:['CloneStarted']}
}

export function collectClone(state:GameState,id:number):Result {
  const index=state.clones.findIndex(operation=>operation.id===id)
  if (index<0) return {ok:false,reason:'itemChanged'}
  const {species,profile,readyAt}=state.clones[index]
  if (readyAt>greenhouseTime(state)) return {ok:false,reason:'crossNotReady'}
  if (!Number.isSafeInteger(stockCount(state,species,profile)+1)) return {ok:false,reason:'invalidQuantity'}
  changeStock(state,species,profile,1)
  state.clones.splice(index,1)
  return {ok:true,events:['CloneCollected'],obtained:[{species,...profile,count:1}]}
}

export function collectCross(state:GameState,id:number):Result {
  const cross=state.crosses.find(c=>c.id===id && !c.collected)
  if (!cross) return {ok:false,reason:'itemChanged'}
  if (cross.readyAt>greenhouseTime(state)) return {ok:false,reason:'crossNotReady'}
  const {species,profile,quote}=cross
  const parents=quote?.parentSpecies??[species,species]
  if (!profile) {
    cross.collected=true
    return {ok:true,events:['CrossCollected','ExperimentFailed'],breeding:[{kind:'failed',parents,species}]}
  }
  if (!Number.isSafeInteger(stockCount(state,species,profile)+1)) return {ok:false,reason:'invalidQuantity'}
  const recipeId=quote?.recipeId
  const discovery=!!recipeId && isHybrid(species) && !state.revealed.includes(species)
  const kind=discovery ? 'discovery' : knowsProfile(state,species,profile)?'known':'variation'
  const seed={species,...profile,count:1}
  cross.collected=true
  changeStock(state,species,profile,1)
  const events=['CrossCollected']
  if (recipeId) {
    const record=state.research.recipes[recipeId]
    record.successes=Math.min(record.attempts,record.successes+1)
  }
  if (discovery && isHybrid(species)) {
    state.revealed.push(species)
    state.pendingHybrid??=species
    unlockProduction(state)
    events.push('HybridDiscovered:'+species+':'+profile.rarity,'RecipeRevealed:'+species)
  } else if (recipeId) {
    events.push('SeedPropagated:'+species)
  }
  return {ok:true,events,obtained:[seed],breeding:[{kind,parents,species,seed,parentProfiles:cross.parentProfiles.map(canonical)}]}
}

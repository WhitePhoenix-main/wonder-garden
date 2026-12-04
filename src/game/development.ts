import config from '../../config/development.json'
import { breedingRecipes, isHybrid, isSpecies, plotCount, speciesInfo } from './config'
import { hybridIds, type GameState, type Order, type Result, type Species } from './model'
import { tierProgress } from './queries'

export const developmentUpgrades = config.upgrades
export const developmentRewards = config.rewards
export type DevelopmentUpgrade = keyof typeof developmentUpgrades
export interface DevelopmentState {
  leaves: number
  purchased: DevelopmentUpgrade[]
  claimed: string[]
}

export const developmentDecorSlot = 'garden_clearing'

export function initialDevelopment(): DevelopmentState {
  return {leaves:0,purchased:[],claimed:[]}
}

export function isDevelopmentUpgrade(value:unknown):value is DevelopmentUpgrade {
  return typeof value==='string' && Object.hasOwn(developmentUpgrades,value)
}

type UpgradeState = {development?: Pick<DevelopmentState,'purchased'>}
export function hasDevelopment(state:UpgradeState,id:DevelopmentUpgrade):boolean {
  return state.development?.purchased.includes(id)??false
}

export function developmentEffect(state:UpgradeState,id:DevelopmentUpgrade):number {
  return hasDevelopment(state,id) ? developmentUpgrades[id].effect : 0
}

export function developmentIssue(state:GameState,id:DevelopmentUpgrade):string|null {
  if (!isDevelopmentUpgrade(id)) return 'invalidDevelopment'
  if (hasDevelopment(state,id)) return 'developmentPurchased'
  const {cost,requires}=developmentUpgrades[id]
  if (isDevelopmentUpgrade(requires) && !hasDevelopment(state,requires)) return 'developmentPrerequisite'
  return state.development.leaves<cost ? 'noLeaves' : null
}

export function buyDevelopment(state:GameState,id:DevelopmentUpgrade):Result {
  const issue=developmentIssue(state,id)
  if (issue) return {ok:false,reason:issue}
  state.development.leaves-=developmentUpgrades[id].cost
  state.development.purchased.push(id)
  return {ok:true,events:['DevelopmentPurchased']}
}

function reward(state:GameState,key:string,amount:number):boolean {
  const {development}=state
  if (development.claimed.includes(key)) return false
  development.claimed.push(key)
  development.leaves=Math.min(Number.MAX_SAFE_INTEGER,development.leaves+amount)
  return true
}

export function rewardFirstGrowth(state:GameState,species:Species):boolean {
  return reward(state,'grown:'+species,developmentRewards.grown)
}

export function specialOrderLeaves(state:GameState,order:Order):number {
  const advanced=order.requirements.some(line=>line.kind==='seed' || !!line.tier || !!line.rarity || !!line.trait || !!line.clean)
  return advanced && !state.development.claimed.includes('order:'+order.buyer) ? developmentRewards.order[order.buyer] : 0
}

export function rewardSpecialOrder(state:GameState,order:Order):void {
  const leaves=specialOrderLeaves(state,order)
  if (leaves) reward(state,'order:'+order.buyer,leaves)
}

const researchRewards = new Map(breedingRecipes.map(recipe=>[
  'research:'+recipe.id,developmentRewards.research[speciesInfo[recipe.result].generation]
]))
const taskRewards = Object.entries(developmentRewards.task)
const tiers = new Map(hybridIds.map(id=>[speciesInfo[id].generation+1,id]))

export function isDevelopmentClaim(key:unknown):key is string {
  if (typeof key!=='string') return false
  const [kind,id]=key.split(':',2)
  if (kind==='grown') return isSpecies(id) && key===kind+':'+id
  if (kind==='hybrid') return isHybrid(id) && key===kind+':'+id
  if (kind==='order') return Object.hasOwn(developmentRewards.order,id) && key===kind+':'+id
  return key==='first-cross' || researchRewards.has(key) || taskRewards.some(([task])=>key==='task:'+task) ||
    kind==='tier' && tiers.has(Number(id)) && key===kind+':'+Number(id) ||
    developmentRewards.stages.some((_,index)=>key==='stage:'+(index+1))
}

export function syncDevelopmentRewards(state:GameState):void {
  const {revealed,research,achievements,rank}=state
  if (revealed.length || state.crosses.some(c=>c.collected && c.profile)) reward(state,'first-cross',developmentRewards.firstCross)
  for (const id of revealed) reward(state,'hybrid:'+id,developmentRewards.hybrid)
  for (const representative of tiers.values()) {
    const {tier,unlocked}=tierProgress(state,representative)
    if (unlocked) reward(state,'tier:'+tier,developmentRewards.tier)
  }
  for (const [recipeId,record] of Object.entries(research.recipes)) {
    const key='research:'+recipeId
    const amount=researchRewards.get(key)
    if (record.successes && amount) reward(state,key,amount)
  }
  for (const [task,amount] of taskRewards) {
    if (achievements.includes(task)) reward(state,'task:'+task,amount)
  }
  developmentRewards.stages.slice(0,rank).forEach((amount,index)=>reward(state,'stage:'+(index+1),amount))
}

export function backfillDevelopment(state:GameState):GameState {
  for (const entry of state.collection) {
    if (entry.harvested>0) rewardFirstGrowth(state,entry.species)
  }
  for (const plant of [...state.plots.map(plot=>plot.plant),...state.nursery,...state.passive.beds.map(bed=>bed.plant)]) {
    if (plant?.mature) rewardFirstGrowth(state,plant.species)
  }
  if (state.plots.length>plotCount) state.development.purchased.push('landscaping','horizons')
  syncDevelopmentRewards(state)
  return state
}

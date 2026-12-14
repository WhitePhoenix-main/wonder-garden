import type { DevelopmentState, DevelopmentUpgrade } from './development'

export const baseIds = ['radish','strawberry','sunflower','blueberry','moonflower','clover'] as const
export const hybridIds = ['solar_strawberry','moonberry','honey_clover','golden_flower','crystal_flower','star_orchid'] as const
export type Hybrid = typeof hybridIds[number]
export type Species = typeof baseIds[number] | Hybrid
export type BedLevel = 1 | 2 | 3 | 4 | 5
export type Lang = 'ru' | 'en'
export type HelperLevel = 0 | BedLevel
export const decorIds = ['bench','lantern','flower_arch','sakura','fountain','apiary','magic_lantern','statue'] as const
export type DecorType = typeof decorIds[number]
export const saveVersion = 16
export type MarketKind = 'fruit' | 'seed'
export interface MarketSupply {
  previousPrice?: number
  saturated: number
  delivered: number
}
export interface MarketState {
  tick: number
  remaining: number
  goods: Record<Species, Record<MarketKind, MarketSupply>>
}

export interface Recipe {
  result: Hybrid
  primary: Species
  neighbors: Species[]
  minBedLevel: BedLevel
  harvests: number
}
export interface BreedingRecipe extends Recipe {
  id: string
  alternate: boolean
  baseChance: number
}
export type CompatibilityReaction = 'none'|'symbiosis'|'resonance'|'strong'
export interface ResearchState {
  /** Observations from older saves, converted to recipe clues by migration. */
  combinations?: Record<string,CompatibilityReaction>
  recipeClues?:string[]
  recipes: Record<string,{attempts:number;successes:number}>
}

export const rarities = ['common','uncommon','rare','epic','legendary'] as const
export const positives = ['hardy','early','fruitful','seedy','quality','stable','aura'] as const
export const negatives = ['fragile','slow','small','sparse','unfruitful'] as const
export type Rarity = typeof rarities[number]
export type Positive = typeof positives[number]
export type IslandId = 'green'|'valley'
export interface Profile {
  rarity: Rarity
  /** Scalar inputs are supported for earlier saves. New profiles use an array. */
  plus: readonly Positive[] | Positive | null
  minus: typeof negatives[number] | null
}
export interface SeedPack extends Profile {species:Species; count:number}
export interface PollinationSnapshot {
  recipeId?: string
  donorIds?: number[]
  result: Hybrid
  donor: Profile & {species:Species}
  supporting: (Profile & {species:Species})[]
}
export interface HarvestLot {
  size: number
  remaining: number
  seedYield: number
  copyChance: number
  copyPending: boolean
  /** Legacy harvest lots. */
  crossPending?: boolean
  origin?: {plot:number; mode:PlotMode; specimen:number; protected:boolean}
}
export interface HarvestBatch {
  id: number
  species: Species
  valueUnits: number
  count: number
  profile: Profile|null
  pollination?: PollinationSnapshot|null
  lots: HarvestLot[]
}
export interface Plant extends Profile {
  researchDirection?: string
  researchDonors?: Partial<Record<Species, number>>
  pollination?: PollinationSnapshot|null
  lives:number
  maxLives:number
  fruitRoll:number
  id: number
  species: Species
  progress: number
  mature: boolean
  readySince: number | null
}

export interface Plot {
  open: boolean
  level: BedLevel
  plant: Plant | null
  policy?: PlotPolicy
}

export const productionModes = ['fruit','seed','wholesale'] as const
export interface ProductionAssignment {
  species:Species
  profile:Profile
  mode:typeof productionModes[number]
}
export interface ProductionBed {
  assignment:ProductionAssignment|null
  plant:Plant|null
}
export interface PassiveState {
  beds:ProductionBed[]
  basket:HarvestBatch[]
  seeds:SeedPack[]
  rng:number
  checkpoint:number|null
  labSeconds:number
}

export const plotModes = ['manual','commercial','seed','breeding','support'] as const
export type PlotMode = typeof plotModes[number]
export interface PlotPolicy {
  mode: PlotMode
  priority: number
  harvest: boolean
  replant: {species:Species; profile:Profile}|null
  target: number
}
export interface GreenhouseCross {
  id:number
  parents:number[]
  parentProfiles:Profile[]
  species:Species
  profile:Profile|null
  quote?:CrossSnapshot
  startsAt:number
  readyAt:number
  collected:boolean
}
export interface CrossSnapshot {
  recipeId:string|null
  parentSpecies:Species[]
  cost:number
  chance:number
  failures:number
  guarantee:number
  weights:number[]
  migrated?:true
}
export interface GreenhouseClone {
  id:number
  parent:number
  species:Species
  profile:Profile
  startsAt:number
  readyAt:number
}
export const buyers = ['baker','merchant','florist','alchemist','botanist','collector'] as const
export interface OrderRequirement {
  kind:'fruit'|'seed'
  count:number
  species?:Species
  tier?:number
  rarity?:Rarity
  trait?:Positive
  clean?:boolean
}
export interface Order {
  id:number
  buyer:typeof buyers[number]
  requirements:OrderRequirement[]
  reward:number
}
export interface CollectionRecord {
  species:Species
  rarity:Rarity
  profile:Profile
  planted:number
  harvested:number
  profiles:Profile[]
}

export interface Decoration {
  id: number
  type: DecorType
  slot: string | null
}

export type SaleStrategy = 'quick' | 'balanced' | 'profit' | 'custom'
export interface TradingPolicy {
  strategy:SaleStrategy
  minimum:number
  overflow:boolean
  reserveOrders:boolean
}

export type Letter = keyof typeof import('../../config/story.json')['letters']
export interface GameState {
  /** Optional v1 extension. A pre-Stage 07 garden has no rewards claimed. */
  story?: {version:1; received:Letter[]; sunAt:number; folios?:string[]; adAt?:number}
  passive:PassiveState
  trading:TradingPolicy
  schemaVersion: typeof saveVersion
  market: MarketState
  balanceVersion: number
  playTime: number
  nextId: number
  coins: number
  development: DevelopmentState
  plots: Plot[]
  nursery: Plant[]
  decorations: Decoration[]
  basketLevel: number
  basket: HarvestBatch[]
  helperLevel: HelperLevel
  autoSell: boolean
  harvestRemaining: number
  sellRemaining: number
  sold: boolean
  firstHarvest: boolean
  firstExtraction: boolean
  firstSeedPlanting: boolean
  firstPropagation: boolean
  planted: Species[]
  revealed: Hybrid[]
  seeds: Record<Species,number>
  variants:SeedPack[]
  failures:Record<Hybrid,number>
  research:ResearchState
  rng:number
  lang: Lang
  musicMuted: boolean
  occupiedHintShown: boolean
  tutorialBranch: 'experiment'|'corner'|null
  pendingHybrid:Hybrid|null
  tutorialSkipped: boolean
  tutorialSeen: string[]
  muted: boolean
  activeIsland: IslandId
  greenhouseLevel: number
  stallLevel: number
  crosses: GreenhouseCross[]
  clones: GreenhouseClone[]
  rarityProgress: Record<string,number>
  orders: Order[]
  orderRefreshAt: number
  ordersCompleted: number
  collection: CollectionRecord[]
  achievements: string[]
  rank: number
  protectedPlants: number[]
  protectedProfiles: string[]
  favorites: string[]
  reserves: Record<string,number>
  automation: {
    enabled:boolean; replant:boolean; extractBreeding:boolean; sellSeeds:boolean; preferred:PlotMode|null
    sellFruit:boolean; saleRarity:Rarity|null; cleanup:boolean
  }
}
export type BulkItem =
  | {type:'sellHarvest';id:number;count:number}
  | {type:'extractSeeds';id:number;count:number}
  | {type:'sellSeeds';species:Species;profile:Profile;count:number}
  | {type:'plant';plot:number;species:Species;replaceId?:number;stock?:Profile}
export type EvolutionCommand =
  | {type:'assignProduction';slot:number;assignment:ProductionAssignment|null}
  | {type:'moveProduction';slot:number;id:number;direction:'in'|'out'}
  | {type:'collectProduction'}
  | {type:'upgradeGreenhouse'|'upgradeStall';target:number}
  | {type:'startCross';parents:number[];recipeId?:string}
  | {type:'startClone'|'collectClone';id:number}
  | {type:'collectCross'|'fulfillOrder'|'declineOrder';id:number}
  | {type:'restoreBridge'}
  | {type:'travel';island:IslandId}
  | {type:'protectPlant';id:number;enabled:boolean}
  | {type:'protectProfile'|'favoriteProfile';species:Species;profile:Profile;enabled:boolean}
  | {type:'setReserve';species:Species;profile?:Profile;count:number}
  | {type:'plotPolicy';plot:number;policy:PlotPolicy}
  | {type:'plotTemplate';plots:number[];mode:PlotMode}
  | {type:'setTrading';settings:TradingPolicy}
  | {type:'setAutomation';settings:GameState['automation']}
  | {type:'bulk';commands:BulkItem[]}
export type Command =
  | {type:'bindFolio'; id:string}
  | {type:'rewardSun'}
  | {type:'receiveLetter'; id:Letter}
  | {type:'shine'; plot:number; expectedId:number}
  | {type:'buyDevelopment'; upgrade:DevelopmentUpgrade}
  | EvolutionCommand
  | BulkItem
  | {type:'buySeeds';species:Species;count:number}
  | {type:'sellMarketFruit';expectedValue:number}
  | {type:'clear'|'upgrade';plot:number}
  | {type:'harvest';plot:number;expectedId:number;cycle:number}
  | {type:'gatherReady'|'clearWithered';island:IslandId}
  | {type:'repeatPlant';plot:number;species:Species;stock:Profile}
  | {type:'cleanup';plot:number;expectedId:number}
  | {type:'store'|'compost';plot:number;expectedId:number}
  | {type:'dismissHybrid'} | {type:'tutorialBranch';branch:'experiment'|'corner'}
  | {type:'music';muted:boolean} | {type:'skipTutorial'|'showOccupiedHint'|'restartTutorial'}
  | {type:'tutorialSeen';id:string}
  | {type:'studyFirstHybrid'}
  | {type:'return';plot:number;id:number}
  | {type:'move';from:number;to:number}
  | {type:'upgradeHelper'; target:Exclude<HelperLevel,0>} | {type:'buyAutoSell'}
  | {type:'buyDecor'; decor:DecorType; slot:string; replaceId:number|null}
  | {type:'placeDecor'; id:number; slot:string; replaceId:number|null}
  | {type:'storeDecor'; id:number}
  | {type:'upgradeBasket'; target:number}
  | {type:'emergencyRadish'; plot:number}
  | {type:'sound'; muted:boolean}
  | {type:'sell'|'sellReadyFruit'} | {type:'language';lang:Lang}
export interface BreedingOutcome {
  kind: 'discovery' | 'variation' | 'known' | 'failed'
  parents: Species[]
  species: Species
  seed?: SeedPack
  parentProfiles?:readonly Profile[]
}

export type Result = {ok:true; events:string[]; obtained?:SeedPack[]; breeding?:BreedingOutcome[]} | {ok:false;reason:string}

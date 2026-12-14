import content from '../../../config/content.v2.json'
export const D=content
export type Species=typeof D.plants[number]
export const P:Record<string,Species>=Object.fromEntries(D.plants.map(p=>[p.id,p]))
export interface Genome {species:string;rarity:number;traits:string[];defect:string|null}
export interface Plant extends Genome {
  id:number;progress:number;mature:boolean;cycle:number;protected:boolean
  readyAt:number|null; yield:number;seed:boolean
}
export interface Bed {region:string;index:number;level:number;plant:Plant|null;auto:boolean;replant:string|null}
export interface Stack extends Genome {id:number;count:number;protected:boolean;price:number}
export interface Slot {plant:Plant|null;mode:'fruit'|'seed';species:string|null;remainder:number}
export interface Line {species:string;count:number;rarity?:number;trait?:string}
export interface Order {id:number;lines:Line[];reward:number;refreshAt:number}
export interface Job {id:number;parents:number[];snapshots:Genome[];result:Genome;recipe:string|null;end:number;cost:number;weights:number[]}
export interface GameState {
  rng:number;nextId:number;time:number;active:number;coins:number;leaves:number
  region:string;regions:string[];beds:Bed[];seeds:Stack[];fruit:Stack[];storage:Plant[]
  slots:Slot[];bufferFruit:Stack[];bufferSeeds:Stack[]
  lab:number;nursery:number;helper:number;basket:number
  helperOptions:{harvest:boolean;replant:boolean;sell:boolean;extract:boolean;second:string}
  helperAt:number;helperStatus:string
  orders:Order[];reserved:number|null;rescued:boolean
  obtained:string[];matured:string[];records:string[];recipes:string[];firstHarvest:string[]
  jobs:Job[];pity:Record<string,number>;knowledge:string[]
  stats:{planted:number;harvested:number;sold:number;orders:number;experiments:number;cleanTriple:boolean}
  projects:string[];decor:string[];placements:Record<string,string>;achievements:string[]
  day:number;daily:number[];pending:number;adAt:number;ads:number
}
export const common=(species:string):Genome=>({species,rarity:0,traits:[],defect:null})
export const uid=(s:GameState)=>s.nextId++
export function random(s:GameState){
  s.rng=(Math.imul(s.rng,1664525)+1013904223)>>>0
  return s.rng/4294967296
}
export const same=(a:Genome,b:Genome)=>a.species===b.species&&a.rarity===b.rarity&&a.defect===b.defect&&a.traits.join()===b.traits.join()
export const busy=(s:GameState,id:number)=>s.jobs.some(j=>j.end>s.time&&j.parents.includes(id))
export const allPlants=(s:GameState)=>[...s.beds,...s.slots].flatMap(b=>b.plant?[b.plant]:[]).concat(s.storage)
export function createState(seed=1):GameState {
  const b=D.starter
  const s:GameState={
    rng:seed>>>0,nextId:1,time:0,active:0,coins:b.coins,leaves:b.leaves,region:b.region,regions:[b.region],
    beds:D.regions.flatMap(r=>Array.from({length:r.width*r.height},(_,index)=>({index,region:r.id,
      level:r.id===b.region&&r.startOpen.includes(index)?1:0,plant:null,auto:true,replant:null}))),
    seeds:[],fruit:[],storage:[],slots:[],bufferFruit:[],bufferSeeds:[],
    lab:b.labLevel,nursery:b.nurseryLevel,helper:b.helperLevel,basket:1,
    helperOptions:{harvest:true,replant:false,sell:false,extract:false,second:b.region},helperAt:0,helperStatus:'',
    orders:[],reserved:null,rescued:false,obtained:Object.keys(b.seeds),matured:[],records:[],recipes:[],firstHarvest:[],
    jobs:[],pity:{},knowledge:[],stats:{planted:0,harvested:0,sold:0,orders:0,experiments:0,cleanTriple:false},
    projects:[],decor:[],placements:{},achievements:[],day:0,daily:[0,0,0,0],pending:0,adAt:0,ads:0
  }
  for(const [species,count] of Object.entries(b.seeds))s.seeds.push({...common(species),id:uid(s),count,protected:false,price:0})
  s.orders.push({id:uid(s),lines:[{species:'radish',count:3}],reward:18,refreshAt:0})
  return s
}

import { D,P,allPlants,common,createState,type GameState } from './domain/model'
import { farm,neighbours,type FarmCommand } from './domain/garden'
import { lab,type LabCommand } from './domain/genetics'
import { addSeed,consumeFruit } from './domain/economy'
import { helperInterval,refreshOrders } from './domain/orders'
import { advance } from './domain/simulation'
import decorations from '../../config/decor.v2.json'
import progress from '../../config/progress.v2.json'
export {decorations,progress}
type Building='lab'|'nursery'|'basket'|'helper'
export type Command=FarmCommand|LabCommand|
 {type:'upgrade',building:Building}|{type:'expand'|'improve',bed:number}|{type:'travel',region:string}|
 {type:'restore',project:string}|{type:'learn',branch:string}|{type:'decorate',id:string,slot:number}|
 {type:'takeDown',id:string}|{type:'daily'}|{type:'reward',offer?:'coins'|'seeds'}
if(!Number.isSafeInteger(progress.ad.coins)||progress.ad.coins<=0||decorations.length!==30||new Set(decorations.map(d=>d.id)).size!==30||
 decorations.some(d=>!d.ru||!d.en||!d.art||!Number.isSafeInteger(d.cost)||d.cost<0||!d.cost&&!d.unlock)||
 progress.deliveries.some(d=>!P[d.species]||d.count<=0))throw Error('Invalid garden projects')
export const count=(s:GameState,region:string)=>s.beds.filter(b=>b.region===region&&b.level).length
const gen=(s:GameState,n:number)=>s.matured.filter(x=>P[x].generation===n).length
export function upgrade(s:GameState,b:Building){
 const n=s[b]+1
 const cost=(b==='basket'?D.inventory.upgradeCosts[n-1]:D[b].levelCosts[n])??0
 const missing=b==='lab'?[false,!s.stats.sold||s.matured.length<2,!gen(s,2),gen(s,2)<3,
    !gen(s,3)||s.matured.length<10,!s.regions.includes('moonwood')||gen(s,3)<3][n]:
   b==='nursery'?(n===1||n===2&&(s.matured.filter(x=>P[x].generation>1).length<2||count(s,'twilight')<8)):
   b==='helper'&&n===1
 return {cost,issue:n>5?'max':missing?b+n:cost>s.coins?'coins':''}
}
export function gate(s:GameState,region:string){
 const g=D.regions.find(r=>r.id===region)?.gate
 if(s.regions.includes(region))return {cost:0,issue:'',checks:[]}
 if(!g)return {cost:0,issue:'locked',checks:[]}
 const checks:[string,number,number][]=[
   ['lab',s.lab,g.labLevel],['plots',count(s,g.previous),g.previousPlotsOpen],
   ['natural',s.matured.filter(x=>P[x].sourceRegion==='twilight').length,g.naturalMatured??0],
   ['second',gen(s,2),g.hybridMatured??0],['species',s.matured.length,g.totalMatured??0],
   ['valley',s.matured.filter(x=>P[x].sourceRegion==='valley').length,g.valleyNaturalMatured??0],
   ['third',gen(s,3),g.generation3Matured??0]]
 return {cost:g.cost,issue:!s.regions.includes(g.previous)||checks.some(([,n,min])=>n<min)?'locked':s.coins<g.cost?'coins':'',checks:checks.filter(c=>c[2])}
}
export function bedOffer(s:GameState,i:number){
 const b=s.beds[i],r=D.regions.find(x=>x.id===b?.region)
 if(!r||!s.regions.includes(r.id)||!b.level&&!neighbours(s,i).some(j=>s.beds[j].level))return {cost:0,issue:'adjacent'}
 const cost=b.level?D.beds.upgradeCosts[b.level]:r.unlockCosts[count(s,r.id)-r.startOpen.length]
 return {cost:cost??0,issue:b.level>=5?'max':cost>s.coins?'coins':''}
}
export const branches=Object.entries(D.knowledge.branches)
export function nextNode(s:GameState,branch:string){
 const list=branches.find(([k])=>k===branch)?.[1]
 const i=list?.findIndex(n=>!s.knowledge.includes(n.id))??-1
 return i<0?null:{id:list![i].id,cost:D.knowledge.branchCosts[i]}
}
export function newGame(seed=1){
 const s=createState(seed)
 refreshOrders(s)
 return s
}
export function dayChange(s:GameState,now:number){
 const day=Math.floor(now/86400000)
 if(day<=s.day)return
 s.day=day;s.ads=0
 s.daily=[s.stats.harvested,s.matured.length+s.stats.experiments,s.stats.orders,0]
}
export function tasks(s:GameState){
 return progress.tasks.map((t,i)=>({...t,done:!!(s.daily[3]&(1<<i)),
   value:Math.min(t.amount,[s.stats.harvested,s.matured.length+s.stats.experiments,s.stats.orders][i]-s.daily[i])}))
}
export function earnedAchievements(s:GameState){
 const earned=[s.recipes.length>0,s.matured.length>=10,s.records.some(r=>!r.endsWith(':0')),
  s.records.some(r=>r.endsWith(':4')),s.stats.cleanTriple,s.regions.length>=2,s.regions.length===3,
  gen(s,4)===3,s.records.length===150,s.projects.length===3,s.recipes.length===30,s.stats.orders>=10]
 return earned.flatMap((v,i)=>v?['a'+i]:[])
}
function sync(s:GameState){
 if(allPlants(s).some(p=>p.mature&&!p.defect&&p.traits.length===3))s.stats.cleanTriple=true
 for(const id of earnedAchievements(s))if(!s.achievements.includes(id))s.achievements.push(id)
 for(const d of decorations)if(!s.decor.includes(d.id)&&(s.achievements.includes(d.unlock)||s.projects.includes(d.unlock)))s.decor.push(d.id)
 for(const [i,t] of tasks(s).entries())if(!t.done&&t.value>=t.amount){
  s.daily[3]|=1<<i
  s.pending+=t.reward+(s.daily[3]===7?progress.bonus:0)
 }
}
export function tick(s:GameState,seconds:number,offline=false){
 advance(s,seconds,offline)
 sync(s)
}
function pay(s:GameState,offer:{issue:string,cost:number}){
 if(offer.issue)throw Error(offer.issue)
 if(!Number.isSafeInteger(offer.cost)||s.coins<offer.cost)throw Error('coins')
 s.coins-=offer.cost
}
function apply(s:GameState,c:Command){
 switch(c.type){
  case 'upgrade':{
   const b=c.building
   pay(s,upgrade(s,b));s[b]++
   if(b==='lab'&&s.lab===1)s.nursery=1
   while(s.slots.length<D.nursery.productionBeds[s.nursery])s.slots.push({plant:null,species:null,remainder:0,mode:'fruit'})
   if(b==='helper')s.helperAt=s.active+helperInterval(s)
   return
  }
  case 'improve': case 'expand':{
   if(!!s.beds[c.bed]?.level!==(c.type==='improve'))throw Error('stale')
   pay(s,bedOffer(s,c.bed));s.beds[c.bed].level++;return
  }
  case 'travel':{
   pay(s,gate(s,c.region));s.region=c.region
   if(!s.regions.includes(c.region)){
    s.regions.push(c.region)
    const r=D.regions.find(r=>r.id===c.region)!
    for(const b of s.beds)if(b.region===r.id&&r.startOpen.includes(b.index))b.level=1
    refreshOrders(s)
   }
   return
  }
  case 'learn':{
   const n=nextNode(s,c.branch)
   if(!n||s.leaves<n.cost)throw Error('leaves')
   s.leaves-=n.cost;s.knowledge.push(n.id)
   if(n.id==='helper'&&s.helper)s.helperAt=s.active+helperInterval(s)
   return
  }
  case 'restore':{
   const i=D.projects.findIndex(p=>p.id===c.project),p=D.projects[i],d=progress.deliveries[i]
   if(!p||s.projects.includes(c.project)||!s.matured.includes(p.species))throw Error('locked')
   pay(s,{cost:p.cost,issue:''});consumeFruit(s,d.species,d.count);s.projects.push(c.project);return
  }
  case 'takeDown':case 'decorate':{
   const d=decorations.find(d=>d.id===c.id)
   if(!d)throw Error('invalid')
   for(const [key,id] of Object.entries(s.placements))if(id===d.id)delete s.placements[key]
   if(c.type==='takeDown')return
   if(!Number.isInteger(c.slot)||c.slot<0||c.slot>9)throw Error('invalid')
   if(!s.decor.includes(c.id)){pay(s,{cost:d.cost,issue:d.unlock?'locked':''});s.decor.push(c.id)}
   s.placements[s.region+':'+c.slot]=d.id;return
  }
  case 'daily':
   if(!s.pending)throw Error('empty')
   s.coins+=s.pending;s.pending=0;return
  case 'reward':
   if(s.ads>=progress.ad.limit||s.active<s.adAt)throw Error('limit')
   s.ads++;s.adAt=s.active+progress.ad.cooldown
   if(c.offer==='coins')s.coins+=progress.ad.coins
   else addSeed(s,common(progress.ad.species),progress.ad.count)
   return
  case 'experiment':case 'claim':return lab(s,c)
  default:return farm(s,c)
 }
}
export function execute(state:GameState,command:Command){
 try{
  const draft=structuredClone(state)
  apply(draft,command);sync(draft)
  if([draft.coins,draft.leaves,draft.nextId,draft.pending].some(n=>n<0||!Number.isSafeInteger(n)))throw Error('limit')
  return {ok:true,state:draft,error:'',events:[command.type]}
 }catch(e){return {ok:false,state,error:e instanceof Error?e.message:'invalid',events:[]}}
}

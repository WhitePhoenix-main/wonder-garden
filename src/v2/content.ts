import type {D} from './domain/model'
export function validate(data:typeof D) {
 const check=(test:boolean)=>{if(!test)throw Error('Invalid garden catalog')}
 const {plants,recipes,genetics:g,regions,knowledge}=data
 const seen=new Set<string>()
 check(data.schema==='wonder-garden-v2-content'&&plants.length===30&&recipes.length===30&&data.families.length===9)
 for(const p of plants){
  check(!seen.has(p.id)&&/^[a-z_]+$/.test(p.id)&&data.families.includes(p.family)&&!!p.name.en&&!!p.name.ru)
  check([p.firstGrowthSec,p.fruitCount,p.fruitPrice].every(n=>Number.isSafeInteger(n)&&n>0))
  check((p.generation===1)===(p.seedBuyPrice!==null&&p.seedBuyPrice>0&&regions.some(r=>r.id===p.sourceRegion)))
  check((p.lifecycle==='single')===(p.regrowthSec===0))
  seen.add(p.id)
 }
 const pairs=new Set<string>()
 check(new Set(recipes.map(r=>r.id)).size===30)
 for(const r of recipes){
  const key=[...r.parents].sort().join()
  const child=plants.find(p=>p.id===r.result)
  check(!!child&&!pairs.has(key)&&[2,3].includes(r.parents.length)&&new Set(r.parents).size===r.parents.length)
  check(r.parents.every(id=>seen.has(id)&&plants.find(p=>p.id===id)!.generation<child!.generation))
  check(r.cost>0&&r.durationSec>0&&r.minLabLevel>=(r.parents.length===3?4:1)&&r.minLabLevel<=5)
  pairs.add(key)
 }
 for(const p of plants)check(recipes.filter(r=>r.result===p.id&&r.kind==='main').length===Number(p.generation>1))
 check(g.rarityMatrix.length===5&&g.rarities.length===5)
 g.rarityMatrix.forEach((row,i)=>{check(row.length===5);row.forEach((a,j)=>check(a.length===5&&a.every(v=>v>=0)&&a.reduce((n,x)=>n+x,0)===100&&a.join()===g.rarityMatrix[j][i].join()))})
 check(regions.length===3&&regions.reduce((n,r)=>n+r.width*r.height,0)===40)
 for(const r of regions)check(r.startOpen.length===4&&new Set(r.startOpen).size===4&&r.unlockCosts.length===r.width*r.height-4&&r.unlockCosts.every(v=>v>0))
 check(Object.values(knowledge.branches).flat().length===12)
 for(const a of [data.lab.levelCosts,data.nursery.levelCosts,data.helper.levelCosts,data.helper.intervalSec,data.lab.slots,data.nursery.productionBeds])check(a.length===6&&a.every(n=>Number.isSafeInteger(n)&&n>=0))
}

import pages from '../../config/folios.json'
import { isSpecies, speciesIds } from './config'
import { availableTraits, rules, traits, changeStock, stockCount } from './genetics'
import { positives, rarities, type GameState, type Positive, type Profile, type Result } from './model'

// A species contributes at most one stamp. Two traits must coexist in one genome.
const starter:Profile = {rarity:'uncommon',plus:['early'],minus:null}
export const folios=pages.map(page=>{
  const pool=page.species.length ? page.species.filter(isSpecies) : [...speciesIds]
  const wanted=positives.filter(t=>page.traits.includes(t))
  if (!/^[a-z]+$/.test(page.id) || new Set(pages.map(p=>p.id)).size!==pages.length ||
      ![page.coins,page.leaves,page.need,page.rank].every(v=>Number.isSafeInteger(v)&&v>=0) ||
      !rarities[page.rank] || !page.need || wanted.length!==page.traits.length ||
      (page.species.length && pool.length!==page.species.length) ||
      new Set(pool.filter(id=>wanted.every(t=>availableTraits(id).includes(t)))).size<page.need)
    throw Error('Invalid folio '+page.id)
  return {...page,pool,wanted}
})
export function portfolio(s:GameState) {
  return folios.map(page=>{
    const found=page.pool.filter(id=>s.collection.some(row=>row.species===id &&
      rarities.indexOf(row.rarity)>=page.rank && row.profiles.some(p=>
        (!page.clean||!p.minus) && page.wanted.every(t=>traits(p).includes(t)))))
    return {...page,found,complete:found.length>=page.need,paid:s.story?.folios?.includes(page.id)??false}
  })
}
export function bindFolio(s:GameState,id:string):Result{
  const page=portfolio(s).find(p=>p.id===id)
  if(!page?.complete||page.paid)return {ok:false,reason:'letterLocked'}
  const gift=id==='sun'
  if(!Number.isSafeInteger(s.coins+page.coins)||!Number.isSafeInteger(s.development.leaves+page.leaves)||
    (gift&&!Number.isSafeInteger(stockCount(s,'strawberry',starter)+1))) return {ok:false,reason:'invalidQuantity'}
  const story=s.story??={version:1,received:[],sunAt:0}
  ;(story.folios??=[]).push(id)
  s.coins+=page.coins
  s.development.leaves+=page.leaves
  if(gift) changeStock(s,'strawberry',starter,1)
  return {ok:true,events:['FolioBound','Reward'],obtained:gift?[{species:'strawberry',...starter,count:1}]:[]}
}

// Marginal probabilities conditional on obtaining a seed. No game RNG consumed.
export function forecastTraits(species:Parameters<typeof availableTraits>[0],parents:Profile[],weights:readonly number[],chance:number,guided=false){
  const pool=availableTraits(species)
  const donor=new Set(parents.flatMap(traits))
  const odds=new Map<Positive,number>()
  const total=weights.reduce((a,b)=>a+b,0)
  function draw(chosen:Positive[],remaining:number,mass:number){
    if (!remaining) {
      for(const trait of chosen) odds.set(trait,(odds.get(trait)??0)+mass)
      return
    }
    const choices=pool.filter(t=>!chosen.includes(t))
    const inherited=choices.filter(t=>donor.has(t)), other=choices.filter(t=>!donor.has(t))
    const bias=inherited.length ? other.length ? chance : 1 : 0
    for(const t of choices) {
      const rate=donor.has(t)?bias/inherited.length:(1-bias)/other.length
      if(rate)draw([...chosen,t],remaining-1,mass*rate)
    }
  }
  weights.forEach((v,i)=>{if(v)draw([],rules.slots[i],v/total)})
  const flaws=parents.filter(p=>p.minus).length
  return {flaw:guided?0:flaws===0?rules.newFlaw:flaws===1?rules.oneFlaw:rules.twoFlaws,
    traits:[...odds].map(([trait,probability])=>({trait,probability,inherited:donor.has(trait)}))
      .sort((a,b)=>b.probability-a.probability)}
}

import {describe,it,expect} from 'vitest'
import {execute,initialState,advance} from '../src/game'
import {bindFolio,forecastTraits,portfolio} from '../src/game/folios'
import {newPlant} from '../src/game/state'
import {inherit,nextRandom,traits,rules,common} from '../src/game/genetics'
import {recordPlanting} from '../src/game/collection'
import {validState} from '../src/persistence/validation'
import {parseSave} from '../src/persistence/migration'
import type {Profile} from '../src/game/model'

describe('field book',()=>{
  it('exact marginal odds agree with generated seeds including the 3-slot cap',()=>{
    const rng=initialState(101)
    const a:Profile={rarity:'epic',plus:['early','seedy'],minus:'small'}
    const b:Profile={rarity:'rare',plus:['quality'],minus:null}
    const weights=[5,15,20,30,30]
    const f=forecastTraits('strawberry',[a,b],weights,rules.inheritedPlus)
    expect(rng.rng).toBe(101)
    const n=16000, counts=new Map<string,number>()
    let flaws=0
    for(let i=0;i<n;i++){
      const p=inherit(a,b,()=>nextRandom(rng),'strawberry',rules.inheritedPlus,weights)
      if(p.minus)flaws++
      for(const t of traits(p))counts.set(t,(counts.get(t)??0)+1)
    }
    for(const {trait,probability} of f.traits)expect(Math.abs(counts.get(trait)!/n-probability)).toBeLessThan(.02)
    expect(Math.abs(flaws/n-f.flaw)).toBeLessThan(.02)
    expect(f.traits.reduce((n,t)=>n+t.probability,0)).toBeCloseTo(1.85)
  })
  it('does not combine traits across profiles and never pays a page twice',()=>{
    const s=initialState(17)
    expect(bindFolio(s,'sun').ok).toBe(false)
    for(const plus of [['seedy'],['stable']] as const)
      recordPlanting(s,newPlant(1,'blueberry',{rarity:'rare',plus,minus:null}))
    const twins=()=>portfolio(s).find(f=>f.id==='twins')!
    expect(twins().complete).toBe(false)
    recordPlanting(s,newPlant(2,'blueberry',{rarity:'epic',plus:['stable','seedy'],minus:null}))
    expect(twins().complete).toBe(true)
    expect(execute(s,{type:'bindFolio',id:'twins'}).ok).toBe(true)
    const old=structuredClone(s)
    expect(bindFolio(s,'twins').ok).toBe(false)
    expect(s).toEqual(old)
  })
  it('caps an optional recharge, validates the time and one-time rewards',()=>{
    const s=initialState(2)
    execute(s,{type:'plant',plot:8,species:'radish',stock:common})
    const beam={type:'shine',plot:8,expectedId:s.plots[8].plant!.id} as const
    expect(execute(s,beam).ok).toBe(true)
    expect(execute(s,{type:'rewardSun'}).ok).toBe(true)
    expect(execute(s,beam).ok).toBe(true)
    expect(execute(s,{type:'rewardSun'}).ok).toBe(false)
    advance(s,2)
    expect(parseSave(JSON.stringify(s))).toEqual(s)
    s.story!.folios=['sun','sun']
    expect(validState(s)).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'
import { WG as g, parseSave, validState } from '../src/stage06/bridge'
import type { Command, GameState } from '../src/game/model'

const ok=(s:GameState,cmd:Command)=>{
  const result=g.execute(s,cmd)
  expect(result.ok,JSON.stringify([cmd,result])).toBe(true)
  expect(validState(s),JSON.stringify(cmd)).toBe(true)
}
function firstSale(){
  const s=g.initialState(17)
  ok(s,{type:'plant',plot:12,species:'radish',stock:g.common})
  g.advance(s,6)
  ok(s,{type:'gatherReady',island:'green'})
  ok(s,{type:'sellReadyFruit'})
  return s
}
describe('Stage 07 · garden letters',()=>{
  it('grants each reward only once, including after reload and tutorial replay',()=>{
    const s=firstSale(),coins=s.coins
    expect(s.story).toBeUndefined()
    ok(s,{type:'receiveLetter',id:'parcel'})
    expect(s.coins).toBe(coins+g.story.letters.parcel.coins)
    const saved=parseSave(JSON.stringify(s)) as GameState
    ok(saved,{type:'restartTutorial'})
    const before=structuredClone(saved)
    for(const id of ['parcel','sunrise','crown'] as const)expect(g.execute(saved,{type:'receiveLetter',id}).ok).toBe(false)
    expect(saved).toEqual(before)
    for(const bad of [{version:2},{sunAt:99999},{received:['parcel','parcel']},{received:['!']}]){
      expect(validState({...saved,story:{...saved.story,...bad}})).toBe(false)
    }
  })
  it('can grow a first hybrid from the first sale without skipping later tiers',()=>{
    const s=firstSale()
    ok(s,{type:'receiveLetter',id:'parcel'})
    ok(s,{type:'plant',species:'strawberry',plot:8,stock:g.common})
    ok(s,{type:'receiveLetter',id:'sunrise'})
    ok(s,{type:'plant',species:'sunflower',plot:9,stock:g.common})
    g.advance(s,20)
    expect(g.gardenBatchTargets(s,'green','harvest')).not.toContain(9)
    expect(g.tierProgress(s,'solar_strawberry').unlocked).toBe(false)
    expect(g.researchStatus(s,'moonberry').available).toBe(false)
    const parents=[8,9].map(i=>s.plots[i].plant!.id)
    const recipeId=g.crossing.guidedRecipe
    const offer=g.experimentQuote(s,parents,recipeId)
    expect(offer.quote?.chance).toBe(1)
    ok(s,{type:'startCross',parents,recipeId})
    const job=s.crosses[0]
    expect(g.execute(s,{type:'collectCross',id:job.id}).ok).toBe(false)
    g.catchUp(s,1000)
    expect(g.catchUp(s,81000)?.experiments).toBe(1)
    expect(g.catchUp(s,81000)).toBe(null)
    ok(s,{type:'collectCross',id:job.id})
    expect(g.execute(s,{type:'collectCross',id:job.id}).ok).toBe(false)
    ok(s,{type:'plant',plot:13,species:'solar_strawberry',stock:g.common})
    ok(s,{type:'receiveLetter',id:'gold'})
    expect(s.seeds.blueberry).toBe(1)
    ok(s,{type:'bindFolio',id:'sun'})
    const restored=parseSave(JSON.stringify(s)) as GameState
    expect(restored.variants.some(v=>v.species==='strawberry'&&v.plus?.includes('early'))).toBe(true)
    expect(g.execute(restored,{type:'bindFolio',id:'sun'}).ok).toBe(false)
    expect(s.plots[9].plant?.lives).toBe(1)
  })
  it('applies light only to growing neighbours and respects time, id and cooldown',()=>{
    const s=g.initialState(44)
    for(const plot of [8,9,12,13])ok(s,{type:'plant',plot,species:'radish'})
    g.advance(s,4)
    const snapshot=structuredClone(s)
    expect(g.execute(s,{type:'shine',plot:8,expectedId:0}).ok).toBe(false)
    expect(s).toEqual(snapshot)
    ok(s,{type:'shine',plot:8,expectedId:s.plots[8].plant!.id})
    expect(s.playTime).toBe(4)
    expect(s.plots[13].plant?.readySince).toBeNull()
    expect(g.gardenBatchTargets(s,'green','harvest')).toHaveLength(3)
    expect(s.rng).toBe(snapshot.rng)
    const restored=parseSave(JSON.stringify(s)) as GameState
    expect(g.execute(restored,{type:'shine',plot:13,expectedId:s.plots[13].plant!.id}).ok).toBe(false)
    g.advance(restored,g.story.sunlight.cooldown)
    expect(g.sunlightDelay(restored)).toBe(0)
  })
})

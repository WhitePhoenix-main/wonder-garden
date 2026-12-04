import { expect,it } from 'vitest'
import { advance, initialState, speciesInfo } from '../src/game'
import { chance, experiments, pollinationFor, researchDirections, secondsLeft } from '../src/game/queries'
import { balance, breedingTier, evolution, plotIndices } from '../src/game/config'
import { common } from '../src/game/genetics'
import { harmony } from '../src/game/decor'
import { parseSave } from '../src/persistence/migration'
import type { Command,Hybrid,Species } from '../src/game/model'
import { commit,cross,earn,wait } from './helpers'

it.each([17,42,2026])('completes all 12 species and 16 beds through public commands, sequence %i',seed=>{
  let s=initialState(seed)
  for (const plot of [12,13]) commit(s,{type:'plant',plot,species:'radish',stock:common})
  wait(s,speciesInfo.radish.cycleSec)
  commit(s,{type:'harvest',plot:12})
  const firstHarvest=s.playTime
  const firstBatch=s.basket[0]
  commit(s,{type:'extractSeeds',id:firstBatch.id,count:1})
  commit(s,{type:'cleanup',plot:12,expectedId:s.plots[12].plant!.id})
  commit(s,{type:'plant',species:'radish',plot:12,stock:common})
  commit(s,{type:'sell'})
  function pay(command:Command,cost:number){earn(s,cost);commit(s,command)}
  function open(plot:number){
    if(!s.plots[plot].open)pay({type:'clear',plot},balance.expansionCosts[s.plots.filter(b=>b.open).length-4])
  }
  function stock(species:Species){
    return s.seeds[species] ? common : s.variants.find(pack=>pack.species===species)
  }
  function plant(plot:number,species:Species){
    open(plot)
    pay({type:'plant',plot,species,stock:stock(species)},stock(species) ? 0 : speciesInfo[species].seedPrice??0)
  }
  function discover(plot:number,result:Hybrid){
    const captured=pollinationFor(s,plot)
    if (captured && captured.result!==result) {
      advance(s,secondsLeft(s,plot))
      cross(s,plot,captured.result)
    }
    for(let i=0;i<breedingTier(result).hardPity && !stock(result);i++){
      const p=s.plots[plot].plant!
      if (!p.pollination && researchDirections(s,plot).length>1) {
        commit(s,{type:'researchDirection',plot,expectedId:p.id,recipeId:result+':main'})
      }
      advance(s,secondsLeft(s,plot))
      cross(s,plot,result)
      if(!p.lives){
        commit(s,{type:'cleanup',plot,expectedId:p.id})
        plant(plot,p.species)
      }
    }
    expect(stock(result)).toBeDefined()
  }
  plant(8,'strawberry');plant(9,'sunflower')
  plant(5,'blueberry');open(4)
  discover(8,'solar_strawberry')
  expect(s.development.claimed).toEqual(expect.arrayContaining([
    'stage:1','tier:2','first-cross','hybrid:solar_strawberry','research:solar_strawberry:main'
  ]))
  const first=s.playTime
  plant(14,'solar_strawberry');plant(4,'moonflower');plant(10,'clover')
  discover(8,'moonberry');discover(5,'golden_flower');discover(10,'honey_clover')
  plant(6,'moonberry');plant(7,'golden_flower');plant(11,'honey_clover')
  expect(experiments(s,6)).toEqual([])
  pay({type:'upgradeGreenhouse',target:2},evolution.greenhouseCosts[1])
  pay({type:'upgrade',plot:6},balance.bedLevels[1].upgradeCost);discover(6,'crystal_flower')
  plant(15,'crystal_flower');pay({type:'upgrade',plot:15},balance.bedLevels[1].upgradeCost)
  expect(experiments(s,15)).toEqual([])
  pay({type:'upgrade',plot:15},balance.bedLevels[2].upgradeCost)
  open(0);open(1)
  pay({type:'upgradeGreenhouse',target:3},evolution.greenhouseCosts[2])
  const [a,b]=experiments(s,15)
  expect(a.donorId).not.toBe(b.donorId)
  commit(s,{type:'move',from:14,to:12})
  expect(pollinationFor(s,15)).toBeNull()
  commit(s,{type:'move',from:12,to:14})
  const restored=parseSave(JSON.stringify(s))
  expect(restored).toEqual(s);s=restored as typeof s
  discover(15,'star_orchid');plant(0,'star_orchid')
  for(const plot of [1,2,3])open(plot)
  expect(s.planted).toHaveLength(12);expect(s.plots.every(p=>p.open)).toBe(true)
  expect(parseSave(JSON.stringify(s))).toEqual(s)
  const completion=s.playTime

  for (const [decor,slot] of [['sakura','northwest'],['statue','northeast'],['fountain','southwest'],
    ['magic_lantern','southeast']] as const) {
    if (harmony(s,'green')>=evolution.bridge.harmony) break
    pay({type:'buyDecor',decor,slot,replaceId:null},balance.decor.find(d=>d.id===decor)!.cost)
  }
  expect(harmony(s,'green')).toBeGreaterThanOrEqual(evolution.bridge.harmony)
  commit(s,{type:'buyDevelopment',upgrade:'landscaping'})
  commit(s,{type:'buyDevelopment',upgrade:'horizons'})
  pay({type:'restoreBridge'},evolution.bridge.cost)
  expect(s.development.claimed).toEqual(expect.arrayContaining(['tier:3','tier:4','task:gardenComplete','stage:5']))
  commit(s,{type:'travel',island:'valley'})
  expect(plotIndices('valley').filter(i=>s.plots[i].open)).toHaveLength(2)
  pay({type:'plant',plot:16,species:'radish'},speciesInfo.radish.seedPrice!)
  const valleyStarted=s.playTime
  commit(s,{type:'travel',island:'green'})
  wait(s,speciesInfo.radish.cycleSec)
  expect(s.plots[16].plant!.readySince).toBeGreaterThan(valleyStarted)
  commit(s,{type:'travel',island:'valley'})
  commit(s,{type:'harvest',plot:16})
  expect(parseSave(JSON.stringify(s))).toEqual(s)
  console.log({seed,firstHarvest,firstHybrid:first,completion,bridge:s.playTime})
},10000)

it('keeps failures across reload and relocation and guarantees the sixth extraction attempt',()=>{
  const s=initialState(1);s.coins=2000
  s.sold=true
  commit(s,{type:'plant',plot:12,species:'radish',stock:common})
  commit(s,{type:'clear',plot:4})
  commit(s,{type:'clear',plot:5})
  for(const [plot,species] of [[8,'strawberry'],[9,'sunflower']] as const)commit(s,{type:'plant',plot,species})
  commit(s,{type:'plant',plot:4,species:'blueberry'})
  advance(s,12);cross(s,8,'solar_strawberry')
  for(let i=0;i<breedingTier('solar_strawberry').hardPity-1;i++){
    if (!s.plots[8].plant!.lives) {
      commit(s,{type:'cleanup',plot:8,expectedId:s.plots[8].plant!.id})
      commit(s,{type:'plant',plot:8,species:'strawberry',stock:common})
    }
    advance(s,12);commit(s,{type:'harvest',plot:8})
    const batch=s.basket[0]
    // The next sample from 1500 exceeds even the last soft-pity chance.
    s.rng=1500
    expect(commit(s,{type:'extractSeeds',id:batch.id,count:batch.count})).toContain('ExperimentFailed')
    expect(s.failures.solar_strawberry).toBe(i+1)
  }
  commit(s,{type:'move',from:8,to:9})
  const copy=parseSave(JSON.stringify(s)) as typeof s
  expect(chance(copy,'solar_strawberry')).toBe(1)
  advance(copy,12);cross(copy,9,'solar_strawberry')
  expect(copy.failures.solar_strawberry).toBe(0)
  expect(chance(copy,'solar_strawberry')).toBe(breedingTier('solar_strawberry').base)
})

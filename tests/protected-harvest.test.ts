import { expect, it } from 'vitest'
import { advance, initialState } from '../src/game'
import { protectedHarvest } from '../src/game/stock-policy'
import { parseSave } from '../src/persistence/migration'
import { commit, plantAt, reject } from './helpers'

it('can release a persisted lot lock after clearing its source, without unlocking the rest of the batch',()=>{
  const s=initialState(231)
  const ids=[8,9].map(plot=>{
    commit(s,{type:'plant',plot,species:'radish'})
    const id=plantAt(s,plot).id
    commit(s,{type:'protectPlant',id,enabled:true})
    advance(s,7)
    commit(s,{type:'harvest',plot})
    commit(s,{type:'cleanup',plot,expectedId:id})
    return id
  })
  const saved=parseSave(JSON.stringify(s))
  if (!saved || saved==='future') throw new Error('Failed to restore protected fruit')
  expect(saved.basket).toHaveLength(1)
  const batch=saved.basket[0]
  const sell={type:'sellHarvest',id:batch.id,count:batch.count} as const
  reject(saved,sell,'protectedItem')
  reject(saved,{type:'protectPlant',id:ids[0],enabled:true},'stalePlant')
  commit(saved,{type:'protectPlant',id:ids[0],enabled:false})
  expect(protectedHarvest(saved,batch)).toBe(true)
  reject(saved,{type:'protectPlant',id:ids[0],enabled:false},'stalePlant')
  commit(saved,{type:'protectPlant',id:ids[1],enabled:false})
  expect(protectedHarvest(saved,batch)).toBe(false)
  commit(saved,sell)
  expect(saved.basket).toHaveLength(0)
})

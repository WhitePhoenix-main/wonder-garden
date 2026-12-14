import {describe,expect,it} from 'vitest'
import {execute,newGame,progress} from '../src/v2/application'
import {coinOffer,dock,resources} from '../src/v2/ui/meadow'

describe('Garden controls',()=>{
 it('exposes coin actions even offline without offering a fake ad',()=>{
  const s=newGame()
  expect(resources(s)).toMatch(/data-act="bonus".*?\+<\/b>/)
  for(const body of [coinOffer(s,false,false),coinOffer(s,true,true)]){
   expect(body).toContain('data-act="market"')
   expect(body).not.toContain('data-act="reward"')
  }
  expect(coinOffer(s,true,false)).toContain('data-act="reward"')
 })
 it('keeps the active garden action in the middle and provides a way back from other pages',()=>{
  const s=newGame()
  const main=dock(s,'garden',id=>id,'<button>Plant</button>')
  expect(main).not.toContain('data-act="garden"')
  expect(main).toMatch(/market.*?lab.*?Plant.*?book.*?bag/)
  expect(dock(s,'market',id=>id)).toContain('data-act="garden"')
 })
 it('awards only the selected product and shares the cooldown and daily cap',()=>{
  const s=newGame()
  const won=execute(s,{type:'reward',offer:'coins'})
  expect(won.ok).toBe(true)
  expect(won.state.coins).toBe(s.coins+progress.ad.coins)
  expect(won.state.seeds).toEqual(s.seeds)
  expect(coinOffer(won.state,true,false)).not.toContain('data-act="reward"')
  for(const offer of ['coins','seeds'] as const)expect(execute(won.state,{type:'reward',offer}).ok).toBe(false)
  const ready={...won.state,active:won.state.adAt}
  const seeds=execute(ready,{type:'reward',offer:'seeds'})
  expect(seeds.ok).toBe(true)
  expect(seeds.state.coins).toBe(ready.coins)
  expect(seeds.state.seeds).not.toEqual(ready.seeds)
  const limit={...ready,ads:progress.ad.limit}
  expect(execute(limit,{type:'reward',offer:'coins'}).ok).toBe(false)
  expect(coinOffer(limit,true,false)).not.toContain('data-act="reward"')
 })
})

import {describe,expect,it} from 'vitest'
import {newGame,execute} from '../src/v2/application'
import {common} from '../src/v2/domain/model'
import {addStack,availableFruit} from '../src/v2/domain/economy'
import {cycleSeconds} from '../src/v2/domain/garden'
import {bedPage,decorPage,seedsFor} from '../src/v2/ui/pages'
import {lobby,awards,preferences} from '../src/v2/ui/lobby'
import {lang,language} from '../src/v2/ui/kit'

describe('RC2 player interface',()=>{
 it('displays the local title and only one icon on the primary menu action',()=>{
  const previous=lang
  try{
   for(const locale of ['ru','en'] as const){
    language(locale)
    for(const saved of [true,false]){
     const html=lobby(newGame(),saved,false)
     expect(html).toContain(locale==='ru'?'rc2-logo-ru.webp" alt="Сад чудес"':'rc2-logo.webp" alt="Wonder Garden"')
     expect(html).not.toContain('data-act="language"')
     const play=html.split('data-act="play"')[1].split('</button>')[0]
     expect(play.match(/<img /g)).toHaveLength(1)
     expect(play).toContain('rc2-play.webp')
     expect(html.match(/rc2-m5-sow.webp/g)?.length??0).toBe(saved?1:0)
    }
   }
  }finally{language(previous)}
 })
 it('keeps file operations and destructive actions out of settings',()=>{
  const cfg={music:true,sound:true,reduced:false,low:false,labels:false,tips:true}
  for(const playing of [true,false]){
   const page=preferences(newGame(),playing,cfg)
   expect(page).not.toMatch(/saveRow|JSON|data-act="(reset|import|export)"/)
   expect(page.match(/role="switch"/g)).toHaveLength(6)
   expect(page).toContain('data-act="language"')
   expect(page).toContain('data-act="guide"')
  }
 })
 it('keeps the correct unlocks and progress together on the awards panel',()=>{
  const s=newGame()
  s.achievements.push('a1','a3')
  const page=awards(s)
  expect(page.match(/class="card won"/g)).toHaveLength(2)
  expect(page.match(/class="card locked"/g)).toHaveLength(10)
  expect(page).toContain('aria-valuenow="2"')
 })
 it('distinguishes a new garden from a saved one and respects reduced motion',()=>{
  const s=newGame()
  const front=lobby(s,false,true)
  expect(front).toContain('data-act="guide"')
  expect(front).not.toContain('data-act="reset"')
  const resume=lobby(s,true,false)
  expect(resume).toContain('data-act="awards"')
  expect(resume).toContain('4/40')
  expect(resume).not.toContain('class="mote"')
 })
 it('shows only fruit available for a monument, without spending reserved produce',()=>{
  const s=newGame()
  addStack(s,s.fruit,common('radish'),9,4000)
  s.reserved=s.orders[0].id
  expect(availableFruit(s,'radish')).toBe(6)
  s.fruit[0].protected=true
  expect(availableFruit(s,'radish')).toBe(0)
  expect(s.fruit[0].count).toBe(9)
 })
 it('previews the time on the actual bed without mutating the plant or consuming its seed',()=>{
  const s=newGame()
  s.beds[12].level=4
  s.knowledge.push('soil')
  const seed=common('radish')
  const estimate=cycleSeconds(s,12,seed)
  expect(estimate).toBeLessThan(15)
  expect(s.beds[12].plant).toBeNull()
  const planted=execute(s,{type:'plant',beds:[12],genome:seed})
  expect(planted.ok).toBe(true)
  expect(cycleSeconds(planted.state,12)).toBeCloseTo(estimate)
 })
 it('marks a single suggested species and shows a price for missing seeds',()=>{
  const s=newGame()
  const page=bedPage(s,12,[8,9,12,13],seedsFor(s),'radish')
  expect(page.match(/sow-card suggested/g)).toHaveLength(1)
  expect(page).toContain('rc2-coin.webp')
  expect(page).not.toContain('Infinity')
 })
 it('keeps already owned decorations separate from purchasable items',()=>{
  const s=newGame()
  s.decor.push('d0')
  expect(decorPage(s,1)).toContain('data-arg="d0"')
  expect(decorPage(s,2)).not.toContain('data-arg="d0"')
  expect(decorPage(s,0)).toContain('data-arg="d0"')
 })
})

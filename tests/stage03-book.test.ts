import { expect, it } from 'vitest'
import { crossingQuote, startCross } from '../src/game/greenhouse'
import { greenhousePanel } from '../src/ui/panels/evolution'
import { initialState, newPlant } from '../src/game/state'
import { common } from '../src/game/genetics'
import { stockPlantingIssue } from '../src/game/queries'
import { geneticsPanel } from '../src/ui/panels/genetics'
import { breedingResult } from '../src/ui/panels/breeding-result'
import { almanacPanel, catalogDefaults } from '../src/ui/panels/almanac'
import { inventoryFilterTotals } from '../src/ui/inventory'
import { bookDialog } from '../src/ui/panels/book-dialog'

it('renders each preview without consuming resources or selecting a nursery specimen',()=>{
  const state=initialState(29)
  const original=structuredClone(state)
  for(const slots of [[null,null],['radish',null],['radish','strawberry']] as const){
    const screen=geneticsPanel(state,'selection','solar_strawberry:main',[43,71],slots)
    expect(screen.includes('20%')).toBe(slots.every(Boolean))
    expect(screen).not.toContain('data-action="cross-start"')
  }
  expect(bookDialog(state,{kind:'parent',tier:4,draft:null,slot:0})).toContain('Нет подходящих растений')
  expect(bookDialog(state,{kind:'preview'})).not.toContain('data-action="plant-reward"')
  expect(state).toEqual(original)
})

it('rechecks the original profile, reserves and bed occupancy after confirmation',()=>{
  const state=initialState(29)
  const i=state.plots.findIndex(p=>p.open)
  state.seeds.radish=1
  expect(stockPlantingIssue(state,i,'radish',common)).toBeNull()
  state.reserves.radish=1
  expect(stockPlantingIssue(state,i,'radish',common)).toBe('seedReserved')
  state.seeds.radish=0
  expect(stockPlantingIssue(state,i,'radish',common)).toBe('noSeeds')
  state.plots[i].plant=newPlant(state.nextId++,'radish')
  expect(stockPlantingIssue(state,i,'radish',common)).toBeTruthy()
  state.plots[i].plant!.lives=0
  expect(stockPlantingIssue(state,i,'radish',common)).toBe('deadPlant')
  state.plots[i].open=false
  expect(stockPlantingIssue(state,i,'radish',common)).toBe('plotClosed')
})

it('counts visible species independently of plantings and combines catalogue filters',()=>{
  const state=initialState(29)
  expect(bookDialog(state,{kind:'progress'})).toContain('<b>2 / 12</b> · 17%')
  const filters={...catalogDefaults(),rarity:'legendary' as const,opened:false}
  expect(almanacPanel(state,2,'strawberry','plant',filters)).toContain('Ничего не найдено')
  const hidden=almanacPanel(state,4,null,'plant',{...catalogDefaults(),opened:false})
  expect(hidden).toContain('data-recipe="star_orchid:main"')
  expect(hidden).not.toContain('portrait_star_orchid.png')
})

it('restores a pending discovery without inventing seed stock or offering the wrong profile',()=>{
  const state=initialState(29)
  state.revealed=['moonberry']
  const result=()=>breedingResult(state,[],'moonberry')
  expect(result()).toContain('data-result-kind="discovery"')
  expect(result()).not.toContain('data-action="plant-reward"')
  state.seeds.moonberry=1
  expect(result()).toContain('data-action="plant-reward"')
  state.variants.push({species:'moonberry',count:1,rarity:'uncommon',plus:['early'],minus:null})
  expect(result()).not.toContain('data-action="plant-reward"')
})

it('explains invalid paid research before the command can spend coins',()=>{
  const state=initialState(29)
  state.greenhouseLevel=2
  const a=newPlant(state.nextId++,'strawberry')
  const b=newPlant(state.nextId++,'radish')
  state.nursery.push(a,b)
  const parents:[number,number]=[a.id,b.id]
  const controls=()=>greenhousePanel(state,parents)[0]
  expect(controls()).toContain('Выберите экземпляры одного вида.')
  expect(controls()).toMatch(/data-action="cross-start"[^>]+disabled/)
  expect(startCross(state,parents)).toEqual({ok:false,reason:'invalidParents'})
  b.species=a.species
  state.coins=crossingQuote(state,a,b).cost-1
  const before=structuredClone(state)
  expect(controls()).toContain('Недостаточно монет')
  expect(startCross(state,parents)).toEqual({ok:false,reason:'noCoins'})
  expect(state).toEqual(before)
})

it('uses the same current filter for stock totals and the inventory preview',()=>{
  const state=initialState(29)
  state.seeds.radish=0
  state.seeds.strawberry=4
  state.variants.push({species:'solar_strawberry',count:24,rarity:'rare',plus:['early'],minus:null})
  const filters={tier:2,rarity:'rare' as const,filter:'all',sort:'quantity' as const,favorite:false,minimum:1,search:'Солнечная'}
  expect(inventoryFilterTotals(state,'seeds',{...filters,favoriteOnly:false})).toEqual({lots:1,quantity:24})
  expect(bookDialog(state,{kind:'stock',filters,seeds:true})).toContain('Партий 1 · Семян 24')
  expect(bookDialog(state,{kind:'stock',filters:{...filters,favorite:true},seeds:true})).toContain('Партий 0 · Семян 0')
})

it('uses an accurate dismissal label and keeps queued results accessible',()=>{
  const state=initialState(29)
  const failed={kind:'failed',species:'solar_strawberry',parents:['strawberry','sunflower']} as const
  const known={...failed,kind:'known' as const}
  expect(breedingResult(state,[{...failed,parents:[...failed.parents]}],undefined)).toContain('Продолжить')
  expect(breedingResult(state,[known,known].map(outcome=>({...outcome,parents:[...outcome.parents]})),undefined)).toContain('Следующий результат')
})

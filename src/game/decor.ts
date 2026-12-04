import { developmentDecorSlot, hasDevelopment } from './development'
import type { Command, Decoration, GameState, IslandId, Result } from './model'
import { balance, decorInfo, decorIsland, evolution, isDecorSlot, isDecorType, plotCount, plotIndices, speciesInfo } from './config'

export function decorationAt(state:GameState, slot:string): Decoration | undefined {
  return state.decorations.find(item => item.slot === slot)
}

export function decorUnlocked(state:GameState): boolean {
  return hasDevelopment(state,'landscaping') || state.planted.some(id => speciesInfo[id].generation > 0)
}

export function decorSlotUnlocked(state:GameState,slot:string):boolean {
  if (!isDecorSlot(slot)) return false
  if (slot===developmentDecorSlot) return hasDevelopment(state,'landscaping')
  return state.planted.some(id=>speciesInfo[id].generation>0) &&
    (decorIsland(slot)==='green' || state.plots.length>plotCount)
}

export function harmony(state:GameState,id?:IslandId): number {
  if (!id) return harmony(state,'green')+harmony(state,'valley')
  const {plants, decorations, buildings} = harmonySources(state,id)
  return plants + decorations + buildings
}

export function harmonySources(state:GameState,id:IslandId) {
  if (id==='valley' && state.plots.length<=plotCount) return {plants:0,decorations:0,buildings:0}
  const plants = new Set(plotIndices(id).flatMap(i => {
    const plant=state.plots[i]?.plant
    return plant && plant.lives>0 ? [plant.species] : []
  }))
  const decorations = new Set(state.decorations.flatMap(d => d.slot !== null && decorIsland(d.slot)===id ? [d.type] : []))
  return {
    plants:[...plants].reduce((sum,species)=>sum+speciesInfo[species].harmony,0),
    decorations:[...decorations].reduce((sum,type)=>sum+decorInfo[type].harmony,0),
    buildings:id==='green' ? balance.buildingHarmony * (Number(state.revealed.length>0) + Number(state.autoSell)) : evolution.independenceHarmony
  }
}

export function harmonyGrowth(state:GameState,id:IslandId):number {
  if (state.greenhouseLevel<2) return 1
  const local=harmony(state,id)
  return 1+evolution.harmonyGrowth[balance.harmonyMilestones.filter(goal=>local>=goal).length]
}

type DecorCommand = Extract<Command, {type:'buyDecor'|'placeDecor'|'storeDecor'}>

export function decorate(state:GameState, command:DecorCommand): Result {
  if (!decorUnlocked(state)) return {ok:false,reason:'decorLocked'}
  if (command.type === 'storeDecor') {
    const item = state.decorations.find(d => d.id === command.id && d.slot !== null)
    if (!item) return {ok:false,reason:'decorChanged'}
    item.slot = null
  } else {
    if (!decorSlotUnlocked(state,command.slot)) return {ok:false,reason:'invalidSlot'}
    const displaced = decorationAt(state,command.slot)
    if ((displaced?.id ?? null) !== command.replaceId) return {ok:false,reason:'decorChanged'}
    if (command.type === 'buyDecor') {
      if (!isDecorType(command.decor)) return {ok:false,reason:'invalidDecor'}
      const cost = decorInfo[command.decor].cost
      if (state.coins < cost) return {ok:false,reason:'noCoins'}
      if (displaced) displaced.slot = null
      state.coins -= cost
      state.decorations.push({id:state.nextId++,type:command.decor,slot:command.slot})
    } else {
      const item = state.decorations.find(d => d.id === command.id)
      if (!item || item === displaced) return {ok:false,reason:'decorChanged'}
      if (displaced) displaced.slot = item.slot
      item.slot = command.slot
    }
  }
  return {ok:true,events:['DecorChanged']}
}

import { adjacent, plotCount, plotIsland, isHybrid, isSpecies, story } from './config'
import { rewardFirstGrowth } from './development'
import type { GameState, Letter, Result } from './model'

// Individual goals stay independent. A collector need not complete merchant orders.
export const letterIds = Object.keys(story.letters) as Letter[]
function progress(state:GameState, id:Letter):number {
  switch (id) {
    case 'parcel': return Number(state.sold)
    case 'sunrise': return Number(state.planted.includes('strawberry') && state.sold)
    case 'gold': return Number(state.planted.includes('solar_strawberry') && state.planted.includes('strawberry'))
    case 'branches': return state.planted.filter(isHybrid).length
    case 'orchard': return state.ordersCompleted
    case 'rainbow': case 'crown': return state.collection.length
    case 'valley': return Number(state.plots.length>plotCount)
  }
}

export function letters(state:GameState) {
  return letterIds.map(id=>{
    const reward=story.letters[id], count=Math.min(reward.goal,progress(state,id))
    const claimed=state.story?.received.includes(id)??false
    return {id,reward,count,claimed,ready:!claimed && count===reward.goal}
  })
}

function journal(state:GameState) {
  return state.story??={version:1,received:[],sunAt:0}
}

export function receiveLetter(state:GameState,id:Letter):Result {
  const page=letters(state).find(row=>row.id===id)
  if (!page?.ready) return {ok:false,reason:'letterLocked'}
  const {coins,seeds}=page.reward
  const bundles=Object.entries(seeds)
  if(!Number.isSafeInteger(state.coins+coins) ||
    !bundles.every(([s,n])=>isSpecies(s) && Number.isSafeInteger(state.seeds[s]+n)))
    return {ok:false,reason:'invalidQuantity'}
  for(const [s,n] of bundles) if(isSpecies(s)) state.seeds[s]+=n
  state.coins+=coins
  journal(state).received.push(id)
  return {ok:true,events:['LetterOpened:'+id,'Reward']}
}

export function sunlightDelay(state:GameState) {
  return Math.max(0,Math.ceil((state.story?.sunAt??0)-state.playTime))
}

export function sunlightTargets(state:GameState,plot:number) {
  const center=state.plots[plot]?.plant
  if(!Number.isInteger(plot) || !center?.lives || center.readySince!==null ||
     plotIsland(plot)!==state.activeIsland) return []
  return [plot,...adjacent(plot)].filter(i=>{
    const p=state.plots[i]?.plant
    return p?.lives && p.readySince===null
  })
}

// No advancing the market, lab or helper clocks. No extra fruit or RNG rolls.
export function shine(state:GameState,plot:number,expectedId:number):Result {
  const targets=sunlightTargets(state,plot)
  if (!targets.length || state.plots[plot]?.plant?.id!==expectedId) return {ok:false,reason:'stalePlant'}
  if (sunlightDelay(state)) return {ok:false,reason:'sunRest'}
  for (const i of targets) {
    const p=state.plots[i].plant!
    p.progress=Math.min(1,p.progress+story.sunlight.fraction)
    if (p.progress>=1-1e-10) {
      p.progress=1
      if(!p.mature) rewardFirstGrowth(state,p.species)
      p.mature=true
      p.readySince=state.playTime
    }
  }
  journal(state).sunAt=state.playTime+story.sunlight.cooldown
  return {ok:true,events:['Sunlight',...targets.map(i=>'Sunbeam:'+i)]}
}

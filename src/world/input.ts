import Phaser from 'phaser'
import { decorSlotUnlocked } from '../game/decor'
import type { IslandId } from '../game/model'
import type { WorldView } from '../runtime/presentation'
import { decorPosition, gridAt, halfHeight, halfWidth, harvestMarker, harvestMarkerRadius, islandForPlot, islandFromView, mapFor, plotAt, type Point } from './geometry'

interface IslandInput {
  size(): {width:number; height:number}
  view(): WorldView|null
  blocked(): boolean
  toWorld(point:Point):Point
  markerMetrics(): {scale:number;mobile:boolean}
  zoom(factor:number,from:Point,to?:Point):void
  pan(delta:Point):void
  nursery():void
  market():void
  helper():void
  objectAt(point:Point):'helper'|'market'|'nursery'|'bridge'|null
  bridge():void
  inspect(plot:number):void
  pick(plot:number):void
  pickDecor(slot:string):void
}

export function bindInput(canvas: HTMLCanvasElement, input:IslandInput): () => void {
  canvas.style.touchAction = 'none'
  canvas.style.display = 'block'
  const controller = new AbortController()
  const { signal } = controller
  const points = new Map<number, Point>()
  let start: Point | null = null
  let startIndex: number | null = null
  let startSlot: string | null = null
  let startIsland: IslandId | null = null
  let pinch = false
  let moved = false

  const position = (event: MouseEvent): Point => {
    const rect = canvas.getBoundingClientRect()
    const size = input.size()
    return {
      x: (event.clientX - rect.left) * size.width / rect.width,
      y: (event.clientY - rect.top) * size.height / rect.height,
    }
  }
  function decorSlot(point:Point):string|null {
    const view=input.view()
    if (!view) return null
    const island = islandFromView(view)
    return mapFor(island).decorSlots.find(slot => {
      if (!decorSlotUnlocked(view.state,slot.id)) return false
      const center = decorPosition(island,slot)
      return Math.abs(point.x-center.x)/halfWidth + Math.abs(point.y-center.y)/halfHeight <= 1
    })?.id ?? null
  }
  function clear(): void {
    const captured = [...points.keys()]
    points.clear()
    start = startIndex = startSlot = null
    startIsland = null
    pinch = moved = false
    for (const id of captured) {
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
    }
  }
  function harvestAt(point:Point,island:IslandId,view:WorldView|null):number {
    let best=-1
    const {scale,mobile}=input.markerMetrics()
    let nearest=harvestMarkerRadius(island,mobile)
    view?.state.plots.forEach((plot,index)=>{
      const plant=plot.plant
      if (plant?.readySince==null || !plant.lives || islandForPlot(index)!==island) return
      const pos=harvestMarker(index)
      const distance=Math.hypot((point.x-pos.x)/scale,(point.y-pos.y)*scale)
      if (distance>nearest) return
      nearest=distance
      best=index
    })
    return best
  }
  canvas.addEventListener('pointerdown',event => {
    if (input.blocked() || event.button !== 0 || points.size >= 2) return
    const p = position(event)
    points.set(event.pointerId,p)
    canvas.setPointerCapture(event.pointerId)
    if (points.size > 1) {
      pinch = true
      return
    }
    start = p
    startIsland = islandFromView(input.view())
    const world = input.toWorld(p)
    startSlot = input.view()?.decorEditing ? decorSlot(world) : null
    startIndex = input.view()?.decorEditing ? null : plotAt(world,startIsland)
  }, {signal})
  canvas.addEventListener('pointermove',event => {
    if (input.blocked()) { clear(); return }
    const prior = points.get(event.pointerId)
    if (!prior || !start) return
    if (islandFromView(input.view()) !== startIsland) { clear(); return }
    const point = position(event)
    points.set(event.pointerId,point)
    if (points.size === 2) {
      const other = [...points.entries()].find(([id]) => id !== event.pointerId)![1]
      const oldDist = Math.max(4,Math.hypot(prior.x-other.x,prior.y-other.y))
      const newDist = Math.max(4,Math.hypot(point.x-other.x,point.y-other.y))
      input.zoom(newDist / oldDist,midpoint(prior,other),midpoint(point,other))
      return
    }
    if (pinch) return
    const wasMoved = moved
    moved ||= Math.hypot(point.x-start.x,point.y-start.y) >= 6
    if (!moved) return
    const from = wasMoved ? prior : start
    input.pan({x:point.x-from.x,y:point.y-from.y})
  }, {signal})
  canvas.addEventListener('pointerup',event => {
    if (input.blocked()) { clear(); return }
    if (!points.delete(event.pointerId)) return
    const point = position(event)
    if (points.size !== 0) return
    if (!pinch && !moved && start && startIsland === islandFromView(input.view()) &&
      Math.hypot(point.x-start.x,point.y-start.y) < 6) {
      const world = input.toWorld(point)
      const {x,y} = gridAt(world)
      const map=mapFor(startIsland)
      const view = input.view()
      const marker=harvestAt(world,startIsland,view)
      const object=input.objectAt(world)
      if (view?.decorEditing) {
        if (startSlot!==null && startSlot===decorSlot(world)) input.pickDecor(startSlot)
      } else if (marker>=0 && view?.mode==='garden' && !view.shovel &&
          marker===harvestAt(input.toWorld(start),startIsland,view)) input.pick(marker)
      else if (startIndex!==null && startIndex===plotAt(world,startIsland)) input.pick(startIndex)
      else if (object) input[object]()
      else if (startIsland==='valley' && x===map.bridge.x && y===map.bridge.y) input.bridge()
    }
    clear()
  }, {signal})
  canvas.addEventListener('pointercancel',clear,{signal})
  canvas.addEventListener('contextmenu',event=>{
    event.preventDefault()
    if (input.blocked()) return
    const plot=plotAt(input.toWorld(position(event)),islandFromView(input.view()))
    if (plot!==null) input.inspect(plot)
  },{signal})
  canvas.addEventListener('lostpointercapture',event => {
    if (points.has(event.pointerId)) clear()
  }, {signal})
  canvas.addEventListener('wheel',event => {
    event.preventDefault()
    if (input.blocked()) return
    const horizontal=event.shiftKey || Math.abs(event.deltaX)>Math.abs(event.deltaY)
    if (horizontal && !event.ctrlKey) {
      const unit=event.deltaMode===1 ? 16 : event.deltaMode===2 ? input.size().width : 1
      input.pan({x:-(event.deltaX || event.deltaY)*unit,y:0})
      return
    }
    input.zoom(event.deltaY > 0 ? 0.88 : 1.14,position(event))
  }, {signal,passive:false})
  window.addEventListener('blur',clear,{signal})
  document.addEventListener('visibilitychange',clear,{signal})
  return () => {
    clear()
    controller.abort()
  }
}

function midpoint(a: Point,b: Point): Point {
  return { x: (a.x+b.x)/2, y: (a.y+b.y)/2 }
}

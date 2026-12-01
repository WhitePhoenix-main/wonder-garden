import { island, plotCount, valley } from '../game/config'
import type { IslandId } from '../game/model'

export const halfWidth = island.tileWidth / 2
export const halfHeight = island.tileHeight / 2

export type Point = { x: number; y: number }
type Footprint = Point & { width:number; height:number; id:string }

// Artboard registration is shared by scenery, camera targets and input.
export function gardenArtPoint(x:number,y:number):Point {
  const scale=1366/1672
  return {x:x*scale-732,y:y*scale}
}
export const greenGround=gardenArtPoint(0,72)
export const greenBed = {x:-301.5,y:226,stepX:134,stepY:80.75,scale:1.04,halfWidth:64,halfHeight:38}
const greenRowStart = (row:number) => greenBed.x+(row%2===0 ? -1 : 1)*greenBed.stepX/4
export const greenFieldWidth = (island.plotWidth-.5)*greenBed.stepX+2*greenBed.halfWidth
export const greenBridge = {x:238,y:430}
export const greenShore = gardenArtPoint(1400,548)
export const greenTeaserEast = 792
// Register the far post at (81, 672) in the 562 x 1033 shore artwork.
export const shoreArtScale=.58
export function shorePoint(x:number,y:number):Point {
  return {x:greenShore.x+(x-81)*shoreArtScale,y:greenShore.y+(y-672)*shoreArtScale}
}
export const greenFogLabel=shorePoint(177.5,396.5)
export const greenHelper = gardenArtPoint(344.5,451)

export const bridgeLandings = {
  near:gardenArtPoint(1180,538), far:greenShore,
}
const greenStructures = {
  greenhouse:gardenArtPoint(512,205),
  stall:gardenArtPoint(969,215),
}
const greenSlots: Readonly<Record<string,Point>> = {
  southwest:{x:-446,y:230}, southeast:{x:-389,y:459},
  northwest:{x:314,y:246}, northeast:{x:302,y:369},
}

export const mapFor = (id: IslandId) => id === 'valley' ? valley : island
export const firstPlot = (id: IslandId) => id === 'valley' ? plotCount : 0
export const islandForPlot = (index: number): IslandId => index < plotCount ? 'green' : 'valley'

export function islandFromView(view: { state: { activeIsland?: IslandId } } | null): IslandId {
  return view?.state.activeIsland ?? 'green'
}

export function iso(x: number, y: number): Point {
  return { x: (x - y) * halfWidth, y: (x + y) * halfHeight }
}

export function plotPosition(index: number): Point {
  const id = islandForPlot(index)
  const map = mapFor(id)
  const local = index - firstPlot(id)
  if (id==='green') {
    const row=map.plotHeight-1-Math.floor(local/map.plotWidth)
    return {
      x:greenRowStart(row)+local%map.plotWidth*greenBed.stepX,
      y:greenBed.y+row*greenBed.stepY,
    }
  }
  return iso(map.plotOrigin.x + local % map.plotWidth,
    map.plotOrigin.y + Math.floor(local / map.plotWidth))
}

export function structurePosition(id:IslandId, structure: Footprint): Point {
  const point = id==='green' && greenStructures[structure.id as keyof typeof greenStructures]
  return point || iso(structure.x+(structure.width-1)/2,structure.y+(structure.height-1)/2)
}

export function decorPosition(id:IslandId, slot:Point & {id:string}): Point {
  return (id==='green' && greenSlots[slot.id]) || iso(slot.x,slot.y)
}

export function harvestMarker(index:number): Point {
  const pos = plotPosition(index)
  if (islandForPlot(index)==='valley') return {x:pos.x+27,y:pos.y-47}
  return {x:pos.x+greenStatusOffset(index,29),y:pos.y-25}
}

// Keep the outer plot's status on the inner shoulder in the portrait crop.
export const greenStatusOffset = (index:number,offset:number) =>
  index%island.plotWidth===island.plotWidth-1 ? -offset : offset

export const harvestMarkerRadius = (island:IslandId,mobile = false) => island==='green' ? (mobile ? 30 : 25) : 16

export function gridAt(point: Point): Point {
  return {
    x: Math.round((point.x / halfWidth + point.y / halfHeight) / 2),
    y: Math.round((point.y / halfHeight - point.x / halfWidth) / 2),
  }
}

export function plotAt(point: Point, id: IslandId = 'green'): number | null {
  const map = mapFor(id)
  if (id==='green') {
    const screenRow = Math.round((point.y-greenBed.y-5)/greenBed.stepY)
    const col = Math.round((point.x-greenRowStart(screenRow))/greenBed.stepX)
    const row = map.plotHeight-1-screenRow
    if (col<0 || row<0 || col>=map.plotWidth || row>=map.plotHeight) return null
    const index = row*map.plotWidth+col
    const center = plotPosition(index)
    const onBed = Math.abs(point.x-center.x)/greenBed.halfWidth + Math.abs(point.y-center.y-5)/greenBed.halfHeight <= 1.04
    return onBed ? index : null
  }
  const cell = gridAt(point)
  const x = cell.x - map.plotOrigin.x
  const y = cell.y - map.plotOrigin.y
  if (x < 0 || y < 0 || x >= map.plotWidth || y >= map.plotHeight) return null
  return firstPlot(id) + y * map.plotWidth + x
}

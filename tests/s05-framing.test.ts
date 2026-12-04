import { expect, it } from 'vitest'
import { island, plotCount } from '../src/game/config'
import { initialState } from '../src/game'
import { parseSave } from '../src/persistence/migration'
import { boundGardenFocus, gardenBridgeFrame, gardenFrame, gardenPanelFrame } from '../src/world/framing'
import { bridgeLandings, decorPosition, greenBed, greenShore, harvestMarker, harvestMarkerRadius, plotAt, plotPosition } from '../src/world/geometry'

it.each([[1366,768],[390,844],[844,390]])('frames the S05 field and can reveal the far footing at %i×%i', (width,height) => {
  const viewport = {width,height}
  const {center,zoomX,zoomY,portrait} = gardenFrame('green',viewport)
  const right = width / (2*zoomX)
  const down = height / (2*zoomY)
  for (let index=0; index<plotCount; index++) {
    const point = plotPosition(index)
    expect(plotAt(point)).toBe(index)
    const sideMargin = portrait ? 22 : greenBed.halfWidth
    expect(Math.abs(point.x-center.x)+sideMargin).toBeLessThan(right)
    expect(Math.abs(point.y-center.y)+greenBed.halfHeight).toBeLessThan(down)
  }
  if (portrait) expect(center.x+right).toBeLessThan(greenShore.x)
  else expect(center.x+right).toBeGreaterThan(greenShore.x)
  const pan = boundGardenFocus('green',{x:10000,y:center.y},viewport,zoomX)
  expect(pan.x+right).toBeGreaterThan(greenShore.x)
  expect(pan.x-center.x).toBeGreaterThan(70)
  expect(pan.x-right).toBeLessThan(portrait ? 575 : 0)
})

it.each([[390,844],[360,640],[844,390],[667,375]])('keeps sprite proportions and the stagger at %i×%i', (width,height) => {
  const {center,zoomX,zoomY} = gardenFrame('green',{width,height})
  expect(zoomX).toBe(zoomY)
  if (width>height) expect(center.x).toBe(gardenFrame('green',{width:1366,height:768}).center.x)
  let previousX = 0
  let previousY = 0
  for (let row=0; row<island.plotHeight; row++) {
    const position = plotPosition((3-row)*4)
    const x = width/2+(position.x-center.x)*zoomX
    const y = height/2+(position.y-center.y)*zoomY
    expect(y).toBeGreaterThan(65)
    expect(y + greenBed.halfHeight*zoomY).toBeLessThan(height-(width>height ? 70 : 85))
    if (row) {
      expect(Math.abs(x-previousX)).toBeCloseTo(greenBed.stepX*zoomX/2)
      expect(y-previousY).toBeCloseTo(greenBed.stepY*zoomY)
    }
    previousX=x
    previousY=y
  }
})

it('keeps saved decor IDs attached to the original side cells and registers the new clearing', () => {
  const save=initialState(73)
  save.planted=['strawberry','sunflower','solar_strawberry']
  save.revealed=['solar_strawberry']
  const slots=['northwest','northeast','southwest','southeast'] as const
  save.decorations=slots.map(slot=>({id:save.nextId++,type:'bench',slot}))
  expect(parseSave(JSON.stringify(save))).toMatchObject({decorations:save.decorations})
  const centers=island.decorSlots.filter(slot=>slots.some(id=>id===slot.id)).map(slot=>decorPosition('green',slot))
  expect(centers.filter(pos=>pos.x<0)).toHaveLength(2)
  expect(centers.filter(pos=>pos.x>0)).toHaveLength(2)
  expect(centers.every(pos=>plotAt(pos)===null)).toBe(true)
  const clearing=island.decorSlots.find(slot=>slot.id==='garden_clearing')!
  expect(plotAt(decorPosition('green',clearing))).toBeNull()
  expect(island.decorSlots.find(slot=>slot.x===8 && slot.y===4)?.id).toBe('northwest')
})

it.each([[1366,768],[390,844],[844,390]])('fits the decoration diamonds in build mode at %i×%i', (width,height) => {
  const {center,zoomX,zoomY} = gardenFrame('green',{width,height},true)
  for (const slot of island.decorSlots) {
    const point=decorPosition('green',slot)
    expect((Math.abs(point.x-center.x)+island.tileWidth/2)*zoomX).toBeLessThan(width/2)
    expect((Math.abs(point.y-center.y)+island.tileHeight/2)*zoomY).toBeLessThan(height/2)
  }
})

it('staggered rows resolve to their saved bed indices with clear gaps between them',()=>{
  for (let index=0;index<plotCount;index++) {
    const p=plotPosition(index)
    expect(plotAt(p)).toBe(index)
    if(index%4<3) {
      const side=plotPosition(index+1)
      expect(side.y).toBe(p.y)
      expect(side.x).toBeGreaterThan(p.x)
      expect(plotAt({x:(side.x+p.x)/2,y:p.y-25})).toBeNull()
    }
    if(index<12) {
      const across=plotPosition(index+4)
      expect(Math.abs(across.x-p.x)).toBe(greenBed.stepX/2)
      expect(plotAt({x:(p.x+across.x)/2,y:(p.y+across.y)/2})).toBeNull()
    }
  }
})

it('keeps harvest markers away from neighboring bed centers and one another', () => {
  const radius = harvestMarkerRadius('green',true)
  for (let i=0;i<plotCount;i++) {
    const marker=harvestMarker(i)
    for (let j=i+1;j<plotCount;j++) {
      const neighbor=plotPosition(j)
      const otherMarker=harvestMarker(j)
      expect(Math.hypot(marker.x-neighbor.x,marker.y-neighbor.y)).toBeGreaterThan(radius)
      expect(Math.hypot(marker.x-otherMarker.x,marker.y-otherMarker.y)).toBeGreaterThan(radius*2)
    }
  }
})

it.each([[1366,768,1006],[844,390,594]])('keeps the complete field left of the side panel at %i×%i', (width,height,panelLeft)=>{
  const size={width,height}
  const {center,zoomX}=gardenPanelFrame(size,panelLeft)
  expect(zoomX).toBeLessThan(gardenFrame('green',size).zoomX)
  for(let i=0;i<plotCount;i++) {
    const {x}=plotPosition(i)
    const left=width/2+(x-center.x-75)*zoomX
    const right=width/2+(x-center.x+75)*zoomX
    expect(left).toBeGreaterThan(0)
    expect(right).toBeLessThan(panelLeft)
  }
})

it.each([[1366,768],[390,844],[844,390]])('frames both ends of the bridge after repair at %i×%i', (width,height)=>{
  const {focus,zoomX,zoomY}=gardenBridgeFrame({width,height})
  for (const point of Object.values(bridgeLandings)) {
    expect(Math.abs(point.x-focus.x)*zoomX).toBeLessThan(width/2-20)
    expect(Math.abs(point.y-focus.y)*zoomY).toBeLessThan(height/2-74)
  }
})

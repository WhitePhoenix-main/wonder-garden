import type { IslandId } from '../game/model'
import { bridgeLandings, greenBed, greenBridge, greenFieldWidth, greenTeaserEast, type Point } from './geometry'

interface Viewport { width:number; height:number }

export type MobileGardenLayout = 'portrait'|'landscape'
export function mobileGardenLayout({width,height}:Viewport):MobileGardenLayout|null {
  if (height>width && width<=650) return 'portrait'
  return height<=500 ? 'landscape' : null
}

export function gardenFrame(island: IslandId, {width,height}: Viewport, building = false) {
  const mobile = mobileGardenLayout({width,height})
  const portrait = mobile==='portrait'
  const short = mobile==='landscape'
  if (island==='green') {
    // Fit the staggered field while retaining the proportions of the terrain and sprites.
    const cropDesktop = !mobile && !building && width>=901 && width/height<1366/768
    const landscapeScale = Math.min(width/844,height/390)
    const zoomX = portrait ? (building ? Math.min(width/1060,height/660) : Math.min(width/622,height/840)) :
      short ? (building ? Math.max(width/1410,Math.min(width/1330,height/712)) : .53*landscapeScale) :
      cropDesktop ? Math.min(width/1095,height/768) : Math.min(width/1366,height/768)
    return {
      center: {
        x:portrait ? (building ? -63 : -103) : cropDesktop ? -732+width/(2*zoomX) : -49,
        y:portrait ? (building ? 383 : 374) : short && !building ? 359 : 384,
      },
      zoomX,zoomY:zoomX,
      portrait,
    }
  }
  const zoom = portrait
    ? Math.min(width / (building ? 1020 : 498), height / 660)
    : Math.max(width / 1290, Math.min(width / 1150, height / (short ? 618 : 760)))
  return {
    center: {
      x:64,y:portrait ? 307 : short ? 232 : 258,
    },
    zoomX:zoom,zoomY:zoom,
    portrait,
  }
}

export function gardenPanelFrame(size:Viewport,panelLeft:number) {
  const frame=gardenFrame('green',size)
  if (size.width>900 && size.height>500) {
    const zoom=Math.min(frame.zoomX*.89,panelLeft/890)
    const fieldCenter=greenBed.x+1.5*greenBed.stepX
    const halfField=greenFieldWidth/2
    const nearBridgeTarget=panelLeft-45
    const aim=greenBridge.x+(size.width/2-nearBridgeTarget)/zoom
    const min=fieldCenter+halfField+(size.width/2-panelLeft+16)/zoom
    const max=fieldCenter-halfField+(size.width/2-18)/zoom
    return {
      ...frame,zoomX:zoom,zoomY:zoom,
      center:{x:Math.min(max,Math.max(min,aim)),y:385},
    }
  }
  const zoomX=Math.min(frame.zoomX,Math.max(1,panelLeft-24)/1206)
  return {
    ...frame,zoomX,zoomY:frame.zoomY*zoomX/frame.zoomX,
    center:{
      x:-53+(size.width-panelLeft)/(2*zoomX),
      y:frame.center.y+104*(frame.zoomX-zoomX),
    },
  }
}

export function gardenBridgeFrame(size:Viewport) {
  const frame=gardenFrame('green',size)
  const {near,far}=bridgeLandings
  const magnification=Math.min(1,size.width/(420*frame.zoomX))
  const zoomX=frame.zoomX*magnification
  const focus=boundGardenFocus('green',{
    x:size.width>=1100 ? far.x-size.width*.245/zoomX : (near.x+far.x)/2,
    y:frame.portrait?(near.y+far.y)/2:frame.center.y,
  },size,zoomX)
  return {focus,zoomX,zoomY:frame.zoomY*magnification,magnification}
}

export function boundGardenFocus(island: IslandId, point: Point, {width,height}: Viewport, zoom: number, building = false,
  panelCenter?:Point): Point {
  const {center,portrait} = gardenFrame(island,{width,height},building)
  const half = width / (2*zoom)
  const bridgeFocus=width>=1100 ? bridgeLandings.far.x-width*.245/zoom : bridgeLandings.far.x
  const right = island === 'green' ? Math.max(bridgeFocus,panelCenter?.x ?? center.x,greenTeaserEast-half) : center.x+310
  const left = center.x-(portrait ? 375 : 180)
  const x = Math.min(right,Math.max(left,point.x))
  const vertical = island==='green' && x>greenBridge.x+65 ? 78 : portrait ? 205 : 164
  return {
    x,
    y:Math.min(center.y+vertical,Math.max(center.y-vertical,point.y)),
  }
}

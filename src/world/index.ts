import Phaser from 'phaser'
import { isSpecies, speciesInfo } from '../game/config'
import type { IslandId } from '../game/model'
import type { World, WorldView } from '../runtime/presentation'
import { bridgeLandings, greenDecorSign, greenFogLabel, islandForPlot, islandFromView, mapFor, plotPosition, structurePosition, type Point } from './geometry'
import { IslandScene } from './IslandScene'
import { bindInput } from './input'
import { missingArt } from './art'
import { boundGardenFocus, gardenBridgeFrame, gardenFrame, gardenPanelFrame, mobileGardenLayout } from './framing'

type Targets=Pick<import('../runtime/presentation').UI,'pick'|'pickDecor'|'nursery'|'market'|'bridge'|'helper'|'inspect'>
export function createWorld(host: HTMLElement, targets:Targets, onLoad:(progress:number|null,error?:boolean)=>void): World {
  let view: WorldView | null = null
  let current: IslandScene | null = null
  let removeInput: (() => void) | undefined
  const measure = () => ({ width: Math.max(1,host.clientWidth), height: Math.max(1,host.clientHeight) })
  let size = measure()
  const pixelRatio=()=>Math.min(2,Math.max(1,window.devicePixelRatio || 1))
  let renderScale=pixelRatio()
  const renderSize=()=>({width:Math.round(size.width*renderScale),height:Math.round(size.height*renderScale)})
  const cssZoom=(camera:Phaser.Cameras.Scene2D.Camera)=>({
    zoomX:camera.zoomX/renderScale,zoomY:camera.zoomY/renderScale,
  })
  function resizeCanvas(game:Phaser.Game) {
    const render=renderSize()
    if (game.scale.width!==render.width || game.scale.height!==render.height) game.scale.resize(render.width,render.height)
    game.canvas.style.width=`${size.width}px`
    game.canvas.style.height=`${size.height}px`
  }
  const cameraState = () => ({focus:{x:0,y:0},magnification:1,atHome:true,shore:0})
  const cameras = {green:cameraState(),valley:cameraState()}
  let buildCamera = cameraState()
  let plotCamera: ReturnType<typeof cameraState>|null = null
  let panelEdge: number|null = null
  let building = false
  let islandId:IslandId = 'green'
  const activeCamera = () => building ? buildCamera : plotCamera ?? cameras[islandId]
  const updateCamera = (): void => {
    if (!current) return
    const panelFrame = panelEdge!==null ? gardenPanelFrame(size,panelEdge) : null
    const frame = panelFrame ?? gardenFrame(islandId,size,building)
    const lens = activeCamera()
    const camera = current.cameras.main
    const zoomX = frame.zoomX * lens.magnification
    const zoomY = frame.zoomY * lens.magnification
    lens.focus = boundGardenFocus(islandId,lens.atHome ? frame.center : lens.focus,size,zoomX,building,panelFrame?.center)
    camera.setZoom(zoomX*renderScale,zoomY*renderScale).centerOn(lens.focus.x,lens.focus.y)
    current.shoreTarget=islandId==='green' && !building && !plotCamera ? lens.shore : 0
    const style=host.parentElement?.style
    if (style) {
      const signX=size.width/2+(greenDecorSign.x-lens.focus.x)*zoomX
      const signY=size.height/2+(greenDecorSign.y-lens.focus.y)*zoomY
      style.setProperty('--decor-sign-x',signX+'px')
      style.setProperty('--decor-sign-y',signY+'px')
      style.setProperty('--decor-sign-visibility',signX>83 && signX<size.width-83 && signY>88 && signY<size.height-100 ? 'visible' : 'hidden')
      const farX=size.width/2+(bridgeLandings.far.x-lens.focus.x)*zoomX
      style.setProperty('--deck-end',farX+'px')
      style.setProperty('--deck-fade-width',110*zoomX+'px')
      style.setProperty('--home-veil',String(islandId==='green' ? 1-current.shoreTarget : 0))
      style.setProperty('--horizon-opacity',String(current.shoreTarget))
      style.setProperty('--shore-sign-width',`${Phaser.Math.Clamp(183*zoomX,114,234)}px`)
      style.setProperty('--shore-x',`${size.width/2+(greenFogLabel.x-lens.focus.x)*zoomX}px`)
      style.setProperty('--shore-y',`${size.height/2+(greenFogLabel.y-lens.focus.y)*zoomY}px`)
      style.setProperty('--shore-caption-opacity',String(Phaser.Math.Clamp((current.shoreTarget-.28)/.72,0,1)))
      style.setProperty('--shore-caption-visibility',current.shoreTarget>.28 ? 'visible' : 'hidden')
    }
  }

  function changeZoom(factor: number, from: Point, to = from): void {
    if (!current || !Number.isFinite(factor)) return
    const viewCamera = activeCamera()
    const {focus,magnification} = viewCamera
    const camera = current.cameras.main
    const {zoomX,zoomY} = cssZoom(camera)
    const halfX = size.width / 2
    const halfY = size.height / 2
    const target = Phaser.Math.Clamp(magnification * factor, 0.72, 3.4)
    const factorBack = magnification / target
    focus.x += ((from.x - halfX) - (to.x - halfX)*factorBack) / zoomX
    focus.y += ((from.y - halfY) - (to.y - halfY)*factorBack) / zoomY
    viewCamera.magnification = target
    viewCamera.atHome = false
    updateCamera()
  }

  function projectBounds(point: Point, width: number, top: number, bottom: number): DOMRect | null {
    if (!current) return null
    const camera = current.cameras.main
    const {focus} = activeCamera()
    const canvas = game.canvas.getBoundingClientRect()
    const scaleX = camera.zoomX * canvas.width / camera.width
    const scaleY = camera.zoomY * canvas.height / camera.height
    const centerX = canvas.left + canvas.width / 2 + (point.x - focus.x) * scaleX
    const centerY = canvas.top + canvas.height / 2 + (point.y - focus.y) * scaleY
    const left = Math.max(canvas.left, centerX - width * scaleX / 2)
    const right = Math.min(canvas.right, centerX + width * scaleX / 2)
    const upper = Math.max(canvas.top, centerY - top * scaleY)
    const lower = Math.min(canvas.bottom, centerY + bottom * scaleY)
    if (right - left < 12 || lower - upper < 12) return null
    return new DOMRect(left, upper, right - left, lower - upper)
  }

  class WorldScene extends IslandScene {
    preload() {
      this.load.on(Phaser.Loader.Events.PROGRESS,onProgress)
      this.load.once(Phaser.Loader.Events.COMPLETE,() => this.load.off(Phaser.Loader.Events.PROGRESS,onProgress))
      super.preload()
    }

    create() {
      const missing = missingArt(this)
      if (missing.length) {
        console.error('Missing garden textures',missing)
        onLoad(null,true)
        return
      }
      super.create()
      current = this
      this.renderScale=renderScale
      resizeCanvas(this.game)
      this.setMobileLayout(mobileGardenLayout(size))
      updateCamera()
      removeInput = bindInput(this.game.canvas, {
        size: () => size,
        view: () => view,
        blocked: () => host.inert,
        toWorld: point => {
          const {zoomX,zoomY}=cssZoom(this.cameras.main)
          const {focus} = activeCamera()
          return {
            x: focus.x + (point.x - size.width / 2) / zoomX,
            y: focus.y + (point.y - size.height / 2) / zoomY
          }
        },
        markerMetrics: () => this.markerMetrics(),
        zoom: changeZoom,
        pan: delta => {
          const {zoomX,zoomY} = cssZoom(this.cameras.main)
          const lens = activeCamera()
          const {focus} = lens
          lens.atHome = false
          focus.x -= delta.x / zoomX
          focus.y -= delta.y / zoomY
          if (islandId==='green' && delta.x!==0) {
            const offset=focus.x-gardenFrame('green',size).center.x
            lens.shore=Phaser.Math.SmoothStep(offset,4,61)
          }
          updateCamera()
        },
        ...targets,
        objectAt:point=>this.hitObject(point)
      })
      if (view) this.paint(view)
      onLoad(null)
    }
  }

  const onProgress = (progress:number) => onLoad(progress)
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    ...renderSize(),
    parent: host,
    transparent: true,
    render: { antialias: true },
    input: { mouse: false, touch: false, keyboard: false },
    audio: { noAudio: true },
    banner: false,
    scene: WorldScene,
  })
  const resize = () => {
    const next = measure()
    const nextScale=pixelRatio()
    if (size.width===next.width && size.height===next.height && renderScale===nextScale) return
    size = next
    renderScale=nextScale
    if (game.isBooted) {
      resizeCanvas(game)
      if (current) current.renderScale=renderScale
      updateCamera()
      current?.setMobileLayout(mobileGardenLayout(size))
    }
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  window.addEventListener('resize',resize)
  return {
    focusBridge() {
      if (islandId!=='green') return
      const {focus,magnification}=gardenBridgeFrame(size)
      Object.assign(cameras.green,{atHome:false,shore:1,magnification,focus})
      updateCamera()
    },
    effects(events) {
      if (events.some(e=>e.startsWith('RecipeRevealed:'))) current?.celebrate()
      if (events.includes('BridgeRestored') && islandId==='green') {
        const {focus,magnification}=gardenBridgeFrame(size)
        Object.assign(cameras.green,{atHome:false,shore:1,magnification,focus})
        updateCamera()
        current?.beginBridgeRepair()
      }
      for (const event of events) {
        const [type, plot, species, count] = event.split(':')
        if (type === 'HelperHarvested' || type==='HelperCleaned' || type==='HelperReplanted') current?.flyToPlot(Number(plot))
        if (type==='PlantCleaned' && plot!==undefined) current?.collectEffect(Number(plot), view?.state.lang==='en' ? 'Bed cleared' : 'Грядка очищена')
        if (type === 'Harvested' && isSpecies(species)) {
          const info = speciesInfo[species]
          const name = view?.state.lang === 'en' ? info.nameEn : info.nameRu
          current?.collectEffect(Number(plot), Number(count)===0
            ? (view?.state.lang==='en' ? 'Crop failed · −1 harvest' : 'Неурожай · −1 сбор')
            : `+${count} ${name}`)
        }
      }
    },
    render(next) {
      view = next
      const nextIsland = islandFromView(next)
      if (nextIsland==='green' && islandId!==nextIsland) cameras.green=cameraState()
      if (nextIsland !== islandId || next.decorEditing!==building) {
        panelEdge = null
        plotCamera = null
        islandId = nextIsland
        building = next.decorEditing
        if (building) buildCamera = cameraState()
        updateCamera()
      }
      current?.paint(next)
    },
    plotBounds(index) {
      const plot = view?.state.plots[index]
      if (!plot || islandForPlot(index) !== islandId) return null
      return projectBounds(plotPosition(index), islandId==='green' ? 144 : 110, current?.plotPlantHeight(plot) ?? 32, 36)
    },
    structureBounds(id) {
      const map = mapFor(islandId)
      const key = id === 'market' ? 'stall' : id === 'nursery' ? 'greenhouse' : id
      const structure = map.structures.find(item => item.id === key)
      if (!structure) return null
      return projectBounds(structurePosition(islandId,structure),190,145,22)
    },
    focusPlot(index) {
      const plot = view?.state.plots[index]
      if (!plot || islandForPlot(index) !== islandId) return
      const point = plotPosition(index)
      const bounds = projectBounds(point,110,current?.plotPlantHeight(plot) ?? 32,34)
      const {portrait} = gardenFrame(islandId,size,building)
      const coveredByTip = bounds && (portrait
        ? bounds.bottom>size.height-230
        : bounds.left<235 && bounds.bottom>size.height-220)
      if (bounds && !coveredByTip && bounds.top>62 && bounds.bottom<size.height-72 &&
          bounds.left>2 && bounds.right<size.width-2) return
      const lens = activeCamera()
      lens.atHome = false
      lens.focus = {x:point.x,y:point.y + (size.height<500 ? 2 : 34)}
      updateCamera()
    },
    revealPlot(index,panel,hud=0) {
      const above = gardenFrame(islandId,size).portrait
      const open = index!==null && panel!==undefined && islandId==='green' && !building
      const nextEdge = open && !above && panel.left>0 ? panel.left : null
      if (open !== (plotCamera!==null) || nextEdge!==panelEdge) {
        panelEdge=nextEdge
        const home = cameras[islandId]
        plotCamera=!open ? null : above ? {...home,focus:{...home.focus}} : cameraState()
        updateCamera()
      }
      if (index===null || !panel || !current || !view?.state.plots[index] || islandForPlot(index) !== islandId) return
      const camera = current.cameras.main
      const lens = activeCamera()
      const pos = plotPosition(index)
      const {zoomX,zoomY} = cssZoom(camera)
      const x = (pos.x-lens.focus.x)*zoomX + size.width/2
      const y = (pos.y-lens.focus.y)*zoomY + size.height/2
      const marginX = (islandId==='green' ? 64 : 46)*zoomX
      const marginTop = (view.state.plots[index].plant ? 70 : 30)*zoomY
      const right = above ? size.width-9 : panel.left-12
      const bottom = above ? panel.top-10 : size.height-72
      const nextX = Phaser.Math.Clamp(x,marginX+8,Math.max(marginX+8,right-marginX))
      const nextY = Phaser.Math.Clamp(y,hud+marginTop+6,Math.max(hud+marginTop+6,bottom-28*zoomY))
      if (nextX===x && nextY===y) return
      lens.atHome = false
      lens.focus = {x:lens.focus.x+(x-nextX)/zoomX,y:lens.focus.y+(y-nextY)/zoomY}
      updateCamera()
    },
    center() {
      const lens = activeCamera()
      lens.shore = 0
      lens.atHome = true
      lens.magnification = 1
      updateCamera()
    },
    zoom(delta) {
      changeZoom(delta < 0 ? 0.8 : 1.25,{ x: size.width/2, y: size.height/2 })
    },
    destroy() {
      removeInput?.()
      observer.disconnect()
      window.removeEventListener('resize',resize)
      game.destroy(true)
      current = null
    },
  }
}

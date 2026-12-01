import { protectedProfile } from '../game/stock-policy'
import Phaser from 'phaser'
import { adjacent, plotCount, recipes } from '../game/config'
import { auraBonus, isRecipeActive, researchDirections, secondsLeft, isRecipeRevealed } from '../game/queries'
import { decorationAt } from '../game/decor'
import { rarities, type IslandId } from '../game/model'
import type { WorldView } from '../runtime/presentation'
import { buildArt, preloadArt, soilOffset, spriteOffset, spriteTop } from './art'
import { plantTexture } from './art/growth'
import { bridgeLandings, decorPosition, firstPlot, greenBed, greenBridge, greenHelper, greenStatusOffset, halfHeight, halfWidth, harvestMarker, harvestMarkerRadius, islandForPlot,
  greenGround, islandFromView, iso, mapFor, plotAt, plotPosition, structurePosition,
  type Point } from './geometry'
import { composeValleyShore, composeGardenDecor, layPath } from './scenery'
import { GardenBadge } from './garden-badge'
import { GardenBridge } from './garden-bridge'
import type { MobileGardenLayout } from './framing'

interface CellArt {
  countdown:string
  previousPlant?: number|null
  previousReady?: boolean
  previousLevel?: number
  timer: GardenBadge
  level: GardenBadge
  rarity: GardenBadge
  policy: GardenBadge
  protection: GardenBadge
  harvest: Phaser.GameObjects.Container
  lock: Phaser.GameObjects.Image
  bed: Phaser.GameObjects.Image
  bedShadow: Phaser.GameObjects.Image|null
  terrain: Phaser.GameObjects.Image[]
  plant: Phaser.GameObjects.Image
  overlay: Phaser.GameObjects.Image
}

const grades = ['', 'I', 'II', 'III', 'IV', 'V']
const rarityColor = ['#625a4b', '#3e6b47', '#3f608d', '#684982', '#8a622b']
const policyBadges = {
  manual: {symbol:'·',color:'#625a4b'},
  commercial: {symbol:'▤',color:'#855e39'},
  seed: {symbol:'●',color:'#426d53'},
  breeding: {symbol:'⇄',color:'#684982'},
  support: {symbol:'+',color:'#3f608d'},
}

function outline(layer: Phaser.GameObjects.Graphics, point: Point, color: number,
  alpha: number, fill: number, size = 0.91): void {
  const w = halfWidth * size
  const h = halfHeight * size
  const shape = [iso(-size / 2, -size / 2), { x: w, y: 0 }, { x: 0, y: h }, { x: -w, y: 0 }]
    .map(p => ({ x: point.x + p.x, y: point.y + p.y }))
  layer.fillStyle(color, fill).fillPoints(shape, true)
  layer.lineStyle(2.8, color, alpha).strokePoints(shape, true)
}

// Display sizes measured against the illustrated beds; growth still selects each stage.
const gardenPlantScales:Readonly<Record<string,number>> = {
  plant_strawberry_ripe:.64, plant_radish_ripe:.78, stage_withered:.74,
}

export class IslandScene extends Phaser.Scene {
  renderScale = 1
  private layout:MobileGardenLayout|null = null
  private get mobileLayout() { return this.islandId==='green' ? this.layout : null }

  setMobileLayout(layout:MobileGardenLayout|null) {
    this.layout=layout
  }

  hitObject(point:Point):'helper'|'market'|'nursery'|'bridge'|null {
    const above=(image:Phaser.GameObjects.Image|null,halfWidth:number,height:number,foot=0)=>
      image?.visible && Math.abs(point.x-image.x)<=halfWidth && point.y<=image.y+foot && point.y>=image.y-height
    if (above(this.helper,36,116,11)) return 'helper'
    if (above(this.greenhouse,113,153)) return 'nursery'
    if (above(this.stall,98,142)) return 'market'
    if (this.islandId === 'green' && Math.abs(point.x-greenBridge.x)<71 &&
        Math.abs(point.y-greenBridge.y)<42) return 'bridge'
    if (this.gardenBridge?.hitsBrokenLanding(point.x,point.y)) return 'bridge'
    if (this.bridgeRepaired) {
      const {near,far}=bridgeLandings
      const along=(point.x-near.x)/(far.x-near.x)
      if (along>=0 && along<=.89+.11*this.shoreOpacity && Math.abs(point.y-near.y-along*(far.y-near.y))<22) return 'bridge'
    }
    if (above(this.valleyBridge,32,25)) return 'bridge'
    return null
  }
  private islandId:IslandId = 'green'
  private cells: CellArt[] = []
  private decorations = new Map<string,Phaser.GameObjects.Image>()
  private sparks!: Phaser.GameObjects.Graphics
  private pollen!: Phaser.GameObjects.Graphics
  private pollenLinks:{from:Point;to:Point}[]=[]
  private pollenWasVisible=false
  private readonly reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)')
  private harvestEffects = new Map<number,{age:number; text:GardenBadge; stationary:boolean}>()
  private lastPaint = ''
  private highlights!: Phaser.GameObjects.Graphics
  private markers!: Phaser.GameObjects.Graphics
  private stall:Phaser.GameObjects.Image|null = null
  private helper!: Phaser.GameObjects.Image
  private helperShadow:Phaser.GameObjects.Image|null = null
  private stallShadow:Phaser.GameObjects.Image|null = null
  private greenhouseShadow:Phaser.GameObjects.Image|null = null
  private foliage:Phaser.GameObjects.Image[] = []
  private shoreMist:Phaser.GameObjects.Image|null = null
  private mistHomeX=0
  private home:Point = {x:0,y:0}
  private greenhouse:Phaser.GameObjects.Image|null = null
  private valleyBridge: Phaser.GameObjects.Image|null = null
  private gardenBridge: GardenBridge|null = null
  private bridgeRepaired = false
  shoreTarget=0
  private shoreOpacity=0
  private shoreScenery: Phaser.GameObjects.Container|null = null
  private art!: ReturnType<typeof buildArt>

  preload(): void {
    preloadArt(this)
  }

  create(): void {
    this.art = buildArt(this)
    this.composeIsland()
  }

  private composeIsland(): void {
    const map = mapFor(this.islandId)
    const offset = firstPlot(this.islandId)
    const inValley = this.islandId === 'valley'
    const { place } = this.art
    if (inValley) {
      for (const [x,y,scale] of [[-454,95,1.1],[641,70,.91],[112,763,1.38],[-470,526,0.85],[650,568,1.08]]) {
        place('cloud',{ x,y },-12,scale)
      }
      place('island_base',iso(-.5,-.5),-10)
      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          const variant = (x*x+y*5+x*y+1)%3+1
          place(`valley_grass_${variant}`,iso(x,y),-8)
        }
      }
      layPath(place,map.paths)
    } else {
      place('flowering_island',greenGround,-10)
      this.foliage=composeGardenDecor(place)
    }
    const bedScale = inValley ? .91 : greenBed.scale
    for (let i = 0; i < map.plotHeight * map.plotWidth; i++) {
      const index = offset+i
      const pos = plotPosition(index)
      const obstacle = inValley ? ['rock','weeds','stump','weeds','rock','stump'][i%6] : 'rock'
      const plant = place('stage_seed',pos,pos.y+i/1000+.1)
      const terrain = inValley
        ? [place(`obstacle_${obstacle}`,pos,pos.y,.58).setTint(0xc3b69a)]
        : []
      const level=this.label(pos.x,pos.y+(inValley?22:30),'#582803','#ffe6b6')
      this.cells.push({
        countdown:'',
        level,
        timer:inValley ? this.label(pos.x,pos.y-66,'#582803','#fff2da')
          : new GardenBadge(this,pos.x+greenStatusOffset(index,index%4===3 ? 18 : 13),pos.y-23,'#542222','#fff2da',17,true,true),
        rarity:this.label(pos.x-(inValley?31:46),pos.y-20,'#fffbed',rarityColor[0]),
        policy:this.label(pos.x+(inValley?24:38),pos.y+24,'#fffbed',policyBadges.manual.color),
        protection:this.label(pos.x-(inValley?26:42),pos.y+21,'#fffbed','#536543'),
        harvest:this.harvestBadge(index),
        lock:place(inValley?'marker_lock':'s05_ref_bed_lock',{x:pos.x,y:pos.y-(inValley?4:8)},907),
        bed: place('bed_1',pos,pos.y-.1,bedScale),
        bedShadow:inValley ? null : place('shadow_diamond',pos,-1),
        terrain,
        plant,
        overlay: place('tile_selected',pos,pos.y,inValley?1:1.11).setVisible(false),
      })
    }
    for (const structure of map.structures) {
      const pos = structurePosition(this.islandId,structure)
      const depth = pos.y
      if (structure.id === 'greenhouse') {
        if (!inValley) this.greenhouseShadow=place('shadow_round',pos,-2).setAngle(-7)
        this.greenhouse = inValley ? place('greenhouse_ruined',pos,depth,.84)
          : place('greenhouse_ruined_mirror',pos,depth)
      }
      if (structure.id === 'stall') {
        if (!inValley) this.stallShadow=place('shadow_round',pos,-2).setAngle(10)
        this.stall = inValley ? place('stall_basic',pos,depth,.87)
          : place('flower_stall',pos,depth)
      }
      if (structure.id === 'pond') place('pond',pos,-5)
    }
    const bridge = iso(map.bridge.x,map.bridge.y)
    if (inValley) {
      this.valleyBridge = place('bridge_repaired',bridge,bridge.y+30)
    } else {
      const {bank,mist}=composeValleyShore(place)
      this.shoreMist=mist
      this.mistHomeX=mist.x
      this.shoreScenery = this.add.container(0,0,[bank,mist]).setDepth(-12).setVisible(false)
      this.gardenBridge = new GardenBridge(place)
    }
    this.home = inValley ? iso(map.bridge.x+1,map.bridge.y-1) : greenHelper
    this.helper = place(inValley?'helper_leaf_1':'flower_helper',this.home,900,1).setVisible(false)
    if (!inValley) this.helperShadow=place('shadow_round',this.home,-1).setVisible(false)
    if (inValley) {
      const paths = new Set(map.paths.map(p=>p.x+','+p.y))
      const plants = [[.4,.3,.86],[8.6,.4,.91],[.45,6.45,.68],[9.1,6.9,.8]]
      const flowers = [[1,0],[3,0],[4,0],[7,0],[7,1],[8,1],[9,2],[8,3],[4,4],[5,4],[9,5],[1,6],[7,6],[1,7],[7,7]]
      const reserved = (x:number,y:number) => {
        const gx = Math.round(x), gy = Math.round(y)
        return paths.has(gx+','+gy) || plotAt(iso(x,y),'valley')!==null ||
          map.decorSlots.some(slot=>slot.x===gx && slot.y===gy) ||
          map.structures.some(p=>gx>=p.x && gx<p.x+p.width && gy>=p.y && gy<p.y+p.height)
      }
      for (const [x,y,scale] of plants) {
        if (reserved(x,y)) continue
        const pos = iso(x,y)
        place('garden_tree',pos,pos.y+.45,scale)
      }
      for (const [i,[x,y]] of flowers.entries()) {
        if (reserved(x,y)) continue
        const pos = iso(x,y)
        place(i%2 ? 'wildflowers_1' : 'wildflowers_2',pos,pos.y-1)
      }
    }
    for (const slot of map.decorSlots) {
      const pos = decorPosition(this.islandId,slot)
      this.decorations.set(slot.id,place('decor_bench',pos,pos.y + 3).setVisible(false))
    }
    this.sparks = this.add.graphics().setDepth(901)
    this.pollen = this.add.graphics().setDepth(903)
    this.highlights = this.add.graphics().setDepth(-4)
    this.markers = this.add.graphics().setDepth(900)
  }

  private switchIsland(id:IslandId) {
    this.tweens.killAll()
    for (const object of [...this.children.getChildren()]) object.destroy()
    this.islandId = id
    this.cells = []
    this.decorations.clear()
    this.harvestEffects.clear()
    this.pollenLinks=[]
    this.pollenWasVisible=false
    this.stall = this.greenhouse = null
    this.helperShadow=this.greenhouseShadow=this.stallShadow=null
    this.valleyBridge = this.gardenBridge = null
    this.bridgeRepaired = false
    this.shoreOpacity=0
    this.shoreScenery = null
    this.shoreMist=null
    this.foliage=[]
    this.lastPaint = ''
    this.composeIsland()
  }

  private label(x:number,y:number,color:string,backgroundColor:string) {
    return new GardenBadge(this,x,y,color,backgroundColor)
  }

  private harvestBadge(index:number) {
    const marker = harvestMarker(index)
    if (this.islandId==='green') {
      const fruit=this.art.place('flower_harvest',{x:0,y:0},0)
      return this.add.container(marker.x,marker.y,[fruit]).setDepth(908).setVisible(false)
    }
    const radius = harvestMarkerRadius(this.islandId)
    const plate = this.add.graphics()
      .fillStyle(0x784713,.4).fillCircle(0,2,radius)
      .fillStyle(0xffefcf,1).fillCircle(0,0,radius)
      .lineStyle(1.6,0xc67b2d).strokeCircle(0,0,radius-.5)
    const icon = this.art.place('marker_harvest',{x:0,y:0},0,1)
    return this.add.container(marker.x,marker.y,[plate,icon]).setDepth(908).setVisible(false)
  }

  markerScale() {
    const {zoomX,zoomY} = this.cameras.main
    return Math.sqrt(zoomY/zoomX)
  }

  markerMetrics() { return {scale:this.markerScale(),mobile:!!this.mobileLayout} }

  plotPlantHeight(plot:WorldView['state']['plots'][number]) {
    if (!plot.plant) return 32
    if (this.islandId==='valley') return 79
    return Math.max(50,-spriteTop(plantTexture(plot.plant))-soilOffset(plot.level).y*greenBed.scale)
  }

  celebrate() {
    if (this.greenhouse && !this.reducedMotion.matches)
      this.tweens.add({targets:this.greenhouse,alpha:.35,yoyo:true,repeat:2,duration:400})
  }

  beginBridgeRepair() { this.gardenBridge?.beginRepair() }

  flyToPlot(index:number): void {
    if (islandForPlot(index) !== this.islandId) return
    const pos = plotPosition(index)
    const x = pos.x + 24, y = pos.y - 16
    this.helperShadow?.setDepth(pos.y+.05)
    this.tweens.killTweensOf(this.helper)
    if (this.reducedMotion.matches) this.helper.setPosition(x,y)
    else this.tweens.add({ targets:this.helper, x, y, duration:360, ease:'Sine.easeOut' })
  }

  collectEffect(index:number, message:string) {
    if (islandForPlot(index) !== this.islandId) return
    const point = plotPosition(index)
    this.harvestEffects.get(index)?.text.destroy()
    const text = this.label(point.x,point.y-84,'#fff4c8','#385748').setDepth(920)
    const {zoomX,zoomY} = this.cameras.main
    text.setText(message).setScale(this.renderScale/zoomX,this.renderScale/zoomY)
    this.harvestEffects.set(index,{age:0,text,stationary:this.reducedMotion.matches})
  }

  update(time:number, dt:number) {
    const still=this.reducedMotion.matches
    if (this.helper.visible) {
      const breath=still ? 0 : Math.sin(time*2*Math.PI/4700)
      this.art.setScale(this.helper,1-.003*breath,1+.009*breath)
      this.helperShadow?.setPosition(this.helper.x+3,this.helper.y+1)
    }
    this.foliage.forEach((leaves,i)=>{
      leaves.angle=still ? 0 : 1.15*Math.sin(time*2*Math.PI/(7100+650*i)+1.4*i)
    })
    const camera = this.cameras.main
    const circular = this.markerScale()
    const scale=this.renderScale/Math.sqrt(camera.zoomX*camera.zoomY)
    if (this.gardenBridge) {
      const difference=this.shoreTarget-this.shoreOpacity
      this.shoreOpacity=this.reducedMotion.matches || Math.abs(difference)<.005
        ? this.shoreTarget : this.shoreOpacity+difference*(1-Math.exp(-dt/105))
      this.shoreScenery?.setVisible(this.shoreOpacity>0).setAlpha(this.shoreOpacity)
      if (this.shoreMist && this.shoreOpacity>0)
        this.shoreMist.x=this.mistHomeX+(still ? 0 : 16*Math.sin(time*2*Math.PI/36000))
      this.gardenBridge.render(this.bridgeRepaired,this.shoreOpacity,dt,this.reducedMotion.matches)
    }
    const markerScale = Math.min(scale,1/.57)
    const badgeScale = (badge:GardenBadge,size:number) => badge.setScale(size*circular,size/circular)
    this.cells.forEach(cell=>{
      cell.harvest.setScale(circular,1/circular)
      badgeScale(cell.level,this.islandId==='green' ? Math.max(.96,.68*scale) : markerScale*.96)
      badgeScale(cell.policy,markerScale*.67)
      badgeScale(cell.rarity,markerScale*.66)
      badgeScale(cell.protection,markerScale*.71)
      badgeScale(cell.timer,this.islandId==='green' ? Math.max(1,.64*scale) : markerScale*.88)
      if (cell.timer.text!==cell.countdown) cell.timer.setText(cell.countdown)
    })
    if (this.pollenLinks.length || this.pollenWasVisible) {
      this.pollen.clear()
      this.pollenWasVisible=this.pollenLinks.length>0 && !this.reducedMotion.matches
      if (this.pollenWasVisible) {
        this.pollen.fillStyle(0xfff0b7,.92)
        for (const {from,to} of this.pollenLinks) {
          for (let i=0;i<3;i++) {
            const phase=(time/1450+i/3)%1
            this.pollen.fillCircle(Phaser.Math.Linear(from.x,to.x,phase),
              Phaser.Math.Linear(from.y,to.y,phase)-Math.sin(phase*Math.PI)*12,2.4)
          }
        }
      }
    }
    if (!this.harvestEffects.size) return
    this.sparks.clear()
    for (const [index, effect] of this.harvestEffects) {
      const point = plotPosition(index)
      effect.age += dt
      if (effect.age >= 900) {
        effect.text.destroy()
        this.harvestEffects.delete(index)
        continue
      }
      effect.text.setScale(scale)
      if (effect.stationary) continue
      effect.text.setY(point.y-84-Math.min(effect.age/650,1)*21*scale)
      effect.text.setAlpha(Math.min(1,(900-effect.age)/260))
      const phase = effect.age / 460
      if (phase >= 1) continue
      this.sparks.fillStyle(0xffe3a1, 1-phase)
      for (let i=0;i<6;i++) {
        const angle = i*Math.PI/3
        this.sparks.fillCircle(point.x + Math.cos(angle)*(12+22*phase),
          point.y - 28 - phase*28 + Math.sin(angle)*15,3-phase)
      }
    }
  }

  paint({ state, sunflower, shovel, selected, moveFrom, mode, decorEditing, decorPreview, showIndicators=true }: WorldView): void {
    const activeIsland = islandFromView({state})
    const green=activeIsland==='green'
    if (activeIsland !== this.islandId) this.switchIsland(activeIsland)
    const map = mapFor(activeIsland)
    const offset = firstPlot(activeIsland)
    const plots = state.plots.slice(offset, offset + this.cells.length)
    const bridgeRepaired = state.plots.length > plotCount
    const key = JSON.stringify([state.lang,sunflower,shovel,state.tutorialSkipped,mode,selected,moveFrom,decorEditing,decorPreview,state.sold,state.autoSell,showIndicators,state.planted.length,
      state.protectedPlants,state.protectedProfiles,state.helperLevel,state.greenhouseLevel,state.stallLevel,isRecipeRevealed(state),bridgeRepaired,state.decorations,
      plots.map((p,i) => [secondsLeft(state,offset+i),p.open,p.level,p.policy?.mode,p.plant?.id,p.plant?.species,p.plant?.rarity,p.plant?.lives,p.plant?.pollination?.recipeId,p.plant?.pollination?.result,p.plant?.pollination?.donorIds,!!p.policy?.replant,
        p.plant && plantTexture(p.plant)])])
    if (key === this.lastPaint) return
    this.lastPaint = key
    if (this.stall) {
      this.art.setTexture(this.stall,green
        ? (state.stallLevel>=2 ? 'stall_auto_mirror' : 'flower_stall')
        : (state.stallLevel>=2 ? 'stall_auto' : 'stall_basic'))
    }
    this.bridgeRepaired=green && bridgeRepaired
    const guiding = green && !state.tutorialSkipped
    if (state.helperLevel || guiding) {
      if (!this.helper.visible) {
        this.helper.setPosition(this.home.x,this.home.y)
        this.helperShadow?.setDepth(-1)
      }
      const level=state.helperLevel || 1
      this.art.setTexture(this.helper,green && level===1 ? 'flower_helper' : 'helper_leaf_'+level)
    } else if (this.helper.visible) this.tweens.killTweensOf(this.helper)
    this.helper.setVisible(state.helperLevel>0 || guiding)
    this.helperShadow?.setVisible(this.helper.visible).setDisplaySize(this.helper.displayWidth*.67,17)
    this.highlights.clear()
    this.markers.clear()
    this.pollenLinks=[]
    for (const slot of map.decorSlots) {
      const preview = decorPreview?.slot === slot.id ? decorPreview.type : null
      const item = decorationAt(state,slot.id)
      const image = this.decorations.get(slot.id)!
      const type = preview ?? item?.type
      image.setVisible(!!type).setAlpha(preview ? .67 : 1)
      if (type) this.art.setTexture(image,'decor_' + type)
      if (decorEditing) {
        outline(this.highlights,decorPosition(activeIsland,slot),0xb6f859,.96,.36,1)
      }
    }
    if (this.greenhouse) {
      const restored=isRecipeRevealed(state)
      if (green) this.art.setTexture(this.greenhouse,!restored ? 'greenhouse_ruined_mirror'
        : state.greenhouseLevel>=3 ? 'greenhouse_level_3_mirror' : 'flower_greenhouse')
      else this.art.setTexture(this.greenhouse,restored?'greenhouse_restored':'greenhouse_ruined')
    }
    for (const [building,shadow] of [[this.greenhouse,this.greenhouseShadow],[this.stall,this.stallShadow]]) {
      if (building && shadow) {
        const width=building.displayWidth
        shadow.setDisplaySize(width*1.04,width*.22)
          .setPosition(building.x+5,building.y+6)
      }
    }
    plots.forEach((plot,local) => {
      const i = offset + local
      const cell = this.cells[local]
      const pos = plotPosition(i)
      const plant=plot.plant
      const contextual=showIndicators && (selected===i || moveFrom===i || mode==='breed')
      const texture=plant && plantTexture(plant)
      const isProtected=plant && (state.protectedPlants.includes(plant.id) || protectedProfile(state,plant.species,plant))
      const supported=selected===i && (auraBonus(state,i,'growth') || auraBonus(state,i,'price') || auraBonus(state,i,'propagation'))
      const conflict=contextual && plant?.lives && !plant.pollination && researchDirections(state,i).length>1
      const status=plant?.lives===0 ? '×' : plant?.pollination ? '✧' : conflict ? '↯' :
        supported ? '+' : !plant && plot.policy?.replant ? '↻' : ''
      cell.level.setVisible(plot.open && (!green || plot.level>3)).setText(grades[plot.level])
        .setBackgroundColor(plant?.lives===1 ? '#ffd486' : '#ffe6b6')
        .setY(pos.y+(green ? 29 : 22))
      cell.protection.setVisible(contextual && !!isProtected).setText('◆')
      const policy = policyBadges[plot.policy?.mode ?? 'manual']
      cell.policy.setVisible(contextual && plot.open && (policy!==policyBadges.manual || !!status))
        .setText(status || policy.symbol).setBackgroundColor(policy.color)
      const seconds = secondsLeft(state,i)
      cell.countdown=`${green?'':'◷ '}${Math.floor(seconds/60).toString().padStart(2,'0')}:${(seconds%60).toString().padStart(2,'0')}`
      cell.timer.setVisible(!!plant?.lives && plant.readySince===null)
      const tutorialHighlight = !state.tutorialSkipped && !shovel && mode==='garden' && plant?.readySince!=null &&
        (!state.sold || isRecipeActive(state,i,recipes.find(r=>r.result==='solar_strawberry')!))
      cell.bed.setTint(plot.open || activeIsland==='green' ? 0xffffff : 0xb3a393)
      cell.lock.setVisible(!plot.open && !green)
      for (const stone of cell.terrain) stone.setVisible(!plot.open)
      cell.plant.setVisible(plot.plant !== null)
      if (green) {
        const frame = plot.open ? ['','flower_wood','flower_iron','flower_stone'][plot.level] : 'flower_locked'
        this.art.setTexture(cell.bed,frame ?? `bed_${plot.level}`)
        this.art.setScale(cell.bed,frame ? (plot.open && plot.level===3 ? 1.02 : 1) : greenBed.scale)
      } else if (plot.open) {
        this.art.setTexture(cell.bed,`bed_${plot.level}`)
      }
      if (cell.bedShadow) {
        const width=cell.bed.displayWidth
        const height=width*.54
        cell.bedShadow.setDisplaySize(width*1.14,height)
          .setPosition(pos.x+5,cell.bed.getBottomCenter().y-height*.31)
      }
      if (plant && texture) {
        const soil = soilOffset(plot.level)
        const artOffset = green ? spriteOffset(texture) : {x:0,y:0}
        const scale = green ? greenBed.scale : 1
        cell.plant.setPosition(pos.x+soil.x*scale+artOffset.x,pos.y+soil.y*scale+artOffset.y)
        this.art.setTexture(cell.plant,green && texture==='plant_sunflower_ripe' ? 'flower_sunflower' : texture)
        this.art.setScale(cell.plant,green ? (gardenPlantScales[texture] ?? 1) : 1)
        const rank = rarities.indexOf(plant.rarity)
        cell.rarity.setVisible(contextual).setText(grades[rank+1]).setBackgroundColor(rarityColor[rank])
      } else {
        cell.rarity.setVisible(false)
      }
      if (contextual && plant?.pollination && plant.lives>0) {
        this.markers.lineStyle(1.6,0xffe7ad,.85)
        for (const [x,y,r] of [[-18,-43,2],[8,-57,3],[19,-35,2]]) {
          this.markers.strokeCircle(pos.x+x,pos.y+y,r)
        }
      }

      const canExpand = mode === 'build' && state.sold && !plot.open && adjacent(i).some(j => state.plots[j].open)
      const canMove = mode === 'build' && moveFrom !== null && plot.open && i !== moveFrom
      const overlay = i === selected || i === moveFrom ? (mode === 'breed' ? 'tile_donor' : 'tile_selected') :
        tutorialHighlight || shovel && plant || canExpand ? 'tile_selected' : canMove ? 'tile_valid' : null
      const showGlow=overlay!==null && !cell.overlay.visible
      cell.overlay.setVisible(overlay!==null)
      if (overlay) {
        this.art.setTexture(cell.overlay,overlay)
        this.art.setScale(cell.overlay,green ? 1.09 : 1)
      }
      const ready = !!plant?.lives && plant.readySince !== null
      cell.harvest.setVisible(ready)
      if (!this.reducedMotion.matches) {
        if (cell.previousPlant!==undefined && plant && cell.previousPlant!==plant.id) this.fadeIn(cell.plant)
        if (cell.previousReady===false && ready) this.fadeIn(cell.harvest)
        if (green && cell.previousLevel!==undefined && cell.previousLevel!==plot.level) this.fadeIn(cell.bed)
        if (showGlow) this.fadeIn(cell.overlay)
      }
      cell.previousPlant=plant?.id ?? null
      cell.previousReady=ready
      cell.previousLevel=plot.level
    })
    if (selected!==null && islandForPlot(selected)===activeIsland) {
      const p = plotPosition(selected)
      const scale = activeIsland==='green' ? greenBed.scale : 1
      outline(this.markers,{x:p.x,y:p.y-7},0xffc231,.88,.04,.94*scale)
      outline(this.markers,{x:p.x,y:p.y-7},0xfff3b2,1,0,.88*scale)
    }
    if (showIndicators && selected!==null && islandForPlot(selected)===activeIsland) {
      const mother=state.plots[selected]?.plant
      const neighbors=adjacent(selected)
      const motherPos=plotPosition(selected)
      const to={x:motherPos.x,y:motherPos.y-38}
      const donorIds=mother?.pollination?.donorIds??[]
      for (const index of neighbors) {
        const donor=state.plots[index]?.plant
        if (!donor?.lives || !donorIds.includes(donor.id)) continue
        const pos=plotPosition(index)
        const from={x:pos.x,y:pos.y-38}
        this.pollenLinks.push({from,to})
        this.markers.lineStyle(2.6,0xf1dc9e,.85).lineBetween(from.x,from.y,to.x,to.y)
        const angle=Math.atan2(to.y-from.y,to.x-from.x)
        for (const wing of [-.6,.6]) this.markers.lineBetween(to.x,to.y,
          to.x-12*Math.cos(angle+wing),to.y-12*Math.sin(angle+wing))
      }
    }
    const plotsObstructed = mode === 'build' || mode === 'breed'
    this.greenhouse?.setAlpha(plotsObstructed ? 0.68 : 1)
  }

  private fadeIn(target:Phaser.GameObjects.Image|Phaser.GameObjects.Container):void {
    this.tweens.killTweensOf(target)
    target.setAlpha(.65)
    this.tweens.add({targets:target,alpha:1,duration:180,ease:'Sine.easeOut'})
  }
}

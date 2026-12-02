import type { buildArt } from './art'
import { bridgeLandings } from './geometry'

type Place = ReturnType<typeof buildArt>['place']
const repairDuration = 900

export class GardenBridge {
  private readonly near
  private readonly far
  private readonly deck
  private readonly farShadow
  private elapsed = repairDuration
  private lastProgress = -1
  private shoreVisible = false

  constructor(place:Place) {
    // All the wood shares a single registration, including the splintered ends.
    const anchor = bridgeLandings.near
    this.near = place('garden_pier_near',anchor,430)
    this.far = place('garden_pier_far',anchor,430).setVisible(false)
    this.deck = place('flower_bridge',anchor,431).setVisible(false)
    place('shadow_round',{x:anchor.x+1,y:anchor.y+1},429).setDisplaySize(39,14)
    this.farShadow = place('shadow_round',bridgeLandings.far,429).setDisplaySize(38,14).setVisible(false)

  }

  hitsBrokenLanding(x:number,y:number) {
    const {near,far}=bridgeLandings
    return this.near.visible && Math.abs(x-near.x-12)<35 && Math.abs(y-near.y)<30 ||
      this.shoreVisible && this.far.visible && Math.abs(x-far.x+12)<35 && Math.abs(y-far.y)<30
  }

  beginRepair() { this.elapsed=0 }

  render(repaired:boolean,shoreOpacity:number,delta:number,reducedMotion:boolean) {
    this.elapsed=reducedMotion ? repairDuration : Math.min(repairDuration,this.elapsed+delta)
    const progress=repaired ? this.elapsed/repairDuration : 0
    this.shoreVisible=shoreOpacity>.1
    this.far.setVisible(shoreOpacity>0 && progress<1).setAlpha(shoreOpacity)
    this.farShadow.setVisible(shoreOpacity>0).setAlpha(shoreOpacity)
    if (progress===this.lastProgress) return
    this.lastProgress=progress
    this.near.setVisible(progress<1)
    this.deck.setVisible(progress>0)
    if (progress===1) this.deck.setCrop()
    else if (progress>0) this.deck.setCrop(0,0,Math.round(this.deck.width*progress),this.deck.height)
  }
}

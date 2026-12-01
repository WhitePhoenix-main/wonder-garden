import type { buildArt } from './art'
import { gardenArtPoint } from './geometry'

type Place = ReturnType<typeof buildArt>['place']
const repairDuration = 900

export class GardenBridge {
  private readonly brokenNear
  private readonly brokenFar
  private readonly mistDeck
  private readonly intact
  private elapsed = repairDuration
  private drawnProgress = -1

  constructor(place:Place) {
    // Splintered boards face the gap. Both landings sit on the path endpoints.
    this.brokenNear=place('bridge_near',gardenArtPoint(1198,530),430,.62)
    this.brokenFar=place('bridge_far',gardenArtPoint(1387,546),430,.58)
    this.mistDeck=place('flower_bridge_mist',gardenArtPoint(1163,462),431).setVisible(false)
    this.intact=place('flower_bridge',gardenArtPoint(1164,461),431).setVisible(false)
  }

  hitsBrokenLanding(x:number,y:number) {
    return [this.brokenNear,this.brokenFar].some(pier=>pier.visible && pier.alpha>.1 && pier.getBounds().contains(x,y))
  }

  beginRepair() { this.elapsed=0 }

  render(repaired:boolean,shoreOpacity:number,delta:number,reducedMotion:boolean) {
    this.elapsed=reducedMotion ? repairDuration : Math.min(repairDuration,this.elapsed+delta)
    const progress=repaired ? this.elapsed/repairDuration : 0
    this.brokenFar.setVisible(shoreOpacity>0 && progress<1).setAlpha(shoreOpacity*Math.min(1,2*(1-progress)))
    this.mistDeck.setVisible(progress>0 && shoreOpacity<1).setAlpha(1-shoreOpacity)
    this.intact.setAlpha(shoreOpacity)
    if (progress===this.drawnProgress) return
    this.drawnProgress=progress
    this.brokenNear.setVisible(progress<1).setAlpha(Math.max(0,1-2*progress))
    this.intact.setVisible(progress>0)
    if (progress>0) {
      for (const deck of [this.intact,this.mistDeck]) {
        const {width,height}=deck.frame
        deck.setCrop(0,0,Math.round(width*progress),height)
      }
    }
  }
}

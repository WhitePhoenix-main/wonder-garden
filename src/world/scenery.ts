import type { buildArt } from './art'
import { gardenArtPoint, bridgeLandings, iso, type Point } from './geometry'

type Place = ReturnType<typeof buildArt>['place']
const cellKey = ({x,y}: Point) => `${x},${y}`

export function composeGardenDecor(place:Place) {
  place('flower_sign',gardenArtPoint(2,639),-11)
  place('flower_tools',gardenArtPoint(117,749),-11)
}

export function layPath(place: Place, cells: readonly Point[], offset = {x:0,y:0}, tint = 0xffffff): void {
  const occupied = new Set(cells.map(cellKey))
  const paver = (x:number,y:number,angle:number) => {
    const p = iso(x,y)
    place('path_paver',{x:p.x+offset.x,y:p.y+offset.y},-7)
      .setAngle(angle).setTint(tint)
  }
  for (const {x,y} of cells) {
    paver(x,y,((x+y)%3-1)*8)
    const east = occupied.has(cellKey({x:x+1,y}))
    const south = occupied.has(cellKey({x,y:y+1}))
    for (const step of [1/3,2/3]) {
      if (east) paver(x+step,y,18)
      if (south) paver(x,y+step,-18)
    }
  }
}

export function composeValleyShore(place:Place) {
  return place('valley_cliff',bridgeLandings.far,-12)
}

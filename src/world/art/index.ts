import type Phaser from 'phaser'
import type { Point } from '../geometry'
import manifest from './manifest.json'

interface Frame {
  anchor: Point
  displaySize: {width:number; height:number}
  atlas?: string
  frame?: string
  file?: string
  soilOffsetLogical?: Point
  visualOffset?: Point
  visibleBounds?: {left:number;top:number;right:number;bottom:number}
}

const base = `${import.meta.env.BASE_URL}art/cozy-premium/world/`
const frames = new Map<string, Frame>(Object.entries(manifest.frames))

function frameFor(key:string): Frame {
  const frame = frames.get(key)
  if (!frame) throw new Error(`Unknown world texture ${key}`)
  return frame
}

export function preloadArt(scene:Phaser.Scene): void {
  for (const key of manifest.atlases) scene.load.atlas(key,`${base}${key}.png`,`${base}${key}.json`)
  for (const [key, frame] of frames) {
    if (frame.file) scene.load.image(key,`${base}${frame.file}`)
  }
}

export function missingArt(scene:Phaser.Scene): string[] {
  return [...frames].filter(([key, {atlas,frame}]) =>
    (key==='island_green_asymmetric'
      ? !scene.textures.exists('island_green_round')
      : key!=='island_green_round') && (
      !scene.textures.exists(atlas ?? key) || (frame && !scene.textures.get(atlas ?? key).has(frame))
    )
  ).map(([key]) => key)
}

export function soilOffset(level:number): Point {
  return frameFor(`bed_${level}`).soilOffsetLogical ?? {x:0,y:0}
}

export function spriteOffset(key:string): Point {
  return frameFor(key).visualOffset ?? {x:0,y:0}
}

export function spriteTop(key:string): number {
  const {visibleBounds,visualOffset}=frameFor(key)
  return (visibleBounds?.top ?? 0)+(visualOffset?.y ?? 0)
}

export function buildArt(scene:Phaser.Scene) {
  const sizes = new WeakMap<Phaser.GameObjects.Image, Point>()

  function setTexture(object:Phaser.GameObjects.Image, key:string, scale = 1): void {
    const {atlas, frame, anchor, displaySize} = frameFor(key)
    const texture = atlas ?? key
    const frameName = frame ?? '__BASE'
    const previous = sizes.get(object)
    if (previous && object.texture.key === texture && object.frame.name === frameName) return
    const scaleX = previous ? object.scaleX / previous.x : scale
    const scaleY = previous ? object.scaleY / previous.y : scale
    object.setTexture(texture,frameName).setOrigin(anchor.x,anchor.y)
    object.setDisplaySize(displaySize.width,displaySize.height)
    sizes.set(object,{x:object.scaleX,y:object.scaleY})
    object.setScale(object.scaleX * scaleX,object.scaleY * scaleY)
  }

  function place(key:string, point:Point, depth:number, scale = 1): Phaser.GameObjects.Image {
    const {atlas, frame} = frameFor(key)
    const object = scene.add.image(point.x,point.y,atlas ?? key,frame).setDepth(depth)
    setTexture(object,key,scale)
    return object
  }

  function setScale(object:Phaser.GameObjects.Image,x:number,y=x) {
    const base=sizes.get(object)!
    object.setScale(base.x*x,base.y*y)
  }

  return {place,setTexture,setScale}
}

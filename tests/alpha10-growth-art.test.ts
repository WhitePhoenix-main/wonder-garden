import { describe, expect, it } from 'vitest'
import { speciesIds } from '../src/game/config'
import { plantTexture } from '../src/world/art/growth'
import manifest from '../src/world/art/manifest.json'

const strawberry = {species:'strawberry',lives:5,mature:false,progress:0,readySince:null} as const

describe('Alpha 10 growth artwork', () => {
  it.each([
    [0, 'stage_seed'], [0.2199, 'stage_seed'], [0.22, 'stage_sprout'],
    [0.4499, 'stage_sprout'], [0.45, 'plant_strawberry_vegetative'],
    [0.7999, 'plant_strawberry_vegetative'], [0.80, 'plant_strawberry_adult'],
    [1, 'plant_strawberry_adult'],
  ])('selects the first-cycle frame at progress %s', (progress, frame) => {
    expect(plantTexture({...strawberry,progress})).toBe(frame)
  })

  it('shows leaves after a harvest, fruit when ready at time zero, and withering when exhausted', () => {
    const regrowing = {...strawberry,mature:true,lives:4}
    expect(plantTexture(regrowing)).toBe('plant_strawberry_vegetative')
    expect(plantTexture({...regrowing,progress:.80})).toBe('plant_strawberry_adult')
    expect(plantTexture({...regrowing,readySince:0})).toBe('plant_strawberry_ripe')
    expect(plantTexture({...regrowing,lives:0,readySince:0})).toBe('stage_withered')
  })

  it('registers three aligned species frames for every species', () => {
    const frames = new Map(Object.entries(manifest.frames))
    for (const species of speciesIds) {
      for (const state of [{progress:.45,readySince:null},{progress:.80,readySince:null},{progress:1,readySince:0}]) {
        const name = plantTexture({...strawberry,species,...state})
        expect(frames.get(name)).toMatchObject({frame:name,anchor:{x:.5,y:.875},displaySize:{width:128,height:160}})
      }
    }
  })

  it('keeps the original source calibration for all five soil anchors', () => {
    for (const key of ['bed_1','bed_2','bed_3','bed_4','bed_5'] as const) {
      expect(manifest.frames[key]).toMatchObject({
        anchor:{x:.5,y:.5625}, displaySize:{width:128,height:128}, soilOffsetLogical:{x:0,y:-8},
      })
    }
  })
})

import { afterEach, expect, it, vi } from 'vitest'
import { gardenAudio } from '../src/runtime/audio'

afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals()})

function mockSound() {
  vi.useFakeTimers()
  const tones:number[]=[],levels:number[]=[],pause=vi.fn(),resume=vi.fn()
  let contexts=0,time=0
  class TestAudio {
    constructor(){contexts++}
    state='running'
    get currentTime(){return time}
    destination={}
    resume=async()=>{resume()}
    suspend=async()=>{pause()}
    createGain(){
      return {gain:{value:0,setTargetAtTime(v:number){levels.push(v)},setValueAtTime(){},
        linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}}
    }
    createOscillator(){
      let hz=0
      const frequency={setValueAtTime(v:number){hz=v},exponentialRampToValueAtTime(){}}
      return {frequency,connect:(next:unknown)=>next,disconnect(){},stop(){},start(){tones.push(hz)}}
    }
  }
  vi.stubGlobal('AudioContext',TestAudio)
  vi.stubGlobal('document',{hidden:false})
  return {audio:gardenAudio(),tones,levels,pause,resume,contexts:()=>contexts,tick:(t=.2)=>{time+=t}}
}

it('keeps routine automation silent and gives discoveries their own melody',()=>{
  const {audio,tones,contexts,tick}=mockSound()
  audio.sync(true,false)
  expect(tones.length).toBeGreaterThan(0)
  audio.sync(false,false)
  audio.sync(true,true)
  expect(contexts()).toBe(1)
  tones.length=0
  audio.play(['Harvested','HelperHarvested:12','Sold'],false,true)
  expect(tones).toEqual([])
  audio.play(['RecipeRevealed:solar_strawberry','Harvested','HelperHarvested:8'],false,true)
  // Each attack now also has a quiet harmonic.
  expect(tones.filter((_,i)=>i%2===0)).toEqual([523,659,880,1047])
  tones.length=0
  const signatures=new Set<string>()
  for(const event of ['Planted','Harvested','Sold','Composted','BedUpgraded','CrossStarted','Reward','SeedsPurchased']){
    tick()
    audio.play([event],false)
    expect(tones.length).toBeGreaterThan(0)
    signatures.add(tones.join(','))
    tones.length=0
    tick()
    audio.play([event],true)
    expect(tones).toEqual([])
  }
  expect(signatures.size).toBe(8)
  audio.sync(false,false)
})

it('stops its scheduler on pause and keeps the two audio controls independent',()=>{
  const {audio,tones,contexts,tick,pause,resume,levels}=mockSound()
  audio.sync(false,false)
  audio.sync(true,true,true)
  expect(contexts()).toBe(0)
  for(let i=0;i<6;i++)audio.sync(true,true,false)
  expect(resume).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(1)
  expect(tones).toEqual([])
  audio.play(['Touch'],false)
  expect(tones).toEqual([660])
  audio.sync(true,false,true)
  tones.length=0
  audio.play(['Harvested'],false)
  expect(tones).toEqual([])
  tick(120)
  vi.advanceTimersByTime(250)
  expect(tones.length).toBeGreaterThan(0)
  expect(tones.length).toBeLessThan(12)
  expect(levels.at(-1)).toBe(0)
  audio.sync(false,false,true)
  expect(pause).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)
  tones.length=0
  tick()
  audio.play(['Discovery'],false)
  expect(tones).toEqual([])
})

it('works when Web Audio is unavailable',()=>{
  vi.stubGlobal('AudioContext',undefined)
  const audio=gardenAudio()
  audio.sync(true,false)
  audio.play(['Harvested'],false)
  audio.sync(false,false)
})


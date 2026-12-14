// A 32-bar garden waltz, scored in eighths. Zero is a rest. Each bar shares
// the same bass / two harp notes across the returning melody and variation.
const harmony = [
  [48,64,67],[43,62,71],[45,60,64],[40,59,67],
  [41,60,69],[48,64,67],[38,60,65],[43,62,67],
  [45,60,64],[40,62,67],[41,60,69],[48,62,67],
  [38,60,65],[41,60,69],[43,59,65],[43,62,71]
]
const melody = [
  [76,0,0,74,72,0],[71,0,0,0,67,0],[69,0,72,0,76,79],[76],
  [77,0,0,76,72,0],[74,0,72,0,67,0],[69,0,0,72,74,0],[71],
  [72,0,76,0,81,0],[79,0,0,76,74,0],[72,0,0,69,67,0],[64],
  [65,0,69,0,72,0],[74,0,0,76,77,0],[74,0,71,0,67,0],[],
  [0,0,67,72,76,0],[74,0,71,0,67,0],[69,0,0,72,76,0],[79,0,0,0,76,0],
  [81,0,0,79,77,0],[76,0,0,72,67,0],[65,0,69,72,74,0],[71],
  [0,0,69,0,72,0],[71,0,0,67,64,0],[65,0,0,69,72,0],[67],
  [69,0,0,0,74,0],[72,0,69,0,65,0],[67,0,0,71,74,0],[67]
]
const cues:Record<string,number[]> = {
  Touch:[660],Planted:[330,494],Harvested:[440,660],Sold:[523,659,784],
  SeedsExtracted:[370,494,740],RareSeed:[440,554,740,988],Composted:[220,147],BedUpgraded:[196,294,392],
  PlantCleaned:[327,262],CropFailed:[290,224],SeedsPurchased:[587,440],PlotCleared:[294,392,494],
  EpicSeed:[392,523,659,784,1047],LegendarySeed:[392,523,659,784,1047,1319],
  Discovery:[523,659,880,1047],Reward:[392,494,587,784],OrderFulfilled:[330,494,660],
  Sunlight:[523,784,1047,1319],CrossStarted:[330,494,587],CloneStarted:[392,523],PlantStored:[440,330],PlantReturned:[330,440],
  DecorChanged:[494,587],ExperimentFailed:[392,330,294]
}
const pitch=(n:number)=>440*2**((n-69)/12)

function note(ctx:AudioContext, bus:GainNode, start:number, hz:number, length:number, level:number, attack=.018, endHz=hz) {
  const osc=ctx.createOscillator(), envelope=ctx.createGain()
  osc.frequency.setValueAtTime(hz,start)
  if (endHz!==hz) osc.frequency.exponentialRampToValueAtTime(endHz,start+length*.75)
  envelope.gain.setValueAtTime(0,start)
  envelope.gain.linearRampToValueAtTime(level,start+attack)
  envelope.gain.exponentialRampToValueAtTime(.0001,start+length)
  envelope.gain.linearRampToValueAtTime(0,start+length+.02)
  osc.connect(envelope).connect(bus)
  osc.onended=()=>{osc.disconnect();envelope.disconnect()}
  osc.start(start)
  osc.stop(start+length+.03)
}

export function gardenAudio() {
  let ctx:AudioContext|null=null
  let music:GainNode|null=null, effects:GainNode|null=null
  let timer:ReturnType<typeof setInterval>|undefined
  let active=false, quiet=true, silent=true, cursor=0, next=0, lastSound=-1
  const step=60/102/2
  // Schedule against audio time. A late timer must never replay missed notes.
  function schedule() {
    if (!active||!ctx||!music||!effects) return
    const now=ctx.currentTime
    if (next<now) next=now+.025
    while (next<now+.48) {
      const bar=Math.floor(cursor/6), slot=cursor%6
      const chord=harmony[bar%harmony.length], lead=melody[bar][slot]
      if (!quiet) {
        if (slot%2===0) {
          const base=pitch(chord[slot/2])
          note(ctx,music,next,base,slot?1.4:2.6,slot ? .028:.062,slot ? .028:.085)
          note(ctx,music,next,base*2.003,.85,.007)
        }
        if (lead) {
          const high=pitch(lead)
          note(ctx,music,next,high,1.9,.038,.03)
          note(ctx,music,next,high*2.005,.63,.009)
          note(ctx,music,next+step*1.5,high,1.45,.006)
        }
      }
      // A quiet two-part bird call in two rests of the melody.
      if (!silent && slot===2 && (bar===15||bar===27)) {
        const f=bar===15?1480:1240
        note(ctx,effects,next,f,.16,.007,.034,f*1.38)
        note(ctx,effects,next+.22,f*1.24,.24,.006,.04,f*.89)
      }
      cursor=(cursor+1)%(melody.length*6)
      next+=step
    }
  }
  function sync(enabled:boolean, musicMuted:boolean, effectsMuted=false) {
    try {
      const wanted=enabled&&(!musicMuted||!effectsMuted)
      if (!ctx&&wanted) {
        ctx=new AudioContext()
        music=ctx.createGain()
        effects=ctx.createGain()
        for (const bus of [music,effects]) {
          bus.gain.value=0
          bus.connect(ctx.destination)
        }
      }
      if (!ctx||!music||!effects) return
      if (quiet!==musicMuted) music.gain.setTargetAtTime(musicMuted?0:.65,ctx.currentTime,.028)
      if (silent!==effectsMuted) effects.gain.setTargetAtTime(effectsMuted?0:.8,ctx.currentTime,.009)
      quiet=musicMuted
      silent=effectsMuted
      if (wanted) {
        if (ctx.state!=='running'||!active) void ctx.resume().catch(()=>{})
        if (!active) {
          active=true
          schedule()
          timer=setInterval(schedule,225)
        }
      } else if (active) {
        active=false
        clearInterval(timer)
        timer=undefined
        void ctx.suspend().catch(()=>{})
      }
    } catch { /* Audio may be unavailable in the host WebView. */ }
  }
  function play(events:string[],muted:boolean,automatic=false) {
    if (!ctx||!effects||!active||silent||muted||document.hidden) return
    const key=events.some(e=>e.startsWith('RecipeRevealed:')) ? 'Discovery' :
      !automatic && (events.includes('CropFailed') ? 'CropFailed' : events.find(e=>Object.hasOwn(cues,e)))
    if (!key) return
    const now=ctx.currentTime
    if (key==='Touch') {
      if (now-lastSound>.07) note(ctx,effects,now,660,.085,.014,.006,450)
      return
    }
    if (now-lastSound<.045 && key!=='Discovery' && key!=='LegendarySeed') return
    lastSound=now
    const fanfare=['Discovery','LegendarySeed','Reward','EpicSeed'].includes(key)
    for (const [i,freq] of cues[key].entries()) {
      const start=now+i*(fanfare ? .124:.073)
      note(ctx,effects,start,freq,fanfare?1.15:.39,.055,.01)
      note(ctx,effects,start,freq*2.003,.19,.011,.008)
    }
  }
  return {sync,play}
}

// Paste into the browser console with dist/checks.html open, no #qa.
// The isolated test build never writes to the real garden.
(async()=>{
 if(!window.WG06_TEST)throw Error('Используйте только dist/checks.html')
 reset('mid');home()
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const loop=setInterval(()=>advance(1,true),1000)
 try {
  await wait(850)
  if(!render6.stats().ready)throw Error('Сцена ещё загружается. Повторите чуть позже.')
  const start=performance.now(), f0=render6.stats().frames, init=S.playTime
  let last=start,samples=[],done=false
  const step=now=>{if(done)return;samples.push(now-last);last=now;requestAnimationFrame(step)}
  requestAnimationFrame(step)
  await wait(5000)
  done=true
  const t=performance.now(),r=render6.stats()
  samples.sort((a,b)=>a-b)
  console.table({
   width:innerWidth,height:innerHeight,dpr:devicePixelRatio,
   fps:(1000*(r.frames-f0)/(t-start)).toFixed(1),
   median_ms:samples[samples.length>>1],p95_ms:samples[Math.floor(samples.length*.95)],
   elapsed_sec:S.playTime-init,failed_textures:r.failed
  })
 }finally{clearInterval(loop)}
})()

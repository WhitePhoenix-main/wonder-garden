if(location.hash==='#qa')window.addEventListener('load',async()=>{
 const tests=[/*suites*/],results=[],failures=[]
 const fault=ev=>failures.push(ev.message||String(ev.reason))
 addEventListener('error',fault)
 addEventListener('unhandledrejection',fault)
 const wait=ms=>new Promise(r=>setTimeout(r,ms))
 await document.fonts.ready
 await wait(220)
 for(const [name,fn] of tests){
  try{
   reset('mid');home()
   fn()
   if(failures.length)throw Error(failures.splice(0).join(' '))
   results.push(name)
  }catch(err){console.error(name,err.message);results.push(name+' ✗ '+err.message)}
  await wait(35)
 }
 reset('mid');home()
 // Slow software compositing can queue the final layout behind a UI test.
 const deadline=performance.now()+8000
 const ground=document.querySelector('#under13 img')
 do{await wait(65)}while((!render6.stats().ready||!ground?.complete)&&performance.now()<deadline)
 if(!ground?.naturalWidth)failures.push('Missing underpainting')
 const stats=render6.stats()
 if(!stats.ready||stats.failed||!stats.frames)failures.push('Phaser · '+JSON.stringify(stats))
 if(!Save06.valid(S))failures.push('Save06')
 const failed=results.filter(s=>s.includes('✗')).concat(failures)
 const msg=(failed.length?'FAIL · '+failed.join(' | '):'PASS · '+results.length+' / '+tests.length+' · Phaser '+Phaser.VERSION)+' · '+innerWidth+'×'+innerHeight
 console.info('WG06 QA '+msg)
 document.title=msg
 pop('Wonder Garden · QA','<h3 id="qa_result"></h3><p>'+tests.map(x=>x[0]).join(' · ')+'</p>'+btn('close','Закрыть','primary'))
 document.getElementById('qa_result').textContent=msg
})

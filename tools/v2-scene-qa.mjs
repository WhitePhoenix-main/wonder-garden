import {chromium} from 'playwright'
import {preview} from 'vite'
import {resolve} from 'node:path'
import {mkdir,writeFile} from 'node:fs/promises'
import {releaseDir} from './v2-output.mjs'
import assert from 'node:assert/strict'
const out=resolve(releaseDir,'garden')
const log=[],issues=[]
await mkdir(out,{recursive:true})
const server=await preview({configFile:resolve('vite.v2.mjs'),preview:{port:5744,host:'127.0.0.1'},logLevel:'error'})
const b=await chromium.launch({channel:'chrome'})
try{
 for(const [w,h,d] of [[994,1068,1.5],[1366,768,1],[390,844,2],[844,390,2],[360,640,2],[1024,768,1],[1920,1080,1],[568,320,1],[320,568,2],[768,1024,1],[640,360,1],[820,1180,1]]){
  const p=await b.newPage({viewport:{width:w,height:h},hasTouch:true,deviceScaleFactor:d})
  p.setDefaultTimeout(5000)
  p.on('pageerror',e=>issues.push(e.message));p.on('response',r=>{if(r.status()>=400)issues.push(r.url())})
  const press=s=>p.locator(s).first().tap()
  await p.goto(server.resolvedUrls.local[0]+'?lang=ru')
  await press('[data-act=play]')
  await p.locator('#world[data-loaded=true]').waitFor()
  async function shot(n){
   await p.waitForTimeout(260)
   await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))})
   const check=await p.evaluate(()=>[...document.querySelectorAll('button')].filter(el=>el.offsetWidth&&!el.closest("[inert]")&&getComputedStyle(el).visibility!=="hidden").flatMap(el=>{
    const b=el.getBoundingClientRect(),at=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('button')
    const id=el.dataset.bed||el.dataset.world||el.dataset.act
    const errs=[]
    if(b.width<43.95||b.height<43.95||el.scrollWidth>el.offsetWidth+6)errs.push([id,b.width,b.height,el.scrollWidth])
    if(!el.closest('.panel')&&at!==el)errs.push([id,'blocked',at?.dataset.act||at?.dataset.world])
    return errs
   }))
   log.push({w,h,d,n,check})
   if(check.length)issues.push([w,n,check])
   await p.screenshot({path:out+'/'+w+'-'+n+'.jpg',quality:90,animations:'disabled'})
  }
  await shot('garden')
  const layout=await p.evaluate(()=>{
   const q=s=>document.querySelector(s)
   return {
    density:q('canvas').width/innerWidth,
    free:document.querySelectorAll('.hit.free').length,
    sprouts:document.querySelectorAll('.hit.free img,.hit.planted').length,
    controls:q('nav').getBoundingClientRect().top/innerHeight,
    plus:q('.coins b').innerText
   }
  })
  assert.ok(Math.abs(layout.density-d)<.01)
  assert.equal(layout.free,4)
  assert.equal(layout.sprouts,0)
  assert.ok(layout.controls>.73)
  assert.equal(layout.plus,'+')
  await press('[data-act=map]')
  await p.locator('.panel.map').waitFor()
  await press('[data-act=close]')
  if([994,390,1366,320,844,568].includes(w)){
   await press('[data-act=bonus]');await shot('bonus');assert.equal(await p.locator('[data-act=reward]').count(),0);await press('[data-act=close]')
   await press('[data-act=goal]');await shot('sow')
   await press('[data-act=plant]');await shot('planted')
   assert.equal(await p.locator('.hit.planted').count(),1)
   assert.equal(await p.locator('.hit.free img').count(),0)
  }
  await p.close()
 }
}finally{
 await writeFile(resolve(out,'audit.json'),JSON.stringify({log,issues},null,2))
 await b.close();await server.close()
}
console.log(log.length,'views,',issues.length,'issues')
assert.deepEqual(issues,[])

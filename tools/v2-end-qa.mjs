import {releaseDir} from './v2-output.mjs'
// Reads the real endgame saved by the optional 150-entry domain walkthrough.
// Use the public confirmation UI, without changing game data in the browser.
import {chromium} from 'playwright'
import {preview} from 'vite'
import {resolve,join} from 'node:path'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=resolve(releaseDir,'endgame')
await mkdir(dir,{recursive:true})
const server=await preview({configFile:resolve('vite.v2.mjs'),preview:{host:'127.0.0.1',port:5535}})
const b=await chromium.launch({channel:'chrome'})
const log=[],issues=[]
try{
 for(const [width,height] of [[360,640],[844,390],[1366,768],[390,844],[1024,768],[1920,1080]]){
  const touch=width<1100
  const p=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
  p.setDefaultTimeout(7500)
  p.on('pageerror',e=>issues.push(e.message))
  p.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
  const press=async sel=>{const target=p.locator(sel).first();await(touch?target.tap():target.click())}
  const shot=async label=>{
   await p.waitForTimeout(205)
   const check=await p.evaluate(async()=>{
    await Promise.all([...document.images].map(i=>i.decode()))
    const tiny=[...document.querySelectorAll('#ui button,#ui input,#ui select')].filter(e=>e.getClientRects().length&&(e.offsetWidth<44||e.offsetHeight<44)).map(e=>[e.dataset.act,e.offsetWidth,e.offsetHeight])
    const overflow=[...document.querySelectorAll('.panel,.content,nav,.card,.grid,.row,.tabs,.hud,.btn')].filter(e=>e.scrollWidth>e.clientWidth+4).map(e=>[e.className,e.scrollWidth-e.clientWidth])
    const targets=document.body.classList.contains('placing')?'[data-world=spot]':'[data-bed]'
    const blocked=document.querySelector('.panel')?[]:[...document.querySelectorAll(targets)].filter(el=>{const b=el.getBoundingClientRect();return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest(targets)!==el}).map(b=>b.dataset.arg)
    if(document.body.classList.contains('placing')&&document.querySelectorAll(targets).length!==10)blocked.push('missing slot')
    return {tiny,overflow,blocked}
   })
   log.push({width,label,...check})
   if(Object.values(check).some(a=>a.length))issues.push([width,label,check])
   await p.screenshot({path:join(dir,width+'-'+label+'.jpg'),quality:91})
  }
  await p.goto(server.resolvedUrls.local[0]+'?lang='+([844,390,1920].includes(width)?'en':'ru'))
  await p.goto(p.url()+'#backup')
  const [dialog]=await Promise.all([p.waitForEvent('filechooser'),press('[data-act=import]')])
  await dialog.setFiles(resolve('.cache/v2-end/collection.json'))
  await press('[data-act=yes]')
  await p.waitForSelector('[data-bed="28"].planted')
  const s=await p.evaluate(()=>JSON.parse(localStorage.getItem('wonder-garden.save.v2')).state)
  assert.equal(s.records.length,150);assert.equal(s.decor.length,30)
  await shot('moonwood')
  for(const name of ['twilight','valley']){
   await press('[data-act=map]');await press('[data-act=travel][data-arg='+name+']');await shot(name)
  }
  await press('[data-act=labels]');await shot('labels')
  await press('[data-act=labels]')
  for(const name of ['lab','book','bag','market']){
   await press('nav [data-act='+name+']');await shot(name)
   if(name==='book'){
    await press('[data-act=r-entry]')
    for(const rank of [2,3,4]){
     await press('[data-act=r-rank][data-arg="'+rank+'"]')
     await p.locator('.r-mount figure .rank'+rank).waitFor()
     await shot('record-'+rank)
    }
   }
  }
  await press('nav [data-act=garden]')
  for(const name of ['helper','nursery','knowledge','journal','decor']){
   await press(['helper','nursery'].includes(name)?'[data-world='+name+']':'[data-act='+name+']')
   await shot(name)
   if(name==='decor'){
    await press('[data-act=preview]');await shot('preview')
    await press('[data-world=spot][data-arg="4"]');await press('[data-act=decorate]')
   }else await press('[data-act=close]')
  }
  console.log(width,'checked')
  await p.close()
 }
}finally{
 console.log(JSON.stringify(issues.slice(0,10)))
 await writeFile(join(dir,'audit.json'),JSON.stringify({log,issues},null,2))
 await b.close();await server.close()
}
assert.equal(issues.length,0)

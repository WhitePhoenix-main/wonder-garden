import {releaseDir} from './v2-output.mjs'
import {chromium} from 'playwright'
import {preview} from 'vite'
import {resolve,join} from 'node:path'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
const phase=process.argv[2]||'F'
const small=process.argv.includes('--short')
const file=process.argv.includes('--file')
const out=resolve(releaseDir,phase)
await mkdir(out,{recursive:true})
const server=file?null:await preview({configFile:resolve('vite.v2.mjs'),preview:{host:'127.0.0.1',port:5496}})
const root=server?.resolvedUrls.local[0]??pathToFileURL(resolve(process.env.WG_PORTABLE_DIR||'dist-v2/local','index.html')).href
const browser=await chromium.launch({channel:'chrome'})
const log=[],errors=[]
const views=[[1366,768],[390,844],[844,390],[360,640],[1024,768],[1920,1080]]
try{
 for(const lang of small?['ru']:['ru','en'])for(const [width,height] of views){
  const touch=width<1100
  const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch})
  p.setDefaultTimeout(11000)
  const tag=lang+'-'+width
  p.on('pageerror',err=>errors.push([tag,String(err)]))
  p.on('response',r=>{if(r.status()>=400)errors.push([tag,r.status(),r.url()])})
  p.on('request',r=>{if(!r.url().startsWith(root.split('index.html')[0])&&!r.url().startsWith('data:'))errors.push([tag,'external',r.url()])})
  p.on('console',m=>{if(m.type()==='error')errors.push([tag,m.text().slice(0,200)])})
  const press=async selector=>{
   const el=p.locator(selector).first()
   await (touch?el.tap():el.click())
  }
  async function snap(label){
   await p.waitForTimeout(205)
   const result=await p.evaluate(async()=>{
    await document.fonts.ready
    await Promise.all([...document.images].map(i=>i.decode().catch(()=>null)))
    const visible=el=>el.getClientRects().length&&el.getBoundingClientRect().width>0
    const buttons=[...document.querySelectorAll('#ui button,#ui select,#ui input,#targets button')].filter(visible)
    const tiny=buttons.filter(b=>b.offsetWidth<44||b.offsetHeight<44).map(b=>[b.dataset.act||b.dataset.world,b.offsetWidth,b.offsetHeight])
    const overflow=[...document.querySelectorAll('.panel,.content,nav,.card,.grid,.row,.tabs')].filter(e=>e.scrollWidth>e.clientWidth+3).map(e=>[e.className,e.scrollWidth-e.clientWidth])
    const blocked=document.querySelector('.panel,.menu')?[]:[...document.querySelectorAll('[data-bed]')].filter(el=>{const b=el.getBoundingClientRect();return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('[data-bed]')!==el}).map(b=>b.dataset.bed)
    return {tiny,overflow,blocked,broken:[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src),buttons:buttons.length}
   })
   log.push({tag,label,...result})
   if(result.tiny.length||result.overflow.length||result.blocked.length||result.broken.length)console.log(tag,label,JSON.stringify(result).slice(0,220))
   await p.screenshot({path:join(out,tag+'-'+label+'.jpg'),quality:91,animations:'disabled'})
  }
  await p.goto(root+'?lang='+lang)
  await p.locator('[data-act=play]').waitFor()
  await snap('menu')
  await press('[data-act=guide]');await snap('guide');await press('[data-act=close]')
  await press('[data-act=play]')
  await p.waitForSelector('#world[data-loaded=true] [data-bed="12"]')
  await snap('garden')
  await press('[data-bed="12"]');await snap('bed')
  await press('[data-act=plant]')
  await p.waitForSelector('[data-bed="12"].planted')
  await snap('planted')
  await press('[data-bed="12"]');await snap('care');await press('[data-act=close]')
  await press('[data-act=menu]');await snap('saved')
  await press('[data-act=awards]');await snap('awards');await press('[data-act=close]')
  await press('[data-act=play]')
  for(const id of ['lab','market','book','bag']){
   await press('nav [data-act='+id+']')
   await snap(id)
  }
  await press('nav [data-act=garden]')
  if(!small)for(const id of ['journal','map','knowledge','decor','helper','nursery','settings']){
   await press(['helper','nursery'].includes(id)?'[data-world='+id+']':'[data-act='+id+']')
   await snap(id)
   await press('[data-act=close]')
  }
  console.log(tag,'complete',errors.length)
  await p.close()
 }
}finally{
 await writeFile(join(out,'audit.json'),JSON.stringify({log,errors},null,2))
 console.log(errors.slice(0,8))
 await browser.close();await server?.close()
}
if(errors.length||log.some(e=>e.tiny.length||e.overflow.length||e.blocked.length||e.broken.length))process.exitCode=1

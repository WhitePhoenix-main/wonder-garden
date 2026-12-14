// Exercise a saved game using its normal menu and settings. No storage injection.
import {chromium} from 'playwright'
import {preview,createServer} from 'vite'
import {resolve,join} from 'node:path'
import {mkdir,writeFile} from 'node:fs/promises'
import {releaseDir} from './v2-output.mjs'
import assert from 'node:assert/strict'

const dev=process.argv.includes('--dev')
const opts={configFile:resolve('vite.v2.mjs'),logLevel:'error'}
const listen={port:5449,host:'127.0.0.1'}
const server=dev?await createServer({...opts,server:{...listen,watch:null,hmr:false}}):await preview({...opts,preview:listen})
if(dev)await server.listen()
const out=join(releaseDir,dev?'dev-menu':'menu')
await mkdir(out,{recursive:true})
const views=[[994,1068],[1492,1602],[1366,768],[1920,1080],[1024,768],[768,1024],[390,844],[360,640],[844,390],[320,568],[568,320],[667,375],[640,360],[540,540],[600,560],[820,1180]]
const b=await chromium.launch({channel:'chrome'})
const log=[],issues=[]
try{
 const page=await b.newPage({viewport:{width:994,height:1068},hasTouch:true})
 page.setDefaultTimeout(7500)
 page.on('pageerror',e=>issues.push(e.message))
 page.on('response',res=>{if(res.status()>=400)issues.push([res.status(),res.url()])})
 const press=act=>page.locator('[data-act="'+act+'"]').first().tap()
 await page.goto(server.resolvedUrls.local[0]+'?lang=ru')
 await page.locator('.brand img').waitFor()
 await press('play')
 await page.locator('#world[data-loaded=true]').waitFor()
 await press('menu')
 for(const lang of ['ru','en']){
  if(lang==='en'){
   await press('settings')
   await press('language')
   await press('close')
   await page.reload()
  }
  await page.locator('.menu.saved .brand img').waitFor()
  assert.equal(await page.title(),lang==='ru'?'Сад чудес':'Wonder Garden')
  for(const [width,height] of views){
   await page.setViewportSize({width,height})
   for(const screen of ['saved','awards','settings']){
    if(screen!=='saved')await press(screen)
    await page.evaluate(async()=>{
     await document.fonts.ready
     await Promise.all([...document.images].map(i=>i.decode()))
     await Promise.all(document.getAnimations().filter(a=>a.animationName==='openCard').map(a=>a.finished))
    })
    const errors=await page.evaluate(({lang,screen})=>{
     const errors=[]
     const bounds=el=>el.getBoundingClientRect()
     const one=sel=>document.querySelector(sel)
     const visible=(el,gap=0)=>{
      const r=bounds(el)
      return r.top>=gap-1&&r.left>=gap-1&&r.right<=innerWidth-gap+1&&r.bottom<=innerHeight-gap+1
     }
     if(screen==='saved'){
      const logo=one('.brand img'),play=one('[data-act=play]')
      if(!visible(logo)||!logo.src.endsWith(lang==='ru'?'rc2-logo-ru.webp':'rc2-logo.webp'))errors.push('logo')
      if(bounds(logo).bottom>bounds(play).top+1)errors.push('title overlaps play')
      if(one('[data-act=language]')||play.querySelectorAll('img').length!==1)errors.push('redundant control')
      for(const btn of document.querySelectorAll('.menu button')){
       const name=btn.dataset.act
       if(!visible(btn)||btn.offsetHeight<44||btn.scrollWidth>btn.offsetWidth+1)errors.push(name+' bounds')
       const icon=btn.querySelector('img')
       const rangeText=document.createRange()
       rangeText.selectNodeContents(btn.lastChild)
       const r=rangeText.getBoundingClientRect()
       if(r.left<bounds(icon).right+1)errors.push(name+' icon overlap')
       if(!r.width||r.right>bounds(btn).right-9)errors.push(name+' text')
      }
     }else{
      const panel=one('.panel.'+screen),title=panel.querySelector('h1'),close=panel.querySelector('.close')
      const frame=bounds(panel),button=bounds(close),heading=bounds(title),row=bounds(panel.querySelector('.row'))
      if(!visible(close)||!visible(title)||button.width<44||button.height<44||heading.right>button.left)errors.push('close bounds')
      if(Math.abs(button.right-frame.right)>14||Math.abs(button.top-frame.top)>16)errors.push('detached close')
      if(Math.abs(heading.left+heading.width/2-frame.left-frame.width/2)>1.5||row.top-heading.bottom>25||row.top<heading.bottom-2)errors.push('title distance')
      if(one('.content').scrollWidth>one('.content').clientWidth+2)errors.push('horizontal overflow')
      if(screen==='awards'&&document.querySelectorAll('.honourGrid article').length!==12)errors.push('incomplete awards')
      if(screen==='settings'){
       if(one('.saveRow,[data-act=reset],[data-act=import],[data-act=export]')||panel.textContent.includes('JSON'))errors.push('unexpected save control')
       if(document.querySelectorAll('[role=switch]').length!==6||!one('[data-act=language]'))errors.push('missing setting')
       const guide=one('[data-act=guide]')
       const last=Math.max(bounds(guide).bottom,bounds(one('.switches')).bottom)
       if(last<frame.bottom-49||last>bounds(one('.content')).bottom+1)errors.push('settings footer spacing')
      }
      if(document.elementFromPoint(button.left+button.width/2,button.top+button.height/2)?.closest('button')!==close)errors.push('close covered')
     }
     return errors
    },{lang,screen})
    const tag=lang+'-'+width+'-'+screen
    if(errors.length){issues.push([tag,errors]);console.log(tag,errors)}
    log.push({tag,width,height,errors})
    await page.screenshot({path:join(out,tag+'.jpg'),quality:91,animations:'disabled'})
    if(screen!=='saved'){
     const entries=page.locator(screen==='awards'?'.honourGrid article':'[data-act=guide]')
     await entries.last().scrollIntoViewIfNeeded()
     await press('close')
     await page.locator('.menu.saved .brand').waitFor()
    }
   }
  }
 }
 await press('reset')
 await page.getByRole('alertdialog').waitFor()
 await press('cancel')
 await press('play')
 await press('settings')
 assert.equal(await page.locator('.saveRow,[data-act=reset],[data-act=import],[data-act=export]').count(),0)
 await press('guide')
 await press('close')
 await page.locator('.panel.settings').waitFor()
 await press('close')
 await press('journal')
 await press('awards')
 await page.keyboard.press('Escape')
 await page.locator('.panel.journal').waitFor()
 console.log(log.length,'views,',issues.length,'issues')
}finally{
 await writeFile(join(out,'audit.json'),JSON.stringify({log,issues},null,2))
 await b.close();await server.close()
}
assert.deepEqual(issues,[])

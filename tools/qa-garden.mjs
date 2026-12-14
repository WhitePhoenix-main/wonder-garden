import {chromium} from 'playwright'
import {preview} from 'vite'
import {strict as assert} from 'node:assert'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {testLineage} from './qa-lineage.mjs'
import {testTrade} from './qa-trade.mjs'

const root='../Stage07/screens'
const server=await preview({preview:{host:'127.0.0.1',port:5274}})
const url=server.resolvedUrls.local[0]
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'})
const key='wonder-garden.save.v1'
const report={browser:browser.version(),sessions:[],matrix:[]}
const images=[]
async function open(width,height,lang='ru',scale=1){
 const mobile=width<=1024
 const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:scale})
 p.setDefaultTimeout(7500)
 const errors=[]
 p.on('pageerror',err=>errors.push(String(err)))
 p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
 p.on('response',res=>{if(!res.ok()&&res.status()!==304)errors.push([res.url(),res.status()])})
 const state=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),key)
 const press=async(id,timeout=7500)=>{
  const area=(await p.locator('#shade').isVisible())?'#sheet':'#world'
  const el=p.locator(area+' [data-id="'+id+'"]').first()
  try{await (mobile?el.tap({timeout}):el.click({timeout}))}
  catch(e){console.error(id,width,lang,(await p.locator('body').innerText()).slice(-900));throw e}
 }
 const dir=join(root,lang+'-'+width)
 await mkdir(dir,{recursive:true})
 const snap=async label=>{
  await p.locator('#message:empty').waitFor({state:'attached'})
  await p.waitForTimeout(300)
  await p.evaluate(async()=>{
   await document.fonts.ready
   await Promise.all([...document.images].map(i=>i.decode()))
   const body=document.querySelector('.sheetBody')
   if(body&&body.scrollWidth>body.clientWidth+2)throw new Error('Overflow '+body.scrollWidth+' / '+body.clientWidth)
   const land=document.querySelector('.land,.cover')
   if(!getComputedStyle(land).backgroundImage.includes('.webp'))throw new Error('Missing world')
  })
  const file=join(dir,label+'.png')
  await p.screenshot({path:file,animations:'disabled'})
  images.push(file)
 }
 await p.goto(url)
 await p.locator('.cover').waitFor()
 const loaded=await p.evaluate(()=>({menuMs:Math.round(performance.now()),menuBytes:performance.getEntriesByType('resource').reduce((n,r)=>n+r.transferSize,0)}))
 if(lang==='en')await press('language')
 const done=async()=>{await p.close();assert.deepEqual(errors,[])}
 return {p,state,press,snap,done,loaded}
}
async function fresh(width,height,lang,scale=1){
 const {p,state,press,snap,done,loaded}=await open(width,height,lang,scale)
 const start=Date.now()
 await snap('01-menu')
 await press('field')
 await snap('02-garden')
 await press('bed-8')
 assert.equal((await state()).plots[8].plant.species,'radish')
 await press('bed-8')
 await snap('03-sunlight')
 await press('shine')
 await p.locator('[data-id="bed-8"] .clock.ripe').waitFor()
 await press('bed-8')
 await press('market')
 await snap('04-market')
 await press('sellMarketFruit')
 assert.equal((await state()).sold,true)
 await snap('05-letters')
 await press('letter-parcel')
 await press('bed-9')
 await snap('06-sowing')
 await press('sow-strawberry')
 await press('mail')
 await press('letter-sunrise')
 await press('bed-12')
 await press('sow-sunflower')
 await press('lab')
 await snap('07-lab')
 await press('parent-0')
 await snap('08-parent')
 await press('pick-'+(await state()).plots[9].plant.id)
 await press('startCross')
 const paid=await state()
 assert.equal(paid.crosses.length,1)
 assert.equal(paid.crosses[0].quote.chance,1)
 await snap('09-experiment')
 await press('close')
 await press('bed-8')
 assert.equal((await state()).plots[8].plant,null)
 await press('settings')
 await press('sound')
 const paused=(await state()).playTime
 await p.waitForTimeout(530)
 await press('labels')
 await press('sound')
 assert.equal((await state()).playTime,paused)
 await press('labels')
 await press('close')
 await p.reload()
 await press('field')
 await press('lab')
 await press('collectCross',35000)
 assert.equal((await state()).seeds.solar_strawberry,1)
 await snap('10-discovery')
 await press('plant-gift')
 await press('bed-13')
 const hybrid=await state()
 assert.equal(hybrid.plots[13].plant.species,'solar_strawberry')
 assert.equal(hybrid.seeds.solar_strawberry,0)
 const toHybrid=(Date.now()-start)/1000
 await snap('11-hybrid')
 await press('book')
 await snap('12-book')
 await press('notes-solar_strawberry')
 await snap('13-notes')
 await press('folios')
 await snap('14-folios')
 await press('bind-sun')
 await press('medals')
 await snap('15-awards')
 await press('mail')
 await press('letter-gold')
 await press('grow')
 await snap('16-growth')
 await press('grow-soil')
 assert((await state()).development.purchased.includes('soil'))
 await press('decor')
 await snap('17-decor')
 await press('travel')
 await snap('18-travel')
 await press('grow')
 await press('expand')
 await snap('19-expansion')
 const money=(await state()).coins
 await press('clear')
 assert((await state()).coins<money)
 await press('grow')
 await press('beds')
 await snap('20-bed')
 await press('close')
 await press('settings')
 await snap('21-settings')
 await press('guide')
 await snap('22-guide')
 await press('back')
 await press('reset')
 await snap('23-confirm')
 await press('cancel')
 await press('close')
 await p.reload()
 await press('field')
 const final=await state()
 assert.equal(final.plots.filter(b=>b.open).length,5)
 assert.equal(final.story.received.length,3)
 assert.deepEqual(final.story.folios,['sun'])
 assert.equal(final.lang,lang)
 assert.equal(final.variants.some(seed=>seed.plus?.includes('early')),true)
 await snap('24-progress')
 report.sessions.push({width,height,lang,scale,toHybrid,...loaded})
 console.log('fresh',width,lang,toHybrid)
 await done()
}
async function matrix(width,height,lang='ru',scale=1){
 const {p,state,press,snap,done}=await open(width,height,lang,scale)
 const fixture=JSON.parse(await readFile('tests/fixtures/stage06-mid.json','utf8'))
 fixture.lang=lang
 await p.evaluate(({key,fixture})=>{
  fixture.passive.checkpoint=Date.now()
  localStorage.setItem(key,JSON.stringify(fixture))
 },{key,fixture})
 await p.reload()
 await press('field')
 const s=await state()
 assert.equal(s.collection.length,20)
 await snap('25-established')
 const missed=await p.evaluate(()=>[...document.querySelectorAll('.plot,.building,header button,.dockBtn,.leafy,.speech')].filter(el=>{
  const r=el.getBoundingClientRect()
  return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('button')!==el
 }).map(el=>el.dataset.id))
 assert.deepEqual(missed,[],width+' covered targets '+missed)
 for(const id of ['book','lab','grow','market','nursery','helper','bag']){
  await press(id);await snap('26-'+id);await press('close')
 }
 await press('grow');await press('decor');await press('decor-bench')
 assert.equal((await state()).decorations.at(-1).type,'bench')
 await snap('27-decorated')
 report.matrix.push({width,height,lang,scale})
 await done()
}
async function measure(){
 const {p,press,done,loaded}=await open(1366,768)
 const session=await p.context().newCDPSession(p)
 await session.send('Performance.enable')
 await press('field')
 await p.waitForTimeout(450)
 const metrics=()=>session.send('Performance.getMetrics').then(r=>Object.fromEntries(r.metrics.map(m=>[m.name,m.value])))
 const sizes=await p.evaluate(()=>({
  transfer:performance.getEntriesByType('resource').reduce((n,r)=>n+r.transferSize,0),
  requests:performance.getEntriesByType('resource').length
 }))
 const bench=await p.evaluate(()=>new Promise(resolve=>{
  let start,prev
  const frames=[]
  function frame(t){
   start??=t
   if(prev)frames.push(t-prev)
   prev=t
   if(t-start<3000)return requestAnimationFrame(frame)
   frames.sort((a,b)=>a-b)
   resolve({fps:Number((frames.length*1000/(t-start)).toFixed(1)),p95:Math.round(frames[Math.floor(frames.length*.95)]*10)/10,max:Math.round(frames.at(-1))})
  }
  requestAnimationFrame(frame)
 }))
 for(let i=0;i<3;i++){await press('book');await press('close')}
 await session.send('HeapProfiler.collectGarbage')
 const before=await metrics()
 for(let i=0;i<15;i++){await press('book');await press('close')}
 await session.send('HeapProfiler.collectGarbage')
 const after=await metrics()
 report.performance={...loaded,...sizes,...bench,before:before.JSHeapUsedSize,after:after.JSHeapUsedSize,nodes:[before.Nodes,after.Nodes]}
 await done()
}
try{
 if(!process.argv.includes('--extended')){
  await Promise.all([fresh(1366,768,'ru'),fresh(390,844,'ru'),fresh(844,390,'en')])
  for(const size of [[320,568],[800,450],[821,462],[907,510],[1080,607],[1024,768],[768,1024],[390,844],[844,390],[1366,768],[1280,720,'ru'],[360,640,'ru',2],[1280,720,'en'],[360,640,'en',2]])await matrix(...size)
  await measure()
 }
 if(!process.argv.includes('--core')){
  ;[report.trade,report.lineage]=await Promise.all([testTrade(browser,url,join(root,'trade')),testLineage(browser,url,join(root,'late'))])
 }
 report.coreScreens=images.length
 await writeFile(join(root,process.argv.includes('--extended')?'extended.json':'qa.json'),JSON.stringify(report,null,2))
 console.log(JSON.stringify(report))
}finally{await browser.close();await server.close()}

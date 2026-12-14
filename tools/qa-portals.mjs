// Serve the packaged clients through Playwright routes. The two SDKs are simulators.
// Rebuild a representative 60-stamp save through the same command sequence as the economy test.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {gunzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
const repo=fileURLToPath(new URL('../',import.meta.url))
const builds=join(repo,'../Stage07/builds')
execFileSync(process.execPath,[join(repo,'node_modules/vitest/vitest.mjs'),'run','tests/collection-balance.test.ts'],{
 cwd:repo,stdio:'inherit',env:{...process.env,WG_PORTAL_FIXTURE:'1'}
})
const raw=readFileSync(join(repo,'.cache/qa-portals.json'),'utf8')
const history=JSON.parse(raw).crosses.length
assert.ok(history>100)
const key='wonder-garden.save.v1'
const fake=`
window.log=[]
window.saved={}
window.calls={}
const track=n=>()=>{window.log.push(n)}
window.CrazyGames={SDK:{
 init:async()=>track('init')(),
 game:{loadingStart:track('loading'),loadingStop:track('ready'),gameplayStart:track('start'),gameplayStop:track('stop'),
       settings:{muteAudio:true},addSettingsChangeListener:f=>window.calls.mute=f},
 user:{systemInfo:{locale:'ru-RU'}},
 data:{setItem:(k,v)=>window.saved[k]=v,getItem:k=>window.saved[k]||null},
 ad:{requestAd:(kind,c)=>{track(kind)();c.adStarted();c.adFinished()}}
}}
window.YaGames={init:async()=>{
 track('init')()
 return {
    on:(e,h)=>window.calls[e]=h,
    environment:{i18n:{lang:'ru'}},
    features:{LoadingAPI:{ready:track('ready')},GameplayAPI:{start:track('start'),stop:track('stop')}},
    getPlayer:async()=>({getUniqueID:()=>'sample',getData:async()=>({}),setData:async data=>{track('save')();window.saved=data}}),
    adv:{showRewardedVideo:({callbacks:c})=>{
       track('rewarded')()
       window.calls.game_api_pause()
       c.onRewarded(); c.onClose()
       window.calls.game_api_resume()
    }}
 }
}}
`
async function verify(browser,mode,collection=false,remote=null){
 const errors=[],scripts=[]
 const page=await browser.newPage({viewport:{width:907,height:510}})
 page.on('pageerror',err=>errors.push(err.message))
 page.setDefaultTimeout(4500)
 await page.route('**/*',async r=>{
    const url=new URL(r.request().url())
    if(url.pathname==='/sdk.js'||url.host==='sdk.crazygames.com'){
      scripts.push(url.href)
      await r.fulfill({contentType:'text/javascript',body:remote?fake.replace('getData:async()=>({})','getData:async()=>('+JSON.stringify(remote)+')'):fake})
    }else{
      const file=url.pathname.slice(1)
      if(!/^[a-zA-Z0-9._/-]+$/.test(file)||file.includes('..')||file.startsWith('/')) return r.abort()
      await r.fulfill({path:join(builds,mode,file)})
    }
 })
 if(collection&&!remote)await page.addInitScript(([k,raw])=>localStorage.setItem(k,raw),[mode==='yandex'?'ya.sample.'+key:key,raw])
 await page.goto('http://game.test/index.html')
 const btn=id=>page.locator('button[data-id='+id+']:visible').first()
 const click=async id=>await btn(id).click()
 await click('field')
 if(collection){
   await page.waitForFunction(()=>window.saved?.garden||window.saved?.['wonder-garden.save.v1.backup'])
   const payload=await page.evaluate(()=>window.saved)
   const unpack=s=>s.startsWith('wg:gzip:1:')?gunzipSync(Buffer.from(s.slice('wg:gzip:1:'.length),'base64')).toString():s
   const saved=JSON.parse(unpack(payload.garden||payload[key]))
   console.log(mode,remote?'restored':'uploaded',Buffer.byteLength(JSON.stringify(payload)),saved.collection.length,saved.crosses.length,saved.story.folios.length)
   assert.equal(saved.collection.length,60)
   assert.equal(saved.crosses.length,history)
   assert.ok(Buffer.byteLength(JSON.stringify(payload)) <= (mode==='yandex' ? 200000 : 1048576))
   assert.equal(saved.story.folios.length,7)
   assert.deepEqual(errors,[])
   await page.close()
   return payload
 }
 if(mode==='crazy'||mode==='yandex'){
   assert.deepEqual(scripts,[mode==='crazy'?'https://sdk.crazygames.com/crazygames-sdk-v3.js':'http://game.test/sdk.js'])
   assert.equal(await page.evaluate(()=>document.documentElement.lang),'ru')
   await click('bed-8')
   await click('bed-8')
   await click('shine')
   await click('bed-8')
   await click('ad')
   await click('close')
   await click('settings')
   assert.equal(await btn('screen').count(),0)
   assert.equal(await btn('export').count(),0)
   await click('close')
   await page.waitForTimeout(5100)
   const {log,saved}=await page.evaluate(()=>({log,saved}))
   console.log(mode,log)
   const state=JSON.parse(saved.garden||saved['wonder-garden.save.v1'])
   assert.ok(state.story.adAt>0)
   assert.equal(log.filter(v=>v==='ready').length,1)
   assert.equal(log.filter(v=>v==='rewarded').length,1)
   assert.equal(log.filter(v=>v==='start').length,3)
   assert.equal(log.filter(v=>v==='stop').length,2)
 }else{
   assert.deepEqual(scripts,[])
   assert.equal(await page.evaluate(()=>document.documentElement.lang),mode==='basic'?'en':'ru')
   await click('bed-8')
   await click('bed-8')
   await click('shine')
   await click('bed-8')
   assert.equal(await btn('ad').count(),0)
 }
 assert.deepEqual(errors,[])
 console.log(mode,'passed')
 await page.close()
}
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'})
 try{
   const payload=await verify(b,'yandex',true)
   await verify(b,'yandex',true,payload)
   await verify(b,'crazy',true)
   for(const mode of ['yandex','crazy','portable','basic'])await verify(b,mode)
 }finally{await b.close()}

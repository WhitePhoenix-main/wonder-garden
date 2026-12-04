import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { gardenVisualMatrix } from './garden-visual-matrix.mjs'
import { stage03BookMatrix, stage03GameFlows } from './stage03-book-matrix.mjs'
import { stage02VisualMatrix } from './stage02-visual-matrix.mjs'
import { stage052Crossing } from './playtest-s052.mjs'

const origin = process.argv[2] ?? 'http://127.0.0.1:4266'
const port = process.env.WONDER_TEST_CHROME_PORT ?? '9465'
const visualMode = process.argv[3]
const bridgeOnly = visualMode==='garden-v3-bridge'
const gardenV3 = visualMode==='garden-v3-before' || visualMode==='garden-v3-after' || bridgeOnly
const sharedArt = visualMode==='stage02-shared-art'
const stage02 = visualMode==='stage02-before' || visualMode==='stage02-after' || sharedArt || gardenV3
const before = visualMode==='stage02-before' || visualMode==='garden-v3-before'
const output = new URL(visualMode==='stage052-crossing' ? '../test-results/stage052/' : visualMode?.startsWith('stage03') ? `../test-results/${visualMode}/` : visualMode==='reference-artboard' ? '../test-results/garden-reference/' : gardenV3 ? `../test-results/garden-v3/${bridgeOnly?'bridge':before?'before':'after'}/` :
  stage02 ? `../test-results/stage02/${visualMode.slice(8)}/` :
  visualMode ? `../test-results/garden-visual-polish/${visualMode}/` : '../test-results/s05/',import.meta.url)
const sourceRoot = before && process.env.WONDER_STAGE02_BASELINE_SOURCE
  ? process.env.WONDER_STAGE02_BASELINE_SOURCE : ''
const saveKey = 'wonder-garden.save.v1'
const errors = []
const checks = []
const referenceDimensions = {}
const fixtureServer = await createServer({server:{middlewareMode:true,ws:false},appType:'custom',configFile:false})
const { initialState, newPlant } = await fixtureServer.ssrLoadModule('/src/game/state.ts')
const { execute } = await fixtureServer.ssrLoadModule('/src/game/index.ts')
const { speciesIds, speciesInfo, bedLevels, evolution, island, helperLevels } = await fixtureServer.ssrLoadModule('/src/game/config.ts')
const { basketCapacity, basketCount, secondsLeft } = await fixtureServer.ssrLoadModule('/src/game/queries.ts')
const { parseSave } = await fixtureServer.ssrLoadModule('/src/persistence/migration.ts')
const { boundGardenFocus, gardenBridgeFrame, gardenFrame } = await fixtureServer.ssrLoadModule(`${sourceRoot}/src/world/framing.ts`)
const { plotPosition, decorPosition, greenBridge, bridgeLandings, harvestMarker, harvestMarkerRadius,
  structurePosition } = await fixtureServer.ssrLoadModule(`${sourceRoot}/src/world/geometry.ts`)

const browser = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()
const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json()
const socket = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject})
const pending = new Map()
let serial = 0
let metrics
socket.onmessage = ({data}) => {
  const event = JSON.parse(data)
  if (event.id) { pending.get(event.id)?.(event); pending.delete(event.id); return }
  if (event.method==='Runtime.exceptionThrown' ||
      event.method==='Runtime.consoleAPICalled' && event.params.type==='error' ||
      event.method==='Network.responseReceived' && event.params.response.status>=400 ||
      event.method==='Network.loadingFailed' && !event.params.canceled) errors.push(event)
  if (event.method==='Network.requestWillBeSent' && /^https?:/.test(event.params.request.url) &&
      new URL(event.params.request.url).origin!==new URL(origin).origin) errors.push(event)
  if (event.method==='Page.javascriptDialogOpening') void send('Page.handleJavaScriptDialog',{accept:true})
}
async function send(method,params={}) {
  const id = ++serial
  const response = await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>{
      pending.delete(id)
      reject(new Error(`Timed out: ${method}`))
    },20_000)
    pending.set(id,event=>{ clearTimeout(timeout); resolve(event) })
    socket.send(JSON.stringify({id,method,params}))
  })
  if (response.error) throw Error(`${method}: ${response.error.message}`)
  return response.result
}
async function evaluate(expression) {
  const result = await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description ?? expression)
  return result.result.value
}
const saved = () => evaluate(`JSON.parse(localStorage.getItem('${saveKey}'))`)
const wait = ms => new Promise(resolve=>setTimeout(resolve,ms))
async function until(test,label) {
  for (let i=0; i<160; i++) {
    if (await test()) return
    await wait(85)
  }
  throw Error(`Timed out: ${label}`)
}
async function viewport(width,height,mobile,deviceScaleFactor=1) {
  metrics = {width,height,mobile}
  await send('Emulation.setDeviceMetricsOverride',{...metrics,deviceScaleFactor,
    screenOrientation:{type:width>height?'landscapePrimary':'portraitPrimary',angle:width>height?90:0}})
  await send('Emulation.setTouchEmulationEnabled',mobile?{enabled:true,maxTouchPoints:2}:{enabled:false})
  await wait(260)
}
async function pointer(type,{x,y}) {
  if (metrics.mobile) {
    const touchType = {down:'touchStart',move:'touchMove',up:'touchEnd'}[type]
    await send('Input.dispatchTouchEvent',{type:touchType,touchPoints:type==='up'?[]:[{x,y}]})
  } else {
    const mouseType = {down:'mousePressed',move:'mouseMoved',up:'mouseReleased'}[type]
    await send('Input.dispatchMouseEvent',{type:mouseType,x,y,button:'left',buttons:type==='up'?0:1,clickCount:1})
  }
}
async function tap(p) {
  await pointer('down',p)
  await pointer('up',p)
  await wait(160)
}
async function drag(start,end) {
  await pointer('down',start)
  for (let step=1; step<=6; step++) {
    await pointer('move',{x:start.x+(end.x-start.x)*step/6,y:start.y+(end.y-start.y)*step/6})
  }
  await pointer('up',end)
  // Chrome suppresses a synthetic tap immediately after a touch swipe.
  await wait(metrics.mobile ? 480 : 220)
}
async function pinch(point) {
  const pair = distance => [{x:point.x-distance,y:point.y},{x:point.x+distance,y:point.y}]
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pair(32)})
  await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pair(60)})
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await wait(480)
  return 60/32
}
async function click(selector) {
  const rect = await evaluate(`(()=>{
    const el=[...document.querySelectorAll(${JSON.stringify(selector)})].find(e=>e.getClientRects().length)
    if (!el || el.disabled) return null
    el.scrollIntoView({block:'nearest'})
    const {x,y,width,height}=el.getBoundingClientRect()
    const p={x:x+width/2,y:y+height/2,width,height}
    return el.contains(document.elementFromPoint(p.x,p.y)) ? p : null
  })()`)
  assert.ok(rect,`Unavailable ${selector}\n${await evaluate('document.body.innerText.slice(0,1250)')}`)
  if (metrics.mobile) assert.ok(rect.width>=44 && rect.height>=44,`${selector}: ${JSON.stringify(rect)}`)
  await tap(rect)
}
const action = (name,extra='') => click(`[data-action="${name}"]${extra}`)
async function key(name,code) {
  const event = {key:name,code:name,windowsVirtualKeyCode:code}
  await send('Input.dispatchKeyEvent',name==='Enter'
    ? {...event,type:'keyDown',text:'\r',unmodifiedText:'\r'}
    : {...event,type:'rawKeyDown'})
  await send('Input.dispatchKeyEvent',{...event,type:'keyUp'})
  await wait(100)
}
const escape = () => key('Escape',27)
async function screenshot(name) {
  const shot = await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false})
  await writeFile(new URL(`${name}.png`,output),Buffer.from(shot.data,'base64'))
  return shot.data
}
async function measureReferenceCard() {
  return evaluate(`(() => {
    const box = selector => {
      const {x,y,width,height} = document.querySelector(selector).getBoundingClientRect()
      return {x,y,width,height}
    }
    const ink = selector => {
      const node = document.querySelector(selector)
      const style = getComputedStyle(node)
      const canvas = document.createElement('canvas').getContext('2d')
      canvas.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily
      canvas.letterSpacing = style.letterSpacing
      const size = canvas.measureText(node.textContent.trim())
      return {width:size.actualBoundingBoxLeft+size.actualBoundingBoxRight,height:size.actualBoundingBoxAscent+size.actualBoundingBoxDescent}
    }
    const icon = document.querySelector('.plot-context .primary img')
    let actionIcon = null
    if (icon) {
      const {naturalWidth,naturalHeight} = icon
      const canvas = document.createElement('canvas')
      canvas.width = naturalWidth
      canvas.height = naturalHeight
      const ctx = canvas.getContext('2d')
      ctx.drawImage(icon,0,0)
      const pixels = ctx.getImageData(0,0,naturalWidth,naturalHeight).data
      let left = naturalWidth, right = 0, top = naturalHeight, bottom = 0
      for (let y=0;y<naturalHeight;y++) {
        for (let x=0;x<naturalWidth;x++) {
          if (pixels[4*(y*naturalWidth+x)+3] < 128) continue
          left = Math.min(left,x)
          right = Math.max(right,x)
          top = Math.min(top,y)
          bottom = Math.max(bottom,y)
        }
      }
      const {width,height} = icon.getBoundingClientRect()
      const scale = Math.min(icon.clientWidth/naturalWidth,icon.clientHeight/naturalHeight)
      actionIcon = {width:(right-left+1)*scale*width/icon.clientWidth,height:(bottom-top+1)*scale*height/icon.clientHeight}
    }
    return {
      panel:box('.plot-context'), tabs:box('.plot-context .bed-tabs'),
      facts:box('.plot-context .s05-facts'), action:box('.plot-context .primary'),
      heading:ink('.plot-context h2'), tabLabel:ink('.plot-context .bed-tabs [aria-pressed=true] .s05-control-label'),
      factLabel:ink('.plot-context .s05-facts dt'), actionLabel:ink('.plot-context .primary .s05-control-label'), actionIcon,
    }
  })()`)
}
async function landscapeActionVisible(action) {
  assert.equal(await evaluate(`(() => {
    const button=document.querySelector('.plot-context [data-action="${action}"]')
    const {x,y,width,height,bottom}=button.getBoundingClientRect()
    const visibleBottom=button.closest('.context-inner').getBoundingClientRect().bottom
    return bottom<=visibleBottom+1 && button.contains(document.elementFromPoint(x+width/2,y+height/2))
  })()`),true,`The ${action} action should be visible in the landscape card without scrolling`)
}
function checkReferenceDimensions({plant,bed}) {
  const closeTo = (actual,target,margin) => assert.ok(Math.abs(actual-target)<=margin,`${actual} must be within ${margin}px of ${target}px`)
  for (const card of [plant,bed]) {
    closeTo(card.panel.x,994,2)
    closeTo(card.panel.y,128,2)
    closeTo(card.panel.width,357,2)
    closeTo(card.panel.height,439,6)
    closeTo(card.tabs.width,281,3)
    closeTo(card.action.y,482,4)
    closeTo(card.action.height,64,2)
    closeTo(card.actionLabel.height,25,2)
    closeTo(card.actionIcon.width,52,3)
  }
  closeTo(plant.heading.height,29,2)
  closeTo(plant.factLabel.height,20,2)
  closeTo(plant.tabLabel.height,13,2)
  closeTo(plant.facts.y,329,4)
}
function project(point,id='green') {
  const {center,zoomX,zoomY} = gardenFrame(id,metrics)
  return {x:metrics.width/2+(point.x-center.x)*zoomX,y:metrics.height/2+(point.y-center.y)*zoomY}
}
async function canvasTap(point) {
  const {x,y} = point
  assert.equal(await evaluate(`document.elementFromPoint(${x},${y})?.tagName`),'CANVAS',`Canvas tap at ${x}, ${y}`)
  await tap(point)
}
const bed = (index,id) => canvasTap(project(plotPosition(index),id))
async function mobileLandmarks(landmarks) {
  for (const [x,y,label] of landmarks) {
    await canvasTap({x,y})
    assert.equal(await evaluate('document.querySelector("aside.context")?.getAttribute("aria-label")'),label)
    await escape()
  }
}
async function tutorialBed() {
  const target = '.tutorial-world-ring'
  await until(()=>evaluate(`document.querySelector('${target}')?.style.display==='block'`),'tutorial bed spotlight')
  const bounds = await evaluate(`document.querySelector('${target}').getBoundingClientRect().toJSON()`)
  const {zoomY} = gardenFrame('green',metrics)
  await canvasTap({x:bounds.x+bounds.width/2,y:bounds.bottom-36*zoomY})
}
async function load(state) {
  const source = state
    ? `localStorage.clear(); localStorage.setItem('${saveKey}',${JSON.stringify(JSON.stringify(state))});`
    : 'localStorage.clear();'
  const {identifier} = await send('Page.addScriptToEvaluateOnNewDocument',{source})
  await send('Page.navigate',{url:origin})
  await until(()=>evaluate('!!document.querySelector("[data-action=enter]")'),'garden menu')
  await send('Page.removeScriptToEvaluateOnNewDocument',{identifier})
  await action('enter')
  await until(()=>evaluate('!!document.querySelector(".garden-ui")'),'garden screen')
  await wait(220)
}
const issue = async (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)})?.disabled`)
const card = () => evaluate('document.querySelector(".plot-context")?.innerText')
const visibility = async p => {
  assert.equal(await evaluate(`document.elementFromPoint(${p.x},${p.y})?.tagName`),'CANVAS')
}
function command(state,input) {
  const result = execute(state,input)
  assert.ok(result.ok,`${JSON.stringify(input)}: ${JSON.stringify(result)}`)
}
function fixture() {
  const state = initialState(73)
  Object.assign(state,{coins:1290,sold:true,tutorialSkipped:true,helperLevel:1,musicMuted:true,
    revealed:['solar_strawberry'],basketLevel:2,harvestRemaining:helperLevels[1].intervalSec})
  state.automation.enabled = false
  state.planted = ['radish','strawberry','sunflower','blueberry','solar_strawberry']
  for (const [i,plot] of state.plots.entries()) {
    plot.open = i>=4
    plot.level = i===9 ? 2 : i===14 ? 3 : i===15 ? 5 : 1
  }
  const shapes = [[4,'blueberry',.61],[5,'solar_strawberry',.49],[6,'sunflower',1],[8,'strawberry',1],
    [9,'radish',0],[11,'radish',1],[12,'strawberry',1],[13,'radish',.31],[14,'sunflower',1],[15,'radish',.54]]
  for (const [plot,species,progress] of shapes) {
    const plant = newPlant(state.nextId++,species)
    Object.assign(plant,{progress,lives:plot===9?0:plant.lives,mature:progress===1||plot===9,readySince:progress===1?0:null})
    state.plots[plot].plant=plant
  }
  state.protectedPlants.push(state.plots[14].plant.id)
  const addFruit = count => state.basket.push({id:state.nextId++,species:'radish',valueUnits:30000,count,profile:null,
    pollination:null,lots:[{size:count,remaining:count,seedYield:0,copyChance:0,copyPending:false,crossPending:false}]})
  addFruit(24)
  assert.ok(parseSave(JSON.stringify(state)),'S05 fixture must pass the production save validator')
  return {state,addFruit}
}

function bridgeFixture() {
  const unlocked = fixture().state
  unlocked.planted = [...speciesIds]
  unlocked.revealed = speciesIds.filter(id=>speciesInfo[id].generation>0)
  unlocked.coins = 10000
  for (const [index,species] of speciesIds.entries()) unlocked.plots[index] = {open:true,level:1,plant:newPlant(unlocked.nextId++,species)}
  for (const plot of unlocked.plots) plot.open=true
  for (const [slot,type] of ['apiary','sakura','fountain','statue'].entries()) {
    command(unlocked,{type:'buyDecor',decor:type,slot:island.decorSlots[slot].id,replaceId:null})
  }
  assert.ok(parseSave(JSON.stringify(unlocked)))
  return unlocked
}

function referenceFixture() {
  const {state}=fixture()
  state.coins=1250
  state.protectedPlants=[]
  state.planted.push('clover')
  state.plots.forEach(plot=>{ plot.level=1; plot.plant=null })
  const examples=[
    [12,'strawberry',1,1],[13,'strawberry',.22,1],[14,'sunflower',1,3],[15,'radish',.46,2],
    [8,'clover',.51,1],[9,'radish',0,2],[11,'sunflower',.22,1],
    [5,'radish',1,2],[6,'strawberry',1,3],[7,'clover',.52,3],
  ]
  for (const [index,species,progress,level] of examples) {
    const plant=newPlant(state.nextId++,species)
    Object.assign(plant,{progress,readySince:progress===1?0:null,mature:progress===1||index===9})
    if (index===9) plant.lives=0
    if (index===12) plant.lives=3
    Object.assign(state.plots[index],{level,plant})
  }
  assert.ok(parseSave(JSON.stringify(state)),'Reference composition must be a valid save')
  return state
}

try {
  await mkdir(output,{recursive:true})
  for (const domain of ['Page','Runtime','Network']) await send(domain+'.enable')
  if(visualMode==='stage052-crossing'){
    const {advance}=await fixtureServer.ssrLoadModule('/src/game/simulation.ts')
    const {experimentQuote}=await fixtureServer.ssrLoadModule('/src/game/greenhouse.ts')
    await stage052Crossing({viewport,load,action,click,escape,evaluate,saved,screenshot,checks,command,bed,
      tutorialBed,until,send,speciesInfo,advance,experimentQuote,origin})
    assert.equal(errors.length,0,JSON.stringify(errors.slice(0,3)))
  } else if(visualMode==='stage03-flows'){
    await stage03GameFlows({viewport,load,fixture,newPlant,action,click,escape,evaluate,saved,screenshot,checks,command,bed,until,execute,send,initialState,parseSave,bridgeFixture})
    assert.equal(errors.length,0,JSON.stringify(errors.slice(0,3)))
  } else if(visualMode==='stage03'){
    await stage03BookMatrix({viewport,load,fixture,newPlant,action,click,escape,evaluate,saved,screenshot,checks,command,bed,until})
    assert.equal(errors.length,0,JSON.stringify(errors.slice(0,3)))
  } else if (visualMode==='garden-states') {
    await viewport(1366,768,false)
    const start=initialState(73)
    await load(start)
    await screenshot('tutorial-guide')
    start.tutorialSkipped=true
    await load(start)
    await screenshot('before-hiring')
    const state=referenceFixture()
    state.coins=100000
    for (const [i,id] of speciesIds.entries()) {
      state.plots[i].open=true
      state.plots[i].level=i%5+1
      const plant=newPlant(state.nextId++,id)
      Object.assign(plant,{mature:true,progress:1,readySince:0})
      state.plots[i].plant=plant
    }
    state.planted=[...speciesIds]
    state.revealed=speciesIds.filter(id=>speciesInfo[id].generation>0)
    for (let level=1;level<=5;level++) {
      if (level>1) for (const type of ['upgradeHelper','upgradeGreenhouse','upgradeStall']) {
        command(state,{type,target:level})
      }
      assert.ok(parseSave(JSON.stringify(state)))
      await load(state)
      await wait(400)
      const live=await saved()
      for (const key of ['greenhouseLevel','stallLevel','helperLevel']) assert.equal(live[key],level)
      await screenshot('level-'+level)
      checks.push('Greenhouse, stall and helper level '+level)
    }
    assert.equal(errors.length,0,JSON.stringify(errors.slice(0,2)))
  } else if (visualMode==='reference-artboard') {
    for (const [label,w,h,mobile] of [['artboard',1672,941,false],['sky-reference',1082,761,false],['desktop',1366,768,false],['portrait',390,844,true],['landscape',844,390,true]]) {
      await viewport(w,h,mobile)
      await load(referenceFixture())
      if (label==='artboard') {
        referenceDimensions.hud=await evaluate(`Object.fromEntries(['.brand','.stats .stat','.stat.basket','.top-actions button','.quick-garden-actions summary','.garden-tools button','.modes','.modes button','.modes .ui-icon'].map(selector=>{const r=document.querySelector(selector).getBoundingClientRect();return [selector,[r.x,r.y,r.width,r.height].map(Math.round)]}))`)
      }
      const captionVisible=()=>evaluate('getComputedStyle(document.querySelector(".shore-caption")).visibility==="visible"')
      assert.equal(await captionVisible(),false)
      if (label==='artboard' || label==='desktop') {
        await click('.decor-sign')
        assert.equal(await evaluate('document.querySelectorAll("[data-action=decor-slot]").length'),4)
        await action('exit-build')
        await action('center')
      }
      await screenshot(label)
      if (label==='artboard') {
        await canvasTap(project(bridgeLandings.far))
        assert.equal(await evaluate('!!document.querySelector(".bridge-context")'),false)
        await canvasTap(project(bridgeLandings.near))
        assert.equal(await issue('[data-action="restore-bridge"]'),true)
        assert.ok(await captionVisible())
        await wait(600)
        await screenshot('bridge-preview')
        await action('close')
        await action('center')
      }
      if (['desktop','portrait','landscape'].includes(label)) {
        for (let i=0;i<16;i++) await visibility(project(plotPosition(i)))
        checks.push(label+' 16 accessible plot centres')
      }
      if (['portrait','artboard','desktop','landscape'].includes(label)) {
        for (let i=0;i<(mobile?3:1);i++) await drag({x:w*.78,y:h*.59},{x:w*.23,y:h*.59})
        await wait(550)
        assert.ok(await captionVisible())
        await screenshot(label+'-shore')
        if (label==='portrait') {
          const frame=gardenFrame('green',metrics)
          const pan=boundGardenFocus('green',{x:10000,y:frame.center.y},metrics,frame.zoomX)
          await canvasTap({x:w/2+(bridgeLandings.far.x-pan.x)*frame.zoomX,
            y:h/2+(bridgeLandings.far.y-pan.y)*frame.zoomY})
          assert.equal(await issue('[data-action="restore-bridge"]'),true)
          await screenshot('portrait-bridge-preview')
          await action('close')
        }
        await action('center')
        assert.equal(await captionVisible(),false)
      }
      if (label==='desktop') {
        await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:w*.6,y:h*.59,deltaX:240,deltaY:0})
        await until(captionVisible,'horizontal wheel reveals shore')
        await action('center')
      }
      await bed(10)
      assert.ok(await card(),'plot opens at '+label)
      await action('close')
      await action('inventory')
      assert.ok(await evaluate('!!document.querySelector(".inventory-context")'))
      await action('close')
      await action('settings')
      assert.ok(await evaluate('!!document.querySelector("#settings-tab-general")'))
      checks.push(label+' bed, basket and settings')
    }
    await viewport(1366,768,false)
    await load(bridgeFixture())
    await action('inventory','.basket')
    await action('decor')
    assert.equal(await evaluate('document.querySelectorAll("[data-action=decor-slot]").length'),4)
    await action('exit-build')
    await action('islands')
    await action('restore-bridge')
    await wait(1400)
    await action('center')
    await screenshot('desktop-repaired')
    await canvasTap(project(bridgeLandings.near))
    assert.equal(await evaluate('getComputedStyle(document.querySelector(".shore-caption")).visibility'), 'visible')
    await action('close')
    await wait(600)
    await screenshot('shore-repaired')
    await action('islands')
    await action('travel-valley')
    assert.equal((await saved()).activeIsland,'valley')
    checks.push('Decor through inventory, shore reveal by drag or bridge tap, centering, paid repair and travel to valley')
    const repaired=bridgeFixture()
    command(repaired,{type:'restoreBridge'})
    const garden=referenceFixture()
    garden.plots.push(...repaired.plots.slice(garden.plots.length))
    await viewport(1672,941,false)
    await load(garden)
    await wait(900)
    assert.equal(await evaluate('getComputedStyle(document.querySelector(".shore-caption")).visibility'),'hidden')
    await screenshot('cliff-home')
    await drag({x:1260,y:500},{x:1170,y:500})
    await wait(600)
    assert.equal(await evaluate('getComputedStyle(document.querySelector(".shore-caption")).visibility'),'visible')
    await screenshot('cliff-shore')
    const upgraded=referenceFixture()
    upgraded.coins=100000
    for (const target of [2,3]) {
      command(upgraded,{type:'upgradeHelper',target})
      command(upgraded,{type:'upgradeGreenhouse',target})
    }
    command(upgraded,{type:'upgradeStall',target:2})
    upgraded.automation.enabled=true
    upgraded.plots[12].level=5
    assert.ok(parseSave(JSON.stringify(upgraded)),'Upgraded shadow fixture must be a valid save')
    await load(upgraded)
    await screenshot('shadows-upgraded-home')
    await until(async()=>basketCount(await saved())>basketCount(upgraded),'upgraded helper harvest')
    await wait(450)
    await screenshot('shadows-helper-at-work')
    checks.push('Upgraded buildings and helper movement after automatic harvest')
    assert.equal(errors.length,0,JSON.stringify(errors.slice(0,2)))
  } else if (stage02) {
    await stage02VisualMatrix({viewport,load,referenceFixture,fixture,newPlant,parseSave,basketCapacity,
      screenshot,evaluate,click,action,escape,drag,pinch,project,plotPosition,bed,visibility,canvasTap,
      harvestMarker,saved,send,tutorialBed,until,card,referenceDimensions,checks,speciesIds,speciesInfo,
      command,island,evolution,structurePosition,sharedArt,before,gardenV3,
      greenBridge,gardenFrame,boundGardenFocus,bridgeOnly})
    assert.equal(errors.length,0,JSON.stringify(errors.slice(0,3)))
    if (!before) assert.ok(checks.every(check=>!check.issues?.length),JSON.stringify(checks,null,2))
  } else if (visualMode) {
    assert.ok(['before','after'].includes(visualMode))
    await gardenVisualMatrix({viewport,load,referenceFixture,fixture,newPlant,parseSave,basketCapacity,
      screenshot,evaluate,click,action,escape,drag,project,plotPosition,bed,visibility,
      canvasTap,harvestMarker,saved,send,
      captureChecks:checks,mode:visualMode})
    assert.equal(errors.length,0,JSON.stringify(errors.slice(0,3)))
  } else {
  for (const [name,width,height,mobile] of [['desktop',1366,768,false],['portrait',390,844,true],['landscape',844,390,true]]) {
    await viewport(width,height,mobile)
    const {state} = fixture()
    await load(state)
    assert.equal(await evaluate('[innerWidth,innerHeight].join("x")'),`${width}x${height}`)
    assert.equal(await evaluate('[...document.querySelectorAll("nav.modes button")].filter(e=>e.offsetWidth).length'),5)
    await until(()=>evaluate(`(() => {
      const nav = document.querySelector('nav.modes [data-icon=genetics]')
      const coin = document.querySelector('.stats [data-icon=coin]')
      const isMobile = ${mobile}
      return nav.complete && coin.complete &&
        nav.currentSrc.includes('s05-mobile-icon-')===isMobile && coin.currentSrc.includes('s05-mobile-icon-')===isMobile
    })()`),'viewport-specific garden icons')
    await until(()=>evaluate(`document.fonts.check('850 14px "Wonder Garden UI"') &&
      getComputedStyle(document.querySelector(".modes .s05-control-label")).fontFamily.includes("Wonder Garden UI")`),'local garden UI font')
    if (mobile) {
      await send('Emulation.setSafeAreaInsetsOverride',{insets:{top:24,bottom:25,left:29,right:31}})
      await wait(180)
      const edges = await evaluate(`(() => {
        const coins=document.querySelector(".s05-hud .stat").getBoundingClientRect()
        const settings=document.querySelector(".s05-hud [data-action=settings]").getBoundingClientRect()
        const nav=document.querySelector("nav.modes").getBoundingClientRect()
        return [coins.top,coins.left,innerWidth-settings.right,nav.left,innerWidth-nav.right,innerHeight-nav.bottom]
      })()`)
      assert.ok(edges.every((edge,i)=>edge>=[24,29,31,29,31,25][i]),`Safe-area edges: ${edges.join(', ')}`)
      await send('Emulation.setSafeAreaInsetsOverride',{insets:{}})
      await wait(100)
    }
    const ordinary = await screenshot(`${name}-garden`)
    const readyPoint = project(plotPosition(8))
    await drag(readyPoint,{x:readyPoint.x-75,y:readyPoint.y})
    assert.equal((await saved()).plots[8].plant.lives,state.plots[8].plant.lives,'Panning over ripe plant must not harvest')
    await action('center')
    for (let i=0; i<2; i++) await drag({x:width*.82,y:height*.42},{x:width*.16,y:height*.42})
    const teaser = await screenshot(`${name}-teaser`)
    assert.notEqual(teaser,ordinary)
    assert.equal((await saved()).activeIsland,'green')
    await action('center')

    await action('inspect-mode')
    assert.equal(await evaluate('document.querySelector("[data-action=inspect-mode]").getAttribute("aria-pressed")'),'true','Inspect toggle')
    await bed(8)
    assert.match(await card(),/Клубника.*Запас сборов/s)
    assert.equal((await saved()).plots[8].plant.lives,state.plots[8].plant.lives)
    assert.match(await evaluate('document.querySelector(".plot-context [data-action=harvest] img")?.src'),/\/world\/marker_harvest\.png$/)
    if (name==='landscape') await landscapeActionVisible('harvest')
    await screenshot(`${name}-plant`)
    await action('bed-tab','[data-tab="bed"]')
    assert.match(await card(),/Улучшение до II.*×1,00 → ×1,20/s)
    const upgradeBed=() => evaluate(`getComputedStyle(
      document.querySelector('.bed-upgrade-preview [data-bed-level="2"]')).backgroundImage`)
    const bedLayout=mobile ? (name==='landscape' ? 'landscape' : 'mobile') : 'ref'
    assert.ok((await upgradeBed()).includes(`s05-${bedLayout}-bed-iron.png`))
    await visibility(readyPoint)
    if (name==='landscape') await landscapeActionVisible('upgrade')
    await screenshot(`${name}-bed`)
    if (name==='portrait') {
      for (const [w,h] of [[844,390],[390,844]]) {
        await viewport(w,h,true)
        assert.match(await card(),/Улучшение до II/)
        assert.ok((await upgradeBed()).includes(`s05-${w>h?'landscape':'mobile'}-bed-iron.png`))
      }
      await screenshot('portrait-after-rotation')
    }
    await action('upgrade')
    let current = await saved()
    assert.equal(current.coins,state.coins-bedLevels[2].upgradeCost)
    assert.equal(current.plots[8].level,2)
    assert.equal(current.plots[8].plant.id,state.plots[8].plant.id)
    await action('bed-tab','[data-tab="plant"]')
    await action('harvest')
    current=await saved()
    assert.ok(basketCount(current)>basketCount(state))
    assert.equal(current.plots[8].plant.lives,state.plots[8].plant.lives-1)
    assert.ok(secondsLeft(current,8)>0)
    assert.match(await card(),/Повторный рост/)
    await screenshot(`${name}-harvest`)
    await escape()
    if (name==='portrait') await action('center')

    await bed(7)
    assert.match(await card(),/Выберите семя/)
    await screenshot(`${name}-planting`)
    await action('seed','[data-seed="strawberry"]:not([data-profile])')
    current=await saved()
    assert.equal(current.coins,state.coins-bedLevels[2].upgradeCost-speciesInfo.strawberry.seedPrice)
    assert.equal(current.plots[7].plant.species,'strawberry')
    await action('center')

    await action('inspect-mode')
    await bed(9)
    assert.match(await card(),/Растение увяло/)
    await screenshot(`${name}-cleanup`)
    await action('cleanup')
    assert.equal((await saved()).plots[9].plant,null)
    assert.equal((await saved()).plots[9].level,2)
    await escape()
    await action('center')

    await action('inspect-mode')
    await bed(11)
    assert.match(await card(),/Последний сбор/)
    await action('harvest')
    assert.equal((await saved()).plots[11].plant.lives,0)
    assert.match(await card(),/Растение увяло/)
    await escape()
    await action('center')
    await action('inspect-mode')
    await bed(15)
    await action('bed-tab','[data-tab="bed"]')
    assert.match(await card(),/Максимальный уровень/)
    await escape()

    if (mobile) {
      await action('center')
      await action('inventory','.basket')
      await action('decor')
      assert.equal(await evaluate('document.querySelectorAll("[data-action=decor-slot]").length'),4)
      await screenshot(`${name}-build`)
      await action('exit-build')
    }
    const full = fixture()
    full.state.coins = 1
    full.addFruit(basketCapacity(full.state)-basketCount(full.state))
    await load(full.state)
    await action('inspect-mode')
    await bed(8)
    assert.equal(await issue('.context [data-action="harvest"]'),true)
    assert.match(await card(),/освободить место/)
    await action('bed-tab','[data-tab="bed"]')
    assert.equal(await issue('.context [data-action="upgrade"]'),true)
    await escape()
    await action('center')
    await bed(8)
    assert.equal((await saved()).plots[8].plant.lives,full.state.plots[8].plant.lives)
    assert.equal(basketCount(await saved()),basketCapacity(full.state))
    checks.push(`${name} ${width}×${height}: pan, center, inspect, both tabs, upgrade, harvest, plant, cleanup, final harvest, maximum, funds, basket`)
  }

  await viewport(1366,768,false)
  const {state} = fixture()
  await load(state)
  await evaluate('document.querySelector("[data-action=garden-home]").focus()')
  await key('Tab',9)
  assert.equal(await evaluate('document.activeElement.dataset.action'),'inventory')
  await key('Enter',13)
  assert.equal(await evaluate('!!document.querySelector(".inventory-context")'),true)
  await escape()
  assert.equal(await evaluate('document.activeElement.dataset.action'),'garden-home')
  await action('inventory','.basket')
  await action('decor')
  assert.equal(await evaluate('document.querySelectorAll("[data-action=decor-slot]").length'),4)
  assert.equal(await evaluate('!!document.querySelector("[data-decor-preview]")'),false)
  await screenshot('desktop-build')
  const slot = island.decorSlots.find(item=>item.id==='northwest')
  await canvasTap(project(decorPosition('green',slot)))
  await action('decor-type','[data-id="flower_arch"]')
  assert.equal(await evaluate('!!document.querySelector("[data-decor-preview]")'),true)
  await screenshot('desktop-build-preview')
  await action('exit-build')
  assert.equal(await evaluate('!!document.querySelector(".build-context")'),false)
  assert.deepEqual((await saved()).decorations,[])
  await canvasTap(project(greenBridge))
  assert.equal(await issue('[data-action="restore-bridge"]'),true)
  await escape()

  const unlocked=bridgeFixture()
  await load(unlocked)
  await action('islands')
  const prior = (await saved()).coins
  await action('restore-bridge')
  assert.equal((await saved()).coins,prior-evolution.bridge.cost)
  assert.equal((await saved()).activeIsland,'green')
  assert.equal(await evaluate('!!document.querySelector("[data-action=travel-valley]")'),false)
  await wait(210)
  const assembling=await screenshot('desktop-bridge-assembly')
  await wait(1400)
  const complete=await screenshot('desktop-bridge-repaired')
  assert.notEqual(assembling,complete)
  const {near,far}=bridgeLandings
  const {focus,zoomX,zoomY}=gardenBridgeFrame(metrics)
  await canvasTap({x:metrics.width/2+((near.x+far.x)/2-focus.x)*zoomX,
    y:metrics.height/2+((near.y+far.y)/2-focus.y)*zoomY})
  await action('travel-valley')
  assert.equal((await saved()).activeIsland,'valley')
  await screenshot('desktop-valley-open')
  await action('islands')
  await action('travel-green')
  assert.equal((await saved()).activeIsland,'green')
  await viewport(390,844,true)
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
  await load(unlocked)
  await action('islands')
  await action('restore-bridge')
  const repairedSave=await saved()
  assert.equal(repairedSave.coins,prior-evolution.bridge.cost)
  await screenshot('portrait-bridge-repaired')
  await load(repairedSave)
  if (await evaluate('!!document.querySelector(".return-report[open]")')) await click('.return-report button')
  await action('islands')
  assert.equal(await evaluate('!!document.querySelector("[data-action=travel-valley]")'),true)
  assert.equal(await evaluate('!!document.querySelector("[data-action=restore-bridge]")'),false)
  await send('Emulation.setEmulatedMedia',{features:[]})
  await viewport(1366,768,false)
  checks.push('Build slots, bridge assembly and deck interaction, one repair payment, reduced motion, restored save, Valley travel and return')

  const legacy = JSON.parse(await readFile(new URL('../tests/fixtures/alpha05.json',import.meta.url),'utf8'))
  const migrated = parseSave(JSON.stringify(legacy))
  assert.ok(migrated && migrated!=='future')
  await load(legacy)
  assert.equal((await saved()).schemaVersion,migrated.schemaVersion)
  assert.equal((await saved()).coins,migrated.coins)
  await screenshot('desktop-legacy')
  for (const [name,width,height,mobile] of [['desktop',1366,768,false],['portrait',390,844,true],['landscape',844,390,true]]) {
    await viewport(width,height,mobile)
    await send('Emulation.setEmulatedMedia',{features:name==='portrait'?[{name:'prefers-reduced-motion',value:'reduce'}]:[]})
    await load(null)
    await action('tutorial-next','[data-id="welcome"]')
    await until(()=>evaluate('document.querySelector(".tutorial-card")?.dataset.tutorialId==="first-plant"'),'first tutorial step')
    await tutorialBed()
    await action('seed','[data-seed="radish"][data-profile]')
    await until(async()=>(await saved()).plots[8].plant?.readySince!=null,'first tutorial harvest')
    assert.equal((await saved()).plots[8].plant.species,'radish')
    await tutorialBed()
    assert.equal((await saved()).plots[8].plant.lives,0)
    if (name==='portrait') await screenshot('portrait-reduced-motion-harvest')
    await tutorialBed()
    assert.equal((await saved()).plots[8].plant,null)
    await screenshot(`${name}-tutorial`)
  }
  checks.push('Keyboard Tab, Enter, Escape; Alpha 05 browser migration; first tutorial planting, harvest and cleanup at all three sizes')
  checks.push('Safe-area insets at both mobile sizes and portrait harvest with reduced motion')

  const visual=referenceFixture()
  await viewport(1366,768,false)
  await load(visual)
  await screenshot('desktop-reference-garden')
  await action('inspect-mode')
  await bed(12)
  assert.match(await card(),/Клубника.*3 из 5/s)
  await screenshot('desktop-reference-plant')
  referenceDimensions.plant=await measureReferenceCard()
  await action('bed-tab','[data-tab="bed"]')
  assert.match(await card(),/Улучшение до II/)
  await screenshot('desktop-reference-bed')
  referenceDimensions.bed=await measureReferenceCard()
  checkReferenceDimensions(referenceDimensions)
  checks.push('Reference card bounds, caption heights and visible harvest and upgrade icons at 1366×768')
  await escape()
  await action('center')
  const sunflower = harvestMarker(14,'sunflower')
  await canvasTap(project({x:sunflower.x+harvestMarkerRadius('green')-5,y:sunflower.y}))
  assert.equal((await saved()).plots[14].plant.lives,visual.plots[14].plant.lives-1)
  await drag({x:1115,y:322},{x:220,y:322})
  assert.equal((await saved()).activeIsland,'green')
  await screenshot('desktop-reference-teaser')
  await viewport(390,844,true)
  await load(visual)
  await screenshot('portrait-reference-home')
  await action('inspect-mode')
  await bed(10)
  assert.match(await card(),/Пустая грядка.*Посадить/s)
  assert.ok(await evaluate(`(() => {
    const compact=document.querySelector('.plot-context').getBoundingClientRect()
    const close=document.querySelector('.plot-context .close').getBoundingClientRect()
    const center=document.querySelector('.camera [data-action=center]').getBoundingClientRect()
    return compact.height<=73 && Math.abs(innerHeight-compact.bottom-95)<2 &&
      close.height>=44 && close.bottom<=compact.top && close.right<=center.left
  })()`),'Portrait empty-bed card dimensions and separate touch targets')
  await screenshot('portrait-reference-garden')
  await action('close')
  assert.ok(!(await card()),'The compact card closes via its touch target')
  await action('inspect-mode')
  await bed(10)
  await action('plant-selected')
  assert.match(await card(),/Выберите семя/)
  await escape()
  await action('center')
  await click('.quick-garden-actions summary')
  assert.equal(await evaluate('document.querySelector(".quick-garden-actions").open'),true)
  await click('.quick-garden-actions summary')
  await action('inspect-mode')
  const emptyBed = project(plotPosition(10))
  const magnification = await pinch(emptyBed)
  const neighbor = project(plotPosition(9))
  await canvasTap({x:emptyBed.x+(neighbor.x-emptyBed.x)*magnification,y:emptyBed.y})
  assert.match(await card(),/Растение увяло/)
  await escape()
  await action('inspect-mode')
  await canvasTap(emptyBed)
  assert.match(await card(),/Пустая грядка.*Посадить/s)
  await action('bed-settings')
  await click('.bed-settings-automation summary')
  await action('plot-mode','[data-mode="commercial"]')
  assert.equal((await saved()).plots[10].policy.mode,'commercial')
  await escape()
  await action('center')
  await mobileLandmarks([[110,115,'Питомник'],[297,117,'Рынок'],[21,184,'Листик']])
  await canvasTap(project(harvestMarker(14,'sunflower',true)))
  assert.equal((await saved()).plots[14].plant.lives,visual.plots[14].plant.lives-1)
  await viewport(844,390,true)
  await load(visual)
  await screenshot('landscape-reference-garden')
  await mobileLandmarks([[331,41,'Питомник'],[473,44,'Рынок'],[155,144,'Листик']])
  await viewport(568,320,true)
  assert.ok(await evaluate(`(() => {
    const shovel = document.querySelector('.garden-tools [data-action=shovel]').getBoundingClientRect()
    const center = document.querySelector('.camera [data-action=center]').getBoundingClientRect()
    return shovel.bottom <= center.top && center.height >= 44 && shovel.height >= 44
  })()`),'Landscape controls must not overlap on short mobile screens')
  checks.push('Reference composition drawn from a valid save, including the portrait empty-bed action')
  checks.push('Compact empty-bed panel and reachable production settings through the level button')
  checks.push('Portrait pinch anchored on the selected bed; center resets the mobile frame')
  checks.push('Harvesting from the visible edge of the offset sunflower marker')
  checks.push('Taps on the mobile greenhouse, stall, helper and portrait sunflower marker')
  checks.push('Mobile navigation and HUD icons use the matching responsive PNGs, with separate control targets at 568×320')

  assert.equal(errors.length,0,JSON.stringify(errors.slice(0,3)))
  }
} finally {
  await writeFile(new URL('browser-report.json',output),JSON.stringify({browser:browser.Browser,checks,referenceDimensions,errors},null,2))
  console.log(JSON.stringify({browser:browser.Browser,checks,errors:errors.length},null,2))
  socket.close()
  await fixtureServer.close()
}

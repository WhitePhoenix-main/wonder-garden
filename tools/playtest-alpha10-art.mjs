import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const url = new URL(process.argv[2] ?? 'http://127.0.0.1:4290/').href
const origin = new URL(url).origin
const port = process.env.WONDER_TEST_CHROME_PORT ?? '9441'
const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()
const results = new URL('../test-results/visual-foundation/browser/',import.meta.url)
const save = 'wonder-garden.save.v1'
const errors = []
const checks = []
const inkCenters = []
const requests = new Set()
let dialogCount = 0
let downloaded = null
let touch = false
let sessionId
const socket = new WebSocket(version.webSocketDebuggerUrl)
await new Promise((resolve,reject) => {
  socket.onopen = resolve
  socket.onerror = reject
})
const pending = new Map()
let nextId = 0
socket.onmessage = ({data}) => {
  const event = JSON.parse(data)
  if (event.id) return pending.get(event.id)?.(event)
  if (event.method === 'Runtime.exceptionThrown' ||
    event.method === 'Runtime.consoleAPICalled' && ['error','warning'].includes(event.params.type) ||
    event.method === 'Log.entryAdded' && event.params.entry.level === 'error') errors.push(event)
  if (event.method === 'Network.requestWillBeSent' && /^https?:/.test(event.params.request.url)) {
    requests.add(event.params.request.url)
    if (new URL(event.params.request.url).origin !== origin ||
        !new URL(event.params.request.url).pathname.startsWith(new URL(url).pathname)) errors.push(event)
  }
  if (event.method === 'Network.responseReceived' && event.params.response.status >= 400) errors.push(event)
  if (event.method === 'Network.loadingFailed' && !event.params.canceled) errors.push(event)
  if (event.method === 'Page.javascriptDialogOpening') {
    dialogCount++
    errors.push(event)
    void send('Page.handleJavaScriptDialog',{accept:false})
  }
  if (event.method === 'Browser.downloadProgress' && event.params.state === 'completed') downloaded = event.params.guid
  if (event.method === 'Debugger.paused') void captureScene(event.params.callFrames[0].callFrameId)
}

async function captureScene(callFrameId) {
  try {
    const result = await send('Debugger.evaluateOnCallFrame',{callFrameId,expression:'window.playtestScene = this; true',returnByValue:true})
    if (result.exceptionDetails) errors.push(result.exceptionDetails)
  } finally {
    await send('Debugger.resume')
  }
}

async function send(method,params={},browser=false) {
  const id = ++nextId
  return new Promise((resolve,reject) => {
    const timeout = setTimeout(() => { pending.delete(id); reject(Error(`CDP timeout: ${method}`)) },15000)
    pending.set(id,result => {
      clearTimeout(timeout)
      pending.delete(id)
      if (result.error) reject(Error(`${method}: ${result.error.message}`))
      else resolve(result.result)
    })
    socket.send(JSON.stringify({id,method,params,sessionId:browser ? undefined : sessionId}))
  })
}
const wait = ms => new Promise(resolve => setTimeout(resolve,ms))
async function read(expression) {
  const response = await send('Runtime.evaluate',{expression,returnByValue:true})
  if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description ?? expression)
  return response.result.value
}
const snap = () => read(`JSON.parse(localStorage.getItem('${save}'))`)
async function until(check,description,timeout=17000) {
  const end = Date.now()+timeout
  do {
    if (await check()) return
    await wait(80)
  } while (Date.now()<end)
  throw Error(`Timed out: ${description}`)
}
async function viewport(width,height,mobile) {
  touch = mobile
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile,
    screenOrientation:{type:width>height?'landscapePrimary':'portraitPrimary',angle:width>height?90:0}})
  await send('Emulation.setTouchEmulationEnabled',{enabled:mobile})
}
async function point(x,y) {
  if (touch) {
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
    await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  } else for (const type of ['mousePressed','mouseReleased']) {
    await send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1})
  }
  await wait(120)
}
async function click(selector) {
  const bounds = await read(`(()=>{
    const el=document.querySelector(${JSON.stringify(selector)});
    if(!el||el.disabled)return null;
    el.scrollIntoView({block:'nearest'});
    const {x,y,width,height}=el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(x+width/2,y+height/2))?{x:x+width/2,y:y+height/2,width,height}:null;
  })()`)
  assert.ok(bounds,`Unavailable: ${selector}\n${await read('document.body.innerText.slice(-450)')}`)
  if (touch) assert.ok(bounds.width>=44 && bounds.height>=44,JSON.stringify(bounds))
  await point(bounds.x,bounds.y)
}
const action = (name,extra='') => click(`[data-action="${name}"]${extra}`)
async function key(code,keyCode,shift=false) {
  for (const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',{
    type,key:code,code,windowsVirtualKeyCode:keyCode,modifiers:shift?8:0})
}
async function checkVisibleCaptionCenters(name) {
  const areas = await read(`(() => {
    const panel = document.querySelector('.reset-panel,.settings-panel:not([inert] .settings-panel)') ??
      document.querySelector('.menu-screen');
    if (!panel) return [];
    const areas = [];
    for (const group of panel.querySelectorAll('[data-ink-group]')) {
      const control = group.closest('button,.setting-language-face,label');
      const clip = group.closest('.settings-scroll,.settings-tabs')?.getBoundingClientRect();
      const frame = control?.getBoundingClientRect();
      if (!frame?.height || frame.top < 0 || frame.bottom > innerHeight ||
          (clip && (frame.top < clip.top || frame.bottom > clip.bottom))) continue;
      const captions = group.matches('[data-ink-caption]') ? [group] : [...group.querySelectorAll('[data-ink-caption]')];
      const rects = captions.map(caption => caption.getBoundingClientRect());
      for (const caption of captions) caption.setAttribute('data-ink-probe','');
      areas.push({label:group.textContent.trim(), top:frame.top, bottom:frame.bottom,
        left:Math.min(...rects.map(rect => rect.left)) - 2, right:Math.max(...rects.map(rect => rect.right)) + 2});
    }
    if (!areas.length) return areas;
    const style = document.createElement('style');
    style.id = 'caption-probe-style';
    style.textContent = 'html,body { background:#000 !important } #world,#ui img {visibility:hidden !important} ' +
      '#ui *,#ui *::before,#ui *::after {background:transparent !important; border-color:transparent !important; ' +
      'outline-color:transparent !important; box-shadow:none !important; color:transparent !important; ' +
      '-webkit-text-fill-color:transparent !important; -webkit-text-stroke-color:transparent !important; ' +
      'text-shadow:none !important; filter:none !important; backdrop-filter:none !important} ' +
      '#ui [data-ink-probe] {-webkit-text-fill-color:#fff !important; -webkit-text-stroke-color:#fff !important}';
    document.head.append(style);
    return areas;
  })()`)
  if (!areas.length) return
  try {
    const {data} = await send('Page.captureScreenshot',{format:'png'})
    const measured = await send('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
      const image = new Image();
      image.src = 'data:image/png;base64,${data}';
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image,0,0);
      const pixels = ctx.getImageData(0,0,image.width,image.height).data;
      return ${JSON.stringify(areas)}.map(area => {
        let first=Infinity, last=-Infinity;
        for(let y=Math.ceil(area.top);y<area.bottom;y++) {
          for(let x=Math.max(0,Math.ceil(area.left));x<Math.min(area.right,image.width);x++) {
            if(pixels[(y*image.width+x)*4]<128) continue;
            first=Math.min(first,y);
            last=Math.max(last,y);
          }
        }
        return {label:area.label,offset:Number.isFinite(first)
          ? Math.round(100*(first+last+1-area.top-area.bottom)/2)/100 : null};
      });
    })()`})
    assert.ok(measured.result.value,`Unable to sample caption pixels in ${name}`)
    inkCenters.push({screen:name,captions:measured.result.value})
    for (const caption of measured.result.value) {
      assert.ok(caption.offset !== null && Math.abs(caption.offset)<=1.5,`${name} visible caption ${JSON.stringify(caption)}`)
    }
  } finally {
    await read(`document.getElementById('caption-probe-style')?.remove();
      document.querySelectorAll('[data-ink-probe]').forEach(el=>el.removeAttribute('data-ink-probe')); true`)
  }
}
async function screenshot(name) {
  if (!touch) await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:2,y:2})
  const ready = await send('Runtime.evaluate',{expression:String.raw`(async () => {
    await document.fonts.ready
    const painted = '.menu-card,.menu-actions,.menu-button,.modal-screen,.reset-panel,.reset-actions button,' +
      '.settings-tabs button,.settings-close,.setting-language-face,.setting-toggle'
    const assets = [...document.querySelectorAll(painted)].flatMap(node =>
      [...getComputedStyle(node).backgroundImage.matchAll(/url\("([^"]+)"\)/g)].map(match => match[1]))
    await Promise.all([...new Set(assets)].map(url => {
      const image = new Image()
      image.src = url
      return image.decode()
    }))
    const fonts = await document.fonts.load('800 24px "Wonder Garden UI"', 'Настройки Settings')
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    return fonts.some(face => face.family.replace(/['"]/g,'') === 'Wonder Garden UI' && face.status === 'loaded')
  })()`,awaitPromise:true,returnByValue:true})
  assert.equal(ready.result.value,true)
  await checkVisibleCaptionCenters(name)
  const {data} = await send('Page.captureScreenshot',{format:'png'})
  await writeFile(new URL(name+'.png',results),Buffer.from(data,'base64'))
}
async function menu(checkLoading=false) {
  await send('Page.navigate',{url})
  if (checkLoading) {
    await until(() => read('!!document.querySelector("#garden-loading[value]")'),'real Phaser loading progress')
    await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1})
  }
  await until(() => read('!!document.querySelector(".menu-version")'),'main menu')
  await until(() => read('!!window.playtestScene?.cells?.length'),'Phaser asset load')
}
async function layout() {
  const bad = await read(`(()=>{
    if(document.documentElement.scrollWidth>innerWidth)return 'page width';
    const parent=document.querySelector('.reset-panel,.settings-panel:not([inert] .settings-panel)')??document.querySelector('.menu-screen');
    if(parent.scrollWidth>parent.clientWidth+1)return 'screen width '+parent.scrollWidth+'/'+parent.clientWidth;
    for(const el of parent.querySelectorAll('button,select,[role=tabpanel]:not([hidden]),.settings-tabs')){
      const b=el.getBoundingClientRect();
      if(b.width<44 || b.height<44 || b.left<0 || b.right>innerWidth+.5 || el.scrollWidth>el.clientWidth+1)
        return el.outerHTML.slice(0,200)+' '+JSON.stringify(b.toJSON());
    }
    return null;
  })()`)
  assert.equal(bad,null)
}
const sizes = [[1366,768,false],[390,844,true],[844,390,true],[320,568,true]]
async function captureLayouts(label) {
  for (const [width,height,mobile] of sizes) {
    await viewport(width,height,mobile)
    await layout()
    await screenshot(`${width}x${height}-${label}`)
  }
  await viewport(...sizes[0])
}
async function language(value) {
  await read(`(() => {
    const select = document.querySelector('[data-setting-language]')
    select.value = '${value}'
    select.dispatchEvent(new Event('change',{bubbles:true}))
  })()`)
  assert.equal(await read('document.documentElement.lang'),value)
  assert.equal(await read('document.activeElement.matches("[data-setting-language]")'),true)
}
async function fixture(value,backup=null) {
  await read(`localStorage.removeItem(${JSON.stringify(save+'.backup')});localStorage.setItem(${JSON.stringify(save)},${JSON.stringify(value)});${backup === null ? '' : `localStorage.setItem(${JSON.stringify(save+'.backup')},${JSON.stringify(backup)});`}true`)
  await menu()
}
const scene = 'window.playtestScene'
const frame = index => read(`${scene}.cells[${index}].plant.frame.name`)
const ready = index => read(`${scene}.cells[${index}].plant.visible && ${scene}.cells[${index}].plant.frame.name.endsWith('_ripe')`)
function bedPoint(index) {
  return read(`(()=>{
    const s=${scene}, cell=s.cells[${index}];
    const cam=s.cameras.main, b=s.game.canvas.getBoundingClientRect();
    const x=b.left+b.width/2+(cell.bed.x-cam.midPoint.x)*cam.zoom*b.width/cam.width;
    const y=b.top+b.height/2+(cell.bed.y-cam.midPoint.y)*cam.zoom*b.height/cam.height;
    return {x,y,target:document.elementFromPoint(x,y)?.tagName,ring:document.querySelector('.tutorial-world-ring')?.style.display};
  })()`)
}
async function hitBed(index,spotlight=false) {
  const coords = await bedPoint(index)
  assert.equal(coords.target,'CANVAS',JSON.stringify(coords))
  if (spotlight) assert.equal(coords.ring,'block')
  await point(coords.x,coords.y)
}

const context = await send('Target.createBrowserContext',{},true)
const {browserContextId} = context
const {targetId} = await send('Target.createTarget',{url:'about:blank',browserContextId},true)
;({sessionId} = await send('Target.attachToTarget',{targetId,flatten:true},true))
const loader = await createServer({server:{middlewareMode:true,watch:null,hmr:false,ws:false},appType:'custom'})
try {
  await mkdir(results,{recursive:true})
  await send('Browser.setDownloadBehavior',{behavior:'allowAndName',downloadPath:fileURLToPath(results),browserContextId,eventsEnabled:true},true)
  for (const domain of ['Page','Runtime','Network','Log','Debugger']) await send(domain+'.enable')
  // Observe the real scene across navigations without exporting it from the production entry point.
  const html = await (await fetch(url)).text()
  const bundleUrl = new URL(html.match(/<script type="module"[^>]+src="([^"]+)"/)[1],url).href
  const source = await (await fetch(bundleUrl)).text()
  const marker = /create\(\)\s*\{\s*this\.art\s*=/u.exec(source)
  assert.ok(marker,'Find the IslandScene.create body in the production build')
  const before = source.slice(0,marker.index + marker[0].indexOf('this.art')).split('\n')
  await send('Debugger.setBreakpointByUrl',{url:bundleUrl,lineNumber:before.length-1,columnNumber:before.at(-1).length})
  const {initialState,execute,advance,speciesIds,recipes} = await loader.ssrLoadModule('/src/game/index.ts')
  const {parseSave} = await loader.ssrLoadModule('/src/persistence/migration.ts')
  const manifest = JSON.parse(await readFile(new URL('../src/world/art/manifest.json',import.meta.url),'utf8'))
  function gardenWithBeds(seed, extraBeds) {
    const garden = initialState(seed)
    garden.tutorialSkipped = true
    garden.coins = 20_000
    garden.sold = true
    garden.planted = [...speciesIds]
    garden.revealed = recipes.map(recipe => recipe.result)
    for (const plot of extraBeds) {
      const result = execute(garden,{type:'clear',plot})
      assert.ok(result.ok,`Open bed ${plot}: ${result.reason}`)
    }
    return garden
  }
  await viewport(1366,768,false)
  await send('Network.emulateNetworkConditions',{offline:false,latency:180,downloadThroughput:-1,uploadThroughput:-1})
  await menu(true)
  await captureLayouts('S02')
  assert.equal(await read('!!document.querySelector("[data-face=continue]")'),false)
  await action('settings')
  await action('toggle-indicators')
  await captureLayouts('S04')
  await action('toggle-indicators')
  await action('settings-tab','[data-tab=general]')
  assert.equal(await read('document.activeElement.id'),'settings-tab-general')
  await key('ArrowRight',39)
  assert.equal(await read('document.activeElement.id'),'settings-tab-sound')
  await action('music')
  await action('settings-tab','[data-tab=general]')
  assert.equal(await read('document.activeElement.id'),'settings-tab-general')
  assert.equal(await read('document.querySelector("[data-action=music]").getAttribute("aria-checked")'),'false')
  await action('sound')
  await action('toggle-indicators')
  await action('settings-tab','[data-tab=interface]')
  assert.equal(await read('document.querySelector("[data-action=toggle-indicators]").getAttribute("aria-checked")'),'false')
  await viewport(844,390,true)
  assert.equal(await read('document.querySelector("#settings-tab-interface").getAttribute("aria-selected")'),'true')
  await viewport(1366,768,false)
  await action('settings-tab','[data-tab=general]')
  await read('document.querySelector("[data-setting-language]").focus()')
  await language('en')
  await key('Escape',27)
  assert.equal(await read('document.activeElement.dataset.action'),'settings')
  await menu()
  assert.equal(await snap(),null)
  assert.equal(await read('document.documentElement.lang'),'en')
  await action('settings')
  for (const name of ['sound','music','toggle-indicators'])
    assert.equal(await read(`document.querySelector('[data-action="${name}"]').getAttribute('aria-checked')`),'false')

  await viewport(390,844,true)
  await layout()
  await screenshot('390x844-settings-en')
  await viewport(844,390,true)
  await layout()
  assert.equal(await read('document.activeElement.id'),'settings-tab-general')
  await screenshot('844x390-settings-en')
  await action('close-settings')
  await layout()
  await screenshot('844x390-menu-first-en')
  await viewport(390,844,true)
  await layout()
  await screenshot('390x844-menu-first-en')
  await action('enter')
  await action('settings')
  await action('settings-tab','[data-tab=game]')
  await action('menu')
  assert.equal(await read('!!document.querySelector("[data-face=continue]")'),true)
  await menu()
  assert.equal(await read('!!document.querySelector("[data-face=continue]")'),true)
  await layout()
  await screenshot('390x844-menu-saved-en')
  await action('new-game')
  await layout()
  assert.deepEqual(await read('[...document.querySelectorAll(".reset-actions button")].map(button=>button.textContent.trim())'),['Cancel','Start over'])
  await screenshot('390x844-confirm-en')
  await key('Escape',27)
  await viewport(1366,768,false)
  await action('enter')
  await action('tutorial-next')
  await until(() => read('document.querySelector(".tutorial-world-ring")?.style.display==="block"'),'first-bed spotlight')
  await hitBed(8,true)
  await action('seed','[data-seed=radish][data-profile]')
  await until(async () => await frame(8)==='plant_radish_vegetative','leafy radish')
  await screenshot('1366x768-radish-leaves')
  await until(() => ready(8),'ripe radish')
  await screenshot('1366x768-radish-ripe')
  await hitBed(8,true)
  assert.equal(await frame(8),'stage_withered')
  assert.equal((await snap()).plots[8].plant.lives,0)
  await screenshot('1366x768-radish-withered')
  await action('settings')
  await action('settings-tab','[data-tab=game]')
  await action('menu')
  await action('settings')
  await read('document.querySelector("[data-setting-language]").focus()')
  await language('ru')
  await action('close-settings')
  assert.equal(await read('document.querySelector(".menu-progress").textContent'),'День 1 · Грядки 4/16')
  const referenceGarden = gardenWithBeds(23,[4,5,0,1,2,3])
  referenceGarden.playTime = 6 * 86_400
  referenceGarden.passive.checkpoint = Date.now()
  await fixture(JSON.stringify(referenceGarden))
  assert.equal(await read('document.querySelector(".menu-progress").textContent'),'День 7 · Грядки 10/16')
  await captureLayouts('S03')
  await action('new-game')
  await captureLayouts('new-game-confirmation')
  assert.equal(await read('document.activeElement.dataset.action'),'cancel-reset')
  await key('Escape',27)
  checks.push('Real loading progress, clean launch, persisted preferences, keyboard and modal focus, touch rotation, live day and bed counts, first game and live radish')

  const old = JSON.parse(await readFile(new URL('../tests/fixtures/alpha09.json',import.meta.url),'utf8'))
  await fixture(JSON.stringify(old))
  await action('enter')
  await until(async () => (await snap())?.schemaVersion===14,'Alpha 09 migration')
  assert.deepEqual((await snap()).protectedPlants,old.protectedPlants)
  await until(() => read('!!document.querySelector(".return-report[open]")'),'offline report')
  await click('.return-report button')

  const garden = gardenWithBeds(42,[4,5,0,1,2,3,6,7,10,11,14,15])
  assert.equal(execute(garden,{type:'plant',plot:8,species:'strawberry'}).ok,true)
  advance(garden,5.8)
  garden.passive.checkpoint = Date.now()
  assert.equal(parseSave(JSON.stringify(garden))?.schemaVersion,14)
  await fixture(JSON.stringify(garden))
  const saved = await snap()
  await action('new-game')
  assert.equal(await read('document.activeElement.dataset.action'),'cancel-reset')
  assert.equal(await read('document.querySelector(".menu-screen").closest("[inert]") !== null && document.querySelector("#world").inert'),true)
  await key('Tab',9,true)
  assert.equal(await read('document.activeElement.dataset.action'),'confirm-reset')
  await key('Tab',9)
  assert.equal(await read('document.activeElement.dataset.action'),'cancel-reset')
  await action('cancel-reset')
  assert.equal(await read('document.activeElement.dataset.action'),'new-game')
  await action('new-game')
  await key('Escape',27)
  assert.equal(await read('document.activeElement.dataset.action'),'new-game')
  assert.deepEqual(await snap(),saved)
  assert.equal(await read('!!document.querySelector(".menu-version")'),true)
  await action('enter')
  assert.equal(await read(`${scene}.cells.length`),16)
  assert.deepEqual(await read(`${scene}.cells.map(({bed,plant})=>[bed.x,bed.y,bed.originX,bed.originY,bed.displayWidth,plant.y-bed.y])`),
    Array.from({length:16},(_,i) => {
      const x=3+i%4, y=2+Math.floor(i/4)
      return [(x-y)*64,(x+y)*32,.5,.5625,128,i===8?-8:0]
    }))
  await until(async () => await frame(8)==='plant_strawberry_vegetative','leafy strawberry')
  await screenshot('1366x768-strawberry-leaves')
  await until(async () => await frame(8)==='plant_strawberry_adult','strawberry buds before ripeness')
  await screenshot('1366x768-strawberry-adult')
  await until(() => ready(8),'ripe strawberry')
  await screenshot('1366x768-strawberry-ripe')
  await touchIsolationAndRegrowth()
  await action('settings')
  await action('settings-tab','[data-tab=game]')
  await action('reset')
  await action('cancel-reset')
  assert.equal(await read('document.activeElement.dataset.action'),'reset')
  assert.equal(await read('!!document.querySelector(".settings-panel")'),true)
  assert.equal((await snap()).plots[8].plant.lives,4)
  await action('reset')
  await action('confirm-reset')
  assert.equal((await snap()).coins,20)
  assert.equal((await snap()).plots[8].plant,null)

  async function touchIsolationAndRegrowth() {
    await action('settings')
    await viewport(390,844,true)
    await layout()
    const {x,y,target}=await bedPoint(8)
    assert.notEqual(target,'CANVAS')
    await point(x,y)
    assert.equal((await snap()).plots[8].plant.lives,5)
    await viewport(844,390,true)
    await layout()
    await viewport(1366,768,false)
    await key('Escape',27)
    await hitBed(8)
    assert.equal(await frame(8),'plant_strawberry_vegetative')
    assert.equal((await snap()).plots[8].plant.lives,4)
    await screenshot('1366x768-strawberry-regrowth')
    await menu()
    await action('enter')
    assert.equal(await frame(8),'plant_strawberry_vegetative')
    await until(() => ready(8),'second strawberry harvest')
    await action('zoomIn')
    await hitBed(9)
    assert.equal(await read(`${scene}.selectedPlot`),9)
  }

  await fixture(JSON.stringify(garden))
  await action('new-game')
  await read(`(() => {
    const button = document.querySelector('[data-action="confirm-reset"]')
    button.click()
    button.click()
  })()`)
  assert.equal((await snap()).coins,20)
  assert.equal((await snap()).plots[8].plant,null)
  await fixture('{broken-save')
  assert.equal(await read('!!document.querySelector(".menu-warning") && !document.querySelector("[data-face=continue]")'),true)
  await action('enter')
  await action('cancel-reset')
  assert.equal(await read(`localStorage.getItem('${save}')`),'{broken-save')
  await action('export-save')
  await until(() => downloaded,'protected JSON download')
  const exported = JSON.parse(await readFile(new URL(downloaded,results),'utf8'))
  assert.equal(exported.primary,'{broken-save')
  await writeFile(new URL('test-recovery-export.json',results),JSON.stringify(exported,null,2))
  await action('enter')
  await action('confirm-reset')
  assert.equal((await snap()).schemaVersion,14)
  assert.equal((await snap()).coins,20)
  const future = JSON.stringify({...garden,schemaVersion:999})
  await fixture(future)
  await action('enter')
  await key('Escape',27)
  assert.equal(await read(`localStorage.getItem('${save}')`) ,future)
  await fixture('{broken-save',JSON.stringify(garden))
  assert.equal(await read('!!document.querySelector(".menu-warning [role=status]") && !!document.querySelector("[data-face=continue]")'),true)
  await action('new-game')
  await action('cancel-reset')
  assert.equal(await read(`localStorage.getItem('${save}')`),'{broken-save')
  assert.equal(dialogCount,0)
  checks.push('Alpha 09 migration and offline report, Alpha 10 save, new game and reset accept/cancel, damaged/future/recovered saves and JSON export, strawberry regrowth and reload')

  const valley = structuredClone(garden)
  valley.plots.push(...Array.from({length:8},() => ({...valley.plots[8],plant:null})))
  assert.equal(execute(valley,{type:'travel',island:'valley'}).ok,true)
  valley.passive.checkpoint = Date.now()
  assert.equal(parseSave(JSON.stringify(valley))?.activeIsland,'valley')
  await fixture(JSON.stringify(valley))
  await action('enter')
  assert.equal(await read(`${scene}.cells.length`),8)
  await screenshot('1366x768-valley')
  for (let index=0;index<8;index++) {
    await hitBed(index)
    assert.equal(await read(`${scene}.selectedPlot`),index+16)
    await action('close')
  }
  const textures = await read(JSON.stringify(Object.entries(manifest.frames).map(([id,item]) => [item.atlas??id,item.frame]))+
    `.filter(([key,frame])=>!${scene}.textures.exists(key)||frame&&!${scene}.textures.get(key).has(frame))`)
  assert.deepEqual(textures,[])
  checks.push('Both islands, eight Valley hit targets and all atlas/standalone frame registrations')
  assert.deepEqual(errors,[])
  console.log(version.Browser, checks)
} finally {
  await mkdir(results,{recursive:true})
  await writeFile(new URL('report.json',results),JSON.stringify({browser:version.Browser,checks,inkCenters,requests:[...requests],errors},null,2))
  await loader.close()
  await send('Target.disposeBrowserContext',{browserContextId},true)
  socket.close()
}

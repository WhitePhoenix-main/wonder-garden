import {resolve,join} from 'node:path'
import {readFile,writeFile,access} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'

import {release,releaseDir} from './v2-output.mjs'
const current=process.argv.includes('--current')
const dir=current?resolve(releaseDir):resolve('../WonderGardenV2/RC2')
const version=current?release:'RC2'
const previous='RC'+(Number(version.slice(2))-1)
const older=previous==='RC1'?'../F':'../'+previous+'/F'
const screens={
 menu:'Меню',garden:'Сад',nursery:'Питомник',market:'Рынок',lab:'Селекция',book:'Альманах',bag:'Сумка',helper:'Листик',
 bed:'Посев',planted:'Рост',care:'Уход',journal:'Дневник',map:'Карта',knowledge:'Знания',decor:'Декор',settings:'Настройки',
 guide:'Как играть',saved:'Продолжить',awards:'Достижения'
}
const views={1366:768,1920:1080,1024:768,390:844,360:640,844:390}
const audit=JSON.parse(await readFile(join(dir,'F/audit.json'),'utf8'))
const before=JSON.parse(await readFile(join(dir,older,'audit.json'),'utf8'))
const pairs=before.log.map(e=>e.tag+'-'+e.label)
const expected=Object.keys(screens).length*2*Object.keys(views).length
assert.equal(audit.log.length,expected)
assert.equal(audit.errors.length,0)
for(const entry of audit.log){
 assert.ok(screens[entry.label])
 const key=entry.tag+'-'+entry.label
 await access(join(dir,'F',key+'.jpg'))
 if(pairs.includes(key))await access(join(dir,older,key+'.jpg'))
}
const html=`<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Wonder Garden · До и после</title>
<style>
@font-face{font-family:Round;src:url('builds/portable/Nunito.ttf')}@font-face{font-family:Title;src:url('builds/portable/Alegreya.woff2')}
*{box-sizing:border-box}body{margin:0 auto;background:#221528;color:#ffefc9;font:700 16px/1.36 Round,system-ui,sans-serif;max-width:2100px;padding:12px 2vw}
header,nav,.tools,footer{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
h1{font:800 clamp(23px,2.4vw,36px)/1.1 Title,serif;margin:0 auto 0 0}
header img{width:55px}header{margin-bottom:13px}
button,select,a.play{font:inherit;text-decoration:none;padding:9px 14px;cursor:pointer;background:#46283c;border:1px solid #925760;color:#ffefc9;border-radius:12px;min-height:44px}
button.active,button:hover,a.play{background:#ffcc72;color:#411926;border-color:#ffc15a}nav{gap:6px;padding:9px 0}
.tools{border-bottom:1px solid #865045;padding-bottom:8px}nav button{font-size:15px;min-height:41px;padding:6px 12px}
#state{margin-left:auto;color:#f6dfa5}a{color:#ffd47c}button:focus-visible,select:focus-visible,a:focus-visible{outline:2px solid #adf9c9}
main{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1vw}main.single{grid-template-columns:1fr}
figure{margin:0;text-align:center;padding:4px}figure.new figcaption{color:#cfec87}
figure img{max-width:100%;max-height:68vh;display:block;margin:auto;border-radius:12px;object-fit:contain;box-shadow:0 6px 17px #10071990}
figcaption{padding:4px 0 9px;font-size:18px}footer{margin-top:15px;justify-content:center;gap:17px;font-size:14px;color:#dac4cb}
@media(max-width:825px){main{grid-template-columns:1fr}#state{margin:0}nav{flex-wrap:nowrap;overflow-x:auto}nav button{white-space:nowrap}header img{display:none}}
</style></head>
<body><header><img src="builds/portable/${current?'rc3-bear':'rc2-portrait'}.webp" alt=""><h1>Wonder Garden 2.0 · До и после</h1>
<a class="play" href="builds/portable/index.html?lang=ru">Играть в ${version}</a></header>
<div class="tools"><button id="prev" aria-label="Предыдущий экран">←</button><button id="next" aria-label="Следующий экран">→</button>
<select aria-label="Разрешение" id="size">${[1366,390,844,360,1024,1920].map(w=>'<option value="'+w+'">'+w+' × '+views[w]+'</option>').join('')}</select>
<select aria-label="Язык" id="lang"><option value="ru">Русский</option><option value="en">English</option></select>
<label><input type="checkbox" checked id="compare"> Сравнить с ${previous}</label><span id="state"></span></div>
<nav>${Object.entries(screens).map(([id,title])=>'<button data-id="'+id+'">'+title+'</button>').join('')}</nav>
<main><figure><figcaption>${previous} · До переработки</figcaption><a id="old"><img alt="${previous}"></a></figure>
<figure class="new"><figcaption>${version} · Новый интерфейс</figcaption><a id="fresh"><img alt="${version}"></a></figure></main>
<footer><span>Снимки из Chrome. Нажмите на кадр, чтобы открыть его в исходном размере.</span>
<a href="endgame/1366-moonwood.jpg">Лунный лес</a><a href="endgame/1366-nursery.jpg">Питомник в игре</a>
<a href="journey/local-ru-1366-ending/17-restored.png">Финал</a><a href="builds/manifest.json">Сборки</a></footer>
<script>
const find=s=>document.querySelector(s),buttons=[...document.querySelectorAll('nav button')],pairs=new Set(${JSON.stringify(pairs)})
const size=find('#size'),lang=find('#lang'),compare=find('#compare')
let pos=Math.max(0,buttons.findIndex(b=>b.dataset.id===(location.hash.slice(1)||'garden')))
function loadFrame(id,url){const a=find(id);a.href=url;a.firstElementChild.src=url}
function render(){
 const b=buttons[pos],key=lang.value+'-'+size.value+'-'+b.dataset.id
 for(const item of buttons)item.classList.toggle('active',item===b)
 const both=compare.checked&&pairs.has(key)
 find('figure').hidden=!both
 find('main').classList.toggle('single',!both)
 find('#state').textContent=(pos+1)+' / '+buttons.length+' · '+b.textContent+(!pairs.has(key)?' · новый кадр':'')
 if(both)loadFrame('#old','${older}/'+key+'.jpg')
 loadFrame('#fresh','F/'+key+'.jpg')
}
function go(i){pos=(i+buttons.length)%buttons.length;render();buttons[pos].scrollIntoView({block:'nearest',inline:'nearest'})}
for(const [i,b] of buttons.entries())b.onclick=()=>go(i)
for(const el of [size,lang,compare])el.onchange=render
find('#next').onclick=()=>go(pos+1);find('#prev').onclick=()=>go(pos-1)
document.addEventListener('keydown',e=>{if(e.target.tagName==='SELECT')return;if(e.key==='ArrowRight')go(pos+1);if(e.key==='ArrowLeft')go(pos-1)})
render()
</script></body></html>`
const path=join(dir,'Review.html')
await writeFile(path,html)
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('requestfailed',r=>errors.push(r.url()))
 await page.goto(pathToFileURL(path).href)
 await page.locator('[data-id=nursery]').click()
 await page.locator('#size').selectOption('360')
 await page.locator('#lang').selectOption('en')
 await page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())))
 assert.ok((await page.locator('#old img').getAttribute('src')).endsWith('en-360-nursery.jpg'))
 await page.locator('[data-id=guide]').click()
 assert.equal(await page.locator('#old').isVisible(),pairs.includes('en-360-guide'))
 await page.locator('#compare').uncheck()
 assert.equal(await page.locator('#old').isVisible(),false)
 await page.locator('.play').click()
 await page.locator('[data-act=play]').waitFor()
 assert.deepEqual(errors,[])
 console.log(expected,'frames,',pairs.length,'paired. Offline viewer and game link passed')
}finally{await browser.close()}

// Offline comparison sheet for the owner's captures. No game code or saves.
import { readFile, writeFile, access } from 'node:fs/promises'
import { join, resolve } from 'node:path'
const home = resolve('../WonderGardenV2')
const read = async file => JSON.parse(await readFile(join(home, file), 'utf8'))
const {log} = await read('F/audit.json')
const late = (await read('endgame/audit.json')).log
const dimensions = {1366:768,1920:1080,1024:768,390:844,844:390,360:640}
const labels = {
  garden:'Первый вход', menu:'Меню', bed:'Выбор семян', planted:'Первый посев', lab:'Селекция', market:'Рынок', bag:'Сумка', book:'Альманах', map:'Карта', knowledge:'Знания', journal:'Дневник', decor:'Декор', helper:'Листик', nursery:'Питомник', settings:'Настройки',
  twilight:'Сумеречный сад', valley:'Цветочная долина', moonwood:'Лунный лес', labels:'Метки', preview:'Расстановка', 'record-2':'Редкий', 'record-3':'Эпический', 'record-4':'Легендарный'
}
const collections = {}
for (const w of Object.keys(dimensions)) {
  const name = w+' × '+dimensions[w]
  const before = [['Stage 06.23 · демонстрационный сад','before/06-'+w+'.png'],['Stage 07 · первый вход','before/07-'+w+'.png']]
  const after = lang => log.filter(x=>x.tag===lang+'-'+w).map(x=>[labels[x.label], 'F/'+x.tag+'-'+x.label+'.jpg'])
  const end = late.filter(x => x.width===Number(w)).map(x=>[labels[x.label], 'endgame/'+w+'-'+x.label+'.jpg'])
  collections[name] = {
    'Сравнение':[...before,['V2 · первый вход','F/ru-'+w+'-garden.jpg'],['V2 · поздний сад','endgame/'+w+'-twilight.jpg']],
    'Версия RU':after('ru'), 'Версия EN':after('en'), 'Коллекция 150/150':end
  }
  if (['1366','390'].includes(w)) {
    const dir = 'journey/local-'+(w==='1366'?'ru':'en')+'-'+w+'-ending/'
    const report = await read(dir+'report.json')
    collections[name]['Прохождение'] = report.captures.map(x=>[x.replace('.png','').replaceAll('-',' · '),dir+x])
  }
}
for(const set of Object.values(collections)) for(const images of Object.values(set))
  for (const [label,path] of images) { if(!label) throw Error(path); await access(join(home,path)) }
await writeFile(join(home,'Review.html'), `<!doctype html>
<html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Wonder Garden 2.0 · Снимки игры</title>
<style>
*{box-sizing:border-box} body{margin:0;color:#ffeecc;background:#1a1120;font:16px/1.35 system-ui}
header{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:16px 3vw;background:#352032;position:sticky;top:0;box-shadow:0 6px 12px #160e1b77}h1{font:700 26px Georgia;margin:0 auto 0 0;color:#ffd483}
select{font:inherit;min-height:44px;background:#ffedc7;color:#412037;padding:0 12px;border-radius:12px}
p{margin:18px 3vw;color:#dac4c4}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(520px,100%),1fr));gap:22px;padding:0 3vw 4vw}main.narrow{grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr))}
a{display:block;color:#ffda8a;text-decoration:none;font-weight:600}a:hover{text-decoration:underline}img{margin-top:7px;display:block;width:100%;border-radius:8px;box-shadow:0 4px 12px #0e051299}
</style><header><h1>Wonder Garden 2.0 · Снимки игры</h1><select aria-label="Разрешение" id="size"></select><select id="group" aria-label="Режим просмотра"></select></header>
<p>Выберите снимок, чтобы открыть его в полном размере. Развитие сада в разных версиях различается. Для прохождения выберите 1366 × 768 или 390 × 844.</p><main></main>
<script>
const data=${JSON.stringify(collections)}
const size=document.querySelector('#size'),group=document.querySelector('#group'),main=document.querySelector('main')
function fill(el,list){el.replaceChildren(...Object.keys(list).map(k=>new Option(k,k)))}
function show(){ main.className=Number(size.value.split(' ')[0])<600?'narrow':''
 main.replaceChildren(...data[size.value][group.value].map(([label,path])=>{
  const a=document.createElement('a'),img=document.createElement('img');a.textContent=label;a.href=path;a.target='_blank';a.rel='noopener';img.src=path;img.alt=label;img.loading='lazy';a.append(img);return a
 }))
 window.scrollTo(0,0)
}
function choose(){const old=group.value;fill(group,data[size.value]);if(data[size.value][old])group.value=old;show()}
fill(size,data);size.value='1366 × 768';size.onchange=choose;group.onchange=show;choose()
</script></html>`)
console.log(join(home, 'Review.html'))

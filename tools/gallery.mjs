// Make a browser-viewable index of genuine captures without embedding or retouching them.
import {readdir,readFile,writeFile,mkdir,copyFile} from 'node:fs/promises'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'

const root='../Stage07/screens'
const files=(await readdir(root,{recursive:true})).map(file=>file.replaceAll('\\','/'))
 .filter(file=>/^[a-z0-9-]+\/[a-z0-9-]+\.png$/.test(file)).sort()
const qa=JSON.parse(await readFile(join(root,'qa.json'),'utf8'))
const compare=[['main/menu-1366','ru-1366/01-menu'],['main/garden-1366','ru-1366/02-garden'],
 ['main/garden-390','ru-390/02-garden'],['main/garden-844','en-844/02-garden']]
const captions=['','Обложка','Первый сад','Росток и луч','Продажа урожая','Письма Листика','Посадка','Лаборатория','Выбор родителя','Ожидание опыта','Открытие гибрида','Первая солнечная клубника','Альманах','Карточка вида','Гербарий','Достижения','Развитие','Декор','Карта сада','Расширение','Улучшение грядки','Настройки','Путеводитель','Подтверждение сброса','Пятая грядка','Сад из старого сохранения']
function figure(path,caption=''){
 if(!files.includes(path))return ''
 const [folder,name]=path.split('/')
 const title=caption||(captions[parseInt(name)]||name.slice(0,-4))+' · '+folder
 return `<a class="frame" href="${path}" target="_blank"><img loading="lazy" src="${path}" alt="${title}"><span>${title}</span></a>`
}
const collection=(list,caption='')=>list.map(x=>figure(x,caption)).join('')
const filters=[...new Set(files.map(x=>x.split('/')[0]))]
const gallery=filters.map(id=>`<section id="${id}"><h2>${id}</h2><div class="gallery">${collection(files.filter(f=>f.startsWith(id+'/')))}</div></section>`).join('')
const pair=compare.filter(([a])=>files.includes(a+'.png')).map(([a,b])=>'<div class="pair">'+figure(a+'.png','M6 · '+a.split('-').at(-1))+figure(b+'.png','Stage 07 · '+b.split('/')[0])+'</div>').join('')
const index=`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Wonder Garden · Сравнение и галерея</title>
<style>
*{box-sizing:border-box}body{max-width:1450px;margin:auto;padding:3vw;background:#f8f2de;color:#203e37;font:17px/1.5 system-ui}
h1,h2{font-family:Georgia,serif;line-height:1.04}h1{font-size:clamp(34px,5vw,70px);margin:.3em 0}h2{font-size:32px;margin:1.15em 0 .65em}
p{max-width:74ch}a{color:inherit}nav{display:flex;flex-wrap:wrap;gap:8px}nav a,.go{padding:7px 14px;border:1px solid #baab82;border-radius:20px;text-decoration:none}
.go{background:#215543;color:white;display:inline-block}small{font-weight:750;color:#986328;text-transform:uppercase;letter-spacing:2px}
.gallery,.pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(345px,100%),1fr));gap:20px;margin-bottom:20px}
.pair{grid-template-columns:repeat(2,minmax(0,1fr))}.frame{text-decoration:none;display:flex;flex-direction:column;justify-content:center;align-items:center;background:#e8e4cf;border-radius:12px;overflow:hidden}
.frame img{width:100%;height:auto;max-height:65vh;object-fit:contain;display:block}.frame span{font-size:15px;font-weight:600;padding:10px;text-align:center}
a:hover{outline:2px solid #ae7546}#all{scroll-margin-top:12px}.up{position:fixed;bottom:15px;right:15px}
@media(max-width:580px){.pair{grid-template-columns:1fr}}
</style>
<body id="top"><small>Wonder Garden · Stage 07</small><h1>Сад Листика</h1>
<p>Кадры из Chrome. Нажмите на изображение, чтобы открыть его в исходном разрешении. В подборке ${files.length} снимков, включая ${files.filter(f=>f.startsWith('main/')).length} из основной ветки. Съёмка на компьютере с эмуляцией сенсорного ввода.</p>
<nav><a class="go" href="../builds/portable/index.html">Открыть игру</a><a href="#before">Сравнение с M6</a><a href="#all">Все экраны</a><a href="../media/ru-landscape.mp4">Видео</a></nav>
<h2>От скрещивания до Лунной долины</h2>
<div class="pair">${collection(['ru-1366/07-lab.png','ru-1366/10-discovery.png'])}
${figure('late/glade-1366.png','Все грядки поляны')}${figure('late/valley-1366.png','Лунная долина')}</div>
<p>Первые шаги сняты с чистого сада. Для проверки развитого сада использовано сохранение Stage 06 и обычные игровые действия. Сама игра поддерживает русский и английский.</p>
<h2 id="before">Изменения с M6</h2>
<p>Утренний свет и свободная поляна сменили сумеречную сцену с закрытыми грядками. Листик предлагает одно действие. Кнопки внизу ведут к семенам, опытам, сбору, коллекции и развитию. Рынок, башня и питомник открываются при нажатии на сами здания.</p>
${pair||'<p>Для сравнения добавьте исходные кадры M6 в screens/main.</p>'}<h2 id="all">Все экраны</h2>
<p>Группы ru и en названы по языку и ширине в CSS-пикселях. В late собраны селекция и долина, в trade — торговля и питомник, в main — исходная версия. В отчёте <a href="./qa.json">qa.json</a> сохранены параметры прогонов и замеры в ${qa.browser}.</p>
<nav>${filters.map(id=>'<a href="#'+id+'">'+id+'</a>').join('')}</nav>${gallery}<a class="up go" href="#top">Наверх</a></body></html>`
await writeFile(join(root,'index.html'),index)
for(const lang of ['ru','en'])for(const width of [1280,360]){
 const target=join(root,'../media',lang+(width===360?'-mobile':'-desktop'))
 await mkdir(target,{recursive:true})
 for(const name of ['27-decorated','26-lab','26-book','26-nursery']){
  const file=join(root,lang+'-'+width,name+'.png')
  const header=await readFile(file)
  assert.equal(header[24],8)
  assert.equal(header[25],2)
  assert.equal(header.readUInt32BE(16),width===360?720:1280)
  assert.equal(header.readUInt32BE(20),width===360?1280:720)
  await copyFile(file,join(target,name+'.png'))
 }
}
console.log(files.length+' captures, 16 store screenshots, '+root+'/index.html')

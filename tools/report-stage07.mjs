// Run at the repo root. Uses the same simulator as balance:story.
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const file=process.argv[2]
const data=JSON.parse(file?readFileSync(file,'utf8'):execFileSync(process.execPath,[
 'tools/simulate-alpha10.mjs','.','10,20','17,42,2026','--story'
],{encoding:'utf8',maxBuffer:8000000}))
const {profiles,simulations}=data
const place='docs/'
const median=a=>a.toSorted((a,b)=>a-b)[Math.floor(a.length/2)]
const num=n=>Math.round(n*10)/10
const times=['1m','5m','15m','30m','60m','180m','1d','7d','30d']
const fields=['seconds','coins','species','collection','plots','letters','orders','experiments','failures','earned','spent','infrastructure','interactions','automatic','absences','offlineFruit','offlineReady','finished']
const rows=[['style','seed','checkpoint','firstHybrid','valley',...fields]]
const tables=[['Профиль','Действий/мин','Сессии × мин','Гибрид, с','Долина, мин','Опыты','Заказы','Плоды офлайн','Марки'],['Профиль',...times]].map(row=>[row])
for(const [style,[rate,minutes,sessions]] of Object.entries(profiles)){
 const samples=simulations.filter(s=>s.style===style)
 assert.equal(samples.length,3)
 for(const s of samples){
   assert(s.finished && s.bridge && s.completeSpecies)
   const timeline=[...s.minutes,...s.days]
   for(const [i,t] of timeline.entries()){
     assert(t&&t.coins>=0&&t.species<=12&&t.collection<=60)
     rows.push([style,s.seed,times[i],num(s.hybrids.solar_strawberry),num(s.bridge),...fields.map(k=>typeof t[k]==='number'?num(t[k]):t[k])])
   }
 }
 const mid=f=>num(median(samples.map(f)))
 tables[0].push([style,rate,sessions+' × '+minutes,mid(s=>s.hybrids.solar_strawberry),mid(s=>s.bridge/60),mid(s=>s.experiments),mid(s=>s.orders),mid(s=>s.offlineFruit),mid(s=>s.collection)])
 tables[1].push([style,...times.map((_,i)=>mid(s=>[...s.minutes,...s.days][i].species))])
}
assert.equal(rows.length,190)
const table=t=>[t[0],t[0].map(()=> '---'),...t.slice(1)].map(r=>'| '+r.join(' | ')+' |').join('\n')
writeFileSync(place+'simulation.csv',rows.map(r=>r.join(',')).join('\n')+'\n')
const {plants}=JSON.parse(readFileSync('config/balance.json','utf8'))
const price=[['Вид','Семя','Первый / повтор, с','Сборов','Плодов за сбор','База за плод','Продажа семени','Плоды за жизнь, монеты']]
for(const p of plants)price.push([p.nameRu,p.seedPrice??'опыт',p.cycleSec+' / '+(p.regrowSec||'—'),p.lives,p.fruits.join('–'),p.fruitValue,p.seedValue,p.fruits.map(n=>n*p.lives*p.fruitValue).join('–')])
const base=readFileSync(place+'ECONOMY_AND_BALANCE.md','utf8').trim().split('<!-- tables -->')[0].trimEnd()
writeFileSync(place+'ECONOMY_AND_BALANCE.md',base+'\n\n<!-- tables -->\n\n## Медианы трёх запусков по каждому профилю\n\n'+table(tables[0])+'\n\n### Число посаженных видов\n\n'+table(tables[1])+'\n\n### Прайс и базовая валовая выручка\n\n'+table(price)+'\n')

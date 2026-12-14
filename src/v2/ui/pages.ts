import {bedOffer,decorations,gate,progress,branches,nextNode,tasks} from '../application'
import {D,P,busy,common,same,type GameState,type Genome} from '../domain/model'
import {auras,costToPlant,remaining,protectedPlant} from '../domain/garden'
import {seedCount} from '../domain/economy'
import {btn,genome,img,lang,name,plant,price,regionName,roman,t,time,trait,type View} from './kit'
import {issueText} from './messages'

export const seedsFor=(s:GameState):Genome[]=>[...s.seeds,...D.plants.filter(p=>s.regions.includes(p.sourceRegion??'')&&!seedCount(s,common(p.id))).map(p=>common(p.id))]
export const free=(s:GameState)=>s.beds.flatMap((b,i)=>b.region===s.region&&b.level&&!b.plant?[i]:[])
export function bedPage(s:GameState,i:number,selected:number[],seeds:Genome[]){
 const b=s.beds[i],p=b.plant,offer=bedOffer(s,i)
 const upgrade=offer.issue==='max'?'':btn('improve',img('up',24)+t('Улучшить','Upgrade')+' '+price(offer.cost),i,'',!!offer.issue)
 if(!b.level)return `<div class="center">${img('thicket_1',160)}<h2>${t('Расчистить участок','Clear the plot')}</h2><p>${issueText(offer.issue)||t('Здесь появится новая грядка.','Make space for another plant.')}</p>${offer.cost?btn('expand',img('trowel',30)+price(offer.cost),i,'primary',!!offer.issue):''}</div>`
 const head=`<div class="row"><strong>${t('Грядка','Bed')} ${b.index+1} · ${roman(b.level)} · ×${D.beds.speed[b.level-1]}</strong>${upgrade}</div>`
 if(!p){
  const n=selected.length||1,empty=free(s)
  const rows=seeds.map((g,j)=>{
   const stock=seedCount(s,g),cost=costToPlant(s,g,n)
   const d=P[g.species]
   return `<article class="card sow-card"><div class="row">${plant(g.species,'ripe',68,g.rarity)}<div><strong>${name(g.species)}</strong><small>${time(d.firstGrowthSec)} · ${t('запас','stock')} ${stock}</small>${g.rarity||g.defect?'<small>'+genome(g)+'</small>':''}</div></div>
    ${btn('plant',(!cost?t('Посадить','Plant'):t('Купить и посадить','Buy & plant'))+' ×'+n+(Number.isFinite(cost)&&cost?' · '+price(cost):''),j,stock>=n?'primary':'',cost>s.coins)}</article>`
  }).join('')
  return head+`<div class="row">${empty.length>1?btn('choose',t('Выбрать грядки','Select beds')+' · '+n)+btn('allBeds',t('Все свободные','All free')+' · '+empty.length):''}${btn('market',t('На рынок','Market'))}</div><div class="grid">${rows}</div>`
 }
 const d=P[p.species],single=d.lifecycle==='single',ready=p.readyAt!==null
 const buffs=Object.entries(auras(s,i)).filter(([,n])=>n>0).map(([k,n])=>trait(k)+' +'+Math.round(n*100)+'%').join(', ')
 return head+`<article class="card"><div class="row">${plant(p.species,'ripe',112,p.rarity)}<div><h2>${name(p.species)}</h2>${genome(p)}<p>${single?t('Один урожай','Single harvest'):t('Многолетнее','Perennial')} · ${ready?t('Урожай','Harvest')+' ×'+p.yield:time(remaining(s,i))}</p>
 ${busy(s,p.id)?issueText('busy'):protectedPlant(s,p)?t('Под защитой','Protected'):''}</div></div>
 ${d.aura?'<p>'+t('Аура соседям','Neighbour aura')+' · '+trait(d.aura.kind)+' +'+d.aura.percent+'%</p>':''}${buffs?'<p>'+t('Влияние соседей','Neighbour effects')+' · '+buffs+'</p>':''}
 <div class="row">${ready?btn('harvest',img('basket',28)+t('Собрать','Harvest'),p.id,'primary',single&&busy(s,p.id)):''}
 ${single&&ready?btn('preserve',t('Сохранить геном в семени','Preserve as seed'),p.id,'',busy(s,p.id)):''}
 ${btn('protect',img('shield',22)+(p.protected?t('Снять отметку','Unmark'):t('Оставить для селекции','Keep as parent')),p.id)}
 ${btn('swap',img('move',24)+t('Переставить','Move'),i)}
 ${s.nursery?btn('store',t('В питомник','Store in nursery'),p.id):''}
 ${btn('lab',t('Селекция','Breeding'))}</div></article>
 <div class="row">${btn('auto',(b.auto?t('Листик работает','Leafy enabled'):t('Без Листика','Leafy excluded')),i,b.auto?'primary':'')}
 ${s.helper>=2?btn('repeat',b.replant?t('Повторять посев','Replant'):t('Без повтора','No replant'),i,b.replant?'primary':''):''}
 ${btn('discard',t('Удалить растение','Remove plant'),p.id,'danger',busy(s,p.id))}</div>`
}
const req=(id:string)=>({lab:t('Лаборатория','Laboratory'),plots:t('Грядки прошлой главы','Beds in previous chapter'),natural:t('Виды сада','Garden natives'),second:t('Гибриды II','Hybrids II'),third:t('Гибриды III','Hybrids III'),valley:t('Виды долины','Valley natives'),species:t('Изучено видов','Species grown')}[id]??'')
export function mapPage(s:GameState){
 return '<div class="grid maps">'+D.regions.map(({id},i)=>{
  const o=gate(s,id)
  return `<article class="card"><div class="landscape" style="background-image:url(./${['meadow','m3-valley','wood'][i]}.webp)"></div><h2>${regionName(id)}</h2>
   <div class="row">${D.plants.filter(p=>p.sourceRegion===id).map(p=>plant(p.id,'ripe',44)).join('')}</div>
   ${o.checks.map(([k,a,b])=>'<p class="'+(a>=b?'met':'')+'">'+req(k)+' · '+a+'/'+b+'</p>').join('')}
   ${btn('travel',(id===s.region?t('Вы здесь','You are here'):t('Перейти','Travel'))+(o.cost?' '+price(o.cost):''),id,'primary',!!o.issue||s.region===id)}</article>`
 }).join('')+'</div>'
}
export function achievement(i:number){
 return t('Первый рецепт|Десять видов|Необычная находка|Живая легенда|Три признака без изъяна|Тропа в долину|Серебряный лес|Три мифа|Все 150 записей|Сад возрождён|Все 30 рецептов|Десять заказов',
 'First recipe|Ten species|Unusual find|Living legend|Three flawless traits|Valley path|Silver forest|Three myths|All 150 entries|Garden restored|All 30 recipes|Ten orders').split('|')[i]
}
export function journal(s:GameState){
 const quests=tasks(s)
 const chapter=s.projects.length===3?4:s.regions.length-1
 const story=t('Под корнями старой липы Листик нашёл тетрадь. В ней всего два рисунка — спелая клубника и подсолнух. Что же вырастет из их семени?|Из долины доносится плеск. Вода помнит путь к лесу. Вырастите три местных вида и гибрид третьего поколения.|За деревьями видны три пустых постамента. Мифические растения помогут вернуть древним памятникам свет.||Обелиск вспыхнул первым. За ним распахнулись Лунные врата, и на Древе жизни расцвела весна. Сад снова дышит. Теперь его историю пишете вы.',
 'Leafy found a notebook under the old linden. It holds just two drawings, a ripe strawberry and a sunflower. What will their seed become?|Water whispers of a path beyond the valley. Grow three native plants and a third-generation hybrid.|Beyond the trees stand three silent monuments. Mythical plants can restore their light.||The obelisk lit up. The Moon Gate opened and spring blossomed on the Tree of Life. The garden breathes again. Its story is yours to write.').split('|')[chapter]
 return `<article class="card story"><div class="chapter" style="background-image:url(./chapter25-${chapter+1}.webp)"></div><h2>${chapter===4?t('Сад возрождён','Garden restored'):regionName(s.regions.at(-1)!)}</h2><p>${story}</p><div class="row">${btn('map',t('Карта','Map'))}${btn('knowledge',t('Дерево знаний','Knowledge tree'))}${btn('helper',t('Листик','Leafy'))}</div></article>
 <h2>${t('Поручения Листика','Leafy’s errands')}</h2><div class="grid">${quests.map((q,i)=>`<article class="card">${t('Собрать урожай|Изучить вид или начать опыт|Выполнить заказ','Harvest crops|Grow a new species or experiment|Fill an order').split('|')[i]}<div class="row">${q.value}/${q.amount} · ${price(q.reward)}${q.done?img('done',26):''}</div></article>`).join('')}</div>
 <div class="row">${t('Бонус за все три','All three bonus')} ${price(progress.bonus)}${s.pending?btn('daily',t('Забрать','Collect')+' '+price(s.pending),'','primary'):''}</div>
 <h2>${t('Древние памятники','Ancient monuments')}</h2><div class="grid">${D.projects.map((p,i)=>{
  const d=progress.deliveries[i],done=s.projects.includes(p.id),item=decorations[27+i]
  return `<article class="card"><div class="row">${img(item.art,66)}<strong>${item[lang]}</strong></div><p>${s.matured.includes(p.species)?name(p.species):t('Вырастите вид','Grow species')+' №'+P[p.species].index}</p><p>${name(d.species)} ×${d.count}</p>${done?img('done',32):btn('restore',t('Вернуть свет','Restore')+' '+price(p.cost),p.id,'',!s.matured.includes(p.species)||s.coins<p.cost)}</article>`
 }).join('')}</div><h2>${t('Достижения','Achievements')} · ${s.achievements.length}/12</h2><div class="grid">${Array.from({length:12},(_,i)=>'<div class="row card">'+img(s.achievements.includes('a'+i)?'trophy':'lock',36)+achievement(i)+'</div>').join('')}</div>`
}
export function decorPage(s:GameState){
 return `<div class="row">${img('hammer',32)} ${t('Гармония','Harmony')} · ${Object.keys(s.placements).length}/30</div><div class="grid">${decorations.map((d,i)=>{
 const owned=s.decor.includes(d.id),locked=d.unlock&&!owned
 const location=Object.entries(s.placements).find(([,id])=>id===d.id)?.[0]
 return `<article class="card center">${img(d.art,92)}<h3>${d[lang]}</h3>${locked?img('lock',22)+(i>=27?t('Верните свет памятнику','Restore the monument'):achievement(+d.unlock.slice(1))):btn('preview',t('Примерить','Preview')+(owned?'':' '+price(d.cost)),d.id)}${location?'<small>'+regionName(location.split(':')[0])+'</small>'+btn('takeDown',t('Убрать','Pack away'),d.id):''}</article>`
 }).join('')}</div>`
}
export function knowledge(s:GameState){
 const labels=t('Первый рост|Урожай|Повторный рост|Наследование|Выход семян|Шанс недостатка|Награда заказа|Цена продажи|Ёмкость корзины|Сила ауры|Интервал Листика|Скорость питомника',
 'First growth|Yield|Regrowth|Inheritance|Seed yield|Defect chance|Order reward|Sale value|Basket size|Aura strength|Leafy interval|Nursery rate').split('|')
 return '<div class="grid branches">'+branches.map(([id,nodes],j)=>{
 const next=nextNode(s,id)
 return `<article><h2>${t('Ботаника|Генетика|Торговля|Гармония','Botany|Genetics|Trade|Harmony').split('|')[j]}</h2>${nodes.map((n,i)=>{
  const has=s.knowledge.includes(n.id),factor=Number(Object.values(n)[1])
  const value=Math.round((factor>=.5?factor-1:factor)*100)
  return btn('learn',img(has?'done':next?.id===n.id?'leaf':'lock',34)+'<span>'+labels[3*j+i]+' '+(value>0?'+':'')+value+(n.id==='inherit'?t(' п.п.',' pp'):'%')+'<small>'+(has?t('Изучено','Learned'):D.knowledge.branchCosts[i]+t(' листьев',' leaves'))+'</small></span>',id,has?'primary':'',next?.id!==n.id)
 }).join('')}</article>`
 }).join('')+'</div>'
}

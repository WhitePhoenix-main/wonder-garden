import {bedOffer,decorations,gate,progress,branches,nextNode,tasks} from '../application'
import {D,P,busy,common,type GameState,type Genome} from '../domain/model'
import {auras,costToPlant,cycleSeconds,remaining,protectedPlant} from '../domain/garden'
import {seedCount,availableFruit} from '../domain/economy'
import {btn,meter,genome,img,lang,name,plant,price,regionName,roman,t,time,trait} from './kit'
import {issueText} from './messages'

export const seedsFor=(s:GameState):Genome[]=>[...s.seeds,...D.plants.filter(p=>s.regions.includes(p.sourceRegion??'')&&!seedCount(s,common(p.id))).map(p=>common(p.id))]
export const free=(s:GameState)=>s.beds.flatMap((b,i)=>b.region===s.region&&b.level&&!b.plant?[i]:[])

export function bedPage(s:GameState,i:number,selected:number[],seeds:Genome[],suggested?:string){
 const b=s.beds[i],p=b.plant,offer=bedOffer(s,i)
 if(!b.level)return `<div class="paper clearBed center">${img('rc2w-bed-wild',156)}<h2>${t('Расчистить участок','Clear the plot')}</h2><p>${issueText(offer.issue)||t('Здесь появится новая грядка.','Make space for another plant.')}</p>${offer.cost?btn('expand',img('trowel',30)+t('Расчистить','Clear')+' '+price(offer.cost),i,'primary',!!offer.issue):''}</div>`
 const upgrade=offer.issue==='max'?'':btn('improve',img('up',24)+t('Улучшить','Upgrade')+' '+price(offer.cost),i,'honey',!!offer.issue)
 const head=`<div class="bedLevel">${img('rc2w-bed-'+b.level,74)}<div><h3>${t('Грядка','Bed')} ${b.index+1} · ${roman(b.level)}</h3><small>${t('Рост','Speed')} ×${D.beds.speed[b.level-1]}</small></div>${upgrade}</div>`
 if(!p){
  const n=selected.length||1,empty=free(s)
  const rows=seeds.map((g,j)=>{
   const stock=seedCount(s,g),cost=costToPlant(s,g,n)
   const buy=Number.isFinite(cost)
   const seconds=selected.length>1?Math.max(...selected.map(index=>cycleSeconds(s,index,g))):cycleSeconds(s,i,g)
   const action=!buy?t('Мало семян','Need seeds'):!cost?t('Посадить','Plant')+(n>1?' ×'+n:''):t('Купить и сеять','Buy & sow')+' '+price(cost)
   return `<article class="card sow-card ${g.species===suggested?'suggested':''}">
    <div class="specimen">${plant(g.species,'ripe',148,g.rarity)}<span>${img('seed',20)} ${stock}</span></div>
    <div class="seedText"><h3>${name(g.species)}</h3>${img('time',21)} ${time(seconds)} ${g.rarity||g.defect||g.traits.length?'<small>'+genome(g)+'</small>':''}</div>
    ${btn('plant',action,j,stock>=n?'primary':'',cost>s.coins)}</article>`
  }).join('')
  return `<div class="paper sowBox">${head}<div class="row plotSelect">${empty.length>1?btn('choose',img('trowel',24)+t('Выбрать','Choose')+' · '+n)+btn('allBeds',selected.length===empty.length?t('Только эту','Only this one'):t('Все свободные','All free')+' · '+empty.length,'',selected.length>1?'plum':''):''}${btn('market',img('shop',28)+t('Рынок','Market'))}</div><div class="seedTray">${rows}</div></div>`
 }
 const d=P[p.species],single=d.lifecycle==='single',ready=p.readyAt!==null,engaged=busy(s,p.id)
 const buffs=Object.entries(auras(s,i)).filter(([,n])=>n>0).map(([k,n])=>trait(k)+' +'+Math.round(n*100)+'%').join(', ')
 return `<div class="paper plantedBed">${head}<div class="reviewCrop">
   <div class="specimen">${plant(p.species,'ripe',192,p.rarity)}</div>
   <div><h2>${name(p.species)}</h2>${genome(p)}
   <p>${single?t('Один урожай','Single harvest'):t('Многолетнее','Perennial')} · ${ready?img('basket',28)+' ×'+p.yield:img('time',24)+' '+time(remaining(s,i))}</p>
   ${engaged?issueText('busy'):protectedPlant(s,p)?img('shield',22)+t('Под защитой','Protected'):''}
   ${d.aura?'<p>'+t('Аура соседям','Neighbour aura')+' · '+trait(d.aura.kind)+' +'+d.aura.percent+'%</p>':''}${buffs?'<p>'+t('Влияние соседей','Neighbour effects')+' · '+buffs+'</p>':''}</div></div>
   <div class="row">${ready?btn('harvest',img('basket',28)+t('Собрать','Harvest'),p.id,'primary',single&&engaged):''}
   ${single&&ready?btn('preserve',img('seed',22)+t('Сохранить в семени','Preserve as seed'),p.id,'',engaged):''}
   ${btn('protect',img('shield',24)+(p.protected?t('Снять отметку','Unmark'):t('Для селекции','Keep as parent')),p.id,p.protected?'plum':'')}
   ${btn('swap',img('move',24)+t('Переставить','Move'),i)}
   ${s.nursery?btn('store',img('nursery',24)+t('В питомник','Store in nursery'),p.id):''}
   ${btn('lab',img('genetics',24)+t('Селекция','Breeding'))}</div>
   <div class="row care">${btn('auto',img('rc2-portrait',28)+(b.auto?t('Листик работает','Leafy enabled'):t('Без Листика','Leafy excluded')),i,b.auto?'primary':'')}
   ${s.helper>=2?btn('repeat',b.replant?t('Повторять посев','Replant'):t('Без повтора','No replant'),i,b.replant?'primary':''):''}
   ${btn('discard',t('Удалить растение','Remove plant'),p.id,'danger',engaged)}</div></div>`
}
const req=(id:string)=>({lab:t('Лаборатория','Laboratory'),plots:t('Грядки прошлой главы','Beds in previous chapter'),natural:t('Виды сада','Garden natives'),second:t('Гибриды II','Hybrids II'),third:t('Гибриды III','Hybrids III'),valley:t('Виды долины','Valley natives'),species:t('Изучено видов','Species grown')}[id]??'')

export function mapPage(s:GameState){
 return '<div class="journeyMap">'+D.regions.map(({id},i)=>{
  const o=gate(s,id),here=id===s.region,open=s.regions.includes(id)
  const flora=D.plants.filter(p=>p.sourceRegion===id)
  const count=flora.filter(p=>s.matured.includes(p.id)).length
  const badge=img(here?'garden':open?'done':'lock',35)
  return `<article class="region place${i} ${here?'here':''}">
   <div class="pin"><h2>${badge} ${regionName(id)}</h2></div>
   <div class="paper travelPass">
    <div class="nativePlants">${flora.map(p=>plant(p.id,'ripe',54)).join('')}</div>
    <div class="gates">${open?'<b>'+t('Местные виды','Native species')+' · '+count+'/'+flora.length+'</b>'+meter(count,flora.length):o.checks.map(([k,a,b])=>'<div class="'+(a>=b?'met':'')+'">'+img(a>=b?'done':'lock',19)+req(k)+'<b>'+a+'/'+b+'</b></div>').join('')}</div>
    ${btn('travel',(here?t('Вы здесь','You are here'):t('Перейти','Travel'))+(o.cost?' '+price(o.cost):''),id,here?'honey':o.issue?'':'primary',!!o.issue||here)}
   </div></article>`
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
 const sections=t('Собрать урожай|Изучить вид или начать опыт|Выполнить заказ','Harvest crops|Grow a new species or experiment|Fill an order').split('|')
 const errands=quests.map((q,i)=>`<article class="errand">
    ${img(q.done?'done':['basket','genetics','mail'][i],42)}
    <div><b>${sections[i]}</b> ${q.value}/${q.amount}${meter(q.value,q.amount)}</div>
    <strong>${price(q.reward)}</strong></article>`).join('')
 const projects=D.projects.map((p,i)=>{
  const d=progress.deliveries[i],done=s.projects.includes(p.id),item=decorations[27+i]
  const found=s.matured.includes(p.species),num=availableFruit(s,d.species)
  return `<article class="card monument">
    ${img(item.art,98)}<div><h3>${item[lang]}</h3>
    ${done?img('done',24)+t('Свет возвращён','Light restored'):'<small>'+ (found?img('done',20)+name(p.species):t('Вырастите вид','Grow species')+' №'+P[p.species].index)+'</small><small>'+plant(d.species,'fruit',24)+' '+name(d.species)+' · '+num+'/'+d.count+'</small>'}
    </div>${done?btn('decor',img('hammer',24)+t('К декору','Decorate')):btn('restore',t('Вернуть свет','Restore')+' '+price(p.cost),p.id,'primary',!found||num<d.count||s.coins<p.cost)}</article>`
 }).join('')
 return `<div class="chronicle">
   <article class="paper story"><div class="postcard" style="background-image:url(./chapter25-${chapter+1}.webp)"></div>
   <h2>${chapter===4?t('Сад возрождён','Garden restored'):regionName(s.regions.at(-1)!)}</h2><p>${story}</p>
   <div class="row">${btn('map',img('map',26)+t('Карта','Map'))}${btn('knowledge',img('leaf',26)+t('Знания','Knowledge'))}${btn('helper',img('rc2-portrait',28)+t('Листик','Leafy'))}</div></article>
   <section class="paper errands"><h2>${img('mail',42)} ${t('Поручения Листика','Leafy’s errands')}</h2>${errands}
    <div class="row">${img('treasure',40)} ${t('За все три','All three')} ${price(progress.bonus)}
    ${s.pending?btn('daily',t('Забрать','Collect')+' '+price(s.pending),'','primary'):''}</div></section>
   <div class="monumentTitle row"><h2>${t('Древние памятники','Ancient monuments')}</h2>
   ${btn('awards',img('trophy',28)+t('Достижения','Achievements')+' · '+s.achievements.length+'/12','','honey')}</div>
   <div class="monuments">${projects}</div></div>`
}
export function decorPage(s:GameState,filter:number){
 const tabs=t('Все|Мои|Лавка|Награды','All|Owned|Shop|Rewards').split('|')
 const rows=decorations.map((d,i)=>{
   const owned=s.decor.includes(d.id),locked=d.unlock&&!owned
   if((filter===1&&!owned)||(filter===2&&(owned||d.unlock))||(filter===3&&!d.unlock))return ''
   const location=Object.entries(s.placements).find(([,id])=>id===d.id)?.[0]
   const unlock=locked?img('lock',22)+(i>=27?t('Верните свет памятнику','Restore the monument'):achievement(+d.unlock.slice(1))):''
   return `<article class="ornament">
    <div class="displayItem">${img(d.art,136)}</div>
    <div class="itemPlate"><h3>${d[lang]}</h3>
     ${locked?'<small>'+unlock+'</small>':btn('preview',t('Примерить','Preview')+(owned?'':' '+price(d.cost)),d.id,owned?'primary':'honey')}
     ${location?'<small>'+regionName(location.split(':')[0])+'</small>'+btn('takeDown',t('Убрать','Pack away'),d.id):''}</div></article>`
 }).join('')
 return `<div class="workshop"><div class="row">
   <strong>${img('hammer',32)} ${t('Гармония','Harmony')} · ${Object.keys(s.placements).length}/30</strong>
   <div class="tabs">${tabs.map((l,i)=>btn('d-filter',l,i,i===filter?'primary':'')).join('')}</div>
   </div><div class="shelves">${rows||'<p class="paper center">'+t('Пока пусто. Загляните в лавку или получите награду за достижение.','Nothing here yet. Visit the shop or unlock a reward.')+'</p>'}</div></div>`
}
export function knowledge(s:GameState){
 const labels=t('Первый рост|Урожай|Повторный рост|Наследование|Выход семян|Шанс недостатка|Награда заказа|Цена продажи|Ёмкость корзины|Сила ауры|Интервал Листика|Скорость питомника',
 'First growth|Yield|Regrowth|Inheritance|Seed yield|Defect chance|Order reward|Sale value|Basket size|Aura strength|Leafy interval|Nursery rate').split('|')
 const art=['m5-sow','fruit','flower','genetics','seeds','shield','mail','coin','basket','heart','rc2-portrait','nursery']
 const tree=branches.map(([id,nodes],j)=>{
   const next=nextNode(s,id)
   const twig=nodes.map((n,i)=>{
    const has=s.knowledge.includes(n.id),factor=Number(Object.values(n)[1])
    const value=Math.round((factor>=.5?factor-1:factor)*100),cost=D.knowledge.branchCosts[i]
    const available=n.id===next?.id
    const effect=labels[3*j+i]+' '+(value>0?'+':'')+value+(n.id==='inherit'?t(' п.п.',' pp'):'%')
    const status=has?img('done',22)+t('Изучено','Learned'):(available?'':img('lock',19))+img('leaf',23)+cost
    return btn('learn',img(art[3*j+i],54)+'<span>'+effect+'<small>'+status+'</small></span>',id,has?'primary':available?'honey':'',!available||s.leaves<cost)
   }).join('')
   return `<article><h2>${t('Ботаника|Генетика|Торговля|Гармония','Botany|Genetics|Trade|Harmony').split('|')[j]}</h2>${twig}</article>`
 }).join('')
 return `<div class="wisdom"><div class="branches">${tree}</div>
   <div class="education row">${img('leaf',40)} ${t('Листья за новые виды и редкости','Earn leaves for new species and rarities')} ${btn('book',img('book',28)+t('Альманах','Almanac'))}</div></div>`
}

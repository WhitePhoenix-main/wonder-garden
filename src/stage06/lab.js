;(()=>{
'use strict';
const w=WG, tiers=['','I','II','III','IV','V'];
let menu=null,mode,recipeId,models,picker,detail,confirmation,received,cloned,line,alt,pickerRarity,pickerWhere;
const check=r=>w.researchStatus(S,r.result,r.id);
const routes=()=>w.breedingRecipes.filter(r=>!r.alternate||check(r).observed||check(r).labelKnown);
const current=()=>routes().find(r=>r.id===recipeId)||routes()[0];
const family=()=>mode==='recipes'?(detail?'selection':'recipes'):mode==='queue'?'queue':'research';
const now=()=>w.greenhouseTime(S), jobs=()=>[...S.crosses.filter(o=>!o.collected),...S.clones].sort((a,b)=>a.readyAt-b.readyAt);
const pct=v=>(v*100).toLocaleString(S.lang==='en'?'en-US':'ru-RU',{maximumFractionDigits:2})+'%';
const title=r=>check(r).labelKnown?nameOf(r.result):'Неизвестный вид';

const image=(id,cl='')=>`<img draggable="false" alt="" class="al-img ${cl}" src="${A6['lab-'+id]}">`
const art=s=>s?pic(s,190):image('secret')
const buttons=['recipes','selection','research','queue','main','alt','within','clone','recipe','option']
function el(a,text,cl='',disabled=false,id='',label=''){
 const state=buttons.includes(a)?' aria-pressed="'+cl.split(' ').includes('active')+'"':''
 const title=label?' aria-label="'+label+'"':''
 return `<button type="button" class="${cl}" data-lab="${a}" data-lid="${id}"${state}${title}${disabled?' disabled':''}>${text}</button>`
}
const bt=(a,t,cl='',...args)=>el(a,t,'btn '+cl,...args)
const free=()=>Math.max(0,w.freeGreenhouseSlots(S))+'/'+w.labCapacity(S)
const rank=p=>`<span class="al-rank al-grade${w.rarities.indexOf(p.rarity)}">${plot6Flower(w.rarities.indexOf(p.rarity))}${rare(p.rarity)}</span>`
const traits=p=>[...w.traits(p).map(t=>`<span>${T[t]}</span>`),p.minus?`<span class="al-flaw">− ${T[p.minus]}</span>`:''].join('')
const profile=p=>`<span class="al-traits">${rank(p)}${traits(p)}</span>`
const cost=t=>`<span class="al-cost">${ink17('coin')} ${fmt(t.cost)} ${image('time')} ${t.seconds} с</span>`
const plaque=(txt,tag='h2')=>`<${tag} class="al-title">${txt}</${tag}>`
const note=(body,cl='')=>`<div class="al-note ${cl}">${body}</div>`
const filterReset=()=>{pickerRarity="all";pickerWhere="all"};
const location=p=>{const i=S.plots.findIndex(b=>b.plant?.id===p.id);return i>=0?'Грядка '+(i+1):'Хранилище'};
const plants=()=>w.crossSpecimens(S,mode==='recipes'?recipeId:undefined);
const lineList=()=>[...new Set(S.nursery.filter(p=>p.lives).map(p=>p.species))];
const field=()=>mode==='recipes'?check(current()).parents:mode==='clone'?[line]:[line,line];
const pickSlot=(i)=>String.fromCharCode(65+i);
const get=(idx)=>plants().find(v=>v.id===models[mode][idx]);
const parentKnown=s=>mode!=='recipes'||recipeId===w.crossing.guidedRecipe||S.planted.includes(s);
function reset(){
 mode='recipes';recipeId=w.crossing.guidedRecipe;models={recipes:[null,null],within:[null,null],clone:[null]};
 menu=null;picker=-1;detail=false;confirmation=received=null;cloned=[];line=null;alt=false;filterReset();
}
function chooseRecipe(id){
 const r=routes().find(v=>v.id===id)||routes().find(v=>v.result===id)||routes()[0];
 if(r.id!==recipeId)models.recipes=check(r).parents.map(()=>null);
 menu=null;recipeId=r.id;mode='recipes';picker=-1;detail=true;confirmation=received=null;alt=r.alternate;
}
function chooseLine(){
 const all=lineList(), count=s=>S.nursery.filter(p=>p.species===s&&p.lives&&(mode!=='clone'||w.canClone(p))).length;
 if(!all.includes(line)){line=all.find(s=>count(s)>=(mode==='clone'?1:2))||all[0]||null;models.within=[null,null];models.clone=[null]}
}
function refresh(){
 render();
 let page=document.querySelector('#main .page');
 if(page)page.scrollTop=0;
}
function back(){
 if(menu)menu=null;
 else if(confirmation)confirmation=null;
 else if(picker!==-1)picker=-1;
 else if(received)received=null;
 else if(mode==='recipes'&&detail)detail=false;
 else if(mode!=='recipes'){mode='recipes';detail=false}
 else return false;
 refresh();return true;
}
window.resetLab=reset;window.selectRecipe=chooseRecipe;window.labBack=back;reset();

function quote(){
 const clone=mode==='clone',cross=mode==='recipes',ids=models[mode],r=current();
 const offer=clone?null:w.experimentQuote(S,ids,cross?r.id:undefined), q=offer?.quote;
 const tariff=cross?w.recipeExperiment(r):(clone?w.evolution.cloning:w.evolution.experiments)[w.speciesInfo[line]?.generation??0];
 const parent=get(0), missing=ids.some((_,i)=>!get(i));
 const issue=clone?(S.greenhouseLevel<3?'greenhouseLocked':!parent||!w.canClone(parent)?'cloneParent':w.isBusy(S,parent.id)?'parentsBusy':w.freeGreenhouseSlots(S)<=0?'crossSlotsFull':S.coins<tariff.cost?'noCoins':null):offer.issue;
 const errors={invalidParents:'Выберите живые растения для опыта.',sameParent:'Нужны два разных экземпляра.',parentsBusy:'Один из родителей занят в другом опыте.',cloneParent:'Выберите редкий, эпический или легендарный экземпляр.',greenhouseLocked:'Улучшите питомник.',crossSlotsFull:'Все слоты заняты. Получите готовый результат.',researchUnavailable:'Сначала выполните условия рецепта.',noCoins:'Не хватает '+Math.max(0,tariff.cost-S.coins)+' монет.'};
 return {clone,cross,ids,q,offer,tariff,missing,issue,msg:errors[issue]||issue};
}

// The same physical stations are used for browsing, working and confirming.
// Unknown species are never rendered into the DOM, including alternative text.

// Botanical motes travel toward the outcome, without changing the quote or game clock.
function pollen(){
 const sparks='<b></b>'.repeat(3)
 return `<span class="al-pollen" aria-hidden="true">${sparks}</span><span class="al-pollen al-east" aria-hidden="true">${sparks}</span>`
}
function desk(o,z,settled=false){
 const name=o.cross?title(current()):nameOf(line)
 const trio=field().length===3
 const overview=o.cross&&!detail, unavailable=o.cross&&!z.available
 const station=(s,i)=>{
  const p=get(i), label=parentKnown(s)?nameOf(s):'Неизвестно'
  const role=o.clone?'Исходное растение':'Родитель '+pickSlot(i)
  const prompt=p?'№ '+p.id+' · Заменить':unavailable?'Недоступно':'Выбрать'
  const bare=!overview&&!unavailable&&!p
  const tag=p&&!overview?label+' №'+p.id:label
  const body=`<span class="al-display">${art(parentKnown(s)?s:null)}
    ${p&&!overview?rank(p):''}
    ${!settled&&!unavailable?'<span class="al-add">'+(p?spriteM2('done',27):icon('plus',27))+'</span>':''}
   </span><span class="al-label">${tag}</span>`
  return el('pick',body,'al-station'+(bare?' is-open':'')+(p&&!overview?' is-set':''),unavailable||settled,i,role+' · '+label+(settled?'':' · '+prompt))
 }
 const chance=o.cross?z.chance:1
 const output=o.cross?art(z.labelKnown?current().result:null):o.clone?image('twins'):image('sproutglass')
 const result=`<div class="al-result">
    <span class="al-display">${output}</span>
    <strong class="al-rate">${image('gold')} ${o.clone?'Копия':'Шанс'} <b>${pct(chance)}</b></strong>
   </div>`
 const titleText=o.cross?name:o.clone?'Копия растения':name
 return `<section class="al-desk ${trio?'al-three':''} ${o.clone?'al-single':''}" aria-label="Лаборатория">
    ${plaque(titleText)}
    <div class="al-bench">${field().map(station).join('')}${result}
     ${trio||o.clone||unavailable?'':pollen()}
    </div>
   </section>`
}
function recipeList(r,z){
 const list=routes().filter(v=>v.alternate===alt)
 const tiles=list.map(v=>{
  const status=check(v),n=w.hybridIds.indexOf(v.result)+1
  const name=status.labelKnown?nameOf(v.result):'Неизвестный вид'
  const label=name+' · Тир '+tiers[status.progress.tier]+' · '+(status.available?'Доступен':'Закрыт')
  const body=`<span class="al-trophy">${art(status.labelKnown?v.result:null)}</span>
    <b>${status.labelKnown?name:'Гибрид №'+n}</b>
    <span class="al-tier">${tiers[status.progress.tier]}</span>
    ${!status.available?spriteM2('lock',20):v.id===r.id?spriteM2('done',20):''}`
  return el('recipe',body,'al-tile '+(v.id===r.id?'active':''),false,w.breedingRecipes.indexOf(v),label)
 }).join('')
 return `<div class="al-recipes al-paper">
   <div class="al-catalog-head">
    <strong>Гибриды · ${S.revealed.length}/${w.hybridIds.length}</strong>
    <div class="al-switch">${bt('main','Основные',alt?'':'blue active')+bt('alt','Другие способы',alt?'blue active':'',!routes().some(v=>v.alternate))}</div>
    ${bt('selection',z.available?'Подобрать родителей':'Условия открытия','primary al-cta')}
   </div>
   <div class="al-catalog" data-scroll="recipes-${alt}">${tiles}</div>
  </div>`
}
function requirements(r,z){
 const {current:c,required:d}=z.progress
 const row=(t,a,b)=>`<span class="${a>=b?'met':''}">${a>=b?spriteM2('done',19):spriteM2('lock',19)}${t}<b>${a}/${b}</b></span>`
 return `<div class="al-paper al-gate">
  <div class="al-brief">${image('index')}<strong>Условия опыта</strong></div>
  <div class="al-conditions" data-scroll="req-${r.id}">
   ${row('Изучены родители',z.parents.filter(s=>S.planted.includes(s)).length,z.parents.length)}
   ${row('Виды младших тиров',c.species,d.species)}
   ${row('Открытые грядки',c.plots,d.plots)}
   ${row('Питомник',c.greenhouse,d.greenhouse)}
   ${r.minBedLevel>1?row('Лучшая грядка',z.bedLevel,r.minBedLevel):''}
  </div>
  <div class="al-actions">${bt('return','Все рецепты')+bt('garden','К грядкам','primary')+(c.greenhouse<d.greenhouse?bt('nursery','В питомник','blue'):'')}</div>
 </div>`
}
function rarityChart(weights){
 const total=weights.reduce((a,b)=>a+b,0)
 return `<div class="al-chart">${weights.map((n,i)=>`<div class="lab-odds22 al-grade${i} ${n?'':'no-chance'}">
  <span>${plot6Flower(i)}${rare(w.rarities[i])}</span><b>${pct(n/total)}</b></div>`).join('')}</div>`
}
function prediction(o){
 if(o.clone){
  const p=get(0)
  return `<div class="lab-clone22">${stockArt19(p.species,true)}<div><b>1 семя · Точная копия</b>${profile(p)}<p>Редкость и все признаки, включая отрицательные, сохраняются без изменений.</p></div></div>`
 }
 if(!o.q)return ''
 const g=o.offer.rarityProgress, guided=o.cross&&w.isGuidedCross(S,recipeId,current().result);
 const inherited=[...new Set(o.offer.parents.flatMap(p=>w.traits(p)))].filter(t=>w.availableTraits(o.offer.species).includes(t));
 const flaws=o.offer.parents.filter(p=>p.minus).length;
 const flawRisk=flaws===0?w.rules.newFlaw:flaws===1?w.rules.oneFlaw:w.rules.twoFlaws;
 const improved=g&&g.key?o.q.weights.filter((_,i)=>i>g.highestParent).reduce((a,b)=>a+b,0)/o.q.weights.reduce((a,b)=>a+b,0):null;
 return `<div class="al-forecast">
   <div class="al-facts">
    <strong>${o.cross?'Редкость при успехе':'Редкость потомства'}</strong>
    ${improved!==null?'<span>Шанс повысить редкость · '+pct(improved)+'</span><span>До гарантии · '+Math.max(1,g.guarantee-g.failures)+'</span>':g?'<span>Для этой пары повысить редкость нельзя.</span>':''}
   </div>
   ${rarityChart(o.q.weights)}
   ${guided?'<p>Первый опыт даст обычное семя без признаков.</p>':
    `<div class="lab-inherit22">
     <span>${inherited.length?'<b>Возможное наследование</b> · '+inherited.map(t=>T[t]).join(', '):'Возможны новые признаки.'}</span>
     <span><b>Риск недостатка</b> · ${pct(flawRisk)}${o.cross?' при успехе':''}</span>
    </div>`}
 </div>`
}


const pickable=()=>models[mode].findIndex((id,i)=>!get(i))
function launch(o){
 const next=pickable()
 const action=o.missing?bt('next',o.clone?'Выбрать растение':'Выбрать · '+nameOf(field()[next]),'primary'):
  o.issue==='crossSlotsFull'?bt('queue','К опытам','blue'):bt('start',o.clone?'Клонировать':'Начать опыт','primary',!!o.issue)
 return `<footer class="al-footer">
   ${cost(o.tariff)}
   ${o.msg&&!o.missing?'<span class="al-error" role="status">'+o.msg+'</span>':''}
   ${action}
  </footer>`
}
function lineOptions(){
 const count=s=>S.nursery.filter(p=>p.species===s&&p.lives).length
 return `<div class="al-lines" data-scroll="line">
  ${lineList().map(s=>el('option',art(s)+'<span>'+nameOf(s)+' · '+count(s)+'</span>','al-line '+(line===s?'active':''),false,s)).join('')}
 </div>`
}
function studySwitch(allowLine=true){
 return `<div class="al-study-switch">
  <div class="al-switch">
   ${bt('within',image('sproutglass')+'Внутри вида',mode==='within'?'blue active':'')}
   ${bt('clone',image('twins')+'Клонирование',mode==='clone'?'blue active':'')}
  </div>
  ${allowLine&&line?disclosure('line',art(line)+nameOf(line),'Вид растения'):''}
 </div>`
}
function instructions(o){
 const which=pickable()
 const how=o.cross?'Выберите живые растения в саду или хранилище. После опыта они останутся у вас.':o.clone?
 'Подойдёт растение из хранилища питомника редкой или более высокой редкости.':
 which>0?'Выберите второе растение того же вида.':'Выберите два разных растения одного вида из хранилища питомника.'
 const tip=o.clone?'Все признаки выбранного растения сохранятся в одном семени.':'После выбора пары появятся шансы на каждую редкость и прогноз наследования признаков.'
 const chosen=field().map((s,i)=>get(i)).filter(Boolean)
 const profiles=chosen.map(p=>`<span class="al-chosen"><b>${nameOf(p.species)} №${p.id}</b> ${profile(p)}</span>`).join('')
 return `<div class="al-coach">
    ${image('tutor')}
    <div><h3>${o.clone?'Исходное растение':'Родители · '+chosen.length+'/'+field().length}</h3>
    ${profiles}<p>${how}</p>${!chosen.length?'<p>'+tip+'</p>':''}</div>
   </div>`
}
function work(o){
 const key=mode+'-'+models[mode].join('-')
 return `<section class="al-paper al-work ${o.missing?'al-pending':'al-calculated'}">
   ${o.cross?'':studySwitch()}
   ${menu==='line'?lineOptions():
    `<div class="al-scroll" tabindex="0" aria-label="Параметры опыта" data-scroll="studio-${key}">
       ${o.missing?instructions(o):prediction(o)}
     </div>${launch(o)}`}
  </section>`
}
function guarantee(r,z){
 const intro=w.isGuidedCross(S,r.id,r.result)?'Первое скрещивание гарантировано':z.chance===1?'Гарантия на этой попытке':'До гарантии · '+Math.max(1,z.pity-z.failures)
 return `<span>${intro}</span>`
}
function bench(){
 const cross=mode==='recipes',r=current(),z=check(r)
 if(!cross){
  const n=mode==='clone'?3:2,locked=S.greenhouseLevel<n
  if(locked||!line){
   const msg=locked?'Для опыта улучшите питомник до уровня '+tiers[n]+'.':'Перенесите живое растение с грядки в хранилище питомника.'
   const rule=mode==='clone'?'Подойдёт растение из хранилища питомника редкой или более высокой редкости.':'Выберите два разных растения одного вида из хранилища питомника.'
   return `<section class="al-journey al-closed">
    <div class="al-welcome">${image('tutor')}${plaque(locked?'Требуется питомник '+tiers[n]:'Хранилище пусто')}</div>
    <div class="al-paper al-access">${studySwitch(false)}<div class="al-scroll" data-scroll="lab-locked"><b>${msg}</b><p>${rule}</p></div>
    ${bt(locked?'nursery':'garden',locked?'В питомник':'В сад','primary')}</div>
   </section>`
  }
 }
 const o=quote(),overview=cross&&!detail,locked=cross&&!z.available
 const bottom=confirmation?confirmView(o):overview?recipeList(r,z):locked?requirements(r,z):work(o)
 const text=confirmation?'' :cross?guarantee(r,z):'До конца опыта растения заняты, затем их можно использовать снова.'
 const tip=overview?'<span>Тир '+tiers[z.progress.tier]+' · '+(r.alternate?'Другой способ':'Основной рецепт')+'</span>':''
 return `<section class="al-journey ${overview?'al-overview':''} ${cross?'':'al-study'} ${confirmation?'al-paying':''}">
   <div class="al-showcase">${desk(o,z,!!confirmation)}
     ${text?note(tip+text):''}
   </div>
   ${bottom}
  </section>`
}

// Large visible controls keep filtering and lineage selection inside the game.
function disclosure(id,label,caption){
 return el('toggle',label+icon('chev',17),'btn al-toggle '+(menu===id?'blue':''),false,id,caption)
   .replace('type="button"','type="button" aria-expanded="'+(menu===id)+'" data-lab-filter="'+id+'"')
}
function pickerView(){
 const s=field()[picker],c=mode==='clone',cross=mode==='recipes',all=plants().filter(p=>p.species===s)
 const species=all.filter(p=>(pickerRarity==='all'||p.rarity===pickerRarity)&&(pickerWhere==='all'||(pickerWhere==='garden')===S.plots.some(x=>x.plant?.id===p.id)))
 const reason=p=>!p.lives?'Увяло':w.isBusy(S,p.id)?'Идёт опыт':c&&!w.canClone(p)?'Нужна редкая или выше':models[mode].some((id,i)=>i!==picker&&id===p.id)?'Уже выбрано':w.parentIssue(S,p,models[mode],picker,cross?recipeId:undefined)?'Недоступно':''
 const choose=p=>{
  const why=reason(p),selected=models[mode][picker]===p.id
  const body=`<span class="al-vase">${art(s)}</span>
    <span class="al-spec">
      <strong>${location(p)} · №${p.id}</strong>${profile(p)}
      <span class="al-lives">${spriteM2('heart',18)} Сборов · ${p.lives}</span>
    </span>
    <span aria-disabled="${!!why}" class="wg-button ${why?'':selected?'gold':'active'}">${why||(selected?'Выбрано':'Выбрать')}</span>`
  return el('choose',body,'al-plant al-paper',!!why,p.id)
 }
 const who=c?'Исходное растение':'Родитель '+pickSlot(picker)
 const count=species.filter(p=>!reason(p)).length
 const where=[['all','Везде'],['garden','Сад'],['nursery','Хранилище']]
 const grades=[['all','Все редкости'],...w.rarities.map((r,i)=>[r,plot6Flower(i)+rare(r)])]
 const tabs=cross?disclosure('where',where.find(v=>v[0]===pickerWhere)[1],'Расположение'):''
 const controls=`<div class="al-tools">
    ${bt('back',icon('back',20)+'Назад','blue')}
    ${tabs}${disclosure('rarity',grades.find(v=>v[0]===pickerRarity)[1],'Редкость')}
    <span class="al-found">Доступно ${count} из ${species.length}</span>
   </div>`
 const filter=menu?`<div class="al-filters al-paper" role="group" aria-label="${menu==='where'?'Расположение':'Редкость'}">
   ${(menu==='where'?where:grades).map(([v,t])=>bt('option',t,(menu==='where'?pickerWhere:pickerRarity)===v?'active':'',false,v)).join('')}
  </div>`:''
 const empty=`<div class="al-missing al-paper">${image('tutor')}<div><h3>Нет подходящих растений</h3>
   <p>${all.length?'Попробуйте другие фильтры.':'Посадите растение в саду.'+(cross?'':' Затем перенесите его в хранилище.')}</p>
   ${all.length?bt('clear','Сбросить фильтры','blue'):''}</div></div>`
 return `<section class="al-picker">
   ${plaque(who+' · '+nameOf(s))}
   ${controls}${filter}
   <div class="al-plants" data-scroll="options-${mode}-${s}-${picker}-${pickerWhere}-${pickerRarity}">
    ${species.map(choose).join('')||empty}
   </div>
   <footer class="al-paths">${bt('garden',ink17('garden')+'В сад')}${bt('nursery',spriteM2('nursery',26)+'В питомник')}</footer>
  </section>`
}
function confirmView(o){
 const peers=field().map((s,i)=>{
  const p=get(i)
  const tags=p&&traits(p)
  return tags?`<span class="al-chosen"><b>№${p.id}</b><span class="al-traits">${tags}</span></span>`:''
 }).join('')
 return `<section class="al-paper al-checkout">
  <div class="al-scroll" data-scroll="approval">
    <h3>${o.clone?'Клонировать растение?':'Начать опыт?'}</h3>
    <p>Оплата спишется сразу. После опыта растения снова будут доступны.</p>
    ${peers?'<div class="al-checkpair">'+peers+'</div>':''}
    ${o.msg?'<p class="al-error">'+o.msg+'</p>':''}
  </div>
  <div class="al-footer">
   ${bt('back','Отмена')}
   <div class="al-balance">${cost(o.tariff)}<span>Останется монет · ${fmt(Math.max(0,S.coins-o.tariff.cost))}</span></div>
   ${bt('pay','Подтвердить','primary',!!o.issue)}
  </div>
 </section>`
}

function jobKind(j){return 'parent' in j?'Клонирование':j.quote?.recipeId?'Селекция':'Внутри вида'}
function jobLabel(j){
 const r=j.quote?.recipeId?w.breedingRecipe(j.quote.recipeId):null;
 return r&&!check(r).labelKnown?null:j.species;
}


function jobRow(j){
 const left=Math.max(0,Math.ceil(j.readyAt-now())),s=jobLabel(j)
 const value=left?Math.min(1,Math.max(0,(now()-j.startsAt)/(j.readyAt-j.startsAt))):1
 const kind=jobKind(j), label=s?nameOf(s):'Неизвестный вид'
 const ids=(j.parents||[j.parent]).map(id=>'№'+id).join(', ')
 return `<article class="al-job ${left?'':'al-ready'}">
  <div class="al-vessel">${image(!left?'chest':'parent' in j?'seedglass':'sproutglass')}</div>
  <div class="al-cardbody al-paper">
   <strong>${label}</strong>
   <span>${kind} · ${ids}</span>
   <div class="al-timer">
    <span role="meter" aria-label="Время" aria-valuenow="${Math.round(100*value)}" aria-valuemin="0" aria-valuemax="100">
     <i style="width:${100*value}%"></i>
    </span>
    <b>${left?left+' с':'Готово'}</b>
   </div>
   ${bt('collect',left?'В процессе':'Получить результат','primary',!!left,j.id)}
  </div>
 </article>`
}
const archives=()=>[...S.crosses.filter(o=>o.collected),...cloned].sort((a,b)=>b.id-a.id)
function queue(){
 const history=archives(),active=jobs()
 const log=o=>{
  const s=jobLabel(o)
  return el('history',art(s)+`<span><b>${o.profile&&s?nameOf(s):'Без семени'}</b>
   <small>${jobKind(o)} · ${o.profile?rare(o.profile.rarity):'Неудача'} · №${o.id}</small></span>`+icon('chev',16),'al-record',false,o.id)
 }
 const blank=`<div class="al-welcome">${image('tutor')}
  <div>${note('Выберите рецепт и подберите родителей для нового опыта.')}
   ${bt('main','К рецептам','primary')}
  </div>
 </div>`
 return `<div class="al-queue">
   <section class="al-live">
    ${plaque('Текущие опыты')}
    <div class="al-jobs" data-scroll="jobs">${active.length?active.map(jobRow).join(''):blank}</div>
    ${note(active.length?'Получите результат, чтобы освободить место.':'Свободно · '+free())}
   </section>
   <section class="al-paper al-archives">
    <h3>${image('journal')} История опытов</h3>
    ${history.length?' <div class="al-logs" data-scroll="previous">'+history.map(log).join('')+'</div>':'<p>Здесь появятся результаты завершённых опытов.</p>'}
   </section>
  </div>`
}
function receipt(){
 const {job:j,discovery,history}=received,s=j.species,p=j.profile,clone='parent' in j,alive=p&&w.stockCount(S,s,p)>0;
 const parents=j.parentProfiles??[],from=new Set(parents.flatMap(t=>[...w.traits(t),t.minus])),features=p?[...w.traits(p),p.minus].filter(Boolean):[];
 const list=flag=>features.filter(t=>from.has(t)===flag).map(t=>T[t]).join(', ')||'—';
 const r=j.quote?.recipeId?w.breedingRecipe(j.quote.recipeId):null;
 const stat=r&&check(r)
 const summary=p?
  `<div class="al-traits">${traits(p)}</div>
   <div class="al-facts"><b>1 семя ${received.bonus?' · '+spriteM2('leaf',21)+' +'+fmt(received.bonus):''}</b>
    ${clone?'Все признаки исходного растения сохранены.':
     '<span>Унаследовано · '+list(true)+'</span><span>Новые признаки · '+list(false)+'</span>'}
   </div>
   ${!S.planted.includes(s)?'<p>Посадите семя, чтобы добавить вид в коллекцию Альманаха.</p>':
      !S.collection.some(a=>a.species===s&&a.rarity===p.rarity)?'<p>При посеве откроется новая редкость для этого вида.</p>':''}`:
  (stat?`<div class="al-facts"><b>${title(r)}</b><span>Шанс следующей попытки · ${pct(stat.chance)}</span>${guarantee(r,stat)}</div>`:'')+
    '<p>Растения остались у вас.</p>'
 const actions=bt('back','К опытам')+(p?bt('book','Альманах','blue')+
   (history||!alive?bt('bag','Инвентарь','primary'):bt('sow','Посадить','primary')):bt('retry','К рецепту','primary'))
 return `<section class="al-reward">
   ${p?bloom9(s,p,discovery,history,jobKind(j),j.id):
    '<div class="al-welcome">'+image('tutor')+plaque(jobKind(j))+'</div>'}
   <div class="al-paper al-prize">
    <div class="al-scroll" data-scroll="receipt-${j.id}">
     <h2>${p?nameOf(s):'Семя не получено'}</h2>${summary}
    </div>
    <div class="al-actions">${actions}</div>
   </div>
  </section>`
}
function navigation(){
 const active=jobs(),ready=active.filter(j=>j.readyAt<=now()).length
 const tabs=[['recipes','Рецепты','index'],['selection','Селекция','pair'],['research','Исследования','scope'],['queue','Опыты','time']]
 const all=tabs.map(([id,text,key])=>{
  const n=id==='queue'&&active.length?`<b class="al-count ${ready?'al-done':''}">${ready||active.length}</b>`:''
  return bt(id,image(key)+'<span>'+text+'</span>'+n,id===family()?'active':'')
 }).join('')
 return `<div class="al-nav">
   <div class="lab-tabs" role="group" aria-label="Генетика">${all}</div>
   <div class="al-space">${spriteM2('nursery',29)}<span>Питомник ${tiers[S.greenhouseLevel]}<br>Свободно · ${free()}</span></div>
 </div>`
}
window.openQueue14=()=>{
 picker=-1;menu=confirmation=received=null;mode='queue'
}
window.labView=()=>{
 if(mode==='within'||mode==='clone')chooseLine()
 if(picker>=0&&!field()[picker]){picker=-1;menu=null}
 const body=received?receipt():picker>=0?pickerView():mode==='queue'?queue():bench()
 return `<div class="lab-wrap lab22 atelier" data-lab-mode="${family()}">${navigation()}${body}</div>`
}

document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-lab]');if(!b||b.disabled||route!=='genetics')return;
 const a=b.dataset.lab,id=Number(b.dataset.lid);
 const beforeMenu=menu;menu=null
 if(a==='back'){menu=beforeMenu;back();return}
 if(a==='toggle')menu=beforeMenu===b.dataset.lid?null:b.dataset.lid
 else if(a==='option'){
  if(beforeMenu==='line'){
   if(line!==b.dataset.lid){line=b.dataset.lid;models.within=[null,null];models.clone=[null]}
  }else if(beforeMenu==='where')pickerWhere=b.dataset.lid
  else if(beforeMenu==='rarity')pickerRarity=b.dataset.lid
 }else if(a==='clear')filterReset()
 else if(a==='next'){picker=pickable();filterReset()}
 else if(['garden','bag','nursery'].includes(a)){picker=-1;received=null;go(a);return}
 else if(['recipes','selection','main','alt','queue','research','within','clone'].includes(a)){
  picker=-1;confirmation=received=null;
  if(a==='main'||a==='alt'){alt=a==='alt';const next=routes().find(r=>r.alternate===alt);if(next)chooseRecipe(next.id);mode='recipes';detail=false}
  else if(a==='recipes'||a==='selection'){mode='recipes';detail=a==='selection'}
  else {mode=a==='research'?'within':a;if(mode!=='queue')chooseLine()}
 }else if(a==='recipe')chooseRecipe(w.breedingRecipes[id].id);
 else if(a==='return')detail=false;
 else if(a==='pick'){picker=id;filterReset()}
 else if(a==='choose'){
  const p=plants().find(v=>v.id===id);
  if(!p||p.species!==field()[picker]||w.parentIssue(S,p,models[mode],picker,mode==='recipes'?recipeId:undefined)||(mode==='clone'&&!w.canClone(p))){toast('Растение больше недоступно');return}
  models[mode][picker]=id;picker=-1;detail=true;
 }else if(a==='start'){if(!quote().issue)confirmation=true}
 else if(a==='pay'){
  if(!confirmation||quote().issue)return;
  const cmd=mode==='clone'?{type:'startClone',id:models.clone[0]}:{type:'startCross',parents:[...models[mode]],recipeId:mode==='recipes'?recipeId:undefined};
  if(!run(cmd,'Опыт начат'))return;
  models[mode].fill(null);confirmation=null;mode='queue';
 }else if(a==='collect'){
  const j=jobs().find(v=>v.id===id);if(!j||j.readyAt>now())return;
  const clone='parent' in j,discovery=!!j.profile&&!!j.quote?.recipeId&&!S.revealed.includes(j.species);
  const previousLeaves=S.development.leaves
  if(!run({type:clone?'collectClone':'collectCross',id}))return;
  if(discovery&&S.pendingHybrid===j.species)run({type:'dismissHybrid'});
  $('message').hidden=true;
  if(clone)cloned.push(j);received={job:j,discovery,bonus:S.development.leaves-previousLeaves};
  if(j.profile)queueMicrotask(()=>reveal9(j,discovery))
 }else if(a==='history'){
  const j=archives().find(v=>v.id===id);if(j)received={job:j,history:true};
 }else if(a==='retry'&&received){chooseRecipe(received.job.quote?.recipeId)}
 else if(a==='book'&&received){const s=received.job.species;received=null;openSpecies(s);return}
 else if(a==='sow'&&received){
  const j=received.job;received=null;
  if(j.profile&&w.stockCount(S,j.species,j.profile)>0){sowPack({species:j.species,...w.canonical(j.profile),count:1});return}
  toast('Это семя уже использовано.');
 }
 refresh()
 if(a==='choose'||a==='option'||a==='next'||a==='toggle'){
  const target=menu?'[data-lab=option].active':picker>=0?'[data-lab=choose]:enabled':pickable()>=0?
   '[data-lab=pick][data-lid="'+pickable()+'"]':'[data-lab=start]'
  const control=main.querySelector(target)
  if(e.detail===0)control?.focus({preventScroll:true})
 }
})
})()

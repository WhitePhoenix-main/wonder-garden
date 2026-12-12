;(()=>{
'use strict';
const w=WG, tiers=['','I','II','III','IV','V'], clrs=['#938365','#608e4c','#477dab','#8c67b0','#bd8236'];
let mode,recipeId,models,picker,detail,confirmation,received,cloned,line,alt,pickerRarity,pickerWhere;
const check=r=>w.researchStatus(S,r.result,r.id);
const routes=()=>w.breedingRecipes.filter(r=>!r.alternate||check(r).observed||check(r).labelKnown);
const current=()=>routes().find(r=>r.id===recipeId)||routes()[0];
const family=()=>mode==='recipes'?(detail?'selection':'recipes'):mode==='queue'?'queue':'research';
const now=()=>w.greenhouseTime(S), jobs=()=>[...S.crosses.filter(o=>!o.collected),...S.clones].sort((a,b)=>a.readyAt-b.readyAt);
const stats=()=>'<span class="lab-cap22" title="Свободные слоты / общая ёмкость">'+icon('genetics',16)+'<b>'+Math.max(0,w.freeGreenhouseSlots(S))+'/'+w.labCapacity(S)+'</b><small>Свободно</small></span>';
const pct=v=>(v*100).toLocaleString('ru-RU',{maximumFractionDigits:2})+'%';
const title=r=>check(r).labelKnown?nameOf(r.result):'Неизвестный вид';
const art=(id,size)=>id?pic(id,size):'<img class="artwork flaskR2" src="'+A6.flaskR2+'" width="'+size+'" height="'+size+'" alt="Неизвестный вид">';
const el=(a,t,cl='',d=false,id='')=>'<button type="button" data-lab="'+a+'" data-lid="'+id+'" class="'+cl+'"'+(d?' disabled':'')+(['recipe','main','alt','recipes','selection','research','queue','within','clone'].includes(a)?' aria-pressed="'+(cl==='active'||cl.includes('chosen'))+'"':'')+'>'+t+'</button>';
const bt=(a,t,cl='',d=false,id='')=>el(a,t,'btn '+cl,d,id);
const named=(x,y)=>'<div class="between lab-line"><span>'+x+'</span><b>'+y+'</b></div>';
const card=(body,cls='')=>'<section class="card lab-card '+cls+'">'+body+'</section>';
const before=()=>bt('back',icon('back',17)+'Назад','tiny flat');
const blank=(h,t,b='')=>'<div class="lab-empty">'+icon('genetics',34)+'<h3>'+h+'</h3><p>'+t+'</p>'+b+'</div>';
const small=s=>'<small class="muted">'+s+'</small>';
const chance=(v,label)=>'<div class="lab-rate"><strong>'+pct(v)+'</strong><span>'+label+'</span></div>';
const profile=p=>'<span class="lab-profile"><span class="label19 rank19-'+w.rarities.indexOf(p.rarity)+'">'+plot6Flower(w.rarities.indexOf(p.rarity))+rare(p.rarity)+'</span>'+(w.traits(p).length||p.minus?'<span class="lab-traits22">'+w.traits(p).map(t=>'<span class="lab-trait22">+ '+T[t]+'</span>').join('')+(p.minus?'<span class="lab-trait22 negative">− '+T[p.minus]+'</span>':'')+'</span>':'')+'</span>';
const framed=(id,size)=>'<span class="lab-portrait22">'+art(id,size)+'</span>';
const seedArt=(s)=>'<span class="lab-seed22">'+stockArt19(s,true)+'</span>';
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
 picker=-1;detail=false;confirmation=received=null;cloned=[];line=null;alt=false;filterReset();
}
function chooseRecipe(id){
 const r=routes().find(v=>v.id===id)||routes().find(v=>v.result===id)||routes()[0];
 if(r.id!==recipeId)models.recipes=check(r).parents.map(()=>null);
 recipeId=r.id;mode='recipes';picker=-1;detail=true;confirmation=received=null;alt=r.alternate;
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
 if(confirmation)confirmation=null;
 else if(picker!==-1)picker=-1;
 else if(received)received=null;
 else if(mode==='recipes'&&detail)detail=false;
 else if(mode!=='recipes'){mode='recipes';detail=false}
 else return false;
 refresh();return true;
}
window.resetLab=reset;window.selectRecipe=chooseRecipe;window.labBack=back;reset();

function recipeList(){
 const list=routes().filter(r=>r.alternate===alt);
 return '<section class="lab-list" data-scroll="r2List"><div class="between"><h3>Гибриды</h3>'+small('Открыто '+S.revealed.length+'/6')+'</div>'+
 '<div class="tabs lab-mini">'+el('main','Основные',!alt?'active':'')+el('alt','Другие способы',alt?'active':'',!routes().some(r=>r.alternate))+'</div>'+
 (list.length?list.map(r=>{const z=check(r);
 return el('recipe',art(z.labelKnown?r.result:null,54)+'<span class="grow"><b>'+title(r)+'</b>'+small('Тир '+tiers[z.progress.tier]+(!z.labelKnown?' · №'+(w.hybridIds.indexOf(r.result)+1):'')+' · '+(z.available?'Доступен':'Закрыт'))+'</span>'+(z.available?icon('chev',18):icon('lock',16)),'lab-choice '+(r.id===recipeId?'chosen':''),false,w.breedingRecipes.indexOf(r))
 }).join(''):blank('Пока нет записей','Посадите больше видов и изучите родительские пары.'))+'</section>';
}
function req(r){
 const z=check(r), {current:c,required:d}=z.progress;
 if(z.available)return '';
 const row=(t,a,b)=>named(t,(a>=b?'✓ ':'')+a+'/'+b);
 return card('<h4>Условия опыта</h4>'+row('Изучены родители',z.parents.filter(s=>S.planted.includes(s)).length,z.parents.length)+row('Виды младших тиров',c.species,d.species)+row('Открытые грядки',c.plots,d.plots)+row('Питомник',c.greenhouse,d.greenhouse)+(r.minBedLevel>1?row('Лучшая грядка',z.bedLevel,r.minBedLevel):'')+'<div class="buttons">'+bt('garden','К грядкам','primary')+(c.greenhouse<d.greenhouse?bt('nursery','В питомник'):'')+'</div>');
}
// The glass is part of the painted station. Its contents are the actual specimens.
function parentDeck(){
 const clone=mode==='clone'
 return `<div class="m4-vault ${clone?'single':''}">${field().map((s,i)=>{
  const p=get(i), label=clone?'Растение':'Родитель '+pickSlot(i)
  const call=p?'№ '+p.id+' · Заменить':clone?'Выбрать растение':'Выбрать '+pickSlot(i)
  const inside=p?art(p.species,170):'<span class="m4-add">'+icon('plus',30)+'</span>'
  return el('pick',inside+'<span class="wg-button '+(p?'active':'')+'">'+call+'</span>',
    'lab-parent m4-bell '+(p?'placed':''),false,i)
   .replace('type="button"','type="button" aria-label="'+label+' · '+nameOf(s)+' · '+call+'"')
 }).join('')}</div>`
}
function pickedProfiles(){
 return field().map((_,i)=>{
   const p=get(i)
   return p?`<div class="m4-id"><strong>${mode==='clone'?'':pickSlot(i)+' · '}№ ${p.id}</strong>${profile(p)}<small>Сборов ${p.lives}</small></div>`:''
 }).join('')
}

function quote(){
 const clone=mode==='clone',cross=mode==='recipes',ids=models[mode],r=current();
 const offer=clone?null:w.experimentQuote(S,ids,cross?r.id:undefined), q=offer?.quote;
 const tariff=cross?w.recipeExperiment(r):(clone?w.evolution.cloning:w.evolution.experiments)[w.speciesInfo[line]?.generation??0];
 const parent=get(0), missing=ids.some((_,i)=>!get(i));
 const issue=clone?(S.greenhouseLevel<3?'greenhouseLocked':!parent||!w.canClone(parent)?'cloneParent':w.isBusy(S,parent.id)?'parentsBusy':w.freeGreenhouseSlots(S)<=0?'crossSlotsFull':S.coins<tariff.cost?'noCoins':null):offer.issue;
 const errors={invalidParents:'Выберите живые растения для опыта.',sameParent:'Нужны два разных экземпляра.',parentsBusy:'Один из родителей занят в другом опыте.',cloneParent:'Выберите редкий, эпический или легендарный экземпляр.',greenhouseLocked:'Улучшите питомник.',crossSlotsFull:'Все слоты заняты. Получите готовый результат.',researchUnavailable:'Сначала выполните условия рецепта.',noCoins:'Не хватает '+Math.max(0,tariff.cost-S.coins)+' монет.'};
 return {clone,cross,ids,q,offer,tariff,missing,issue,msg:errors[issue]||issue};
}
function odds(weights){
 const total=weights.reduce((a,b)=>a+b,0);
 return '<div class="lab-probs">'+weights.map((n,i)=>'<div class="lab-odds22 '+(!n?'zero':'')+'" style="--rarity22:'+clrs[i]+'"><span>'+rare(w.rarities[i])+'</span><div class="lab-meter"><i style="background:'+clrs[i]+';width:'+100*n/total+'%"></i></div><b>'+pct(n/total)+'</b></div>').join('')+'</div>';
}
function prognosis(o){
 if(o.clone){const p=get(0);return p?'<div class="lab-clone22">'+seedArt(p.species)+'<div><span class="kicker">1 семя · Точная копия</span><h3>'+nameOf(p.species)+'</h3>'+profile(p)+'</div></div><div class="note">Редкость и все признаки, включая отрицательные, сохраняются без изменений.</div>':'';}
 if(!o.q)return '';
 const g=o.offer.rarityProgress, guided=o.cross&&w.isGuidedCross(S,recipeId,current().result);
 const inherited=[...new Set(o.offer.parents.flatMap(p=>w.traits(p)))].filter(t=>w.availableTraits(o.offer.species).includes(t));
 const flaws=o.offer.parents.filter(p=>p.minus).length;
 const flawRisk=flaws===0?w.rules.newFlaw:flaws===1?w.rules.oneFlaw:w.rules.twoFlaws;
 const improved=g&&g.key?o.q.weights.filter((_,i)=>i>g.highestParent).reduce((a,b)=>a+b,0)/o.q.weights.reduce((a,b)=>a+b,0):null;
 return '<div class="lab-forecast"><div class="between lab-forecast-head22"><h4>'+(o.cross?'Редкость при успехе':'Редкость потомства')+'</h4><small>'+(o.cross?'При получении семени':'Семя гарантировано')+'</small></div>'+odds(o.q.weights)+
 (improved!==null?named('Шанс повысить редкость',pct(improved))+named('Попыток до гарантии повышения',Math.max(1,g.guarantee-g.failures)):g?small('Для этой пары повысить редкость нельзя.'):'')+
 (guided?'<p class="note lab-guided22">Первый опыт даст обычное семя без признаков.</p>':'<div class="lab-inherit22">'+(inherited.length?'<span><b>Возможное наследование</b> · '+inherited.map(t=>T[t]).join(', ')+'</span>':'<span>Возможны новые признаки.</span>')+'<span><b>Риск недостатка</b> · '+pct(flawRisk)+(o.cross?' при успехе':'')+'</span></div>')+'</div>';
}
function launch(o){
 const {tariff:t,issue,msg,clone,missing}=o;
 return '<div class="lab-bottom"><div class="lab-cost"><b>'+ink17('coin')+' '+t.cost+' монет</b><span>'+glyph18('time')+' '+t.seconds+' с</span></div>'+
 (issue==='crossSlotsFull'?bt('queue','К опытам'):bt('start',clone?'Клонировать':'Начать опыт','primary',!!issue))+'</div>'+
 (msg&&!missing?'<p class="lab-warn" role="status">'+msg+'</p>':'');
}
// The interactive scene only displays game state. Quotes, permissions and costs
// still come from the simulation and use the same validated action handlers.
function glassTable(r,z){
 const known=z.labelKnown;
 const trio=z.parents.length===3;
 const parentSlots=z.parents.map((s,i)=>{
  const p=get(i), label=parentKnown(s)?nameOf(s):'Неизвестно';
  const position=i===0?'west':i===1?'east':'middle';
  const prompt=p?'№ '+p.id:z.available?'Выбрать':'Недоступно';
  const caption=detail&&z.available?(p?label+' №'+p.id:'Выбрать'):label;
  return el('pick',art(parentKnown(s)?s:null,128)+'<span>'+caption+'</span>',
   'sample '+position+(p?' placed':''),!z.available,i)
   .replace('type="button"','type="button" aria-label="Родитель '+pickSlot(i)+' · '+label+' · '+prompt+'"');
 }).join('');
 return '<div class="vial-scene '+(trio?'trio':'')+'">'+
 '<div class="vial-result">'+art(known?r.result:null,210)+'</div>'+
 '<h2>'+title(r)+'</h2>'+parentSlots+
 '<div class="r2-rate"><small>Шанс</small> '+pct(z.chance)+'</div></div>';
}
function recipesView(){
 const r=current(),z=check(r),o=quote();
 const intro=w.isGuidedCross(S,r.id,r.result)?'Первое скрещивание гарантировано':z.chance===1?'Гарантия на этой попытке':'До гарантии с учётом этой попытки · '+Math.max(1,z.pity-z.failures);
 const panel=detail?'<section class="r2-form" data-scroll="parentInfo">'+
 bt('return',icon('back',17)+' Все рецепты','r2-return')+
 (z.available?'<h3>Родители</h3>'+z.parents.map((s,i)=>{
  const p=get(i);
  return el('pick',(p?livingPortrait(s):art(parentKnown(s)?s:null,56))+'<span class="grow"><b>'+(parentKnown(s)?nameOf(s):'Неизвестно')+(p?' №'+p.id:'')+'</b>'+
  (p?profile(p)+small(location(p)+' · Сборов '+p.lives):small('Выбрать растение'))+'</span>'+icon('chev',16),'lab-choice '+(p?'chosen':''),false,i)
 }).join('')+(o.missing?'<div class="m4-guide"><div class="research-art"></div><p class="note">Выберите живые растения в саду или хранилище. После опыта они останутся у вас.</p></div>':prognosis(o)):req(r))+'</section>':recipeList();
 const below=detail&&z.available?launch(o):!detail?bt('selection',z.available?'Подобрать родителей':'Условия открытия','primary r2-select'):'';
 return '<div class="r2-recipes '+(detail?'picking':'')+'">'+panel+
 '<div class="r2-board">'+glassTable(r,z)+'<div class="r2-under"><div class="r2-odds"><b>Тир '+tiers[z.progress.tier]+' · '+(r.alternate?'Другой способ':'Основной рецепт')+'</b><small>'+intro+'</small></div>'+below+'</div></div></div>';
}
function researchView(){
 chooseLine()
 const clone=mode==='clone', n=clone?3:2,locked=S.greenhouseLevel<n
 const menu='<div class="tabs m4-modes">'+el('within','Внутри вида',!clone?'active':'')+el('clone','Клонирование',clone?'active':'')+'</div>'
 const rule=clone?'Подойдёт растение из хранилища питомника редкой или более высокой редкости.':'Выберите два разных растения одного вида из хранилища питомника.'
 if(locked||!line){
  const msg=locked?'Для опыта улучшите питомник до уровня '+tiers[n]+'.':'Перенесите живое растение с грядки в хранилище питомника.'
  return `<section class="m4-study"><div class="m4-work">${menu}<div class="m4-vault empty ${clone?'single':''}"></div></div>
  <div class="m4-notes m4-req"><div class="m4-read"><div class="research-art"></div>
  <h2>${locked?'Требуется питомник '+tiers[n]:'Хранилище пусто'}</h2><p>${msg}</p><small>${rule}</small></div>
  ${bt(locked?'nursery':'garden',locked?'В питомник':'В сад','primary')}</div></section>`
 }
 const o=quote(),chosen=pickedProfiles()
 const select=`<label class="m4-variety">${icon('sapling',26)}<span>Вид</span><select data-lab-line aria-label="Вид растения">${lineList().map(s=>'<option value="'+s+'" '+(s===line?'selected':'')+'>'+nameOf(s)+' · '+S.nursery.filter(p=>p.lives&&p.species===s).length+'</option>').join('')}</select></label>`
 const info=clone?'Все признаки выбранного растения сохранятся в одном семени.':'После выбора пары появятся шансы на каждую редкость и прогноз наследования признаков.'
 const head=clone?'Копия растения':'Прогноз потомства'
 const text=o.missing?`<div class="m4-intro"><h2>${head}</h2>
  <p>${!clone&&chosen?'Выберите второе растение того же вида.':rule}</p><p class="m4-help">${info}</p></div>`:prognosis(o)
 return `<section class="m4-study ${o.missing?'waiting':'calculated'}">
   <div class="m4-work">${menu}${parentDeck()}${select}</div>
   <div class="m4-notes">
     <div class="m4-read" data-scroll="study-${mode}-${models[mode].join('-')}">
       ${o.missing?'<div class="research-art"></div>':''}
       ${chosen?'<div class="m4-profiles">'+chosen+'</div>':''}
       ${text}<p class="m4-fine">До конца опыта растения заняты, затем их можно использовать снова.</p>
     </div>
     <div class="m4-launch">${launch(o)}</div>
   </div>
 </section>`
}
// The long text is independently scrollable. Keep cost and launch visible.
function connectStudyScroll(){
 const pane=main.querySelector('.m4-study .m4-read'), bottom=main.querySelector('.m4-launch .lab-bottom')
 if(!pane||!bottom)return
 pane.tabIndex=0
 pane.id='m4-report'
 pane.setAttribute('aria-label','Параметры опыта')
 const next=document.createElement('button')
 next.type='button'
 next.className='wg-button m4-more'
 next.setAttribute('aria-controls',pane.id)
 next.hidden=true
 bottom.append(next)
 const sync=()=>{
  if(!pane.isConnected)return
  const rest=pane.scrollHeight-pane.clientHeight
  next.hidden=rest<5
  const up=pane.scrollTop>=rest-2
  if(next.dataset.direction===(up?'up':'down'))return
  next.dataset.direction=up?'up':'down'
  next.setAttribute('aria-label',up?'К началу прогноза':'Подробнее об опыте')
  next.innerHTML=(up?'Вверх':'Ещё')+icon('chev',14)
 }
 next.onclick=()=>{pane.scrollTop=next.dataset.direction==='up'?0:pane.scrollTop+Math.max(30,pane.clientHeight-21);sync()}
 pane.onscroll=sync
 sync()
 requestAnimationFrame(sync)
 document.fonts.ready.then(sync)
}
window.wgStudyScroll=connectStudyScroll

function livingPortrait(s){
 return '<span class="m4-pot">'+art(s,136)+'</span>'
}
function pickerView(){
 const s=field()[picker],c=mode==='clone',cross=mode==='recipes',all=plants().filter(p=>p.species===s)
 const species=all.filter(p=>(pickerRarity==='all'||p.rarity===pickerRarity)&&(pickerWhere==='all'||(pickerWhere==='garden')===S.plots.some(x=>x.plant?.id===p.id)))
 const reason=p=>!p.lives?'Увяло':w.isBusy(S,p.id)?'Идёт опыт':c&&!w.canClone(p)?'Нужна редкая или выше':models[mode].some((id,i)=>i!==picker&&id===p.id)?'Уже выбрано':w.parentIssue(S,p,models[mode],picker,cross?recipeId:undefined)?'Недоступно':''
 const option=p=>{
  const why=reason(p),selected=models[mode][picker]===p.id
  return el('choose',livingPortrait(s)+`<span class="m4-tag">
   <strong>№ ${p.id} · ${location(p)}</strong>${profile(p)}
   <span class="m4-fine">Осталось сборов · ${p.lives}</span>
   <span class="wg-button ${why?'':selected?'gold':'active'}" aria-disabled="${!!why}">${why||(selected?'Выбрано':'Выбрать')}</span>
  </span>`,'m4-take m4-panel',!!why,p.id)
 }
 const who=c?'Исходное растение':'Родитель '+pickSlot(picker)
 const count=species.filter(p=>!reason(p)).length
 const empty=`<div class="m4-empty"><div class="research-art"></div><h2>Нет подходящих растений</h2><p>${all.length?'Попробуйте другие фильтры.':'Посадите растение в саду.'+(cross?'':' Затем перенесите его в хранилище.')}</p></div>`
 return `<section class="m4-pick">
  <aside class="m4-sort m4-panel">
   <div class="m4-heading">${before()}<b>${who}</b></div>
   <div class="m4-identity">${art(s,80)}<div><h2>${nameOf(s)}</h2><span class="m4-fine">Доступно ${count} из ${species.length}</span></div></div>
   <div class="m4-filters"><label>Редкость<select aria-label="Редкость" data-lab-filter="rarity">${options([['all','Все'],...w.rarities.map(r=>[r,rare(r)])],pickerRarity)}</select></label>
   ${cross?'<label>Где растёт<select aria-label="Расположение" data-lab-filter="where">'+options([['all','Везде'],['garden','Сад'],['nursery','Хранилище']],pickerWhere)+'</select></label>':''}</div>
   <p class="m4-fine">${cross?'Подойдут живые растения с грядок и из хранилища.':'Выберите живое растение из хранилища питомника.'}</p>
   <div class="m4-two">${bt('garden','В сад','flat')}${bt('nursery','В питомник','flat')}</div>
  </aside>
  <div class="m4-catalog" data-scroll="options-${mode}-${s}-${picker}-${pickerWhere}-${pickerRarity}">${species.map(option).join('')||empty}</div>
 </section>`
}

function confirmView(){
 const o=quote(),t=o.tariff
 const specimen=(id,i)=>{
  const p=get(i)
  return p?`<div>${livingPortrait(p.species)}<strong>${nameOf(p.species)} №${p.id}</strong>${profile(p)}</div>`:''
 }
 return `<section class="m4-spread lab-confirm">
  <div class="m4-parents m4-read" data-scroll="payment-plants">${o.ids.map(specimen).join('')}</div>
  <div class="m4-panel m4-check">
   <div class="m4-read" data-scroll="payment">
    <h2>${o.clone?'Клонировать растение?':'Начать опыт?'}</h2>
    ${named('Результат',o.cross?title(current()):nameOf(line))+named('Шанс получить семя',pct(o.q?.chance??1))+named('Время',t.seconds+' с')+named('Останется монет',Math.max(0,S.coins-t.cost))}
    <p class="m4-fine">Оплата спишется сразу. После опыта растения снова будут доступны.</p>
    ${o.msg?'<p class="lab-warn">'+o.msg+'</p>':''}
   </div>
   <div class="m4-two">${bt('back','Отмена','flat')+bt('pay','Подтвердить · '+icon('coin',18)+' '+t.cost,'primary',!!o.issue)}</div>
  </div>
 </section>`
}

function jobKind(j){return 'parent' in j?'Клонирование':j.quote?.recipeId?'Селекция':'Внутри вида'}
function jobLabel(j){
 const r=j.quote?.recipeId?w.breedingRecipe(j.quote.recipeId):null;
 return r&&!check(r).labelKnown?null:j.species;
}
function jobRow(j){
 const left=Math.max(0,Math.ceil(j.readyAt-now())),v=left?Math.min(1,Math.max(0,(now()-j.startsAt)/(j.readyAt-j.startsAt))):1,s=jobLabel(j)
 return `<article class="m4-job">
  <div class="m4-line">${art(s,73)}<div><strong>${s?nameOf(s):'Неизвестный вид'}</strong>
  <div class="m4-fine">${jobKind(j)} · ${(j.parents||[j.parent]).map(id=>'№'+id).join(', ')}</div></div></div>
  <div class="lab-meter"><i style="width:${v*100}%"></i></div>
  <div class="m4-status"><b>${left?'Осталось '+left+' с':'Готово'}</b>${bt('collect',left?'В процессе':'Получить результат','primary',!!left,j.id)}</div></article>`
}
function queue(){
 const history=[...S.crosses.filter(o=>o.collected),...cloned].sort((a,b)=>b.id-a.id),active=jobs()
 const log=o=>{
  const s=jobLabel(o)
  return el('history',art(s,61)+`<span><strong>${o.profile&&s?nameOf(s):'Без семени'}</strong>${small(jobKind(o)+(o.profile?' · '+rare(o.profile.rarity):' · Неудача'))}</span>`+icon('chev',18),'m4-journal wg-button',false,o.id)
 }
 const blank=`<p>Выберите рецепт и подберите родителей для нового опыта.</p>${bt('main','К рецептам','primary')}`
 return `<div class="m4-spread m4-queue">
  <section class="m4-panel m4-page">
   <div class="m4-sand"></div><h2>Текущие опыты</h2>
   <div class="m4-records" data-scroll="jobs">${active.length?active.map(jobRow).join(''):blank}</div>
   <p class="m4-fine">После опыта родители снова доступны. Получите результат, чтобы освободить место.</p>
  </section>
  <section class="m4-panel m4-page">
   <div class="history-art"></div><h2>История опытов</h2>
   <div class="m4-log" data-scroll="previous">${history.length?history.map(log).join(''):'<p>Здесь появятся результаты завершённых опытов.</p>'}</div>
  </section>
 </div>`
}

function receipt(){
 const {job:j,discovery,history}=received,s=j.species,p=j.profile,clone='parent' in j,alive=p&&w.stockCount(S,s,p)>0;
 const parents=j.parentProfiles??[],from=new Set(parents.flatMap(t=>[...w.traits(t),t.minus])),features=p?[...w.traits(p),p.minus].filter(Boolean):[];
 const list=flag=>features.filter(t=>from.has(t)===flag).map(t=>T[t]).join(', ')||'—';
 const r=j.quote?.recipeId?w.breedingRecipe(j.quote.recipeId):null;
 const stat=r&&check(r),next=stat?named('Рецепт',title(r))+named('Шанс следующей попытки',pct(stat.chance))+named('До гарантии, включая следующую попытку',stat.chance===1?1:Math.max(1,stat.pity-stat.failures)):''
 const notes=p?named('Результат','1 семя')+(clone?'<p>Все признаки исходного растения сохранены.</p>':named('Унаследовано',list(true))+named('Новые признаки',list(false)))+
  (!S.planted.includes(s)?'<p class="m4-fine">Посадите семя, чтобы добавить вид в коллекцию Альманаха.</p>':!S.collection.some(a=>a.species===s&&a.rarity===p.rarity)?'<p class="m4-fine">При посеве откроется новая редкость для этого вида.</p>':''):
  next+'<p>Растения остались у вас.</p>'
 const actions=bt('back','К опытам','flat')+(p?bt('book','Альманах')+(history||!alive?bt('bag','Инвентарь','primary'):bt('sow','Посадить','primary')):bt('retry','К рецепту','primary'))
 return `<section class="m4-spread lab-confirm">
  <div class="m4-gift m4-img ${p?'':'again'}">${p?stockArt19(s,true):''}
  <span class="m4-well">${discovery?'Новый гибрид':jobKind(j)}</span></div>
  <div class="m4-panel m4-check"><div class="m4-read" data-scroll="receipt-${j.id}">
   <h2>${p?nameOf(s):'Семя не получено'}</h2>${p?profile(p):''}${notes}
  </div><div class="m4-two">${actions}</div></div>
 </section>`
}

window.openQueue14=()=>{
 picker=-1;confirmation=received=null;mode='queue'
}
window.labView=()=>{
 const jobsNow=jobs(),n=jobsNow.length,ready=jobsNow.filter(j=>j.readyAt<=now()).length;
 if(mode==='within'||mode==='clone')chooseLine();
 if(picker>=0&&!field()[picker])picker=-1;
 const tabs=[['recipes','Рецепты','book'],['selection','Селекция','garden'],['research','Исследования','genetics'],['queue','Опыты','clock']];
 const top='<div class="lab-top"><div class="tabs lab-tabs">'+tabs.map(([id,t,g])=>el(id,(g==='clock'?glyph18('time'):ink17(g))+'<span>'+t+'</span>'+(id==='queue'&&n?'<b class="lab-count22 '+(ready?'ready':'')+'" aria-label="'+ready+' готово">'+n+'</b>':''),family()===id?'active':'')).join('')+'</div><div class="lab-summary">'+glyph18('nursery')+'<span>Питомник '+tiers[S.greenhouseLevel]+'</span>'+stats()+'</div></div>';
 const content=received?receipt():confirmation?confirmView():picker!==-1?pickerView():mode==='queue'?queue():mode==='recipes'?recipesView():researchView();
 return '<div class="lab-wrap lab22" data-lab-mode="'+family()+'">'+top+(content.startsWith('<div class="r2-recipes')?content:'<section class="m4-body">'+content+'</section>')+'</div>';
};
document.addEventListener('change',e=>{
 if(route!=='genetics')return;
 if(e.target.matches('[data-lab-filter]')){if(e.target.dataset.labFilter==='rarity')pickerRarity=e.target.value;else pickerWhere=e.target.value;refresh();return;}
 if(!e.target.matches('[data-lab-line]'))return;
 line=e.target.value;models.within=[null,null];models.clone=[null];refresh();
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-lab]');if(!b||b.disabled||route!=='genetics')return;
 const a=b.dataset.lab,id=Number(b.dataset.lid);
 if(['garden','bag','nursery'].includes(a)){picker=-1;received=null;go(a);return}
 if(a==='back'){back();return}
 if(['recipes','selection','main','alt','queue','research','within','clone'].includes(a)){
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
  if(!run({type:clone?'collectClone':'collectCross',id}))return;
  if(discovery&&S.pendingHybrid===j.species)run({type:'dismissHybrid'});
  if($('message').textContent==='Опыт начат')$('message').hidden=true;
  if(clone)cloned.push(j);received={job:j,discovery};
 }else if(a==='history'){
  const j=[...S.crosses.filter(x=>x.collected),...cloned].find(v=>v.id===id);if(j)received={job:j,history:true};
 }else if(a==='retry'&&received){chooseRecipe(received.job.quote?.recipeId)}
 else if(a==='book'&&received){const s=received.job.species;received=null;openSpecies(s);return}
 else if(a==='sow'&&received){
  const j=received.job;received=null;
  if(j.profile&&w.stockCount(S,j.species,j.profile)>0){sowPack({species:j.species,...w.canonical(j.profile),count:1});return}
  toast('Это семя уже использовано.');
 }
 refresh();
 if(a==='main'||a==='alt'){const list=main.querySelector('.lab-list');if(list)list.scrollTop=0}
 if(a==='choose'){
  const next=models[mode].findIndex((id,i)=>!get(i));
  const el=next<0?document.querySelector('.r2-form .lab-forecast,.lab-bottom'):document.querySelector('[data-lab="pick"][data-lid="'+next+'"]');
  el?.scrollIntoView({block:'nearest'});
 }
});
})();

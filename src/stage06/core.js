'use strict';
const $=id=>document.getElementById(id), stage=$('stage'), main=$('main'), hud=$('hud'), nav=$('nav'), modal=$('overlay');
let S,scenario='start',route='menu',trail=[],format='auto',pick=null,guide=null,toastID,lastFocus=null,audioSys,autoText=readLabelsM6(),soundReady=false,modalAction=null,book,bag,menuTab='general',clockT=0,deskMode='none';
const names={garden:'Сад',genetics:'Генетика',book:'Альманах',bag:'Инвентарь',more:'Ещё',market:'Рынок',nursery:'Питомник',map:'Карта',medals:'Журнал',dev:'Развитие',helper:'Листик',decor:'Декор',settings:'Настройки',menu:'Главное меню',help:'Как играть'};
const primary=['garden','genetics','book','bag','more'], alias={solar_strawberry:'solar',honey_clover:'honey',star_orchid:'orchid',crystal_flower:'crystal',golden_flower:'golden'};
Object.assign(ICONS,{seed:'<path d="M4 17C2 9 10 5 21 4c-1 9-3 17-13 16-2 0-3-1-4-3ZM3 21 15 10"/>',plus:'<path d="M5 12h14M12 5v14"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 116 0c0 2-3 2-3 5m0 3v.1"/>',medals:'<path d="m7 13-2 8 7-3 7 3-2-8"/><circle cx="12" cy="9" r="7"/><path d="m10 9 2 2 3-4"/>',book:ICONS.almanac,crystal:ICONS.gem,bag:ICONS.inventory,orders:ICONS.journal,dev:ICONS.development,decor:ICONS.build,menu:ICONS.home,filter:'<path d="M3 5h18m-15 7h12m-9 7h6"/>',coin:'<circle cx="12" cy="12" r="10" fill="#cf8533" stroke="#ffdb84"/><circle cx="12" cy="12" r="7.2" fill="#ffd564" stroke="#f5b538"/><path d="m12 6 1.6 4.2L17 12l-3.4 1.6L12 18l-1.6-4.4L7 12l3.4-1.8Z" fill="#b67026" stroke="none"/>',leaf:'<path d="M5 18C1 4 15 6 21 2c1 14-6 19-16 16Z" fill="#89b64f" stroke="#ebec9d"/><path d="M3 21 16 9" stroke="#435e33"/>'});
// Position every symbol from one of the three shared atlases. Line arrows / close / filter remain functional SVG.
const atlasesM2={"hud": [["coin", "crystal", "leaf", "gear"], ["garden", "genetics", "book", "bag"], ["trophy", "hammer", "basket", "journal"]], "tools": [["move", "shield", "nursery", "up"], ["heart", "fruit", "time", "seed"], ["trowel", "stall", "broom", "bloom"]], "stamps": [["done", "quill"], ["mail", "award"]]}
const symbolsM2=Object.create(null)
for(const [atlas,grid] of Object.entries(atlasesM2))grid.forEach((row,y)=>row.forEach((name,x)=>{
 symbolsM2[name]=`background-image:var(--wg-${atlas});background-position:${x*100/(row.length-1)}% ${y*100/(grid.length-1)}%;background-size:${row.length*100}% ${grid.length*100}%`
}))
const iconAliasesM2={settings:'gear',inventory:'bag',almanac:'book',decor:'hammer',medals:'trophy',help:'book',orders:'mail',market:'stall',gem:'crystal',clock:'time',check:'done'}
function spriteM2(key,size=24){
 const k=iconAliasesM2[key]||key
 const css=symbolsM2[k]||(['map','sapling','bear','lock'].includes(k)?'background:var(--art6-'+k+') center/contain no-repeat':'')
 return css?`<i aria-hidden="true" class="ico ${key} wg-symbol wg-${k}" style="--symbol-size:${size}px;${css}"></i>`:''
}
function stampM2(k){return spriteM2(k,32)}

const icon=(key,size=24)=>spriteM2(key,size)||`<svg class="ico ${key}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[key]||ICONS.garden}</svg>`;
const nameOf=s=>WG.speciesInfo[s]?.nameRu||'Неизвестный вид',pic=(s,z=56)=>`<img class="artwork" alt="" draggable="false" width="${z}" height="${z}" src="${FLORA[alias[s]||s]}">`,fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2}),coin=n=>`${icon('coin',19)} ${fmt(n)}`,R=WG.rarities,rom=['I','II','III','IV','V'],tier=s=>rom[WG.speciesInfo[s].generation],rare=r=>['Обычная','Необычная','Редкая','Эпическая','Легендарная'][R.indexOf(r)]||'Обычная',T={hardy:'Выносливость',early:'Скороспелость',fruitful:'Плодоношение',seedy:'Семенной',quality:'Качество',stable:'Стабильность',aura:'Сильная аура',fragile:'Хрупкость',slow:'Медленный рост',small:'Мелкие плоды',sparse:'Мало семян',unfruitful:'Низкая урожайность'},traitsText=p=>[...WG.traits(p).map(t=>T[t]),p.minus&&'− '+T[p.minus]].filter(Boolean).join(' · ')||'Без признаков';
const known=s=>S.planted.includes(s)||WG.seedUnlocked(S,s), visibleName=s=>known(s)?nameOf(s):'Неизвестный вид',range=a=>a[0]===a[1]?a[0]:a.join('–'),roundT=n=>fmt(n)+' с',allPacks=()=>WG.allSeedPacks(S),palette=['#877960','#568040','#3a6e9f','#8553a0','#ac6510'];
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;'),btn=(k,t,cls='',dis=false,attr='')=>`<button class="btn ${cls}" data-act="${k}" ${dis?'disabled':''} ${attr}>${t}</button>`,navBtn=(r,t=names[r],cls='')=>btn('go/'+r,icon(r,20)+t,cls),tabs=(list,active,action)=>`<div class="tabs">${list.map(([k,v])=>`<button data-act="${action}/${k}" class="${active===k?'active':''}" aria-pressed="${active===k}">${v}</button>`).join('')}</div>`,options=(pairs,value)=>pairs.map(([k,t])=>`<option value="${k}" ${String(k)===String(value)?'selected':''}>${t}</option>`).join('');
const issue={firstSale:'Сначала продайте урожай',noCoins:'Не хватает монет',notAdjacent:'Откройте соседнюю грядку',noSeeds:'Семена закончились',basketFull:'Освободите место в инвентаре',noExtraction:'В этой партии нет семян',nurseryLocked:'Получите первый гибрид',stallLocked:'Повысьте уровень лавки',greenhouseLocked:'Улучшите питомник',protectedItem:'Сначала снимите защиту',seedReserved:'Семена в резерве или под защитой',occupied:'Выберите свободную грядку',lastHybrid:'Это последний запас гибрида',lastProfile:'Это последний экземпляр профиля',parentsBusy:'Растение занято в опыте',crossSlotsFull:'Нет свободных мест для опыта',noLeaves:'Не хватает листиков',invalidQuantity:'Уточните количество',invalidParents:'Проверьте пару родителей',researchUnavailable:'Условия рецепта ещё не выполнены',notReady:'Урожай ещё растёт',notDead:'Нет увядших растений',noStock:'Недостаточно запаса',seedLocked:'Семена ещё не открыты',orderReserved:'Отложено для заказа',seedProtected:'Семена защищены',replacementLocked:'Сначала получите гибрид или займите все грядки',plotClosed:'Грядка закрыта',deadPlant:'Сначала уберите увядшее растение'};
function toast(str){if(!str)return;clearTimeout(toastID);$('message').textContent=str;$('message').hidden=false;toastID=setTimeout(()=>$('message').hidden=true,3300)}
function closePop(restore=true){modalAction=null;modal.hidden=true;modal.innerHTML='';$('view').inert=false;if(restore&&lastFocus?.isConnected)lastFocus.focus({preventScroll:true});lastFocus=null}
function pop(title,body,fn=null,wide=false){
 if(modal.hidden)lastFocus=document.activeElement;modalAction=fn;modal.hidden=false;$('view').inert=true;modal.innerHTML=`<section class="sheet dialog ${wide?'wide':''}" role="dialog" aria-labelledby="pt" aria-modal="true"><div class="between"><h2 id="pt">${title}</h2>${btn('close',icon('close',20),'square flat',false,'aria-label="Закрыть"')}</div><div class="content stack">${body}</div></section>`;if(route==='book')modal.firstElementChild.classList.add('folio18','dialog19','vellumM1'); modal.querySelector('button').focus({preventScroll:true});
}
function confirmIt(title,desc,fn,yes='Подтвердить'){pop(title,desc+`<div class="buttons">${btn('close','Отмена')+btn('confirm',yes,'primary')}</div>`,fn)}
function run(cmd,okText){
 if(window.Save06 && !Save06.canPlay()) { toast('Сад защищён от изменений. Проверьте раздел «Сохранения».'); return false }
 const before=S.development.leaves;let result=WG.execute(S,cmd);
 if(!result.ok){toast(issue[result.reason]||'Действие недоступно. Проверьте условия.');return false}
 if(soundReady)audioSys?.play(result.events,S.muted);
 const extra=S.development.leaves-before;if(okText||extra>0)toast([okText,extra>0?'Листики +'+extra:''].filter(Boolean).join(' · '));
 if(!QA)window.Save06?.save();render();fx6(cmd,result.events);return true
}
function profileFor(s,r,index=0){let available=WG.availableTraits(s);let seq=['quality','early','fruitful','seedy','stable','aura','hardy'].filter(x=>available.includes(x));const plus=Array.from({length:WG.rules.slots[r]},(_,i)=>seq[(index+i)%seq.length]);return {rarity:R[r],plus,minus:null}}
function reset(mode='start'){
 if (!import.meta.env.DEV && mode!=='start') return;
 if (window.Save06 && !Save06.canPlay()) return;
 const preferences=S?{lang:S.lang,muted:S.muted,musicMuted:S.musicMuted}:{};
 stopGuide();closePop(false);clearTimeout(toastID);$('message').hidden=true;mapTab='valley';pick=null;trail=[];guide=null;scenario=mode;S=WG.initialState(QA?575:undefined);Object.assign(S,preferences);
 const late=mode==='late',first=mode==='first';
 if(import.meta.env.DEV && mode!=='start'){
   const n=first?4:late?12:8;S.planted=WG.speciesIds.slice(0,n);S.revealed=WG.hybridIds.slice(0,first?0:late?6:3);
   S.sold=true;S.firstHarvest=true;S.firstSeedPlanting=true;if(!late&&!first)S.automation.enabled=false;S.coins=first?220:late?12640:2450;S.greenhouseLevel=first?1:late?4:3;
   for(let s of S.revealed)S.research.recipes[s+':main']={attempts:1,successes:1};
   for(let [i,s] of S.planted.entries()){
    let limit=late?5:first?1:[3,4,2,3,2,1,2,3][i];
    for(let r=0;r<limit;r++){
     let p=profileFor(s,r,i+r);WG.recordPlanting(S,WG.newPlant(0,s,p));let entry=S.collection.at(-1);entry.planted+=n-i;entry.harvested+=n-i;
     if(r===2)WG.recordPlanting(S,WG.newPlant(0,s,{...profileFor(s,r,i+r+1),minus:'small'}));
    }
    S.seeds[s]=i<6?7+i:2;
   }
   if(!first){WG.changeStock(S,'moonberry',profileFor('moonberry',2,9),3);WG.changeStock(S,'strawberry',profileFor('strawberry',2,3),4);if(!late)S.seeds.honey_clover=1}
   const layout=first?[1,2,0,3,null,null]:[1,2,4,3,0,5,6,7,late?11:1,null,late?9:3,null,8,10,1,null];
   for(let i=0;i<(first?6:late?16:12);i++){
    let id=(3-Math.floor(i/4))*4+i%4,s=WG.speciesIds[layout[i]],b=S.plots[id];b.open=true;b.level=first?1:late?5-i%3:[1,1,2,1,2,1,3,2,1,1,2,1][i];
    if(!s)continue;
    const p=b.plant=WG.newPlant(S.nextId++,s,S.collection.filter(c=>c.species===s).at(-1).profile,WG.nextRandom(S));p.progress=[0,2,4,7].includes(i)?1:[0,.68,0,.57,0,.4,.8,0,.18,0,.73,0,1,.77,.95,0][i];if(p.progress===1){p.readySince=0;p.mature=true}
   }
   if(!first){
    for(const s of ['radish','strawberry','sunflower','blueberry','moonflower','clover','solar_strawberry']){
     const old=S.plots[8].plant;
     for(let n=0;n<3;n++){let p=S.plots[8].plant=WG.newPlant(S.nextId++,s,WG.common,.86);p.readySince=0;p.mature=true;WG.harvest(S,{type:'harvest',plot:8,cycle:p.lives,expectedId:p.id})}S.plots[8].plant=old
    }
    for(let [s,r,i] of [['strawberry',2,3],['strawberry',1,2],['moonberry',2,9]])S.nursery.push(WG.newPlant(S.nextId++,s,profileFor(s,r,i)));
    S.decorations=[{id:S.nextId++,type:'lantern',slot:'southwest'},{id:S.nextId++,type:'bench',slot:late?'southeast':null}];
   }
 }
 if(import.meta.env.DEV && mode==='late'){S.firstExtraction=S.firstPropagation=true; S.plots.push(...Array.from({length:WG.valleyPlotCount},(_,i)=>({level:1,open:WG.valley.startOpen.includes(i),plant:null})))}
 window.resetTrade?.();if(import.meta.env.DEV)window.seedTrade?.();WG.milestones(S);WG.backfillDevelopment(S);WG.beginObservation(S);
 book={tab:'plants',s:scenario==='start'?'radish':first?'strawberry':late?'star_orchid':'moonberry',show:false,sub:'plant',rank:'',q:'',tier:'',status:'',filter:'',pos:0};bag={tab:'seeds',q:'',fav:false};
 window.resetDev?.();window.resetHelper?.();window.resetLab?.();menuTab='general';route=mode==='start'?'garden':first?'genetics':'book';if(first)window.selectRecipe?.('solar_strawberry:main');
 if(!QA)window.Save06?.save();syncAudio();render(true);if(scenario==='start')startGuide()
}
function syncAudio(){if(audioSys)audioSys.sync(!document.hidden&&route!=='menu',S.musicMuted)}
function advance(n,silent=false){
 const before=S.development.leaves, ev=WG.advance(S,n)
 WG.milestones(S);WG.syncDevelopmentRewards(S)
 const gain=S.development.leaves-before
 if(gain>0)toast('Листики +'+gain)
 else if(!silent)toast('Время в саду +'+n+' с')
 if(!silent||['garden','genetics','nursery'].includes(route))render()
 if(route==='garden')fx6({},ev)
}
function setScreen(f){
 format=f;const box=$('mount'),w=box.clientWidth,h=box.clientHeight;
 let [x,y]=({auto:[w,h],desktop:[1366,768],portrait:[390,844],landscape:[844,390]})[f];
 let sc=Math.min(w/x,h/y,1);Object.assign(stage.style,{width:x+'px',height:y+'px',transform:'scale('+sc+')',position:'absolute',left:(w-x)/2+'px',top:(h-y)/2+'px'});
 stage.classList.toggle('phone',x<670);stage.classList.toggle('short',x>=670&&y<=540);stage.classList.toggle('portrait6',x/y<1.04);document.querySelectorAll('#modes button').forEach(e=>e.classList.toggle('on',e.dataset.f===f));if(S)render()
}
function go(r){if(!names[r])return;closePop(false);if(r!==route){trail.push(route);if(trail.length>40)trail.shift()}route=r;pick=null;stopGuide();syncAudio();render(true)}
function home(){trail=[];route='garden';pick=null;closePop(false);syncAudio();render(true);}
function back(){if(!modal.hidden){closePop();return}if(pick){pick=null;render();return}if(route==='book'&&book.show&&(stage.classList.contains('phone')||stage.classList.contains('short'))){book.show=false;render(true);return}
 if(['market','nursery'].includes(route)&&window.tradeBack?.())return;if(route==='genetics'&&window.labBack?.())return;if(route==='bag'&&window.bagBack?.())return;if(route==='decor'&&window.devBack?.())return;
 route=trail.pop()||'garden';render(true)}
function render(top=false){
 const page=main.querySelector('.page'),old=top?0:page?.scrollTop||0,details=[...main.querySelectorAll('details')].map(x=>x.open),scrolled={};
 main.querySelectorAll('[data-scroll]').forEach(e=>scrolled[e.dataset.scroll]=[e.scrollTop,e.scrollLeft]);
 const menu=route==='menu',inGarden=route==='garden';stage.dataset.route=route;
 stage.classList.toggle('albumWide',route==='book'&&stage.clientHeight<=540&&stage.clientWidth<670&&stage.clientWidth>stage.clientHeight*1.25);
 stage.classList.toggle('short',stage.clientHeight<=540&&(stage.clientWidth>=670||stage.classList.contains('albumWide')));
 if(inGarden){showWorld6();if(guide)requestAnimationFrame(drawGuide);return}
 const res=(key,label,n)=>['genetics', 'book', 'dev', 'medals', 'helper', 'decor', 'map', 'more', 'settings', 'help'].includes(route)?counter17(key,key==='coin'?S.coins:key==='leaf'?S.development.leaves:null,label):`<span class="resource" title="${label}" aria-label="${label} ${n}">${icon(key,23)}${n}</span>`;
 hud.innerHTML=`<div class="row">${inGarden?btn('go/menu',icon('home',21),'square',false,'aria-label="Главное меню"'):`<button class="round" data-act="back" aria-label="Назад">${icon('back')}</button>`}<div><h1>${inGarden?'Wonder Garden':names[route]}</h1>${inGarden?'<div class="sub">'+(S.activeIsland==='valley'?'Цветочная долина':'Стартовая поляна')+'</div>': ''}</div></div><div class="row resources">${res('coin','Монеты',fmt(S.coins))+res('crystal','Кристаллы пока недоступны','—')+res('leaf','Листики',fmt(S.development.leaves))}<button class="round tohome" data-act="${inGarden?'go/settings':'home'}" aria-label="${inGarden?'Настройки':'Вернуться в сад'}">${icon(inGarden?'settings':'close',22)}</button></div>`;
 const ready=[...S.crosses,...S.clones].some(c=>!c.collected&&c.readyAt<=WG.greenhouseTime(S));
 nav.innerHTML=primary.map(k=>`<button data-act="nav/${k}" class="${k===(primary.includes(route)?route:'more')?'active':''}">${navIcon6(k)}${names[k]}${k==='genetics'&&ready?'<i class="dot"></i>':''}</button>`).join('');
 let html=route==='book'?bookView():route==='bag'?bagView():route==='genetics'?window.labView?.():['market','nursery'].includes(route)?window.tradeView?.(route):['decor','dev','medals'].includes(route)?window.devView?.(route):miscView();
 main.innerHTML=(inGarden||menu)?html:`<div class="sheet"><div class="page" id="page">${html||''}</div></div>`;
 if(!top)main.querySelectorAll('details').forEach((x,i)=>{if(details[i]!==undefined)x.open=details[i]});
 if($('page'))$('page').scrollTop=old;
 main.querySelectorAll('[data-scroll]').forEach(e=>{if(scrolled[e.dataset.scroll]){[e.scrollTop,e.scrollLeft]=scrolled[e.dataset.scroll]}});
 if(route==='genetics')window.wgStudyScroll?.();
 main.querySelectorAll('.tabs').forEach(e=>{let a=e.querySelector('.active');if(a)e.scrollLeft=a.offsetLeft-(e.clientWidth-a.offsetWidth)/2});
 if(guide)requestAnimationFrame(drawGuide)
}

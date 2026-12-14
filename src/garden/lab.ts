import { forecastTraits, portfolio } from '../game/folios'
import type { BreedingRecipe, GreenhouseCross, Rarity } from '../game/model'
import { bud } from './field'
import {
  g, bar, btn, chooseSeed, cmd, coin, genome, img, issue, leaves, line, meter, name, nav,
  openRecipe, percent, rarity, row, status, t, tab, time, tip, title, trait,
  type GameState, type Plant, type Profile, type Species, type View
} from './ui'
import './lab.css'

// Navigation state only. The greenhouse is the sole authority on payment and outcomes.
const lastResult = new WeakMap<View,number>()
const logPage = new WeakMap<View,number>()
const volumes = ['I','II','III','IV']
const volume = (id:Species) => volumes[g.speciesInfo[id].generation]
const rankLabel = (r:Rarity) => `<b class="${r}">${rarity(r)}</b>`
const labTabs = (v:View) => tab(v,[
  ['lab',t('Гибриды','Hybrids')],['study',t('Сорта','Varieties')],['history',t('История','History')]
])
const bookTabs = (v:View) => tab(v,[
  ['book',t('Виды','Species')],['folios',t('Гербарий','Herbarium')],['medals',t('Достижения','Medals')]
])
const specimen = (s:GameState, p:Plant) => {
  const bed = s.plots.findIndex(b=>b.plant?.id===p.id)
  return (bed<0 ? t('Питомник','Nursery')+' №'+p.id : t('Грядка','Bed')+' '+(bed+1))
}
function inspect(v:View,id:Species) {
  v.focus=id
  if (id==='solar_strawberry' && v.s.planted.includes(id) && !v.s.tutorialSeen.includes('opened-first-hybrid-almanac')) {
    if (v.run({type:'studyFirstHybrid'},'notes')) return
  }
  v.go('notes')
}

function queue(v:View) {
  const {s}=v
  const now=g.greenhouseTime(s)
  return [...s.crosses.filter(c=>!c.collected),...s.clones].sort((a,b)=>a.readyAt-b.readyAt).map(job=>{
    const clone='parent' in job
    const ready=job.readyAt<=now
    const collect=()=> {
      lastResult.set(v,job.id)
      v.run({type:clone?'collectClone':'collectCross',id:job.id},'discovery')
    }
    const timer=`<span data-until="${job.readyAt}">${time(job.readyAt-now)}</span>`
    const caption=clone ? t('Копия','Clone') : t('Опыт','Cross')
    const label=clone||g.seedUnlocked(s,job.species)||job.quote?.recipeId===g.crossing.guidedRecipe ? name(job.species)
      : job.quote?.parentSpecies.map(name).join(' × ')||t('Гибрид','Hybrid')
    return row(ready?'seed':'potion',line(caption,label),
      ready?t('Результат готов','Result ready'):timer+meter(now-job.startsAt,job.readyAt-job.startsAt),
      ready?btn(t('Забрать','Collect'),collect,'action',clone?'collectClone':'collectCross'):
        nav(v,'field',t('В сад','Garden')),'lab-job')
  }).join('')
}

// A recipe tile can be far below the bench on a phone. Keep its result in view.
function showBench() {
  if(typeof document!=='undefined') document.querySelector('#sheet .sheetBody')?.scrollTo(0,0)
}

function selectRecipe(v:View,r:BreedingRecipe) {
  v.recipe=g.breedingRecipes.indexOf(r)
  v.study=false
  v.parents=[]
  showBench()
  v.go('lab')
}

function bookOfRecipes(v:View,recipe:BreedingRecipe) {
  const {s}=v
  const tiles=g.hybridIds.map((id,i)=>{
    const main=g.researchStatus(s,id)
    const alt=g.researchStatus(s,id,id+':alternate')
    const selected=id===recipe.result
    const known=main.labelKnown||s.revealed.includes(id)
    const ready=main.available||alt.available
    const text=known?name(id):t('Тайна ','Mystery ')+(i+1)
    return btn(img(id,known?'':'lab-secret')+(ready||selected?'':img('lock','lab-lock'))+'<span>'+text+'</span>',
      ()=>selectRecipe(v,!main.available&&alt.available?alt.recipe:main.recipe),
      'lab-tile','recipe-'+id,text,`aria-pressed="${selected}"`)
  }).join('')
  const partner=g.breedingRecipes.find(r=>r.result===recipe.result&&r!==recipe)!
  const other=g.researchStatus(s,partner.result,partner.id)
  const record=s.research.recipes[recipe.id]
  return title(line(t('Рецепты','Recipes'),s.revealed.length+'/'+g.hybridIds.length))+
    '<div class="lab-tiles">'+tiles+'</div>'+
    row(partner.primary,partner.alternate?t('Другой рецепт','Alternate recipe'):t('Основной рецепт','Main recipe'),
      line(other.parents.map(name).join(' × '),other.available?percent(other.chance):t('Пока закрыт','Locked')),
      btn(t('Сравнить','Compare'),()=>selectRecipe(v,partner),'action teal','alternate'))+
    (record?tip(line(t('Попыток','Attempts')+' '+record.attempts,t('Успехов','Successes')+' '+record.successes)):'')
}

// Suggest a compatible pair only when no explicit choice was made. Never change a
// previously selected parent just because automation removed it or it became busy.
function makePlan(v:View,study:boolean) {
  const {s}=v
  const recipe=study?undefined:g.breedingRecipes[v.recipe]??g.breedingRecipes[0]
  const research=recipe&&g.researchStatus(s,recipe.result,recipe.id)
  const sources=g.crossSpecimens(s,recipe?.id).filter(p=>p.lives)
  const saved=v.study===study?v.parents:[]
  const free=sources.filter(p=>!g.isBusy(s,p.id))
  const slots=research?.parents.length??2
  const choices:Array<Plant|undefined>=[]
  for(let i=0;i<slots;i++) {
    const species=research?.parents[i]??choices[0]?.species
    const match=(p:Plant)=>!choices.includes(p)&&(!species||species===p.species)
    const plant=saved[i] ? sources.find(p=>p.id===saved[i]&&match(p)) :
      study&&!i ? free.find(p=>free.some(q=>p!==q&&p.species===q.species))??free[0] : free.find(match)
    choices.push(plant)
  }
  const parents=choices.map(p=>p?.id??0)
  const offer=g.experimentQuote(s,parents,recipe?.id)
  const guided=!!recipe&&g.isGuidedCross(s,recipe.id,recipe.result)
  return {study,recipe,research,sources,choices,parents,offer,guided}
}
type Plan=ReturnType<typeof makePlan>
type Offer=Extract<Plan['offer'],{parents:Plant[]}>

function workbench(v:View,plan:Plan) {
  const {study,choices,parents,research}=plan
  const specimens=choices.map((p,i)=>{
    const species=research?.parents[i]??p?.species??choices[0]?.species
    const label=species?name(species):t('Выбрать','Choose')
    const desc=p?g.isBusy(v.s,p.id)?t('Занят','Busy'):specimen(v.s,p):t('Подобрать','Find parent')
    return btn(img(species??'seed',p?'':'lab-ghost')+
      `<span>${label}<small>${desc}</small></span>`,()=>{
        v.study=study;v.parents=parents;v.slot=i;v.go('parents')
      },'lab-parent','parent-'+i,t('Родитель ','Parent ')+(i+1)+' · '+label+' · '+desc)
  }).join('<b aria-hidden="true">×</b>')
  const same=study&&choices[0]&&choices[1]&&g.sameProfile(choices[0],choices[1])
  const info=same?line(t('Оба родителя','Both parents'),genome(choices[0]!)):
    choices.flatMap(p=>p&&(study||!g.sameProfile(p,g.common))?
      [line(study?'№'+p.id:name(p.species),genome(p))]:[]).join('<br>')
  return `<div class="lab-bench">${specimens}</div>`+(info?tip(info):'')
}

function traitGuide(id:Species) {
  const r=g.rules
  const pair=(a:number[])=>a.map(percent).join(' → ')
  const short={
    hardy:t('дополнительные сборы','extra harvests')+' +'+r.hardy.join(' → +'),
    early:t('время роста','growth time')+' −'+pair(r.early),
    fruitful:t('чаще даёт много плодов','better odds of a large crop'),
    seedy:t('шанс скопировать сорт','chance to copy a variety')+' '+pair(r.seedCopy),
    quality:t('цена плодов','fruit price')+' +'+pair(r.quality),
    stable:t('выше шанс копирования сорта','better odds of copying a variety'),
    aura:t('сила ауры','aura strength')+' +'+pair(r.aura)
  }
  return '<div class="lab-guide">'+
    g.availableTraits(id).map(k=>'<div><b>'+trait(k)+'</b> · '+short[k]+'</div>').join('')+
    '<small>'+t('Слева сила признака у необычных растений, справа у редких и выше.',
      'Values on the left apply to uncommon plants, those on the right to rare and higher.')+'</small></div>'
}

function forecast(v:View,plan:Plan,offer:Offer) {
  const {species,quote,parents}=offer
  const bias=plan.study&&v.s.greenhouseLevel===5?g.evolution.levelFiveInheritance:g.rules.inheritedPlus
  const {traits,flaw}=forecastTraits(species,parents,quote.weights,bias,plan.guided)
  const total=quote.weights.reduce((a,b)=>a+b,0)
  const odds=quote.weights.map((w,i)=>w?
    `<span>${rankLabel(g.rarities[i])} ${percent(w/total)}</span>`:'').join('')
  const group=(inherited:boolean)=>traits.filter(t=>t.inherited===inherited).map(({trait:id,probability})=>
    `<span>${trait(id)} <b>${percent(probability)}</b></span>`).join('')
  const inherited=group(true), mutations=group(false)
  const detail=btn(t('Как наследуются признаки?','How do traits pass on?'),()=>{
    v.detail=!v.detail;v.go(v.page)
  },'plain','inheritance','',`aria-expanded="${v.detail}"`)
  return `<div class="lab-odds">
    <strong>${quote.chance===1?t('Редкость семени','Seed rarity'):t('Редкость при успехе','Rarity on success')}</strong>
    <div>${odds}</div>
    ${inherited?'<strong>'+t('От родителей','From parents')+'</strong><div>'+inherited+'</div>':''}
    ${mutations?'<strong>'+t('Новые признаки','New traits')+'</strong><div>'+mutations+'</div>':''}
    <span class="bad">${t('Риск недостатка','Risk of a flaw')} ${percent(flaw)}</span>
    ${detail}
  </div>`+(v.detail?tip(t(
    'У обычного семени нет полезных признаков. У необычного и редкого один, у эпического два, у легендарного три. Шанс указан для каждого признака отдельно. При выборе между родительским и новым признаком родительский выпадает в ',
    'Common seeds have no positive traits. Uncommon and rare have one, epic two, legendary three. Each trait has its own odds. When a trait can come from the parents or a mutation, the parents win '
  )+percent(bias)+t(' случаев. Недостатки у родителей повышают риск у потомства.',' of the time. Flaws in parents increase the risk for the offspring.'))+traitGuide(species):'')
}
function prerequisites(v:View,r:ReturnType<typeof g.researchStatus>) {
  const {s}=v
  const {current,required}=r.progress
  const unread=r.recipe.id===g.crossing.guidedRecipe&&!s.story?.received.includes('parcel')
  const letter=unread&&s.sold&&(!r.progress.unlocked||!s.planted.includes('strawberry'))
  const check=(text:string,n:number,goal:number)=>n<goal?text+' '+n+'/'+goal:''
  const goals=line(
    check(t('Виды прошлых ярусов','Earlier species'),current.species,required.species),
    check(t('Грядки поляны','Glade beds'),current.plots,required.plots),
    check(t('Уровень питомника','Nursery level'),current.greenhouse,required.greenhouse),
    check(t('Уровень грядки','Bed level'),r.bedLevel,r.recipe.minBedLevel)
  )
  const missing=r.parents.filter(id=>!s.planted.includes(id))
  const hint=missing.length?t('Посади','Plant')+' · '+missing.map(name).join(' + '):''
  if(letter)return row('mail',t('Приглашение Листика','Leafy’s invitation'),
    t('Письмо откроет короткий путь к первому опыту.','The letter lets you try your first cross early.'),
    nav(v,'mail',t('Получить','Read letter')))
  const next=missing[0]
  return tip(line(hint,goals))+bar(
    next?btn(name(next),()=>inspect(v,next),'action teal','missing'):nav(v,'grow',t('Развитие','Growth')),
    current.greenhouse<required.greenhouse?nav(v,'nursery',t('Питомник','Nursery')):''
  )
}

function showPlan(v:View,plan:Plan) {
  const {s}=v
  const {study,recipe,research,offer,parents,choices,guided}=plan
  if(study&&s.greenhouseLevel<2)return row('nursery',t('Новые сорта','New varieties'),
    t('Повысь уровень питомника до II. Два сохранённых растения одного вида могут передать семени свои признаки.',
      'Reach nursery level II. Two stored plants of one species can pass their traits to a new seed.'),
    nav(v,'nursery',t('В питомник','Nursery')))
  if(research&&!research.available)return prerequisites(v,research)
  const missing=choices.findIndex(p=>!p)
  if(missing>=0) {
    const target=research?.parents[missing]
    const elsewhere=target&&plan.sources.some(p=>p.species===target&&g.isBusy(s,p.id))&&
      !plan.sources.some(p=>p.species===target&&!g.isBusy(s,p.id))
    const prompt=study?t('Сохрани в питомнике два растения одного вида.','Store two plants of one species in the nursery.'):
      elsewhere?t('Этот родитель занят другим опытом.','This parent is busy.'):
      t('Нужно живое растение. Подойдёт даже росток.','You need a living plant. Even a sprout will do.')
    return row(target??'nursery',target?name(target):t('Нужна пара','Find a pair'),prompt,
      study?nav(v,'nursery',t('Питомник','Nursery')):
      btn(t('Подобрать','Find parent'),()=>{
        v.parents=parents;v.study=study;v.slot=missing;v.go('parents')
      },'action teal','find-parent'))
  }
  if(!offer.quote)return tip(issue(offer.issue))
  const {quote:q,seconds}=offer
  const probability=study?t('Семя гарантировано','Seed guaranteed'):
    q.chance===1?t('Успех гарантирован','Guaranteed success'):t('Успех ','Success ')+percent(q.chance)
  const tries=Math.max(1,q.guarantee-q.failures)
  const guard=!guided&&q.guarantee&&!(q.chance===1&&!study)?
    (study?t('Повышение редкости','Rarity upgrade'):t('Гарантия','Guaranteed seed'))+
      t(' за ≤ ',' in ≤ ')+tries+t(' '+(tries===1?'попытку':tries>=2&&tries<=4?'попытки':'попыток'),tries===1?' try':' tries'):''
  const cost=line(time(seconds),coin(q.cost))
  const start=()=>{
    v.parents=parents;v.study=study
    if(v.run({type:'startCross',parents,recipeId:recipe?.id},study?'study':'lab'))showBench()
  }
  const action=!offer.issue?btn(t('Скрестить ','Cross ')+coin(q.cost),start,'action','startCross'):
    offer.issue==='noCoins'?nav(v,'market',t('На рынок','Market')):''
  const subject=research&&!research.labelKnown?t('Новый гибрид','New hybrid'):name(offer.species)
  return row(research&&!research.labelKnown?'seed':offer.species,subject,
    line(probability,offer.issue?cost:time(seconds),guard),action)+
    (offer.issue?tip(issue(offer.issue)):'')+
    (guided?tip(t('Первое семя будет обычным. Родители останутся у тебя. Нажми на растение, чтобы заменить его.',
      'Your first seed will be common. Both parents stay with you. Tap a plant to change it.')):
      forecast(v,plan,offer))
}

function cloning(v:View) {
  const {s}=v
  if(s.greenhouseLevel<3)return tip(t('В питомнике III уровня можно копировать редкие сорта.','Nursery level III lets you clone rare varieties.'))
  const samples=s.nursery.filter(g.canClone)
  return title(t('Точная копия','Exact copy'))+
    (samples.length?samples.map(p=>{
      const offer=g.evolution.cloning[g.speciesInfo[p.species].generation]
      return row(p.species,name(p.species)+' №'+p.id,line(genome(p),time(offer.seconds)),
        g.isBusy(s,p.id)?t('Занят','Busy'):cmd(v,{type:'startClone',id:p.id},t('Копия ','Clone ')+coin(offer.cost),'study','action teal'))
    }).join(''):tip(t('Сохрани в питомнике растение редкой или более высокой редкости.',
      'Store a rare, epic or legendary plant in the nursery.')))
}

function laboratory(v:View) {
  const study=v.page==='study'
  const plan=makePlan(v,study)
  const {recipe}=plan
  const locked=study&&v.s.greenhouseLevel<2
  const full=g.freeGreenhouseSlots(v.s)<1
  const waiting=full&&plan.offer.issue==='parentsBusy'
  return labTabs(v)+queue(v)+(!locked?workbench(v,plan):'')+
    (waiting?tip(t('Пока идёт опыт, можно ухаживать за садом или подобрать следующую пару.',
      'Tend the garden or choose your next pair while the cross is in progress.')):showPlan(v,plan))+
    (recipe?bookOfRecipes(v,recipe):locked?'':bar(nav(v,'nursery',t('Питомник','Nursery')))+cloning(v))
}

function picker(v:View) {
  const {s,study}=v
  const {choices,parents,research,sources,recipe}=makePlan(v,study)
  const slot=Math.min(v.slot,choices.length-1)
  const wanted=research?.parents[slot]??(slot===1?choices[0]?.species:undefined)
  const specimens=sources.filter(p=>!wanted||wanted===p.species)
  const items=specimens.map(p=>{
    const ids=[...parents]
    if(study&&slot===0&&p.species!==choices[1]?.species) ids[1]=0
    const reason=g.parentIssue(s,p,ids,slot,recipe?.id)
    const caption=reason==='sameParent'?t('Уже в паре','Other parent'):t('Занят','Busy')
    const pick=()=>{ids[slot]=p.id;v.parents=ids;v.go(study?'study':'lab')}
    const now=choices[slot]===p
    const stats=g.plantStats(p.species,p)
    return row(p.species,line(name(p.species),specimen(s,p)),
      genome(p)+'<br>'+line(time(stats.growthSec),t('Сборов осталось ','Harvests left ')+p.lives),
      reason?caption:btn(now?t('Выбрано','Selected'):t('Выбрать','Choose'),pick,now?'action teal':'action','pick-'+p.id))
  }).join('')
  return title(line(t('Родитель ','Parent ')+(slot+1),wanted&&name(wanted)))+
    tip(study?t('Для нового сорта нужны два разных экземпляра одного вида из питомника.',
      'Select two separate plants of one species from the nursery.'):
      t('Выбери растение на грядке или в питомнике. Опыт сохранит его.','Choose a plant from a bed or the nursery. The cross will keep it safe.'))+
    (items||tip(t('Подходящих экземпляров пока нет.','No matching specimens yet.')))+
    bar(study?nav(v,'nursery',t('В питомник','Nursery')):'',
      wanted?btn(t('Где найти?','Where to find it'),()=>inspect(v,wanted),'action gold','locate'):'',
      nav(v,'field',t('В сад','Garden')))
}
function lineage(c:GreenhouseCross) {
  const sources=c.quote?.parentSpecies
  return c.parentProfiles.map((p,i)=>{
    const species=sources?.[i]??c.species
    return `<span>${img(species)}<span><b>${name(species)}${c.parents[i]?' №'+c.parents[i]:''}</b><br>${genome(p)}</span></span>`
  }).join('')
}

function review(v:View,c:GreenhouseCross) {
  const index=g.breedingRecipes.findIndex(r=>r.id===c.quote?.recipeId)
  const study=index<0
  const sources=g.crossSpecimens(v.s,c.quote?.recipeId??undefined)
  const again=c.parents.length>0&&c.parents.every(id=>sources.some(p=>p.id===id&&p.lives))
  const label=again?t('Те же родители','Same parents'):study?t('Выбрать пару','Find a pair'):t('К рецепту','View recipe')
  return btn(label,()=>{
    v.recipe=Math.max(0,index);v.study=study;v.parents=again?[...c.parents]:[]
    v.go(study?'study':'lab')
  },'action teal','retry')
}

function history(v:View) {
  const rows=v.s.crosses.filter(c=>c.collected).reverse()
  if(!rows.length)return labTabs(v)+queue(v)+row('book',t('Первая запись','First entry'),
    t('Забери результат опыта. Здесь останутся карточки родителей, шансы и итог.','Collect a result to record its parents, odds and outcome.'),
    nav(v,'lab',t('К опытам','Breed')))
  const size=6
  const end=Math.ceil(rows.length/size)-1
  const page=Math.min(end,logPage.get(v)??0)
  const turn=(n:number)=>{logPage.set(v,n);showBench();v.go('history')}
  const controls=end?bar(page>0?btn('‹',()=>turn(page-1),'number','newer',t('Новее','Newer')):'',
    (page+1)+' / '+(end+1),page<end?btn('›',()=>turn(page+1),'number','older',t('Раньше','Older')):''):''
  return labTabs(v)+controls+rows.slice(page*size,(page+1)*size).map(c=>{
    const odds=c.quote&&line(percent(c.quote.chance),coin(c.quote.cost))
    const result=c.profile?genome(c.profile):t('Семя не завязалось','No seed formed')
    return '<div class="lab-entry">'+
      row(c.profile?c.species:'potion',line('№'+c.id,name(c.species)),line(result,odds),review(v,c))+
      '<div class="lab-lineage">'+lineage(c)+'</div></div>'
  }).join('')
}

function sowAction(v:View,pack:NonNullable<View['gift']>,id:string) {
  if(!g.availableStock(v.s,pack.species,pack))return nav(v,'bag',t('В рюкзак','Open bag'))
  const free=g.plotIndices(v.s.activeIsland).some(i=>v.s.plots[i].open&&!v.s.plots[i].plant)
  return free?btn(t('Посадить','Plant'),()=>chooseSeed(v,pack),'action',id):
    nav(v,'field',t('Освободить грядку','Make room'))
}

function discovery(v:View) {
  const {s,gift}=v
  const cross=s.crosses.find(c=>c.id===lastResult.get(v)&&c.collected)
  const family=cross?'<div class="lab-lineage">'+lineage(cross)+'</div>':''
  if(!gift) {
    const next=cross?.quote?.recipeId&&g.isHybrid(cross.species)?
      line(t('Следующий шанс ','Next chance ')+percent(g.chance(s,cross.species,cross.quote.recipeId)),
        t('До гарантии осталось не больше ','Guaranteed within ')+Math.max(1,cross.quote.guarantee-s.failures[cross.species])+t(' попыток',' tries')):''
    return `<div class="lab-bench lab-discovery">${img('leafy3')}</div>`+
      title(t('Семя не завязалось','No seed this time'))+
      tip(line(t('Родители сохранились. Можно повторить опыт.','You can try again with the same parents.'),next))+
      bar(cross?review(v,cross):'',nav(v,'field',t('В сад','Garden')))+family
  }
  const {species}=gift
  const first=v.newly&&!s.planted.includes(species)
  const caption=first?t('Открыт новый вид!','Species discovered!'):
    v.newly&&gift.rarity==='legendary'?t('Легендарный сорт!','Legendary variety!'):
    v.newly?t('Новый сорт!','A new variety!'):cross?t('Семя получено','Seed collected'):t('Точная копия готова','Clone ready')
  const sources=cross?.parentProfiles.flatMap(g.traits)??[]
  const more=cross&&g.traits(gift).map(id=>trait(id)+' · '+(sources.includes(id)?
    t('от родителей','inherited'):t('мутация','mutation'))).join('<br>')
  const stamp=s.collection.some(r=>r.species===species&&r.rarity===gift.rarity)
  const story=first&&species==='solar_strawberry'?
    t('Теперь у нас есть питомник! Посади ягоду и забери первую награду гербария.',
      'The nursery is open! Plant your sunberry to earn the first herbarium reward.'):
    stamp?t('Семя уже в рюкзаке.','The seed is in your bag.'):
      t('Посади семя, чтобы добавить отметку в альманах.','Plant this seed for a new stamp in the almanac.')
  return `<div class="lab-bench lab-discovery">${img(species,gift.rarity)}</div>`+
    title(caption)+`<div class="lab-name">${name(species)}<br>${genome(gift)}</div>`+
    tip(story)+bar(sowAction(v,gift,'plant-gift'),
      btn(t('Изучить','Inspect'),()=>inspect(v,species),'action teal','inspect-gift'))+
    (more?tip(more):'')+family+(cross?bar(review(v,cross)):'')
}

function collection(v:View) {
  const {s}=v
  const cards=g.speciesIds.map(id=>{
    const rows=s.collection.filter(r=>r.species===id)
    const known=g.seedUnlocked(s,id)
    const marks=g.rarities.map(r=>{
      const found=rows.some(row=>row.rarity===r)
      return `<i class="${r}">${found?'◆':'◇'}</i>`
    }).join('')
    const label=name(id)
    return btn(img(id,known?'':'lab-secret')+'<b>'+label+'</b><span aria-hidden="true">'+marks+'</span>',
      ()=>inspect(v,id),'lab-card'+(rows.length?' planted':''),'notes-'+id,line(label,rows.length+'/'+g.rarities.length))
  }).join('')
  return bookTabs(v)+title(line(s.planted.length+'/'+g.speciesIds.length+t(' видов',' species'),
    s.collection.length+'/'+(g.speciesIds.length*g.rarities.length)+t(' отметок',' stamps')))+
    '<div class="lab-album">'+cards+'</div>'+
    tip(t('Отметка появляется при посадке. Выбери силуэт, чтобы узнать рецепт.',
      'Plant a seed to earn a stamp. Select a silhouette for its recipe.'))
}

function cultivarStats(id:Species,p:Profile) {
  const data=g.plantStats(id,p)
  return line(time(data.growthSec),t('сборов ','harvests ')+data.maxLives,
    t('плоды ','fruit ')+data.fruits.join('–'),t('цена ×','value ×')+Number(data.fruitPriceMultiplier.toFixed(2)),
    !g.sameProfile(p,g.common)&&g.profileAllowed(id,p)&&t('копия ','copy ')+percent(data.copyChance))
}
function botany(id:Species) {
  const plant=g.speciesInfo[id]
  const aura=g.auras.find(a=>a.source===id)
  const benefit=aura&&(aura.kind==='growth'?t('Рост','Growth'):aura.kind==='price'?t('Цена','Value'):t('Копирование семян','Seed copying'))
  const targets=aura&&(aura.targets==='all'?t('все соседи','all neighbours'):
    Array.isArray(aura.targets)?aura.targets.filter(g.isSpecies).map(name).join(', '):t('соседние гибриды','adjacent hybrids'))
  return tip(line(t('Первый рост ','First growth ')+time(plant.cycleSec),
    plant.regrowSec&&t('повторно ','regrowth ')+time(plant.regrowSec),
    t('сборов ','harvests ')+plant.lives,t('плоды ','fruit ')+plant.fruits.join('–'),
    t('гармония +','harmony +')+plant.harmony))+
    (aura?tip(line(t('Аура','Aura'),benefit+' '+(aura.kind==='propagation'?t('до ','up to '):'+')+percent(aura.bonus),targets)):'')
}
function fieldNotes(v:View) {
  const {s,focus:id}=v
  const known=g.seedUnlocked(s,id)
  const canPlant=g.allSeedPacks(s).find(pack=>pack.species===id&&g.availableStock(s,id,pack))
  const buy=known&&!g.isHybrid(id)&&!canPlant
  const matched=s.nursery.find(p=>p.species===id&&!g.isBusy(s,p.id))
  const study=()=>{
    v.study=true;v.parents=matched?[matched.id]:[]
    v.go(matched?'study':'nursery')
  }
  const here=s.collection.filter(r=>r.species===id).sort((a,b)=>g.rarities.indexOf(b.rarity)-g.rarities.indexOf(a.rarity))
  const portrait=known?['seed','sprout',id==='radish'?'young':bud(id),id].map(k=>img(k)).join(''):img(id,'lab-secret')
  const crosses=g.breedingRecipes.filter(r=>r.primary===id||r.neighbors.includes(id))
  const inventory=here.map(record=>{
    const profiles=record.profiles.map(p=>{
      const count=g.stockCount(s,id,p)
      const pack={species:id,...p,count}
      return row(id,genome(p),cultivarStats(id,p),
        count?sowAction(v,pack,'plant-variant'):t('Нет семян','Out of seeds'))
    }).join('')
    return title(line(rankLabel(record.rarity),t('Посажено ','Planted ')+record.planted,t('Собрано ','Harvested ')+record.harvested))+profiles
  }).join('')
  const notes=g.breedingRecipes.filter(r=>r.result===id)
  const branches=[...notes,...crosses].map(r=>{
    const data=g.researchStatus(s,r.result,r.id)
    return row(r.result,name(r.result),line(data.parents.map(name).join(' × '),
      data.available?percent(data.chance):t('Нужны условия','Locked')),btn(t('Рецепт','Recipe'),()=>selectRecipe(v,r),'action teal','open-'+r.id))
  }).join('')
  return bookTabs(v)+title(line(name(id),t('Ярус ','Tier ')+volume(id)))+
    `<div class="lab-stages">${portrait}</div>`+botany(id)+
    (!known&&!g.isHybrid(id)?tip(status(s,id)):'')+
    bar(canPlant?sowAction(v,canPlant,'plant-notes'):'',
      buy?nav(v,'store',t('Купить семена','Buy seeds')):'',
      g.isHybrid(id)?btn(t('Вывести','Breed'),()=>openRecipe(v,id),'action teal','breed-notes'):'',
      btn(matched?t('Новый сорт','New variety'):t('Питомник','Nursery'),study,'action teal',matched?'study':'nursery'))+
    (inventory||tip(t('Пока нет отметок. Посади первое семя.','No stamps yet. Plant the first seed.')))+
    (branches?title(t('Родственные связи','Family tree'))+branches:'')
}
function herbarium(v:View) {
  const sheets=portfolio(v.s)
  const names:Record<string,string>={
    sun:t('Солнечное письмо','A letter in sunlight'),grove:t('Ягодная роща','Berry grove'),
    dew:t('Утренняя роса','Morning dew'),pollen:t('Золотая пыльца','Golden pollen'),
    gem:t('Лунные самоцветы','Moon gems'),twins:t('Парные семена','Twin seeds'),royal:t('Царский сад','Royal garden')
  }
  const priority=(p:typeof sheets[number])=>p.paid?2:p.complete?0:1
  const pages=[...sheets].sort((a,b)=>priority(a)-priority(b)).map(page=>{
    const reward=line(coin(page.coins),leaves(page.leaves),page.id==='sun'&&t('Скороспелая клубника','Early strawberry'))
    const goal=line(page.rank&&rankLabel(g.rarities[page.rank])+(page.rank<g.rarities.length-1?'+':''),
      page.wanted.map(trait).join(' + '),page.clean&&t('Без недостатков','No flaws'))
    const bind=cmd(v,{type:'bindFolio',id:page.id},t('Забрать','Collect'),undefined,'action','bind-'+page.id)
    const find=page.pool.length===g.speciesIds.length?
      nav(v,'study',t('Скрестить','Breed'),'action teal'):
      btn(t('Найти','Find'),()=>inspect(v,page.pool.find(id=>!page.found.includes(id))!),'action teal','find-'+page.id)
    const count=Math.min(page.found.length,page.need)
    const species=page.species.length?page.pool.map(id=>
      (page.found.includes(id)?'✓ ':'')+name(id)).join(', '):t('Любые виды','Any species')
    return row('seal'+(sheets.indexOf(page)+1),line(names[page.id],count+'/'+page.need),
      line(species,goal)+meter(count,page.need)+reward,page.paid?t('Получено','Claimed'):page.complete?bind:find)
  }).join('')
  return bookTabs(v)+tip(t('Каждый вид даёт одну отметку на странице. Все признаки должны быть у одного растения.',
    'Each species counts once per page. All listed traits must grow on one plant.'))+pages
}

export function labRoom(v:View):string {
  switch(v.page) {
    case 'lab':case 'study':return laboratory(v)
    case 'parents':return picker(v)
    case 'history':return history(v)
    case 'discovery':return discovery(v)
    case 'book':return collection(v)
    case 'notes':return fieldNotes(v)
    case 'folios':return herbarium(v)
    default:return ''
  }
}

import { evolution, nurseryProduction, speciesIds } from '../../game/config'
import { isBusy } from '../../game/greenhouse'
import { common, profileKey } from '../../game/genetics'
import type { GameState, ProductionAssignment, Species } from '../../game/model'
import { seedProductionCapacity, seedProductionCount, productionCapacity, productionCollectionPlan, productionCount, productionLevel,
  productionModesFor, productionSecondsLeft, productionSession, productionStatus } from '../../game/nursery'
import { allSeedPacks, availableStock } from '../../game/stock-policy'
import { uiIcon } from '../art'
import { describe, portrait } from '../specimens'
import { plantName } from '../strings'
import { stageButton as button } from './stage03'
import { clockLabel, coins, formatted, romanLevel } from './stage04-market'

const words={
  ru:{beds:'Автоматические грядки',storage:'Хранилище',fruit:'Плоды',seed:'Семена',wholesale:'Оптовая продажа',greenhouse:'Теплица',
    collect:'Забрать',upgrade:'Улучшить',offline:'Лимит офлайна',h:'ч',free:'Свободная грядка',choose:'Выбрать растение',bed:'Грядка',
    mode:'Режим',until:'До сбора',stock:'Семян в запасе',back:'К грядкам',assign:'Назначить',stop:'Остановить',move:'Перенести из хранилища',
    store:'Вернуть в хранилище',emptyList:'Доступных профилей пока нет.',stats:'Статистика производства',session:'Текущая сессия',
    spent:'Потрачено семян',working:'Грядки в работе',collected:'Забрать продукцию',freeCapacity:'Свободно в корзине',
    toBasket:'В корзину',remaining:'Останется в хранилище',seedStock:'В запас семян',cost:'Стоимость',level:'Уровень',top:'Максимальный уровень',
    improvement:'Улучшение теплицы',noFunds:'Недостаточно монет',unlock:'Откройте первый гибрид',hasSpace:'Ничего не останется',
    idle:'Остановлена',protected:'Экземпляр защищён',full:'Склад полон',growing:'Растёт',reserve:'Семена в резерве или защищены',
    empty:'Нет семян',ready:'Готова к посеву',settings:'Настроить грядку',stored:'Хранилище растений',experiments:'Генетические опыты'},
  en:{beds:'Automatic beds',storage:'Storage',fruit:'Fruit',seed:'Seeds',wholesale:'Wholesale',greenhouse:'Greenhouse',
    collect:'Collect',upgrade:'Upgrade',offline:'Offline limit',h:'h',free:'Empty bed',choose:'Choose a plant',bed:'Bed',
    mode:'Mode',until:'Until harvest',stock:'Seed stock',back:'Back to beds',assign:'Assign',stop:'Pause',move:'Move from storage',
    store:'Return to storage',emptyList:'No profiles are available yet.',stats:'Production statistics',session:'Current session',
    spent:'Seeds spent',working:'Beds in production',collected:'Collect production',freeCapacity:'Free basket space',
    toBasket:'To basket',remaining:'Will remain in storage',seedStock:'To seed stock',cost:'Cost',level:'Level',top:'Maximum level',
    improvement:'Upgrade greenhouse',noFunds:'Insufficient coins',unlock:'Discover the first hybrid',hasSpace:'Nothing will remain',
    idle:'Paused',protected:'Plant is protected',full:'Storage is full',growing:'Growing',reserve:'Seeds reserved or protected',
    empty:'Out of seeds',ready:'Ready to sow',settings:'Configure bed',stored:'Stored plants',experiments:'Genetic experiments'}
}

const cycleProgress=(value:number)=>Math.floor(value*20)/20
const progress=(label:string,value:number,max:number)=>`<progress aria-label="${label}" value="${value}" max="${max||1}"></progress>`
const bedArt=(species?:Species,locked=false)=>`<span aria-hidden="true" class="wg04-bed-art${locked?' wg04-bed-locked':''}">
  <img src="/art/cozy-premium/world/garden-wood-bed.webp" width="100" height="80" alt="">
  ${species?portrait(species):''}</span>`

function bedDetails(state:GameState,slot:number) {
  const w=words[state.lang], bed=state.passive.beds[slot]
  const {plant,assignment}=bed
  const assigned=plant??assignment
  const status=productionStatus(state,slot)
  const stored=state.nursery.filter(item=>item.lives>0&&!isBusy(state,item.id))
  return `<section class="wg04-bed-detail" data-production-slot="${slot}">${button('stage04-nursery-back','‹ '+w.back,'class="wg04-back"')}
    <h2>${assigned?plantName(state.lang,assigned.species):w.free}</h2>${bedArt(assigned?.species)}
    ${assigned?`<p>${describe(state.lang,plant??assignment!.profile)} · ${w[status.reason]}</p>`:''}
    ${plant&&status.reason==='growing'?`<p class="wg04-line"><span>${w.until}</span><b>${clockLabel(productionSecondsLeft(state,plant))}</b></p>
      ${progress(w.until,cycleProgress(plant.progress),1)}`:''}
    ${assignment?`<p class="wg04-line"><span>${w.stock}</span><b>${status.available} / ${status.stock}</b></p>`:''}
    ${button('stage04-nursery-configure',assigned?w.settings:w.choose,`data-slot="${slot}" class="wg03-primary"`)}
    ${assignment?`<button type="button" data-production="stop">${w.stop}</button>`:''}
    ${plant?`<button type="button" data-production="out" data-id="${plant.id}">${w.store}</button>`:stored.length?
      `<label>${w.move}<select data-production-plant>${stored.map(item=>
        `<option value="${item.id}">${plantName(state.lang,item.species)} · ${describe(state.lang,item)} #${item.id}</option>`).join('')}</select></label>
        <button type="button" data-production="in">${w.move}</button>`:''}</section>`
}

export function stage04Nursery(state:GameState,slot:number|null) {
  const w=words[state.lang], level=productionLevel(state)
  const detail=slot!==null && !!state.passive.beds[slot]
  const future=nurseryProduction.levels[state.greenhouseLevel]?.beds??level.beds
  const fruit=productionCount(state), seeds=seedProductionCount(state)
  const storageLine=(label:string,icon:string,value:number,capacity:number)=>`<div class="wg04-stock-card">
    <p class="wg04-line"><span>${uiIcon(icon)}${label}</span><b>${value} / ${capacity}</b></p>
    ${progress(label,value,capacity)} ${capacity && value>=capacity?`<small>${w.full}</small>`:''}</div>`
  return `<div class="wg04-panes wg04-nursery" data-stage-scroll="nursery-body" ${detail?'data-detail':''}>
    <section class="wg04-panel wg04-master" data-stage-scroll="nursery-beds">
      <div class="wg04-line"><h2>${w.beds}</h2><b>${level.beds}</b></div>
      <div class="wg04-bed-grid">${state.passive.beds.map(({plant,assignment},index)=>{
        const id=(plant??assignment)?.species
        const {reason}=productionStatus(state,index)
        return button('stage04-bed',bedArt(id)+`<span class="wg04-bed-label"><strong>${id?plantName(state.lang,id):w.free}</strong>
          <small>${reason==='growing'&&assignment?w[assignment.mode]:id?w[reason]:w.choose}</small>
          ${plant && reason==='growing'? `<span class="wg04-line">${progress(w.until,cycleProgress(plant.progress),1)} <b>${clockLabel(productionSecondsLeft(state,plant))}</b></span>`:''}</span>`,
          `class="wg04-bed" data-slot="${index}" aria-pressed="${index===slot}"`)
      }).join('')}
      ${Array.from({length:Math.max(0,future-level.beds)},()=>`<div class="wg04-card wg04-bed wg04-locked">${bedArt(undefined,true)}
        <span>${uiIcon('lock')} ${w.greenhouse} ${romanLevel(state.greenhouseLevel+1)}</span></div>`).join('')}</div>
      <div class="wg04-nursery-links">${button('storage',w.stored)}${button('open-genetics-experiments',w.experiments)}
      ${button('stage04-production-stats',w.stats)}</div>
    </section>
    <section class="wg04-panel wg04-side" data-stage-scroll="nursery-side">
      ${detail?bedDetails(state,slot):`<section class="wg04-card wg04-storage"><h2>${w.storage}</h2>
      ${storageLine(w.fruit,'harvest',fruit,productionCapacity(state))}
      ${storageLine(w.seed,'seeds',seeds,seedProductionCapacity(state))}
      ${button('stage04-collect',w.collect,'class="wg03-primary"',!fruit&&!seeds)}</section>
      <section class="wg04-card wg04-level"><h3>${uiIcon('greenhouse')}${w.greenhouse} ${romanLevel(state.greenhouseLevel)}</h3>
      <p>${w.offline} · ${level.hours} ${w.h}</p>${button('stage04-greenhouse',w.upgrade)}</section>`}</section></div>`
}

export interface NurseryAssignmentDialog {
  kind:'nursery-assign'
  slot:number
  key:string|null
  mode:ProductionAssignment['mode']
}

function nurseryChoices(state:GameState,slot:number) {
  const bed=state.passive.beds[slot]
  if (!bed) return []
  if (bed.plant) return [{plant:bed.plant,count:availableStock(state,bed.plant.species,bed.plant),usable:true}]
  const packs=allSeedPacks(state).filter(pack=>state.planted.includes(pack.species))
  return speciesIds.filter(id=>state.planted.includes(id)).flatMap(species=>{
    const candidates=packs.filter(pack=>pack.species===species)
    return (candidates.length?candidates:[{species,...common,count:0}]).map(pack=>{
      const count=availableStock(state,species,pack)
      return {plant:pack,count,usable:count>0}
    })
  })
}

export function assignmentDraft(state:GameState,slot:number):NurseryAssignmentDialog|null {
  const bed=state.passive.beds[slot]
  if (!bed) return null
  const choices=nurseryChoices(state,slot)
  const assignment=bed.assignment
  const pack=bed.plant??choices.find(item=>item.usable)?.plant
  const key=assignment?profileKey(assignment.species,assignment.profile):pack?profileKey(pack.species,pack):null
  return {kind:'nursery-assign',slot,key,mode:assignment?.mode??'fruit'}
}

export function chosenNurseryAssignment(state:GameState,draft:NurseryAssignmentDialog):ProductionAssignment|null {
  if (!productionModesFor(state).includes(draft.mode)) return null
  const selected=nurseryChoices(state,draft.slot).find(item=>item.usable && profileKey(item.plant.species,item.plant)===draft.key)
  return selected ? {species:selected.plant.species,profile:selected.plant,mode:draft.mode} : null
}

export function nurseryAssignment(state:GameState,draft:NurseryAssignmentDialog) {
  const w=words[state.lang]
  const choices=nurseryChoices(state,draft.slot)
  const modes=productionModesFor(state)
  return {title:w.choose,body:`<p>${w.bed} ${draft.slot+1}</p>
    <div class="wg04-tabs wg04-assignment-tabs">${modes.map(mode=>button('stage04-production-mode',w[mode],
      `data-mode="${mode}" aria-pressed="${draft.mode===mode}"`)).join('')}</div>
    <div class="wg04-rows">${choices.map(({plant,count,usable})=>{
      const key=profileKey(plant.species,plant)
      return button('stage04-production-profile',`<span>${portrait(plant.species)}<span><strong>${plantName(state.lang,plant.species)}</strong>
        <small>${describe(state.lang,plant)}</small></span></span><b>${count}</b>`,`class="wg04-order" data-key="${key}" aria-pressed="${draft.key===key}"`,!usable)
    }).join('') || `<p>${w.emptyList}</p>`}</div>`,
    actions:button('stage04-production-assign',w.assign,'class="wg03-primary"',!chosenNurseryAssignment(state,draft))}
}

export function greenhouseUpgrade(state:GameState) {
  const w=words[state.lang], current=state.greenhouseLevel, next=current+1
  const cost=evolution.greenhouseCosts[current]
  const levels=nurseryProduction.levels
  const highlight=(index:number)=>index+1===current?' data-current':index+1===next?' data-next':''
  const headers=levels.map((_,index)=>`<th scope="col"${highlight(index)}>${romanLevel(index+1)}</th>`).join('')
  const line=(label:string,value:(level:typeof levels[number])=>number|string)=>`<tr><th scope="row">${label}</th>${levels.map((level,index)=>
    `<td${highlight(index)}>${value(level)}</td>`).join('')}</tr>`
  const unlock=next===nurseryProduction.seedModeLevel?w.seed:next===nurseryProduction.wholesaleModeLevel?w.wholesale:''
  return {title:w.improvement,body:`<table class="wg04-levels"><thead><tr><th scope="col">${w.level}</th>${headers}</tr></thead><tbody>
    ${line(w.beds,level=>level.beds)}${line(w.fruit,level=>level.capacity)}${line(w.seed,level=>Math.floor(level.capacity*nurseryProduction.seedCapacityShare))}
    ${line(w.offline,level=>level.hours+' '+w.h)}</tbody></table>
    ${unlock?`<p class="wg04-card">${romanLevel(current)} → ${romanLevel(next)} · ${unlock}</p>`:''}
    ${current<5?`<p class="wg04-total">${w.cost}${coins(state,cost)}</p>`:`<p>${w.top}</p>`}
    ${!state.revealed.length?`<p>${w.unlock}</p>`:current<5&&state.coins<cost?`<p>${w.noFunds}</p>`:''}`,
    actions:current<5?button('stage04-upgrade',w.upgrade,`data-kind="greenhouse" data-level="${next}" class="wg03-primary"`,
      !state.revealed.length||state.coins<cost):''}
}

export function collectionPreview(state:GameState) {
  const plan=productionCollectionPlan(state)
  const w=words[state.lang]
  const lines=(batches:readonly {species:Species;count:number}[])=>{
    const counts=new Map<Species,number>()
    for(const batch of batches) counts.set(batch.species,(counts.get(batch.species)??0)+batch.count)
    return [...counts].map(([species,count])=>`<p class="wg04-line"><span>${portrait(species)}${plantName(state.lang,species)}</span>
      <b>×${formatted(state,count)}</b></p>`).join('')
  }
  const key=plan.toBasket.map(batch=>batch.id+':'+batch.count).join(',')+';'+plan.seeds.map(pack=>profileKey(pack.species,pack)+':'+pack.count).join(',')
  return {title:w.collected,
    body:`<p>${w.freeCapacity} · ${plan.capacity}</p><div class="wg04-compare"><section class="wg04-card"><h3>${w.toBasket}</h3>
      ${lines(plan.toBasket)||'—'}${plan.seeds.length?'<h3>'+w.seedStock+'</h3>'+lines(plan.seeds):''}</section>
      <section class="wg04-card"><h3>${w.remaining}</h3>${lines(plan.retained)||`<p>${w.hasSpace}</p>`}</section></div>`,
    actions:button('stage04-collect-confirm',w.collect,`class="wg03-primary" data-plan="${key}"`,!plan.toBasket.length&&!plan.seeds.length),
    key}
}

export function productionStatistics(state:GameState) {
  const w=words[state.lang], report=productionSession(state)
  const working=state.passive.beds.filter((_,slot)=>productionStatus(state,slot).reason==='growing').length
  const values:[[string,number],...Array<[string,number]>]=[[w.fruit,report.fruit],[w.seed,report.seeds],[w.spent,report.spent]]
  if (state.greenhouseLevel>=nurseryProduction.wholesaleModeLevel) values.push([w.wholesale,report.coins])
  return {title:w.stats,body:`<p>${w.session}</p><div class="wg04-stat-cards">${values.map(([label,value])=>
    `<section class="wg04-card"><h3>${label}</h3><b>${formatted(state,value)}</b></section>`).join('')}</div>
    <p class="wg04-line"><span>${w.working}</span><b>${working} / ${productionLevel(state).beds}</b></p>`,actions:''}
}

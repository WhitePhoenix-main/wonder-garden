import { adjacent, decorIsland, decorInfo, evolution, plotCount, plotIndices, speciesIds, worlds } from '../../game/config'
import { decorSlotUnlocked, decorUnlocked, harmony, harmonyGrowth, harmonySources } from '../../game/decor'
import { hasDevelopment } from '../../game/development'
import { developmentPanel, leafIcon } from './development'
import { bridgeIssue } from '../../game/evolution'
import { decorIds, type GameState } from '../../game/model'
import { expansionCost, researchStatus } from '../../game/queries'
import { marketFruitSalePlan } from '../../game/trade'
import { gardenCopy } from '../../runtime/garden-copy'
import { bedThumbnail, uiIcon } from '../art'
import { portrait } from '../specimens'
import { plantName } from '../strings'

export type IslandPage = 'overview'|'plots'|'species'|'harmony'|'bridge'|'development'
const worldArt = `${import.meta.env.BASE_URL}art/cozy-premium/world/`
const button = (action:string, label:string, attrs='', primary=false) =>
  `<button type="button" class="${primary?'primary':''}" data-action="${action}" ${attrs}>${label}</button>`
const pageButton = (page:IslandPage,label:string,primary=false) => button('island-page',label,`data-page="${page}"`,primary)
const stat = (label:string,value:string|number) => `<div><dt>${label}</dt><dd>${value}</dd></div>`

export function islandPanel(state:GameState,page:IslandPage,selection:number|null) {
  const {activeIsland:id,lang}=state
  const ru=lang==='ru'
  const t=(r:string,e:string)=>ru?r:e
  const format=(n:number)=>n.toLocaleString(lang)
  const copy=gardenCopy[lang]
  const indices=plotIndices(id).filter(index=>state.plots[index])
  const open=indices.filter(index=>state.plots[index].open)
  const empty=open.find(index=>!state.plots[index].plant)
  const closed=indices.find(index=>!state.plots[index].open && adjacent(index).some(n=>state.plots[n]?.open))
  const cost=expansionCost(state)
  const repaired=state.plots.length>plotCount
  const issue=bridgeIssue(state)
  const requirement=evolution.bridge
  const greenOpen=state.plots.slice(0,plotCount).filter(plot=>plot.open).length
  const localHarmony=harmony(state,id)
  const greenHarmony=id==='green'?localHarmony:harmony(state,'green')
  const researched=state.planted.length
  const plotsLabel=t('Открытые грядки','Open beds')
  const speciesLabel=t('Изученные виды','Studied species')
  const harmonyLabel=t('Гармония','Harmony')
  const bridgeLabel=t('Мост в Цветочную долину','Bridge to Flower Valley')
  const back=page==='overview'?'':pageButton('overview',t('Назад к обзору','Back to overview'))
  const status=(have:number,need:number)=>`${format(have)} / ${format(need)}${have>=need?' ✓':''}`
  const focusPlot=(index:number|undefined,label:string)=> index===undefined ? button('garden-home',label,'',true) :
    button('island-open-plot',label,`data-id="${index}"`,true)
  const repair=()=>pageButton('bridge',t('Условия восстановления','Repair requirements'),true)
  const development=()=>pageButton('development',t('Развитие острова','Island development'),true)
  const trade=()=>button('market',t('Открыть рынок','Open market'),'',true)
  const recipes=()=>button('open-genetics-recipes',t('Открыть рецепты','Open recipes'),'',true)
  const decor=()=>button('decor',t('Открыть декор','Open decorations'),'',true)
  const travel=()=>id==='green'?button('travel-valley',t('Перейти в Цветочную долину','Travel to Flower Valley'),'',true):
    button('travel-green',t('К Зелёному острову','Back to Green Island'),'',true)

  function harmonyTip() {
    const missing=requirement.harmony-greenHarmony
    const usable=decorIds.filter(type=>!state.decorations.some(item=>item.type===type&&item.slot!==null&&decorIsland(item.slot)==='green'))
    const suggestion=[...usable].sort((a,b)=>decorInfo[a].cost-decorInfo[b].cost)
      .find(type=>decorInfo[type].harmony>=missing && (state.coins>=decorInfo[type].cost ||
        state.decorations.some(item=>item.type===type&&item.slot===null)))
    if (suggestion && worlds.green.decorSlots.some(slot=>decorSlotUnlocked(state,slot.id)&&!state.decorations.some(item=>item.slot===slot.id))) {
      const item=decorInfo[suggestion]
      return t(`Разместите декор «${item.nameRu}», чтобы получить +${item.harmony} к гармонии.`,
        `Place ${item.nameEn} to gain +${item.harmony} harmony.`)
    }
    return t('Добавьте живые растения разных видов или разместите декор нового типа.','Add living plants of different species or place a new type of decoration.')
  }

  type Goal = [string,string,string]
  function goal():Goal {
    if (id==='valley') return [empty===undefined?t('Развивайте сад в Долине','Grow your Valley garden'):t('Посадите растение в Долине','Plant something in the Valley'),
      t('Здесь свой участок сада. На Зелёный остров можно вернуться в любой момент.','This territory has its own beds. You can return to Green Island at any time.'),
      focusPlot(empty,t('К грядкам Долины','Go to Valley beds'))]
    if (repaired) return [t('Мост восстановлен','Bridge restored'),t('Цветочная долина открыта.','Flower Valley is open.'),travel()]
    if (!researched && empty!==undefined) return [t('Посадите редис','Plant a radish'),'',focusPlot(empty,t('К грядкам','Go to beds'))]
    if (!state.sold) {
      if (marketFruitSalePlan(state).length) return [t('Продайте первый урожай','Sell your first harvest'),'',trade()]
      const harvest=indices.find(i=>state.plots[i].plant?.readySince!=null && !!state.plots[i].plant?.lives)
      return [t('Соберите первый урожай','Gather your first harvest'),'',focusPlot(harvest??empty,t('К грядкам','Go to beds'))]
    }
    if (issue==='bridgeDevelopment') return [t('Откройте «Новые горизонты»','Unlock New Horizons'),
      t('Это улучшение даёт доступ к ремонту моста.','This upgrade grants access to bridge repairs.'),development()]
    if (issue===null) return [t('Мост готов к ремонту','The bridge is ready for repair'),t('Все условия выполнены.','All requirements are met.'),repair()]
    if (closed!==undefined && cost!==null && state.coins>=cost)
      return [t('Расчистите участок','Clear a plot'),t(`Расчистка · ${format(cost)} монет`,`Clearing costs ${format(cost)} coins`),focusPlot(closed,t('Показать участок','Show plot'))]
    if (!state.planted.includes('solar_strawberry') && researchStatus(state,'solar_strawberry').progress.unlocked)
      return [t('Получите первый гибрид','Discover your first hybrid'),'',recipes()]
    if (researched<requirement.species && state.planted.includes('solar_strawberry'))
      return [t('Изучите новый вид','Study a new species'),status(researched,requirement.species),recipes()]
    if (closed!==undefined && cost!==null)
      return [t('Накопите на новую грядку','Save for another bed'),status(state.coins,cost)+t(' монет',' coins'),
        marketFruitSalePlan(state).length ? trade() : focusPlot(empty,t('К грядкам','Go to beds'))]
    if (greenHarmony<requirement.harmony && decorUnlocked(state))
      return [t(`Добавьте ${requirement.harmony-greenHarmony} к гармонии`,`Gain ${requirement.harmony-greenHarmony} harmony`),harmonyTip(),decor()]
    return [t('Накопите на ремонт моста','Save for bridge repair'),status(state.coins,requirement.cost)+t(' монет',' coins'),repair()]
  }

  const goalCard=(title:string,description:string,action:string,kicker='')=>`<section class="island-goal">
    ${kicker?`<small>${kicker}</small>`:''}<h3>${title}</h3>${description?`<p>${description}</p>`:''}${action}</section>`
  const board=(interactive:boolean)=>`<div class="island-grid" style="--island-columns:${worlds[id].plotWidth}"
    ${interactive?`role="group" aria-label="${t('Схема грядок','Bed plan')}"`:'aria-hidden="true"'}>${indices.map((index,n)=>{
    const plot=state.plots[index]
    const art=plot.open ? (plot.plant?.lives ? portrait(plot.plant.species) : bedThumbnail(plot.level)) : uiIcon('lock')
    if (!interactive) return `<span data-plot-open="${plot.open}">${art}</span>`
    const adjacentOpen=adjacent(index).some(neighbor=>state.plots[neighbor]?.open)
    const label=`${t('Грядка','Bed')} ${n+1} · ${plot.open?t('Открыта','Open'):t('Закрыта','Closed')}`
    return button('island-select-plot',`<small>${n+1}</small>${art}`,`data-id="${index}" data-plot-open="${plot.open}" data-adjacent="${adjacentOpen}"
      aria-pressed="${index===selection}" aria-label="${label}"`)
  }).join('')}</div>`
  if (page==='overview') {
    const [title,description,action]=goal()
    return `<h2>${copy[id]}</h2><div class="island-columns island-overview">
      <section class="island-map" data-territory="${id}">
        <div class="island-view-art">${board(false)}</div>
        ${pageButton('plots',t('Участки и грядки','Plots and beds'))}</section>
      <div class="island-details">${goalCard(title,description,action,t('Ближайшая цель','Next goal'))}
        <div class="island-stats">
          ${pageButton('plots',`<strong>${open.length} / ${indices.length}</strong><span>${plotsLabel}</span>`)}
          ${pageButton('species',`<strong>${researched} / ${speciesIds.length}</strong><span>${speciesLabel}</span>`)}
          ${pageButton('harmony',`<strong>${localHarmony}</strong><span>${harmonyLabel}</span>`)}
        </div><div class="island-footer">
          ${id==='green'?pageButton('development',leafIcon()+t('Развитие острова','Island development')):''}
          ${id==='valley'?travel():pageButton('bridge',repaired?t('Мост восстановлен','Bridge restored'):t('Условия восстановления','Repair requirements'))}
          ${repaired&&id==='green'?button('journal',t('Открыть журнал','Open journal')):''}
        </div></div></div>`
  }
  if (page==='development') return developmentPanel(state,back)
  if (page==='plots') {
    const index=selection!==null && indices.includes(selection)?selection:closed??open[0]
    const plot=state.plots[index]
    const plotLabel=plot.open?t('Грядка','Bed'):t('Участок','Plot')
    const neighboring=adjacent(index).some(neighbor=>state.plots[neighbor]?.open)
    const description=plot.open ? (plot.plant ? plantName(lang,plot.plant.species) : t('Свободная грядка','Empty bed')) :
      !neighboring?t('Сначала откройте смежный участок.','Open an adjacent plot first.'):
      !state.sold?t('Расчистка доступна после первой продажи.','Clearing unlocks after your first sale.'):
      t(`Расчистка · ${format(cost??0)} монет`,`Clearing costs ${format(cost??0)} coins`)
    return `<h2>${t('Участки и грядки','Plots and beds')}</h2><div class="island-columns"><section class="island-box">
      <strong>${plotsLabel} · ${open.length} / ${indices.length}</strong>${board(true)}</section>
      ${goalCard(`${plotLabel} ${indices.indexOf(index)+1}`,description,focusPlot(index,t('Показать в саду','Show in garden'))+back)}</div>`
  }
  if (page==='species') return `<h2>${speciesLabel}</h2><div class="island-columns"><section class="island-box">
      <strong>${researched} / ${speciesIds.length}</strong><ul class="island-species">${speciesIds.filter(species=>state.planted.includes(species))
        .map(species=>`<li>${portrait(species)}${plantName(lang,species)}</li>`).join('')}</ul></section>
      ${goalCard(t('Коллекция','Collection'),t('Вид засчитывается после первой посадки.','A species counts after its first planting.'),
        button('collection',t('Открыть альманах','Open almanac'),'',true)+back)}</div>`
  if (page==='harmony') {
    const source=harmonySources(state,id)
    const bonus=Math.round((harmonyGrowth(state,id)-1)*100)
    const description=bonus>0?t(`Рост · +${bonus}%`,`Growth · +${bonus}%`):
      state.greenhouseLevel<2?t('Бонус роста доступен с теплицей II.','The growth bonus unlocks with Greenhouse II.'):
      t('Увеличьте гармонию этой территории, чтобы получить бонус.','Increase this territory’s harmony to earn a bonus.')
    return `<h2>${t('Гармония острова','Island harmony')}</h2><div class="island-columns"><section class="island-box">
      <strong>${harmonyLabel} · ${localHarmony}</strong><dl class="island-rows">${stat(t('Живые виды','Living species'),source.plants)}
      ${stat(t('Размещённый декор','Placed decorations'),source.decorations)}${stat(t('Сооружения','Structures'),source.buildings)}</dl></section>
      ${goalCard(t('Бонус роста','Growth bonus'),description,(decorUnlocked(state)?decor():recipes())+back)}</div>`
  }

  const [title,description,action]=repaired
    ? [t('Мост восстановлен','Bridge restored'),'',travel()]
    : issue===null ? [t('Мост готов к ремонту','The bridge is ready for repair'),t(`Стоимость · ${format(requirement.cost)} монет`,`Cost · ${format(requirement.cost)} coins`),
        button('restore-bridge',t('Восстановить мост','Restore bridge'),'',true)]
    : issue==='noCoins' ? [t('Не хватает монет','More coins needed'),t(`Осталось ${format(requirement.cost-state.coins)} монет.`,`${format(requirement.cost-state.coins)} more coins needed.`),trade()]
    : goal()
  const bridgeActions=action+(!repaired && !hasDevelopment(state,'horizons') && issue!=='bridgeDevelopment'?development():'')+(id==='green'?button('island-look-bridge',t('Осмотреть мост','Inspect bridge')):'')+
    (repaired?button('journal',t('Открыть журнал','Open journal')):'')+back
  return `<h2>${repaired && id==='green'?t('Зелёный остров освоен','Green Island complete'):bridgeLabel}</h2><div class="island-columns">
    <section class="island-box"><h3>${repaired?t('Итоги острова','Island progress'):t('Условия ремонта','Repair requirements')}</h3>
      <dl class="island-rows">${stat(speciesLabel,status(researched,requirement.species))}${stat(plotsLabel,status(greenOpen,requirement.plots))}
      ${stat(harmonyLabel,repaired?greenHarmony:status(greenHarmony,requirement.harmony))}
      ${repaired?'':stat(t('Новые горизонты','New Horizons'),hasDevelopment(state,'horizons')?'✓':t('Требуется','Required'))}
      ${repaired?'':stat(t('Монеты','Coins'),status(state.coins,requirement.cost))}</dl></section>
      ${goalCard(title,description,bridgeActions)}</div>`
}

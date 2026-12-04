import { breedingRecipes, speciesInfo } from '../../game/config'
import { researchStatus } from '../../game/queries'
import { crossSpecimens, experimentQuote, freeGreenhouseSlots, greenhouseTime } from '../../game/greenhouse'
import { rarities, type GameState, type Plant } from '../../game/model'
import { uiIcon } from '../art'
import { portrait, describe } from '../specimens'
import { plantName, words } from '../strings'
import { evolutionErrors, greenhousePanel } from './evolution'
import { recipeCard } from './recipes'
import { mysteryPortrait, rarityBadge, stageButton, tierBadge, traitChips } from './stage03'

export type GeneticsTab = 'selection' | 'recipes' | 'experiments'

export function geneticsPanel(s:GameState,tab:GeneticsTab,recipeId:string,parents:readonly (number|null)[]=[],samples:readonly (number|null)[]=[]) {
  const t=(ru:string,en:string)=>s.lang==='ru'?ru:en
  const name=(id:Plant['species'])=>plantName(s.lang,id)
  const routes=breedingRecipes.map(r=>researchStatus(s,r.result,r.id)).filter(r=>!r.recipe.alternate || r.observed || r.labelKnown)
  const status=routes.find(({recipe})=>recipe.id===recipeId)??routes[0]
  const r=status.recipe
  const title=(item:typeof status)=>item.labelKnown ? name(item.recipe.result) :
    t('Неизвестный вид','Unknown species')
  const book=(left:string,right:string,pair=false)=>`<div class="wg03-book" data-genetics-tab="${tab}" data-pair="${pair}">
    <section class="wg03-page" data-stage-scroll="left">${left}</section>
    <section class="wg03-page" data-stage-scroll="right">${right}</section></div>`

  if (tab==='recipes') {
    const active=s.crosses.filter(c=>!c.collected)
    return book(`<h2>${t('Рецепты гибридов','Hybrid recipes')}</h2>
      <p class="wg03-recipe-caption">${t('Открыто','Unlocked')} ${routes.filter(item=>item.labelKnown).length} / ${routes.length}</p>
      ${active.length ? stageButton('genetics-tab',active.some(c=>c.readyAt<=greenhouseTime(s)) ?
        t('Получить результат','Collect result') : t('Текущие опыты','Active experiments'),'data-tab="selection"') : ''}
      <div class="wg03-recipe-list">${routes.map(item=>stageButton('genetics-recipe',
      (item.labelKnown ? portrait(item.recipe.result) : uiIcon('lock'))+
      '<span>'+title(item)+(item.recipe.alternate ? '<small>'+t('Альтернативный рецепт','Alternate recipe')+'</small>' : '')+'</span>'+
      tierBadge(s.lang,item.progress.tier-1),`data-id="${item.recipe.id}" aria-pressed="${r.id===item.recipe.id}"`)).join('')}</div>`,
    `<h2>${title(status)}</h2>${recipeCard(s,r)}
      ${stageButton('genetics-cross',t('Скрестить','Cross'),`data-id="${r.id}" class="wg03-primary"`,!status.available)}`)
  }

  const within=tab==='experiments'
  const selectedRecipe=within?undefined:r.id
  const required=within?[null,null]:status.parents
  const selected=required.map((_,slot)=>(within?parents:samples)[slot]??null)
  const specimens=crossSpecimens(s,selectedRecipe)
  const pair=selected.map(id=>specimens.find(p=>p.id===id))
  const offer=experimentQuote(s,selected,selectedRecipe)
  const [controls,results]=greenhousePanel(s,parents)
  const active=s.crosses.find(c=>!c.collected && (c.quote?.recipeId??undefined)===selectedRecipe)
  if (active && freeGreenhouseSlots(s)<=0 && !selected.some(id=>id!==null)) {
    const species=active.quote?.parentSpecies??active.parentProfiles.map(()=>active.species)
    return book(`<h2>${t('Родители опыта','Experiment parents')}</h2>
      <div class="wg03-parents" data-parents="${species.length}">${species.map((id,i)=>`<article class="wg03-parent">
      <span data-chosen>${portrait(id)}<strong>${name(id)}</strong></span>
      ${tierBadge(s.lang,speciesInfo[id].generation)} ${rarityBadge(s.lang,active.parentProfiles[i])}
      ${traitChips(s.lang,active.parentProfiles[i],true)}</article>`).join('<span class="wg03-cross" aria-hidden="true">×</span>')}</div>
      ${within ? `<details data-stage-details="lab-controls"><summary>${t('Теплица и клонирование','Greenhouse and cloning')}</summary>${controls}</details>` : ''}`,
    results,true)
  }
  const ready=!!offer.quote && !offer.issue
  const slot=(plant:Plant|undefined,index:number)=>`<article class="wg03-parent">
    <b class="parent-tag" data-slot="${String.fromCharCode(65+index)}">${t('Родитель','Parent')} ${String.fromCharCode(65+index)}</b>
    ${plant ? `<span data-chosen>${portrait(plant.species)}<strong>${name(plant.species)} #${plant.id}</strong></span>`+
      tierBadge(s.lang,speciesInfo[plant.species].generation)+rarityBadge(s.lang,plant)+traitChips(s.lang,plant,true) :
      `<span class="wg03-placeholder"><img src="/art/cozy-premium/stage03/golden/sprout.webp" alt=""></span><small>${required[index] && (status.observed || status.labelKnown) ? name(required[index]) : t('Растение не выбрано','No plant selected')}</small>`}
    ${stageButton('parent-picker',plant?t('Заменить','Replace'):t('Выбрать','Choose'),`data-slot="${index}"`)}</article>`
  const issue=offer.issue && (offer.issue!=='invalidParents' || pair.every(Boolean)) &&
    (evolutionErrors[s.lang][offer.issue] || (words[s.lang] as Record<string,string>)[offer.issue])
  const odds=offer.quote?.weights
  const total=odds?.reduce((sum,weight)=>sum+weight,0)??1
  const output=!within ? title(status) : pair[0] ? name(pair[0].species) : t('Вариация вида','Species variation')
  return book(`<h2>${within?t('Внутривидовое скрещивание','Within-species crossing'):t('Выберите родителей','Choose parents')}</h2>
    ${within ? `<p>${t('Выберите два живых экземпляра одного вида из хранилища.','Choose two living specimens of the same species from storage.')}</p>` : ''}
    <div class="wg03-parents" data-parents="${required.length}">${pair.map((p,i)=>
      (i===1?'<span class="wg03-cross" aria-hidden="true">×</span>':'')+slot(p,i)).join('')}</div>
    ${within?`<details data-stage-details="lab-controls"><summary>${t('Теплица и клонирование','Greenhouse and cloning')}</summary>${controls}</details>`:
    stageButton('genetics-tab',t('Рецепты','Recipes'),'data-tab="recipes"')}`,
    `<h2>${t('Возможный результат','Possible outcome')}</h2><div class="wg03-outcome-art">
      ${!within && status.labelKnown ? portrait(r.result) : within && pair[0] ? portrait(pair[0].species) : mysteryPortrait()}<strong>${output}</strong></div>
    ${offer.quote ? `<p>${t('Шанс успеха','Success chance')} · <b>${Math.round(offer.quote.chance*100)}%</b></p>
      <p>${offer.quote.cost} ◈ · ${offer.seconds} ${t('с','s')}</p>` : ''}
    ${odds ? `<div class="wg03-odds">${odds.map((w,i)=>w ? `<div>${rarityBadge(s.lang,{rarity:rarities[i],plus:[],minus:null})}<b>${(w/total*100).toLocaleString(s.lang,{maximumFractionDigits:2})}%</b></div>` : '').join('')}</div>` : ''}
    ${!within ? `<p>${t('До гарантии','Attempts to guarantee')} · ${status.chance===1?1:status.pity-status.failures}</p>` :
      offer.quote?.guarantee ? `<p>${t('До гарантии повышения редкости','Attempts to guaranteed rarity increase')} · ${offer.quote.guarantee-offer.quote.failures}</p>` : ''}
    ${issue?`<p>${issue}</p>`:''}
    <p>${t('Свободные слоты','Free slots')} · ${Math.max(0,freeGreenhouseSlots(s))}</p>
    <div class="wg03-cross-actions">${stageButton('cross-start',t('Скрестить','Cross'),
      `class="wg03-primary cross-cta" lang="${s.lang}"`,!ready)}</div>
    ${results}`,pair.every(Boolean))
}

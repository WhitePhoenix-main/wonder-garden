import { crossSpecimens, parentIssue } from '../../game/greenhouse'
import { plantMetrics } from './stage03'
import { speciesIds, speciesInfo } from '../../game/config'
import { inventoryFilterFields, inventoryFilterTotals, inventorySortField, type InventorySort } from '../inventory'
import { availableStock, protectedProfile } from '../../game/evolution'
import { visibleSpecies, genesCard, catalogRecipe, type CatalogFilters } from './almanac'
import { rarities, type GameState, type Species, type Profile, type Rarity } from '../../game/model'
import { describe, field, portrait } from '../specimens'
import { uiIcon } from '../art'
import { plantName, words } from '../strings'
import { quickSaleDialog, stallUpgrade } from './stage04-market'
import { collectionPreview, greenhouseUpgrade, nurseryAssignment, productionStatistics, type NurseryAssignmentDialog } from './stage04-nursery'
import { mysteryPortrait, stageButton as btn, tierFilters, tierBadge, rarityBadge } from './stage03'

export interface StockFilters {tier:number; rarity:Rarity|'all'; filter:string; sort:InventorySort; favorite:boolean; minimum:number; search:string}
export type BookDialog =
  | {kind:'parent';slot:number;tier:number;draft:number|null;ids:readonly (number|null)[];recipeId?:string}
  | {kind:'progress'}
  | NurseryAssignmentDialog
  | {kind:'market-quick'|'stall-upgrade'|'greenhouse-upgrade'|'nursery-collect'|'nursery-stats'}
  | {kind:'locked'|'traits';species:Species;rarity:CatalogFilters['rarity']}
  | {kind:'plant';species:Species;profile:Profile}
  | {kind:'catalog';filters:CatalogFilters}
  | {kind:'stock';filters:StockFilters;seeds:boolean}

export function bookDialog(s:GameState,d:BookDialog,notice='') {
  const ru=s.lang==='ru', w=words[s.lang], f=field[s.lang]
  const name=(id:Species)=>plantName(s.lang,id)
  let title='',body='',actions='',footerNote=''
  const cancel=btn('dialog-close',w.cancel)
  if(d.kind==='nursery-assign'||d.kind==='market-quick'||d.kind==='stall-upgrade'||d.kind==='greenhouse-upgrade'||d.kind==='nursery-collect'||d.kind==='nursery-stats') {
    const details=d.kind==='nursery-assign'?nurseryAssignment(s,d):d.kind==='market-quick'?quickSaleDialog(s):d.kind==='stall-upgrade'?stallUpgrade(s):
      d.kind==='greenhouse-upgrade'?greenhouseUpgrade(s):d.kind==='nursery-collect'?collectionPreview(s):productionStatistics(s)
    return `<div class="wg03 wg03-shade"><section class="wg03-dialog wg04-dialog" role="dialog" aria-modal="true" aria-labelledby="book-dialog-title" data-stage-scroll="dialog">
      ${btn('dialog-close','×',`class="dialog-x" aria-label="${w.close}"`)}<h2 id="book-dialog-title">${details.title}</h2>
      <div class="wg04-dialog-content">${details.body}</div>${notice?`<p role="status">${notice}</p>`:''}<footer>${details.actions?cancel:btn('dialog-close',w.close)}${details.actions}</footer></section></div>`
  }
  if(d.kind==='parent'){
    title=ru?'Выберите растение':'Choose a plant'
    const specimens=crossSpecimens(s,d.recipeId).filter(p=>!d.tier || speciesInfo[p.species].generation+1===d.tier)
    const issue=(id:number)=> {
      const plant=specimens.find(p=>p.id===id)
      return plant ? parentIssue(s,plant,d.ids,d.slot,d.recipeId) : 'invalidParents'
    }
    const reason=(key:string)=>key==='parentsBusy' ? (ru?'В эксперименте':'In an experiment') :
      key==='sameParent' ? (ru?'Уже выбран':'Already selected') :
      (ru?'Не подходит для этого места':'Ineligible for this slot')
    const draft=specimens.find(p=>p.id===d.draft)
    body=`<p>${ru?'Родитель':'Parent'} ${String.fromCharCode(65+d.slot)}</p><div class="dialog-tiers">${tierFilters(s.lang,'draft-tier',d.tier,ru?'Все':'All')}</div>
      <div class="wg03-picker-grid">${specimens.map(p=>{
        const why=issue(p.id)
        return btn('draft-parent',portrait(p.species)+`<strong>${name(p.species)} #${p.id}</strong>`+
          tierBadge(s.lang,speciesInfo[p.species].generation)+rarityBadge(s.lang,p)+`<small>${describe(s.lang,p)}</small>`+
          (why?`<small>${reason(why)}</small>`:''),`data-id="${p.id}" aria-pressed="${d.draft===p.id}"`,!!why)
      }).join('')}</div>
      ${draft?plantMetrics(s.lang,draft.species,draft,true):''}
      ${specimens.length?'':ru?'Нет подходящих растений':'No matching plants'}`
    actions=cancel+btn('parent-apply',ru?'Подтвердить':'Confirm','class="wg03-primary"',!draft||!!issue(draft.id))
  } else if(d.kind==='locked'){
    title=ru?'Вид ещё не открыт':'Species still locked'
    body=mysteryPortrait()+tierBadge(s.lang,speciesInfo[d.species].generation)
    const recipe=catalogRecipe(d.species)
    if(recipe)actions=btn('open-genetics-recipes',ru?'К рецепту':'View recipe',`class="wg03-primary" data-recipe="${recipe.id}"`)
  } else if(d.kind==='traits'){
    title=ru?'Гены и признаки':'Genes and traits'
    body=`<div class="wg03-gene-card"><div>${portrait(d.species)}<h3>${name(d.species)}</h3>${tierBadge(s.lang,speciesInfo[d.species].generation)}</div>
      <section>${genesCard(s,d.species,d.rarity)}</section></div>`
  } else if(d.kind==='plant'){
    title=ru?'Посадка семян':'Plant seeds'
    const count=availableStock(s,d.species,d.profile)
    body=`<div class="wg03-sowing"><div>${portrait(d.species)}<h3>${name(d.species)}</h3>${tierBadge(s.lang,speciesInfo[d.species].generation)} ${rarityBadge(s.lang,d.profile)}
      <p>${describe(s.lang,d.profile)}</p><p>${ru?'Доступно':'Available'} · ${count}</p></div><div><img src="/art/cozy-premium/ui/s05-mobile-empty-bed.png" alt=""><p>${ru?'1 семя на грядку':'1 seed per bed'}</p></div></div>`
    if(!count) body+=`<p>${protectedProfile(s,d.species,d.profile)?(ru?'Профиль защищён.':'This profile is protected.'):ru?'Семена израсходованы или входят в резерв.':'These seeds have been used or reserved.'}</p>`
    actions=cancel+btn('bed-picker',ru?'Выбрать грядку':'Choose a bed','class="wg03-primary"',count<1)
  } else if(d.kind==='progress'){
    title=ru?'Прогресс коллекции':'Collection progress'
    const progress=(ids:readonly Species[])=>{
      const opened=ids.filter(id=>visibleSpecies(s,id)).length
      return `<b>${opened} / ${ids.length}</b> · ${Math.round(100*opened/ids.length)}%<progress value="${opened}" max="${ids.length}"></progress>`
    }
    body=`<p>${ru?'Открыто видов':'Species unlocked'} ${progress(speciesIds)}</p><p>${ru?'Закрыто':'Locked'} · ${speciesIds.filter(id=>!visibleSpecies(s,id)).length}</p><div class="wg03-progress-grid">${[0,1,2,3].map(g=>`<div>${tierBadge(s.lang,g)}${progress(speciesIds.filter(id=>speciesInfo[id].generation===g))}</div>`).join('')}</div>`
  } else if(d.kind==='catalog'||d.kind==='stock'){
    const filters=d.filters
    title=ru?'Фильтры':'Filters'
    const rarityLabels=ru ? ['Любая','Обычная','Необычная','Редкая','Эпическая','Легендарная'] : ['Any',...rarities.map(r=>f[r])]
    const tiers=`<section class="wg03-filter-tiers"><h3 class="dialog-label">${ru?'Тир':'Tier'}</h3>
      <div class="dialog-tiers">${tierFilters(s.lang,'draft-tier',filters.tier,ru?'Все':'All',true)}</div></section>`
    const rarity=`<section class="wg03-filter-rarities"><h3 class="dialog-label">${ru?'Редкость':'Rarity'}</h3>
      <div class="dialog-rarities">${(['all',...rarities] as const).map((value,i)=>btn('draft-option',
        `<img class="ui-icon" src="/art/cozy-premium/stage03/golden/crystal.webp" alt="">${rarityLabels[i]}`,
        `data-field="rarity" data-value="${value}" aria-pressed="${value===filters.rarity}"`)).join('')}</div></section>`
    if(d.kind==='catalog'){
      const opened=speciesIds.filter(id=>visibleSpecies(s,id)).length
      const statuses=`<section class="wg03-filter-status"><h3 class="dialog-label">${ru?'Статус открытия':'Discovery status'}</h3>
        <div class="dialog-status">${(['opened','locked'] as const).map((key,i)=>btn('draft-toggle',
          `<span class="wg03-filter-check" aria-hidden="true"></span>${[ru?'Открытые':'Unlocked',ru?'Неоткрытые':'Locked'][i]} (${i?speciesIds.length-opened:opened})`,
          `data-field="${key}" aria-pressed="${d.filters[key]}"`)).join('')}</div></section>`
      body=`<div class="wg03-filter-grid">${tiers}${rarity}${statuses}</div>`
    } else {
      const tab=d.seeds?'seeds':'harvest'
      const {lots,quantity}=inventoryFilterTotals(s,tab,{...d.filters,favoriteOnly:d.filters.favorite})
      const sort=inventorySortField(s,tab,d.filters.sort)
      const favorite=d.seeds?btn('draft-favorite',ru?'Избранное':'Favorites',`aria-pressed="${d.filters.favorite}"`):''
      const filtered=d.filters.filter!=='all'||d.seeds&&d.filters.favorite
      const extra=`<details class="wg03-filter-extra" data-stage-details="stock-advanced" ${filtered?'open':''}>
        <summary data-focus="stock-advanced">${ru?'Доп. фильтры':'More filters'}${filtered?' •':''}</summary>
        ${inventoryFilterFields(s,tab,d.filters.filter,d.filters.minimum)}${favorite}</details>`
      body=`<div class="wg03-filter-grid">${tiers}${rarity}${sort}${extra}</div>`
      footerNote=`<p class="wg03-filter-count" role="status">${uiIcon(d.seeds?'seeds':'basket')}
        ${ru?`Партий ${lots} · ${d.seeds?'Семян':'Плодов'} ${quantity}`:`Lots ${lots} · ${d.seeds?'Seeds':'Fruit'} ${quantity}`}</p>`
    }
    actions=btn('draft-reset',ru?'Сбросить':'Reset')+btn('filter-apply',ru?'Применить':'Apply','class="wg03-primary"')
  }
  return `<div class="wg03 wg03-shade"><section class="wg03-dialog" data-dialog="${d.kind}" role="dialog" aria-modal="true" aria-labelledby="book-dialog-title" data-stage-scroll="dialog">
    ${btn('dialog-close','×',`class="dialog-x" aria-label="${w.close}"`)}<h2 id="book-dialog-title">${title}</h2>${body}
    <footer>${d.kind==='stock'||d.kind==='catalog'?`${footerNote}<div class="wg03-dialog-actions">${actions}</div>`:actions}</footer></section></div>`
}

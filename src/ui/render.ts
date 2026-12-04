import { statisticsPanel } from './panels/statistics'
import { leafIcon } from './panels/development'
import { islandPanel, type IslandPage } from './panels/island'
import { stage04Market, type MarketView } from './panels/stage04-market'
import { availableStock, defaultPolicy, isBusy } from '../game/evolution'
import { inventoryPanel, inventoryWords, type InventoryTab, type InventorySort } from './inventory'
import { describe, field, plantDescriptions, portrait, specializations } from './specimens'
import { canonical, common, sameProfile } from '../game/genetics'
import { allSeedPacks } from '../game/stock-policy'
import { auraBonus, chance, donorCandidates, gardenBatchTargets, growthMultiplier, pollinationFor, researchDirections, researchStatus } from '../game/queries'
import { readyFruitSaleValue } from '../game/trade'
import { plantStats } from '../game/genetics'
import { gardenFruitCount } from '../game/harvest'
import type { BedLevel, BreedingOutcome, Profile, Species } from '../game/model'
import type { WorldView } from '../runtime/presentation'
import { adjacent, bedLevels, isHybrid, plotIndices, recipes, speciesIds, speciesInfo } from '../game/config'
import { isRecipeActive, basketCapacity, basketCount, canRecoverGarden, canReplace, expansionCost, isRecipeRevealed, seedUnlocked } from '../game/queries'
import { stage04Nursery } from './panels/stage04-nursery'
import { decorUnlocked } from '../game/decor'
import { alpha } from './alpha'
import { plantingIssue, removalIssue, secondsLeft } from '../game/queries'
import { gardenHint, recoveryHint, tutorialStep } from './onboarding'
import { recipeCard, resonanceNames } from './panels/recipes'
import { decorPanel, gardenWords, journalPanel, type DecorChoice } from './panels/garden'
import { automationPanel, automationWords, modeLabels, productionLabels } from './panels/automation'
import { productionStatus } from '../game/automation'
import { plantName, words } from './strings'
import { loadingMarkup, menuMarkup, resetMarkup, settingsMarkup, type SettingsTab } from './menu'
import { bedThumbnail, controlLabel, uiIcon } from './art'
import { gardenCopy } from '../runtime/garden-copy'
import { geneticsPanel, type GeneticsTab } from './panels/genetics'
import { almanacPanel, type CatalogFilters, type AlmanacTab } from './panels/almanac'
import { isStageScreen, stageShell } from './panels/stage03'
import { breedingResult } from './panels/breeding-result'

export type Overlay = 'statistics' | 'nursery' | 'genetics' | 'collection' | 'helper' | 'journal' | 'decor' | 'inventory' | 'evolution' | 'market' | 'bridge'
export type BedTab = 'plant' | 'bed'

export interface RepeatChoice { plot:number; species:Species; profile?:Profile }
import { stockPlantingIssue } from '../game/queries'
import { bookDialog, type BookDialog } from './panels/book-dialog'
interface PanelState {
  dialog?:BookDialog|null
  catalog?:CatalogFilters
  samples?:readonly (Species|null)[]
  stockTier?:number
  stockRarity?:string
  bedTab: BedTab
  inspecting: boolean
  islandPage:IslandPage
  islandPlot:number|null
  repeat:RepeatChoice|null
  statsWindow:60|300
  statsByVolume:boolean
  crossParents:number[]
  marketView:MarketView
  nurserySlot:number|null
  inventorySelected:string[]
  favoriteOnly:boolean
  inventorySearch:string
  inventoryPage:number
  inventoryFilter:string
  inventoryTab:InventoryTab
  inventorySort:InventorySort
  inventoryAmounts:Record<string,number>
  inventoryMinimum:number
  inventoryDetail:string|null
  stock?:Profile
  repeatPlanting:boolean
  cornerPlanted:boolean
  outcomes:BreedingOutcome[]
  branch:'experiment'|'corner'|null
  confirmId:number|null
  overlay: Overlay | null
  settings?: SettingsTab | null
  resetOpen?: boolean
  warning: string | null
  notice: string
  chosen: Species | null
  returnId: number | null
  almanacTier: number
  almanacTab: AlmanacTab
  geneticsTab: GeneticsTab
  geneticsRecipe: string
  entry: Species | null
  chapter: number | null
  slot: string | null
  decorChoice: DecorChoice | null
}

const button = (action:string, label:string, extra='', disabled=false) => `<button type="button" data-action="${action}" ${extra} ${disabled ? 'disabled' : ''}>${label}</button>`

export function uiMarkup(view:WorldView, state:PanelState): string {
  if (view.loading) return loadingMarkup(view.state.lang,view.loading.progress,view.loading.error)
  const screen = view.menu ? menuMarkup(view,state.warning) : gardenMarkup(view,state)
  if (!state.settings && !state.resetOpen) {
    const outcome = view.menu ? '' : breedingResult(view.state,state.outcomes,view.state.pendingHybrid ?? undefined)
    return outcome ? `<div inert>${screen}</div>${outcome}` : state.dialog && !view.menu ? `<div inert>${screen}</div>${bookDialog(view.state,state.dialog,state.notice)}` : screen
  }
  return `<div inert>${screen}</div>` +
    (state.settings ? settingsMarkup(view,state.settings,state.warning,state.resetOpen) : '') +
    (state.resetOpen ? resetMarkup(view.state.lang,state.warning==='otherTab') : '')
}

function gardenMarkup(view: WorldView, {
  inventoryFilter, inventoryTab, inventorySort, inventoryAmounts, inventoryMinimum, inventoryDetail, bedTab, inspecting, islandPage, islandPlot, catalog, samples, stockTier, stockRarity,
  statsWindow, statsByVolume, repeat, stock, repeatPlanting, cornerPlanted, branch, confirmId, overlay, settings, warning, notice, chosen, returnId, almanacTier, almanacTab, geneticsTab, geneticsRecipe, entry, chapter, slot, decorChoice, crossParents, inventorySelected, favoriteOnly, inventorySearch, inventoryPage, marketView, nurserySlot
}:PanelState):string {
  const settingsOpen = !!settings
  const helperOpen = overlay === 'helper'
  const journalOpen = overlay === 'journal'
  const decorOpen = overlay === 'decor'
  const name = (id:Species) => plantName(view.state.lang,id)
  const s = view.state, w = words[s.lang], selected = view.selected, plot = selected === null ? null : s.plots[selected]
  const f=field[s.lang]
  const full = s.plots.every(p => p.open && p.plant)
  const goal = gardenHint(s)
  let panel = ''
  const garden = gardenWords[s.lang]
  const a=alpha[s.lang]
  const inventory=inventoryWords[s.lang]
  const copy = gardenCopy[s.lang]
  const grades = ['', 'I', 'II', 'III', 'IV', 'V']
  const bedPreview=(level:BedLevel,withGrade=true) =>
    bedThumbnail(level,withGrade?grades[level]:'')
  const plantCard = !overlay && view.mode === 'garden' && !view.shovel && !!plot?.plant
  const bedTabs = plantCard ? `<div class="bed-tabs" role="group" aria-label="${w.plot} ${selected!+1}">${(['plant','bed'] as const).map(tab =>
    button('bed-tab',(tab==='plant' ? uiIcon('menu_sprout',true) : '')+controlLabel(tab==='plant'?copy.plantTab:copy.bedTab),
      `data-tab="${tab}" aria-pressed="${bedTab===tab}"`)).join('')}</div>` : ''
  const bedSettings = (level:BedLevel, occupied:boolean) => {
    const next = (level+1) as BedLevel
    const current = bedLevels[level]
    const status = occupied && plot?.plant
      ? `<p class="bed-occupied">${copy.plantedBed} ${name(plot.plant.species).toLocaleLowerCase(s.lang)}</p>` : ''
    const heading = `<div class="plant-brief bed-brief">${bedPreview(level)}<div><h2>${copy.bedTab} <span class="bed-grade">${grades[level]}</span></h2>${status}</div></div>`
    if (level===5) return heading+`<p>${copy.max}</p>`
    const target = bedLevels[next]
    const cost = target.upgradeCost
    const format = new Intl.NumberFormat(s.lang,{minimumFractionDigits:2,maximumFractionDigits:3})
    return `${heading}<div class="bed-upgrade-preview"><div>${bedPreview(next)}<h3>${copy.upgradeTo} ${grades[next]}</h3></div>
      <dl class="s05-facts">
        ${current.growthMultiplier!==target.growthMultiplier ? `<dt>${copy.growthRate}</dt><dd>×${format.format(current.growthMultiplier)} → ×${format.format(target.growthMultiplier)}</dd>` : ''}
        ${current.priceMultiplier!==target.priceMultiplier ? `<dt>${w.price}</dt><dd>×${format.format(current.priceMultiplier)} → ×${format.format(target.priceMultiplier)}</dd>` : ''}
      </dl></div>
      ${button('upgrade',uiIcon('coin')+controlLabel(s.lang==='ru' ? `${w.upgrade} за ${cost}` : `${w.upgrade} for ${cost}`),`class="primary" data-plot="${selected}" data-level="${level}" data-plant="${plot?.plant?.id ?? ''}"`,!s.sold || s.coins<cost)}
      ${!s.sold || s.coins<cost ? `<p>${!s.sold ? copy.firstSale : w.funds}</p>` : ''}`
  }
  const bedAutomation = (className = '') => {
    if (selected===null || !plot?.open || !s.helperLevel) return ''
    let html = ''
    html+=`<details${className ? ` class="${className}"` : ''} data-plot-details="automation-${selected}"><summary>${s.lang==='ru'?'Производство и автоматизация':'Production and automation'}</summary>`
    const policy=plot.policy ?? defaultPolicy
    const labels=modeLabels[s.lang]
    html+=`<p class="hint">${productionLabels[s.lang][productionStatus(s,selected)]}</p>`
    html+='<p>'+(s.lang==='ru'?'Назначение':'Bed mode')+'</p><div class="book-filters">'+
      (['manual','commercial','seed','breeding','support'] as const).map((mode,i)=>button('plot-mode',labels[i],`data-mode="${mode}" aria-pressed="${policy.mode===mode}"`)).join('')+'</div>'
    html+=`<p class="hint">${s.lang==='ru'?'▤ — плоды · ● — семена · ⇄ — селекция · + — поддержка':'▤ fruit · ● seeds · ⇄ breeding · + support'}</p>`
    html+=button('plot-harvest',(s.lang==='ru'?'Автосбор':'Auto harvest')+' · '+(policy.harvest?'✓':'—'))
    if(plot.plant) html+=button('plot-replant',(s.lang==='ru'?'Пересадка этого профиля':'Replant this profile')+' · '+(policy.replant?'✓':'—'))
    const profiles=allSeedPacks(s).map(pack=>({species:pack.species,profile:canonical(pack)}))
    const current=policy.replant
    if (current && !profiles.some(pack=>pack.species===current.species && sameProfile(pack.profile,current.profile))) profiles.push(current)
    html+=`<div class="inventory-tools">
      <label>${s.lang==='ru'?'Приоритет грядки':'Bed priority'}<select data-plot-priority>
      ${[0,1,2,3].map(rank=>`<option value="${rank}" ${rank===policy.priority?'selected':''}>${rank}</option>`).join('')}
      </select></label>
      ${policy.mode==='seed' || policy.mode==='breeding' ? `<label>${s.lang==='ru'?'Цель производства семян':'Seed production target'}
      <input type="number" min="0" value="${policy.target}" data-plot-target inputmode="numeric"></label>` : ''}
      <label>${s.lang==='ru'?'Точный профиль пересадки':'Exact replanting profile'}
      <select data-replant-profile><option value="">${s.lang==='ru'?'Без пересадки':'No replanting'}</option>
      ${profiles.map(pack=>`<option value='${JSON.stringify(pack)}' ${current?.species===pack.species &&
        sameProfile(current.profile,pack.profile)?'selected':''}>${name(pack.species)} · ${describe(s.lang,pack.profile)}</option>`).join('')}
      </select></label></div>`
    if (current) {
      const amount=availableStock(s,current.species,current.profile)
      const status=!s.automation.enabled || !s.automation.replant
        ? (s.lang==='ru'?'Автопересадка выключена':'Automatic replanting is off')
        : amount===0 ? (s.lang==='ru'?'Нет доступных семян этого профиля':'No available seeds of this profile')
        : (s.lang==='ru'?'Семян для пересадки':'Seeds available to replant')+` · ${amount}`
      html+=`<p class="hint">${status}</p>`
    }
    html+='</details>'
    return html
  }
  if (overlay==='statistics') panel=statisticsPanel(s,statsWindow,statsByVolume)
  else if (overlay==='evolution') {
    panel=stage04Nursery(s,nurserySlot)
  } else if (overlay==='bridge') {
    panel=islandPanel(s,islandPage,islandPlot)
  } else if (overlay==='market') {
    panel=stage04Market(s,marketView)
  } else if (overlay==='genetics') {
    panel=geneticsPanel(s,geneticsTab,geneticsRecipe,crossParents,samples)
  } else if (overlay==='inventory') {
    panel=inventoryPanel(s,{tier:stockTier,rarity:stockRarity,tab:inventoryTab,sort:inventorySort,amounts:inventoryAmounts,
      filter:inventoryFilter,minimum:inventoryMinimum,detail:inventoryDetail,selected:inventorySelected,
      favoriteOnly,search:inventorySearch,page:inventoryPage})
  } else if (overlay==='nursery') {
    panel='<h2>'+w.nursery+'</h2><p>'+f.help+'</p>'
    if(s.greenhouseLevel>=2) panel+=button('open-genetics-experiments',
      uiIcon('genetics')+(s.lang==='ru'?'Генетические опыты':'Genetic experiments'))
    for (const p of s.nursery) {
      const attrs='data-id="'+p.id+'"'
      panel+=button('nursery-return',name(p.species)+' #'+p.id+' · '+describe(s.lang,p)+' · '+f.lives+' '+p.lives+'/'+p.maxLives+
        ' · '+(isBusy(s,p.id) ? (s.lang==='ru'?'В эксперименте':'In an experiment') : w.return),attrs,isBusy(s,p.id))
      panel+=button('nursery-protect',(s.lang==='ru'?'Защита экземпляра':'Protect plant')+
        ' · '+(s.protectedPlants.includes(p.id)?'✓':'—'),attrs)
    }
  } else if (journalOpen) panel = journalPanel(s,chapter)
  else if (decorOpen) panel = decorPanel(s,slot,decorChoice)
  else if (helperOpen) panel = automationPanel(s)
  else if (overlay==='collection') {
    panel=almanacPanel(s,almanacTier,entry,almanacTab,catalog)
  } else if (view.bedPicker) {
    const {species,profile}=view.bedPicker
    const hasBed=plotIndices(s.activeIsland).some(i=>!stockPlantingIssue(s,i,species,profile))
    panel=`<h2>${s.lang==='ru'?'Выберите свободную грядку':'Choose a free bed'}</h2><div class="picker-seed"><span>${portrait(species)}</span>
      <div><strong>${name(species)}</strong><p>${describe(s.lang,profile)} · ${s.lang==='ru'?'1 семя':'1 seed'}</p></div></div>
      ${hasBed?'':`<p>${s.lang==='ru'?'Нет доступных грядок для этих семян.':'No beds available for these seeds.'}</p>`}${button('garden-home',w.cancel)}`
  } else if (view.mode === 'plant' && repeatPlanting && chosen && stock) {
    const ru=s.lang==='ru'
    panel=`<h2>${ru?'Последовательная посадка':'Repeat planting'}</h2>
      <p>${name(chosen)} · ${describe(s.lang,stock)} · ${ru?'Доступно':'Available'} ${availableStock(s,chosen,stock)}</p>`+
      button('repeat-plant-done',ru?'Завершить посадку':'Finish planting')
  } else if (view.mode === 'plant') {
    panel += `<h2>${w.plant}</h2><p>${returnId!==null ? w.chooseReturn :
      plot?.open && !plot.plant ? (s.lang==='ru'?'Выберите семя для этой грядки.':'Choose a seed for this bed.') : w.selectPlot}</p>`
    if (full && !isRecipeRevealed(s)) panel += `<p class="hint">${w.full}</p>`
    if (chosen) panel += button('cancel-seed',name(chosen)+' · '+(stock?f.stock+' · '+describe(s.lang,stock):isHybrid(chosen)?f.stock:f.buy)+' · '+w.cancel)
    if (plot && !plot.open) panel += '<p>'+a.closed+'</p>'
    if (plot?.plant && s.sold) panel += '<p>'+ (canReplace(s) ? w.replaceHint : a.occupied)+'</p>'+button('shovel',uiIcon('shovel')+a.shovel)
    if (returnId !== null) panel += button('cancel-return',w.cancel)
    if (canRecoverGarden(s)) {
      panel += `<p class="hint">${garden.recovery}</p>`
      if (plot?.open && !plot.plant) panel += button('emergencyRadish',garden.recovery,'class="primary"')
    }
    const owned:string[]=[]
    const shop:string[]=[]
    for (const id of speciesIds) {
      if (isHybrid(id) && !seedUnlocked(s,id)) continue
      const data = speciesInfo[id]
      const packs=[{...common,count:s.seeds[id]},...s.variants.filter(v=>v.species===id)]
      for(const pack of packs.filter(v=>v.count>0)) {
        const stats=plantStats(id,pack)
        owned.push(button('seed',`${uiIcon('seeds')}<span><strong>${name(id)} · T${data.generation+1} · ${describe(s.lang,pack)} ×${pack.count}</strong>
          <small>${stats.growthSec.toFixed(1)} ${w.sec} · ${stats.fruits.join('–')} · ${data.lifecycle==='single'?inventory.single:inventory.multi}</small></span>`,
          `class="seed" data-seed="${id}" aria-pressed="${chosen===id && !!stock && sameProfile(pack,stock)}" data-profile='${JSON.stringify({rarity:pack.rarity,plus:pack.plus,minus:pack.minus})}'`))
      }
      if(isHybrid(id))continue
      const locked = !seedUnlocked(s,id)
      const price = f.buy+' · '+data.seedPrice+' ◈'
      const lowFunds = data.seedPrice !== null && s.coins < data.seedPrice

      shop.push(button('seed',`${uiIcon(locked ? 'lock' : 'seeds')}<span><strong>${name(id)} · T1 · ${f.common}</strong><small>${locked ? (id === 'moonflower' ? w.needBlue : id === 'clover' ? w.needRecipe : w.seedHint) : lowFunds ? price + ' · −' + (data.seedPrice!-s.coins)+' ◈' : price+' · '+data.cycleSec+' '+w.sec+' · '+data.fruits.join('–')+' · '+(data.lifecycle==='single'?inventory.single:inventory.multi)}</small></span>`,`data-seed="${id}" class="seed ${chosen === id && !stock ? 'chosen' : ''}"`,locked || lowFunds))
    }
    if (!s.tutorialSkipped && !s.firstHarvest && !s.plots.some(p=>p.plant) && s.seeds.radish>0) panel += `<p class="hint">${s.lang==='ru'?'Выберите семя редиса из запаса, чтобы посадить его.':'Choose a radish seed from your stock to plant it.'}</p>`
    if (owned.length) panel += `<h3>${s.lang==='ru'?'Семена из запаса':'Seeds in stock'}</h3><div class="seed-list">${owned.join('')}</div>`
    panel += `<h3>${s.lang==='ru'?'Купить и посадить':'Buy and plant'}</h3><div class="seed-list">${shop.join('')}</div>`

    if (s.nursery.length) {
      panel += `<h3>${w.nursery}</h3><div class="nursery-list">`
      for (const p of s.nursery) panel += button('return',`${name(p.species)} · #${p.id} · ${describe(s.lang,p)} · ${p.lives}/${p.maxLives} — ${w.return}`,`data-id="${p.id}"`)
      panel += '</div>'
    }
    panel+=button('repeat-plant-toggle',s.lang==='ru' ? `Последовательная посадка · ${repeatPlanting?'вкл.':'выкл.'}` : `Repeat planting · ${repeatPlanting?'on':'off'}`,`aria-pressed="${repeatPlanting}"`)
  } else if (view.mode === 'breed') {
    panel += '<h2>' + w.breed + '</h2>'
    panel += button('collect',a.collect)
    panel += recipes.map(recipe => recipeCard(s,recipe,selected)).join('')
  } else if (view.mode === 'build') {
    panel += `<h2>${w.build}</h2>`
    if (decorUnlocked(s)) panel += button('decor',garden.decor)
    else panel += `<p>${garden.decorLocked}</p>`
    if (view.moveFrom !== null) panel += `<p>${w.destination}</p>` + button('cancel',w.cancel)
    else if (!plot) panel += `<p>${w.selectPlot}</p>`
    else if (!plot.open) {
      const cost = expansionCost(s,selected!)!
      const neighboring = adjacent(selected!).some(index => s.plots[index].open)
      panel += `<p>${w.closed}</p>` + button('clear',`${w.clear} · ${cost} ◈`,'class="primary"',!s.sold || !neighboring || s.coins < cost)
      if (!s.sold) panel += `<p>${copy.firstSale}</p>`
      else if (!neighboring) panel += `<p>${w.notAdjacent}</p>`
      else if (s.coins < cost) panel += `<p>${w.funds}</p>`
    }
    else {
      panel += bedSettings(plot.level,!!plot.plant)
      if (plot.plant) {
        panel += button('move',w.move)
        panel += button('plant-protect',(s.lang==='ru'?'Защита экземпляра':'Protect plant')+' · '+
          (s.protectedPlants.includes(plot.plant.id)?'✓':'—'),`data-id="${plot.plant.id}"`)
      }
      if (plot.plant && isRecipeRevealed(s)) panel += button('store',w.store,'data-id="'+plot.plant.id+'"')
      panel+=bedAutomation('bed-settings-automation')
    }
  } else if (plantCard && bedTab==='bed' && plot) {
    panel = bedTabs+bedSettings(plot.level,true)
  } else if (view.shovel && !plot?.plant) panel='<h2>'+a.shovel+'</h2><p>'+a.select+'</p>'
  else if (plot) {
    panel += bedTabs
    if (plot.plant) {
      const p = plot.plant
      const stats = plantStats(p.species,p)
      const species = speciesInfo[p.species]
      const ready = p.readySince!==null && p.lives>0
      const status = !p.lives ? copy.withered : ready ? copy.ripe : `${w.growing} · ${secondsLeft(s,selected!)} ${w.sec}`
      const fruit = ready ? gardenFruitCount(s,p,stats) : stats.fruits[1]
      const quantity = ready || stats.fruits[0] === fruit ? fruit : stats.fruits.join('–')
      const plural = new Intl.PluralRules(s.lang).select(fruit)
      const yieldLabel = `${quantity} ${copy.fruitUnits[plural === 'one' ? 0 : plural === 'few' ? 1 : 2]}`
      const illustration = portrait(p.species)
      panel += `<div class="plant-brief">${illustration}<div><h2>${name(p.species)}</h2><span class="plant-profile">${describe(s.lang,p)}</span>
        <strong class="plant-status${ready?' is-ripe':''}">${status}</strong></div></div>
        <dl class="s05-facts"><dt>${copy.yield}</dt><dd>${p.lives ? yieldLabel : '—'}</dd>
        <dt>${copy.harvest}</dt><dd>${p.lives} ${s.lang==='ru'?'из':'of'} ${p.maxLives}</dd>
        ${species.regrowSec && p.lives>(ready ? 1 : 0) ? `<dt>${inventory.regrow}</dt><dd>${(species.regrowSec/growthMultiplier(s,selected!)).toFixed(1)} ${w.sec}</dd>` : ''}</dl>`
      if (p.lives && !ready) panel+=`<div class="progress" role="progressbar" aria-label="${w.growth}" aria-valuenow="${Math.round(p.progress*100)}"><span style="width:${Math.round(p.progress*100)}%"></span></div>`
      if (!p.lives) panel+=button('cleanup',uiIcon('shovel')+controlLabel(copy.cleanup),`data-id="${p.id}" class="primary"`)
      else if (ready && !view.shovel) {
        const lacksSpace = basketCount(s)+fruit>basketCapacity(s)
        const label = p.lives===1 ? (s.lang==='ru'?'Последний сбор':'Final harvest') : w.harvest
        panel+=button('harvest',uiIcon('harvest-basket')+controlLabel(label),`data-id="${p.id}" data-cycle="${p.lives}" class="primary"`,lacksSpace)
        if (lacksSpace) panel+=`<p role="status">${w.basketFull}</p>`
      }
    } else if (plot.open) {
      const levelLabel = `${copy.bedGrade} ${grades[plot.level]}`
      const settingsLabel = s.lang==='ru' ? 'Настройки грядки' : 'Bed settings'
      panel+=`<div class="empty-bed-card"><div class="plant-brief bed-brief">${bedPreview(plot.level,false)}<div><h2>${copy.emptyBed}</h2>
        ${button('bed-settings',levelLabel,`class="bed-level-link" aria-label="${settingsLabel} · ${levelLabel}"`)}</div></div>
        ${button('plant-selected',controlLabel(copy.plantBed),'class="primary"')}</div>`
    } else {
      panel+=`<h2>${w.closed}</h2>`
    }
    if (plantCard) panel+=`<details class="plant-extra" data-plot-details="plant-${selected}"><summary>${copy.extras}</summary>`
    panel+=bedAutomation(plot.plant ? '' : 'empty-bed-automation')
    if (plot.plant) {
      const directions=researchDirections(s,selected!)
      if (directions.length>1) {
        panel+=`<h3>${s.lang==='ru'?'Направление исследования':'Research direction'}</h3>`
        if (plot.plant.pollination) panel+=`<p>${s.lang==='ru'?'Направление зафиксировано до сбора.':'Direction fixed until harvest.'}</p>`
        directions.forEach(direction=>{
          const known=(s.research.recipes[direction.id]?.successes ?? 0)>0
          const info=researchStatus(s,direction.result,direction.id)
          const label=(known ? name(direction.result) : resonanceNames[direction.result][s.lang==='ru'?0:1])+
            ` · T${info.progress.tier} · ${Math.round(info.chance*100)}% · ${info.failures}/${info.pity}`
          panel+=button('research-direction',label+(plot.plant!.researchDirection===direction.id?' ✓':''),`data-recipe-id="${direction.id}"`,!!plot.plant!.pollination)
          panel+=`<small>${name(direction.primary)} ← ${direction.neighbors.map(name).join(' + ')} · ${s.lang==='ru'?'До гарантии':'Until guarantee'} ${Math.max(1,info.pity-info.failures)}</small>`
        })
      }
      const currentRecipe=plot.plant.pollination?.recipeId ?? plot.plant.researchDirection
      const donorRecipes=currentRecipe ? directions.filter(direction=>direction.id===currentRecipe) : directions
      const donorGroups=donorRecipes.flatMap(recipe=>donorCandidates(s,selected!,recipe.id).map(group=>({...group,recipeId:recipe.id})))
        .filter((group,index,groups)=>groups.findIndex(other=>other.species===group.species)===index)
      if (donorGroups.some(group=>group.candidates.length>1)) {
          panel+=`<details class="donor-options" data-plot-details="donors-${selected}"><summary>${s.lang==='ru'?'Выбор доноров':'Choose donors'}</summary><p>${plot.plant.pollination
            ? (s.lang==='ru'?'Выбор действует при следующем опылении.':'Selection applies to the next pollination.')
            : (s.lang==='ru'?'Выберите родителей до начала опыления.':'Choose parents before pollination begins.')}</p>`
          for (const group of donorGroups) {
            panel+=`<p>${name(group.species)}</p>`
            panel+=button('research-donor',s.lang==='ru'?'Автоматический выбор':'Automatic selection',`data-recipe-id="${group.recipeId}" data-donor="${group.species}" data-id="" aria-pressed="${!plot.plant.researchDonors?.[group.species]}"`)
            for (const candidate of group.candidates) {
              const chosen=plot.plant.researchDonors?.[group.species]===candidate.plant.id
              panel+=button('research-donor',`${name(group.species)} · #${candidate.plant.id} · ${describe(s.lang,candidate.plant)} · ${candidate.plant.lives}/${candidate.plant.maxLives} · ${w.plot} ${candidate.plot+1}`,`data-recipe-id="${group.recipeId}" data-donor="${group.species}" data-id="${candidate.plant.id}" aria-pressed="${chosen}"`)
            }
          }
          panel+='</details>'
      }
      const stats=plantStats(plot.plant.species,plot.plant)
      const standard=plantStats(plot.plant.species,common)
      panel+=`<p>${f.fruits} ${stats.fruits.join('–')} · ${w.seeds} ${stats.ownSeeds.join('–')} · ${inventory.regrow} ${stats.regrowSec.toFixed(1)} ${w.sec}</p>`
      panel+=`<details data-plot-details="comparison-${selected}"><summary>${s.lang==='ru'?'Сравнение с обычным':'Compare with common'}</summary>
        <p>${s.lang==='ru'?'Запас сборов':'Harvest capacity'} ${stats.maxLives} / ${standard.maxLives} ·
        ${w.growth} ${stats.growthSec.toFixed(1)} / ${standard.growthSec.toFixed(1)} ${w.sec} ·
        ${f.fruits} ${stats.fruits.join('–')} / ${standard.fruits.join('–')} ·
        ${w.seeds} ${stats.ownSeeds.join('–')} / ${standard.ownSeeds.join('–')}</p></details>`
      const lines=specializations(s.lang,plot.plant.species,plot.plant)
      if (lines.length) panel+=`<p>${s.lang==='ru'?'Подходит для':'Useful for'} · ${lines.join(' · ')}</p>`
      const activeAuras=(['growth','price','propagation'] as const).map(kind=>({kind,bonus:auraBonus(s,selected!,kind)})).filter(a=>a.bonus>0)
      if(activeAuras.length) panel+=`<p>${w.aura} · ${activeAuras.map(a=>w[a.kind]+' +'+Math.round(a.bonus*100)+'%').join(' · ')}</p>`
      panel += '<p>'+(speciesInfo[plot.plant.species].lifecycle==='single' ? inventory.single : inventory.multi)
        +' · '+(pollinationFor(s,selected!) ? inventory.pollinated : inventory.plain)+'</p>'
      if (view.shovel) {
        const id=plot.plant.id
        if (confirmId===id) {
          panel += '<p>'+a.confirm(name(plot.plant.species),['','I','II','III','IV','V'][plot.level])+' '+(plot.plant.readySince!==null?a.lost:'')+'</p>'
          if (s.plots.filter(p=>p.plant).length===1) panel+='<p>'+recoveryHint(s)+'</p>'
          panel+=button('confirm-compost',uiIcon('compost')+a.compost,'data-id="'+id+'" class="wg-danger"')+button('cancel-compost',w.cancel)
        } else {
          if (!removalIssue(s,selected!,id,'store')) panel+=button('store',w.store,'data-id="'+id+'"')
          const issue=removalIssue(s,selected!,id,'compost')
          panel+=issue ? '<p>'+(issue==='protectedItem' ? (s.lang==='ru'?'Экземпляр защищён':'Plant is protected') : issue==='lastProfile' ? (s.lang==='ru'?'Последний источник генетической линии':'Last source of this genetic line') : a.lastHybrid)+'</p>' : button('compost',uiIcon('compost')+a.compost,'data-id="'+id+'"')
        }
       } else {
        const p=plot.plant
        if (p.lives) panel+=button('plant-protect',(s.lang==='ru'?'Защита экземпляра':'Protect plant')+' · '+(s.protectedPlants.includes(p.id)?'✓':'—'),`data-id="${p.id}"`)+
          button('move',w.move)+button('dig',s.lang==='ru'?'Выкопать':'Dig up')
      }
    }
    if (plantCard) panel+='</details>'
  }
  const warningText = warning ? (w as Record<string,string>)[warning] : ''
  const honey=recipes.find(r=>r.result==='honey_clover')!
  let branchHint=goal, branchButton=''
  if (branch==='experiment') {
    branchHint=s.planted.includes(honey.result) ? a.honeyBenefit : a.experimentHint
    if (!s.planted.includes(honey.result)) {
      branchHint+=' · '+(chance(s,honey.result)*100)+'%'
      const next=seedUnlocked(s,honey.result) ? honey.result : !s.plots.some(p=>p.plant?.species==='clover') ? 'clover' :
        !s.plots.some(p=>p.plant?.species==='sunflower') ? 'sunflower' : null
      if(next==='clover' && !s.seeds.clover)branchHint+=' · '+name(next)+' '+speciesInfo.clover.seedPrice+' ◈'+(s.coins<speciesInfo.clover.seedPrice!?' (−'+(speciesInfo.clover.seedPrice!-s.coins)+' ◈)':'')
      branchButton=next ? button('branch-seed',a.plant+' · '+name(next),'data-seed="'+next+'"',!s.seeds[next] && s.coins<(speciesInfo[next].seedPrice??0)) :
        s.plots.some((_,i)=>isRecipeActive(s,i,honey)) ? button('collect',a.collect) : button('mode',w.move,'data-mode="build"')
    }
  } else if (branch==='corner') {
    branchHint=a.cornerHint
    branchButton=cornerPlanted ? button('decor',garden.decor) : s.plots.some(p=>p.open&&!p.plant) ?
      button('mode',w.plant,'data-mode="plant"') : button('corner-shovel',a.shovel)
  }
  const guide = !s.tutorialSkipped && !s.planted.includes('solar_strawberry')
  const targetSeed=!s.firstHarvest && !s.plots.some(p=>p.plant) && s.seeds.radish>0 ? 'radish' : s.revealed.includes('solar_strawberry') ? 'solar_strawberry' :
    !s.plots.some(p=>p.plant?.species==='strawberry') ? 'strawberry' : !s.plots.some(p=>p.plant?.species==='sunflower') ? 'sunflower' : null
  const needed=targetSeed && !s.seeds[targetSeed] ? speciesInfo[targetSeed].seedPrice ?? 0 : 0
  const canExtract = s.basket.some(batch=>batch.profile && (!s.firstExtraction || batch.lots.some(lot=>lot.crossPending)))
  const hasSolarCross = !s.revealed.includes('solar_strawberry') && s.basket.some(batch=>
    batch.pollination?.result==='solar_strawberry' && batch.lots.some(lot=>lot.crossPending))
  const guideAction=hasSolarCross || canExtract && (!s.sold || !targetSeed || !s.firstExtraction) ? 'inventory' :
    !s.firstSeedPlanting && (s.variants.length || Object.values(s.seeds).some(Boolean)) ? 'inventory' :
    s.basket.length && (!s.sold || s.coins<needed) ? 'sell' :
    !s.sold || s.coins<needed || !targetSeed ? 'collect' : s.plots.every(p=>!p.open || p.plant) && !canReplace(s) ? 'shovel' : 'plant'
  const repeatButton=repeat && view.mode==='garden' && !overlay && !s.plots[repeat.plot].plant ?
    button('plant-again',(s.lang==='ru'?'Посадить снова':'Plant again')+' · '+name(repeat.species)+' · '+
      (repeat.profile ? describe(s.lang,repeat.profile)+' ×1' : f.common+' · '+speciesInfo[repeat.species].seedPrice+' ◈'),
      'data-plot="'+repeat.plot+'"',!!plantingIssue(s,repeat.plot,repeat.species,undefined,repeat.profile)) : ''
  const surface=overlay==='genetics'?geneticsTab:overlay==='bridge'?(islandPage==='overview'?'islands':'bridge'):
    overlay==='market' && marketView.tab==='orders'?'orders':
    overlay??(view.mode==='plant'?'plant':view.mode==='build'?'build':selected!==null?'plot':'garden')
  const tutorial=settingsOpen?null:tutorialStep(s,surface,selected)
  const plots = plotIndices(s.activeIsland).filter(i=>!!s.plots[i])
  const overlayLabels = {
    statistics:s.lang==='ru'?'Статистика сада':'Garden statistics', nursery:copy.nursery, genetics:copy.genetics, collection:w.collection,
    helper:automationWords[s.lang].name, journal:garden.journal, decor:copy.buildMode, inventory:inventory.title,
    evolution:copy.nursery, market:copy.market, bridge:copy.islands,
  }
  const contextLabel = overlay ? overlayLabels[overlay] : selected!==null
    ? `${w.plot} ${selected+1}${plantCard ? ' · '+copy[bedTab==='plant'?'plantTab':'bedTab'] : ''}`
    : view.shovel ? a.shovel : w.title
  const noticeStyle = notice===copy.restored ? 'sr-only' : 'notice'
  const navButton = (action:string,icon:string,label:string,current:boolean) =>
    button(action,uiIcon(icon,true)+controlLabel(label),`aria-current="${current ? 'page' : 'false'}"`)
  const quickLabel=s.lang==='ru'?'Быстрые действия':'Quick actions'
  const coins=s.coins.toLocaleString(s.lang)
  const basketLabel=`${basketCount(s)}/${basketCapacity(s)}`
  const counterSize=(value:string)=>value.length>12 ? 'small' : value.length>9 ? 'compact' : 'normal'
  const groupedCoins=coins.replace(/[\u00a0\u202f ,]/g,separator=>separator+'<wbr>')
  const centerTool = button('center',uiIcon('center',true),`aria-label="${w.center}" title="${w.center}"`)
  const tutorialLabels:Partial<Record<NonNullable<typeof tutorial>['target'],string>> = {
    market:s.lang==='ru'?'Открыть рынок':'Open market',
    inventory:s.lang==='ru'?'К инвентарю':'Open inventory',
    'research-batch':s.lang==='ru'?'Открыть партию':'Open batch',
    'open-genetics-recipes':s.lang==='ru'?'Открыть рецепт':'Open recipe',
    'open-genetics-experiments':s.lang==='ru'?'К опытам':'Open experiments',
    islands:s.lang==='ru'?'Открыть остров':'Open Island'
  }
  const actionLabel=tutorial && tutorialLabels[tutorial.target]
  const tutorialMarkup = tutorial ? `<section class="tutorial-card${panel?' tutorial-inline':''}" data-tutorial-id="${tutorial.id}"
      ${tutorial.plot===undefined?'':`data-tutorial-plot="${tutorial.plot}"`}
      ${tutorial.donor===undefined?'':`data-tutorial-donor="${tutorial.donor}"`}
      ${tutorial.selector? `data-tutorial-selector='${tutorial.selector}'`:''}>
      <img class="tutorial-leafy" src="${import.meta.env.BASE_URL}art/cozy-premium/world/garden-helper.webp" alt="">
      <div class="tutorial-copy"><strong>${s.lang==='ru'?'Листик':'Leafy'}</strong><p aria-live="polite">${tutorial.text}</p>
      <div class="tutorial-actions">${actionLabel ? button(tutorial.target,actionLabel,tutorial.batch===undefined?'':`data-id="${tutorial.batch}"`) : ''}
      ${tutorial.plot!==undefined ? button('tutorial-focus',s.lang==='ru'?'Показать':'Show',`data-id="${tutorial.plot}"`) : ''}
      ${button('tutorial-next',tutorial.action?(s.lang==='ru'?'Пропустить подсказку':'Skip tip'):(s.lang==='ru'?'Понятно':'Got it'),`data-id="${tutorial.id}"`)}
      ${!panel?button('skip',s.lang==='ru'?'Пропустить обучение':'Skip tutorial'):''}</div></div></section>` : ''
  const noticeMarkup=warningText ? `<div class="warning" role="status">${warningText}</div>` : ''
  if (isStageScreen(overlay)) return stageShell(s,overlay,panel,noticeMarkup+tutorialMarkup+
    (notice ? `<div class="wg03-notice" role="status">${notice}</div>` : ''),geneticsTab)
  return `<div class="garden-ui" data-guide="${guide ? guideAction : ''}" data-guide-seed="${guide && targetSeed ? targetSeed : ''}">
    <header class="topbar s05-hud">
      <div class="brand wg-panel"><span class="brand-mark">${uiIcon('menu_sprout',true)}</span><span>
        <strong><span class="s05-brand-full">${copy[s.activeIsland]}</span><span class="s05-brand-short" aria-hidden="true">${s.activeIsland==='green'
          ? (s.lang==='ru'?'Зелёный':'Green Isle') : (s.lang==='ru'?'Долина':'Valley')}</span></strong>
        <small><span class="s05-brand-beds">${copy.beds} </span>${plots.filter(i=>s.plots[i].open).length}/${plots.length}</small>
      </span></div>
      <div class="stats"><div class="stat wg-panel" aria-label="${w.coins}"><span class="stat-icon">${uiIcon('coin',true)}</span>
        <strong data-counter="coins" data-number-size="${counterSize(coins)}">${groupedCoins}</strong></div>
        <button type="button" class="stat basket wg-panel" data-action="inventory" aria-label="${inventory.title} ${basketCount(s)}/${basketCapacity(s)}" aria-expanded="false">
          <span class="stat-icon">${uiIcon('basket',true)}</span><strong data-counter="basket" data-number-size="${counterSize(basketLabel)}">${basketLabel}</strong></button>
        <button type="button" class="stat leaves wg-panel" data-action="open-development" aria-label="${s.lang==='ru'?'Листики':'Leaves'}: ${s.development.leaves}">
          <span class="stat-icon">${leafIcon()}</span><strong data-counter="leaves">${s.development.leaves.toLocaleString(s.lang)}</strong></button>
      </div>
      <div class="top-actions">${button('settings',uiIcon('settings',true),`aria-label="${w.settings}" title="${w.settings}" aria-expanded="${settingsOpen}"`)}</div>
    </header>
    ${s.activeIsland==='green' && !panel && !settingsOpen && decorUnlocked(s) && view.mode==='garden' ?
      button('decor',uiIcon('shovel',true)+controlLabel(s.lang==='ru'?'Кастомизация':'Customize'),'class="decor-sign"') : ''}
    <details class="goal-card quick-garden-actions"><summary data-focus="garden-quick" aria-label="${quickLabel}" title="${quickLabel}">${uiIcon('interface',true)}<span>${s.lang==='ru'?'Действия':'Actions'}</span></summary>
      <div class="quick-actions-content"><strong>${quickLabel}</strong>
      ${s.tutorialSkipped || s.sold ? `<div>${button('gather-ready',(s.lang==='ru'?'Собрать готовое':'Harvest ready')+' · '+gardenBatchTargets(s,s.activeIsland,'harvest').length,'',!gardenBatchTargets(s,s.activeIsland,'harvest').length)+button('clear-withered',(s.lang==='ru'?'Убрать засохшее':'Clear withered')+' · '+gardenBatchTargets(s,s.activeIsland,'cleanup').length,'',!gardenBatchTargets(s,s.activeIsland,'cleanup').length)+(readyFruitSaleValue(s)>0?button('sell-ready-fruit',(s.lang==='ru'?'Продать обычный урожай':'Sell ordinary harvest')+' · '+readyFruitSaleValue(s)+' ◈'):'')}</div>` : ''}
      <p>${!s.plots.some(p=>p.plant?.lives) ? recoveryHint(s) : branchHint}</p>${branchButton}${button('journal',garden.journal,'class="quiet"')}
      ${s.sold ? button('helper',uiIcon('menu_sprout',true)+automationWords[s.lang].name,`aria-expanded="${helperOpen}"`) : ''}
      <div class="garden-zoom">${button('zoomIn','+',`aria-label="${w.zoomIn}" title="${w.zoomIn}"`)}
        ${button('zoomOut','−',`aria-label="${w.zoomOut}" title="${w.zoomOut}"`)}</div>
      </div></details>
    ${overlay==='bridge'?'<div class="island-scrim" aria-hidden="true"></div>':''}
    ${panel ? `<aside aria-label="${contextLabel}" ${plantCard ? `data-plot-tab="${bedTab}"` : ''}
      class="context${view.bedPicker?' bed-picker-panel':''}${overlay && ['statistics','inventory','evolution','helper','market'].includes(overlay)?' inventory-context':''}${!overlay && selected!==null?' plot-context':''}${decorOpen?' build-context':''}${overlay==='bridge'?' island-context':''}">
      ${button('close',uiIcon('close'),`class="close" aria-label="${w.close}"`)}<div class="context-inner">${overlay==='bridge'?'':tutorialMarkup}${panel}${overlay==='bridge'?tutorialMarkup:''}</div></aside>` : ''}
    ${panel?'':tutorialMarkup}
    ${s.activeIsland==='green' ? `<div class="shore-caption"><span>${copy.valley}</span></div>` : ''}
    ${!overlay ? `<div class="garden-tools">${button('shovel',uiIcon('shovel',true),`aria-label="${a.shovel}" title="${a.shovel}" aria-pressed="${view.shovel}"`)}
      ${button('inspect-mode',uiIcon('inspect',true),`aria-label="${copy.inspect}" title="${copy.inspect}" aria-pressed="${inspecting}"`)}
      ${panel ? '' : centerTool}</div>` : ''}
    ${(panel || overlay) && overlay!=='bridge' ? `<div class="camera">${centerTool}</div>` : ''}
    ${inspecting && !panel ? `<div class="inspect-prompt" role="status">${copy.inspectPrompt}</div>` : ''}
    <nav class="modes" aria-label="${w.title}">${navButton('garden-home','garden_sprout',copy.garden,!overlay)}
      ${navButton('genetics','genetics',copy.genetics,false)}
      ${navButton('evolution','greenhouse',copy.nursery,overlay==='nursery')}
      ${navButton('collection','guide',s.lang==='ru'?'Альманах':'Almanac',false)}
      ${navButton('market','market',copy.market,false)}
      ${navButton('islands','islands',copy.islands,overlay==='bridge')}</nav>
    ${noticeMarkup}${notice ? `<div class="${noticeStyle}" role="status">${notice}${repeatButton}</div>` : ''}<div class="keyboard-beds">${plotIndices(s.activeIsland).filter(i=>!!s.plots[i]).map(i=>{const p=s.plots[i];return button('pick-bed',w.plot+' '+(i+1)+' · '+(p.plant ? name(p.plant.species) : p.open ? w.empty : w.closed),'data-id="'+i+'"')}).join('')}</div></div>`
}

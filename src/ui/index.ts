import { isDevelopmentUpgrade } from '../game/development'
import { isValuablePlant, protectedHarvest } from '../game/stock-policy'
import { canonical } from '../game/genetics'
import { availableStock, defaultPolicy, profileKey, protectedProfile } from '../game/evolution'
import { inventoryWords, type InventoryTab, type InventorySort } from './inventory'
import { common, stockCount } from '../game/genetics'
import { describe, field } from './specimens'
import type { BedLevel, BreedingOutcome, BulkItem, Profile, Command, DecorType, Species, PlotMode, Rarity } from '../game/model'
import { isSpecies, speciesIds } from '../game/config'
import { harvestSaleValue, seedPackSaleValue } from '../game/pricing'
import { plotCount, plotIndices } from '../game/config'
import type { Mode, UI, UIActions, WorldView } from '../runtime/presentation'
import { gardenCopy } from '../runtime/garden-copy'
import { alpha } from './alpha'
import { plantingIssue, stockPlantingIssue } from '../game/queries'
import { bedLevels, speciesInfo } from '../game/config'
import { canRecoverGarden, canReplace, expansionCost } from '../game/queries'
import { extractionYield, groupedSaleIssue, quickSaleEligible, readyFruitSalePlan, readyFruitSaleValue, trade } from '../game/trade'
import type { DecorChoice } from './panels/garden'
import { uiMarkup, type BedTab, type RepeatChoice, type Overlay } from './render'
import { settingsTabs, type SettingsTab } from './menu'
import { plantName, words } from './strings'
import { evolutionErrors } from './panels/evolution'
import { initialMarketView, quickSalePreview, selectedOffer } from './panels/stage04-market'
import { assignmentDraft, chosenNurseryAssignment, collectionPreview } from './panels/stage04-nursery'
import { templateDetails } from './panels/automation'
import { plotModes } from '../game/model'
import { productionAction } from './panels/production'
import type { IslandPage } from './panels/island'
import { createTutorialOverlay } from './tutorial'
import { createCaptionInkAlignment } from './caption-ink'
import { decorSlotUnlocked, decorUnlocked } from '../game/decor'
import { isStageScreen } from './panels/stage03'
import type { GeneticsTab } from './panels/genetics'
import { catalogDefaults, visibleSpecies, type AlmanacTab } from './panels/almanac'
import { type BookDialog, type StockFilters } from './panels/book-dialog'
import './ui.css'
import './visual.css'
import './menu.css'
import './garden.css'
import './stage03.css'
import './stage03-dialogs.css'
import './stage04.css'
import './stage05.css'

export function createUI(host: HTMLElement, actions: UIActions): UI {
  let view: WorldView
  const tutorialOverlay = createTutorialOverlay(host,actions)
  const alignButtonCaptions = createCaptionInkAlignment(host)
  let warning: string | null = null
  let chosen: Species|null = null
  let stock:Profile|undefined
  let repeatPlanting=false
  let outcomes:BreedingOutcome[]=[]
  let cornerPlanted=false
  let branch:'experiment'|'corner'|null=null
  let confirmId:number|null=null
  let lastHarvest:RepeatChoice|null=null
  let statsWindow:60|300=60
  let statsByVolume=false
  let notice = ''
  let last = ''
  let pressing = false
  let releasePress:number|undefined
  let centerTouch:{id:number;x:number;y:number}|null=null
  let touchOrigin:Element|null=null
  let returnId: number | null = null
  let overlay: Overlay|null = null
  let islandPage:IslandPage = 'overview'
  let islandPlot:number|null = null
  let inspecting = false
  let bedTab: BedTab = 'plant'
  let settings: SettingsTab|null = null
  let resetFrom: 'new-game'|'reset'|'enter'|null = null
  let resetting = false
  let marketView=initialMarketView()
  let nurserySlot:number|null=null
  let samples:[Species|null,Species|null]=[null,null]
  let dialog:BookDialog|null=null
  let dialogTrigger=''
  let catalog=catalogDefaults()
  let stockTier=0
  let stockRarity:Rarity|'all'='all'
  let crossParents:number[]=[]
  let inventorySelected:string[]=[]
  let favoriteOnly=false
  let inventorySearch=''
  let inventoryPage=0
  let inventoryFilter='all'
  let inventoryTab:InventoryTab='harvest'
  let inventorySort:InventorySort='species'
  let inventoryAmounts:Record<string,number>={}
  let inventoryMinimum=1
  let inventoryDetail:string|null=null
  let almanacTier = 0
  let almanacTab: AlmanacTab = 'plant'
  let geneticsTab: GeneticsTab = 'selection'
  let geneticsRecipe = 'solar_strawberry:main'
  let entry: Species|null = null
  let chapter: number|null = null
  let slot: string|null = null
  let decorChoice: DecorChoice|null = null
  let panelKey = ''
  const name = (id: Species) => plantName(view.state.lang,id)
  const t = () => words[view.state.lang]

  function updateDecor() {
    const choice = decorChoice
    const type = choice && ('newType' in choice ? choice.newType :
      view.state.decorations.find(d => d.id === choice.id)?.type)
    actions.decorPreview(overlay === 'decor', slot && type ? {slot,type} : null)
  }
  function pickDecor(id:string) {
    if (view.menu || settings || overlay!=='decor' || !decorSlotUnlocked(view.state,id)) return
    slot = id
    updateDecor()
    draw()
  }
  function closePanels() {
    dialog=null
    overlay = null
    slot = null
    decorChoice = null
  }

  function showOverlay(next:Overlay|null) {
    const wasEditing = view.decorEditing
    closePanels()
    overlay = next
    if(next==='market')marketView=initialMarketView()
    if(next==='evolution')nurserySlot=null
    if(view.bedPicker)actions.changeView({bedPicker:null,mode:'garden',selected:null})
    inspecting = false
    if (wasEditing || next==='decor') updateDecor()
    else draw()
  }

  function openIsland(page:IslandPage) {
    islandPage=page
    islandPlot=null
    showOverlay('bridge')
    host.querySelector<HTMLElement>('.island-context .close')?.focus({preventScroll:true})
  }

  function mode(next:Mode, shovel=false, index:number|null=null) {
    if (overlay) showOverlay(null)
    stock=undefined; chosen=null; repeatPlanting=false; returnId=null; confirmId=null; notice=''
    inspecting=false
    bedTab='plant'
    actions.changeView({mode:next,bedPicker:null,sunflower:false,selected:index,moveFrom:null,shovel})
  }

  function exposeSelection() {
    const panel = host.querySelector('.plot-context')
    const hud = host.querySelector('.s05-hud')
    if (!panel || !hud || view.selected===null) {
      actions.revealPlot?.(null)
      return
    }
    actions.revealPlot?.(view.selected,panel.getBoundingClientRect(),hud.getBoundingClientRect().bottom)
  }
  window.addEventListener('resize',()=>requestAnimationFrame(()=>requestAnimationFrame(exposeSelection)))

  function showRewards(events:string[]) {
    const harvest=events.find(e=>e.startsWith('Harvested:'))?.split(':')
    if(harvest) notice='+'+harvest[3]+' '+name(harvest[2] as Species)
    if (branch==='corner' && events.some(e=>e==='Planted'||e==='PlantReturned')) cornerPlanted=true
    const rewards = events.filter(e => e.startsWith('RecipeRevealed:') || e.startsWith('SeedPropagated:'))
    const count=events.find(e=>e.startsWith('OwnSeeds:'))?.split(':')[1]
    if (rewards.length) notice = rewards.map((e,i) => t().earned + ' · ' + name(e.split(':')[1] as Species)+(i===0 && count?' ×'+count:'')).join(' / ')
    if(events.includes('ExperimentFailed'))notice+=' · '+field[view.state.lang].miss
    if(events.includes('Withered'))notice+=' · '+field[view.state.lang].wilt
    if(events.includes('CropFailed'))notice=view.state.lang==='ru'?'Неурожай. Один сбор из запаса израсходован.':'Crop failed. One harvest from the capacity was used.'
    if(events.includes('PlantCleaned'))notice=view.state.lang==='ru'?'Грядка очищена':'Bed cleared'
    if(events.includes('CrossReady') || events.includes('CloneReady')) {
      notice=view.state.lang==='ru'?'В разделе «Генетика → Опыты» можно получить семя.':'A seed is ready in Genetics → Experiments.'
    }
  }
  function run(command: Command) {
    const plant=command.type==='harvest' ? view.state.plots[command.plot]?.plant : null
    if (plant?.lives===1 && isValuablePlant(view.state,plant) &&
      !window.confirm(view.state.lang==='ru'?'Последний сбор. Собрать урожай и потерять этот экземпляр?':'Final harvest. Harvest and lose this specimen?')) return
    const leaves=view.state.development.leaves
    const coins=view.state.coins
    const result = actions.command(command)
    if (result.ok && result.breeding) outcomes.push(...result.breeding)
    if (result.ok && result.events.includes('BridgeRestored')) {
      lastHarvest=null
      mode('garden')
      notice=gardenCopy[view.state.lang].restored
      openIsland('bridge')
      return
    }
    if (result.ok && command.type==='startCross') crossParents=[]
    if (result.ok && result.events.length) {
      lastHarvest=command.type==='harvest' && plant && result.events.includes('Withered') ?
        {plot:command.plot,species:plant.species,profile:canonical(plant)} : null
    }
    if (!result.ok) {
      const dict = t() as Record<string,string>
      notice = dict[result.reason] ?? evolutionErrors[view.state.lang][result.reason] ?? dict.error
    } else if (result.events.includes('GardenCompleted')) notice = t().finished
    else {
      notice = ''
      showRewards(result.events)
      if (result.events.includes('Sold')) notice='+'+(view.state.coins-coins)+' ◈'
      if (result.obtained?.length) {
        const lang = view.state.lang
        notice = inventoryWords[lang].obtained+' · ' + result.obtained
          .map(p=>name(p.species)+' · '+field[lang][p.rarity]+' ×'+p.count).join(' / ')
        if (result.events.includes('ExperimentFailed')) notice += ' · '+field[lang].miss
        const rarity=result.obtained.find(p=>p.rarity!=='common' && !view.state.tutorialSeen.includes('notice-rarity-'+p.rarity))?.rarity
        if (rarity) {
          actions.command({type:'tutorialSeen',id:'notice-rarity-'+rarity})
          notice += ' · '+(lang==='ru'?'Новая редкость':'New rarity')+' '+field[lang][rarity]
        }
      }
    }
    if (result.ok && view.state.development.leaves>leaves) {
      const gained='+'+(view.state.development.leaves-leaves)+(view.state.lang==='ru'?' листиков':' leaves')
      notice=notice?notice+' · '+gained:gained
    }
    draw()
    return result
  }
  function tradeChanged() {
    notice=view.state.lang==='ru'?'Условия изменились. Проверьте обновлённые данные.':'Terms changed. Review the updated figures.'
    draw()
  }
  function draw() {
    if (!view) return
    if (pressing) return
    let repeat=lastHarvest
    if (repeat?.profile && !availableStock(view.state,repeat.species,repeat.profile)) {
      if (availableStock(view.state,repeat.species,common)) repeat={...repeat,profile:common}
      else repeat=speciesInfo[repeat.species].seedPrice===null ? null : {...repeat,profile:undefined}
    }
    const html = uiMarkup(view,{samples,dialog,catalog,stockTier,stockRarity,repeat,statsWindow,statsByVolume,
      inventoryFilter,inventoryTab,inventorySort,inventoryAmounts,inventoryMinimum,inventoryDetail,crossParents,inventorySelected,favoriteOnly,inventorySearch,inventoryPage,marketView,nurserySlot,
      stock,repeatPlanting,cornerPlanted,outcomes,branch,confirmId,overlay,settings,resetOpen:!!resetFrom,warning,notice,chosen,returnId,almanacTier,almanacTab,geneticsTab,geneticsRecipe,entry,chapter,slot,decorChoice,
      bedTab,inspecting,islandPage,islandPlot
    })
    actions.blockWorldInput?.(view.menu || !!view.loading || !!dialog || !!settings || !!resetFrom || overlay==='bridge' || isStageScreen(overlay) || !!outcomes.length || !!view.state.pendingHybrid)
    if (html === last) {
      tutorialOverlay.render(view)
      return
    }
    const active = document.activeElement as HTMLElement | null
    const stage04Draft=active instanceof HTMLInputElement && active.matches('[data-stage04-quantity],[data-stage04-reserve]') ? active.value : null
    const caret=active instanceof HTMLInputElement && active.type==='search' ? active.selectionStart : null
    const focusData=active ? JSON.stringify({...active.dataset}) : ''
    const context = overlay==='bridge' ? `bridge:${islandPage}` : overlay==='genetics' ? `${overlay}:${geneticsTab}` : overlay==='inventory' ? `${overlay}:${inventoryTab}` :
      overlay ?? `${view.mode}:${view.selected}:${bedTab}`
    const contextChanged = panelKey !== context
    const scroll = panelKey === context ? host.querySelector('.context-inner')?.scrollTop ?? 0 : 0
    const stagePositions = new Map([...host.querySelectorAll<HTMLElement>('[data-stage-scroll]')]
      .map(node=>[node.dataset.stageScroll,node.scrollTop]))
    const stageDetails = new Map([...host.querySelectorAll<HTMLDetailsElement>('[data-stage-details]')]
      .map(node=>[node.dataset.stageDetails,node.open]))
    const hadResult = !!host.querySelector('.wg03-result')
    const settingsScroll = host.querySelector('.settings-scroll:not([hidden])')
    const settingsTop = settingsScroll?.getAttribute('aria-labelledby') === `settings-tab-${settings}` ? settingsScroll?.scrollTop ?? 0 : 0
    const quickActionsOpen=host.querySelector<HTMLDetailsElement>('.quick-garden-actions')?.open ?? false
    const previousCounters=new Map([...host.querySelectorAll<HTMLElement>('[data-counter]')]
      .map(counter=>[counter.dataset.counter,counter.textContent]))
    const guideOpen=host.querySelector<HTMLDetailsElement>('.guide-chapters')?.open ?? false
    const guideSections=[...host.querySelectorAll<HTMLDetailsElement>('.guide-chapters > details')].map(detail=>detail.open)
    const openPlotDetails=new Set([...host.querySelectorAll<HTMLDetailsElement>('details[data-plot-details][open]')]
      .map(detail=>detail.dataset.plotDetails))
    const productionSelections = [...host.querySelectorAll<HTMLSelectElement>('[data-production-slot] select')].map(select=>({
      slot:select.closest<HTMLElement>('[data-production-slot]')?.dataset.productionSlot,
      key:select.hasAttribute('data-production-seed')?'seed':select.hasAttribute('data-production-mode')?'mode':'plant',
      value:select.value
    }))
    panelKey = context
    host.innerHTML = html
    if (!contextChanged) {
      for (const node of host.querySelectorAll<HTMLElement>('[data-stage-scroll]')) node.scrollTop = stagePositions.get(node.dataset.stageScroll) ?? 0
      for (const node of host.querySelectorAll<HTMLDetailsElement>('[data-stage-details]')) node.open = stageDetails.get(node.dataset.stageDetails) ?? node.open
    }
    alignButtonCaptions()
    tutorialOverlay.render(view)
    const quickActions=host.querySelector<HTMLDetailsElement>('.quick-garden-actions')
    if (quickActions) quickActions.open=quickActionsOpen
    for (const counter of host.querySelectorAll<HTMLElement>('[data-counter]')) {
      const previous=previousCounters.get(counter.dataset.counter)
      if (previous!==undefined && previous!==counter.textContent) counter.classList.add('counter-updated')
    }
    const guide=host.querySelector<HTMLDetailsElement>('.guide-chapters')
    if (guide) guide.open=guideOpen
    host.querySelectorAll<HTMLDetailsElement>('.guide-chapters > details').forEach((detail,index)=>{detail.open=guideSections[index]??false})
    host.querySelectorAll<HTMLDetailsElement>('details[data-plot-details]').forEach(detail=>{
      detail.open=openPlotDetails.has(detail.dataset.plotDetails)
    })
    for (const selection of productionSelections) {
      const select=host.querySelector<HTMLSelectElement>(`[data-production-slot="${selection.slot}"] [data-production-${selection.key}]`)
      if (select && [...select.options].some(option=>option.value===selection.value)) select.value=selection.value
    }
    const inner = host.querySelector<HTMLElement>('.context-inner')
    if (inner) inner.scrollTop = scroll
    if (contextChanged) exposeSelection()
    const nextSettingsScroll = host.querySelector<HTMLElement>('.settings-scroll:not([hidden])')
    if (nextSettingsScroll) nextSettingsScroll.scrollTop = settingsTop
    if (active && focusData!=='{}' && !document.body.contains(active)) {
      const focusScope = host.querySelector('.reset-panel') ?? host.querySelector('.settings-panel') ?? host
      const candidate = [...focusScope.querySelectorAll<HTMLElement>('button[data-action],input,select,summary[data-focus]')]
        .find(el=>!el.closest('[inert]') && Object.entries(active.dataset).every(([key,value])=> key==='max' || el.dataset[key]===value))
      if(stage04Draft!==null && candidate instanceof HTMLInputElement && !candidate.disabled) candidate.value=stage04Draft
      candidate?.focus({preventScroll:true})
      if (caret!==null && candidate instanceof HTMLInputElement && candidate.type==='search') candidate.setSelectionRange(caret,caret)
    }
    if (!hadResult) host.querySelector<HTMLElement>('[data-focus-result]')?.focus({preventScroll:true})
    last = html
  }

  function openDialog(next:BookDialog, trigger:string) {
    dialog=next
    notice=''
    dialogTrigger=trigger
    draw()
    host.querySelector<HTMLElement>('.wg03-dialog button')?.focus({preventScroll:true})
  }
  function closeDialog() {
    dialog=null
    draw()
    if(dialogTrigger)host.querySelector<HTMLElement>(dialogTrigger)?.focus({preventScroll:true})
  }
  function resetStock() {
    inventoryFilter='all';inventorySearch='';inventoryMinimum=1;favoriteOnly=false
    stockTier=0;stockRarity='all';inventorySort='species';inventoryPage=0;inventoryDetail=null
  }
  function stockFilters():StockFilters {
    return {tier:stockTier,rarity:stockRarity,sort:inventorySort,filter:inventoryFilter,search:inventorySearch,favorite:favoriteOnly,minimum:inventoryMinimum}
  }
  function closeSettings() {
    settings = null
    draw()
    host.querySelector<HTMLElement>('[data-action="settings"]')?.focus({preventScroll:true})
  }

  function closeReset() {
    const from = resetFrom
    resetFrom = null
    draw()
    host.querySelector<HTMLElement>(`[data-action="${from}"]`)?.focus({preventScroll:true})
  }

  function selectSettingsTab(tab:SettingsTab) {
    settings = tab
    draw()
    host.querySelector<HTMLElement>(`#settings-tab-${tab}`)?.focus({preventScroll:true})
  }

  function openStockDetail() {
    draw()
    const detail=host.querySelector<HTMLElement>('.wg03-stock-page[data-stage-scroll="right"]')
    detail?.scrollTo(0,0)
    if (window.matchMedia('(orientation: portrait)').matches) detail?.scrollIntoView({block:'start'})
  }

  function dismissResult(next:boolean) {
    if (next) outcomes.shift()
    else outcomes=[]
    if (view.state.pendingHybrid && !outcomes.some(item=>item.kind==='discovery' && item.species===view.state.pendingHybrid)) {
      actions.command({type:'dismissHybrid'})
    }
    if (!outcomes.length) notice=''
    draw()
    if(next){
      const selector=outcomes.length?'[data-focus-result]':overlay==='genetics'?'[data-stage-details="lab-history"] summary':overlay==='inventory'?'[data-action="inventory-detail"][aria-pressed="true"], [data-action="inventory-tab"][aria-pressed="true"]':'[data-action="garden-home"]'
      host.querySelector<HTMLElement>(selector)?.focus({preventScroll:true})
    }
  }

  document.addEventListener('keydown', event => {
    const modal=host.querySelector<HTMLElement>('.wg03-result,.wg03-dialog')
    if(modal && event.key==='Tab'){
      const controls=[...modal.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),summary')]
        .filter(control=>control.getClientRects().length>0)
      if(!modal.contains(document.activeElement)||document.activeElement===(event.shiftKey?controls[0]:controls.at(-1))){
        event.preventDefault()
        const nextControl=event.shiftKey?controls.at(-1):controls[0]
        nextControl?.focus()
      }
      return
    }
    if(dialog && !host.querySelector('.wg03-result') && event.key==='Escape'){event.preventDefault();closeDialog();return}
    const outcome=host.querySelector('.wg03-result')
    if (outcome && event.key==='Escape') {
      event.preventDefault()
      dismissResult(true)
      return
    }
    if (!settings && !resetFrom) {
      const quick=host.querySelector<HTMLDetailsElement>('.quick-garden-actions[open]')
      if (event.key==='Escape' && quick) {
        event.preventDefault()
        quick.open=false
        quick.querySelector('summary')?.focus({preventScroll:true})
        return
      }
      if (event.key==='Escape' && view && !view.menu && !view.loading &&
        (overlay || inspecting || view.selected!==null || view.mode!=='garden' || view.shovel)) {
        event.preventDefault()
        if (overlay) showOverlay(null)
        else mode('garden')
        host.querySelector<HTMLElement>('[data-action="garden-home"]')?.focus({preventScroll:true})
      }
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      if (resetFrom) closeReset()
      else closeSettings()
      return
    }
    const settingsDialog = host.querySelector(resetFrom ? '.reset-panel' : '.settings-panel')
    if (!settingsDialog) return
    const active = document.activeElement
    if (event.key === 'Tab') {
      const controls = [...settingsDialog.querySelectorAll<HTMLElement>('button:not([tabindex="-1"]):not(:disabled),select:not(:disabled),summary')]
        .filter(element => element.getClientRects().length > 0)
      const edge = event.shiftKey ? controls.at(-1) : controls[0]
      if (!settingsDialog.contains(active) || active === (event.shiftKey ? controls[0] : controls.at(-1))) {
        event.preventDefault()
        edge?.focus()
      }
      return
    }
    if (!settings || active?.getAttribute('role') !== 'tab') return
    const index = settingsTabs.indexOf(settings)
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? settingsTabs.length - 1 :
      ['ArrowRight','ArrowDown'].includes(event.key) ? (index + 1) % settingsTabs.length :
      ['ArrowLeft','ArrowUp'].includes(event.key) ? (index - 1 + settingsTabs.length) % settingsTabs.length : null
    if (next !== null) {
      event.preventDefault()
      selectSettingsTab(settingsTabs[next])
    }
  })
  host.addEventListener('pointerdown', event => {
    window.clearTimeout(releasePress)
    pressing = true
    if (event.pointerType==='touch' && event.target instanceof Element) {
      touchOrigin=event.target.closest('button,summary,label') ?? event.target
      if (touchOrigin.matches('[data-action="center"]')) centerTouch={id:event.pointerId,x:event.clientX,y:event.clientY}
    }
  })
  window.addEventListener('pointerdown',event=>{
    if (event.pointerType==='touch') touchOrigin=null
    const quick=host.querySelector<HTMLDetailsElement>('.quick-garden-actions[open]')
    if (quick && event.target instanceof Node && !quick.contains(event.target)) quick.open=false
  },{capture:true})
  window.addEventListener('pointerup', event => {
    if (centerTouch?.id===event.pointerId) {
      const from = centerTouch
      centerTouch = null
      if ((event.target as Element).closest('[data-action="center"]') &&
          Math.hypot(event.clientX-from.x,event.clientY-from.y)<8) actions.center()
    }
    if (!pressing) return
    releasePress = window.setTimeout(() => { pressing = false; draw() },event.pointerType==='touch' ? 160 : 0)
  })
  window.addEventListener('pointercancel', () => { touchOrigin=null; centerTouch=null; pressing=false; draw() })
  host.addEventListener('input', event=>{
    const input=event.target as HTMLInputElement
    if (!input.matches('[data-inventory-search]')) return
    inventorySearch=input.value
    inventoryPage=0
    draw()
  })
  host.addEventListener('change', event => {
    const target=event.target as HTMLSelectElement|HTMLInputElement
    if (target.closest('[inert]')) return
    if (target.matches('[data-setting-language]')) return run({type:'language',lang:target.value==='en'?'en':'ru'})
    if (target.matches('[data-stage04-quantity]')) {
      const offer=selectedOffer(view.state,marketView)
      if (offer) marketView.amount=Math.max(1,Math.min(offer.offer.available,Math.floor(Number(target.value)||1)))
      draw()
      return
    }
    if (target.matches('[data-inventory-amount]')) {
      const input=target as HTMLInputElement
      inventoryAmounts[input.dataset.key!]=Math.max(1,Math.min(Number(input.max),Math.floor(Number(input.value)||1)))
      draw();return
    }
    if (target.matches('[data-sale-strategy],[data-sale-minimum]')) {
      const settings={...view.state.trading}
      if (target.matches('[data-sale-strategy]')) settings.strategy=target.value as typeof settings.strategy
      else settings.minimum=Number(target.value)
      return run({type:'setTrading',settings})
    }
    if(target.matches('[data-automation-preferred],[data-sale-rarity]')) {
      const settings={...view.state.automation}
      if(target.matches('[data-automation-preferred]')) settings.preferred=(target.value||null) as PlotMode|null
      else settings.saleRarity=(target.value||null) as Rarity|null
      return run({type:'setAutomation',settings})
    }
    if(target.matches('[data-plot-priority],[data-plot-target],[data-replant-profile]') && view.selected!==null) {
      const policy={...(view.state.plots[view.selected].policy??defaultPolicy)}
      if(target.matches('[data-plot-priority]')) policy.priority=Number(target.value)
      else if(target.matches('[data-plot-target]')) policy.target=Number(target.value)
      else policy.replant=target.value ? JSON.parse(target.value) as typeof policy.replant : null
      return run({type:'plotPolicy',plot:view.selected,policy})
    }
    if(dialog?.kind!=='stock')return
    if (target.matches('[data-inventory-filter]')) dialog.filters.filter=target.value
    else if (target.matches('[data-inventory-sort]')) dialog.filters.sort=target.value as InventorySort
    else if (target.matches('[data-inventory-minimum]')) dialog.filters.minimum=Math.max(0,Number(target.value)||0)
    else return
    draw()
  })
  host.addEventListener('click', event => {
    // A canvas tap can open a panel beneath the touch before Chrome dispatches the click.
    if (event instanceof PointerEvent && event.pointerType==='touch' && !touchOrigin?.contains(event.target as Node)) {
      event.preventDefault()
      return
    }
    pressing = false
    if ((event.target as Element).closest('[inert]')) return
    const target = (event.target as Element).closest<HTMLButtonElement>('button[data-action]')
    if (!view) return
    if (!target) {
      const result=productionAction(event,actions)
      if (result) {
        if (result.ok) { notice=''; showRewards(result.events) }
        else notice=(t() as Record<string,string>)[result.reason] ?? evolutionErrors[view.state.lang][result.reason] ?? t().error
        draw()
      }
      return
    }
    const action = target.dataset.action, selected = view.selected, plot = selected === null ? null : view.state.plots[selected]
    const quick=target.closest<HTMLDetailsElement>('.quick-garden-actions')
    if (quick) quick.open=false
    if (action === 'retry-load') return location.reload()
    if (action === 'cancel-reset') return closeReset()
    if (action === 'settings') {
      settings = 'general'
      draw()
      host.querySelector<HTMLElement>('#settings-tab-general')?.focus({preventScroll:true})
      return
    }
    if (action === 'close-settings') return closeSettings()
    if (action === 'settings-tab') return selectSettingsTab(target.dataset.tab as SettingsTab)
    const trigger=`[data-action="${action}"]`
    if(action==='dialog-close')return closeDialog()
    if(action==='parent-picker'){
      const slot=target.dataset.slot==='1'?1:0
      return openDialog({kind:'parent',slot,tier:0,draft:samples[slot]},trigger+`[data-slot="${slot}"]`)
    }
    if(action==='draft-tier' && dialog){
      const tier=Number(target.dataset.tier)
      if(dialog.kind==='parent')dialog.tier=tier
      if(dialog.kind==='stock'||dialog.kind==='catalog')dialog.filters.tier=tier
      draw();return
    }
    if(action==='draft-parent'&&dialog?.kind==='parent'){dialog.draft=target.dataset.seed as Species;draw();return}
    if(action==='parent-apply'&&dialog?.kind==='parent'&&dialog.draft&&visibleSpecies(view.state,dialog.draft)){
      samples[dialog.slot]=dialog.draft
      return closeDialog()
    }
    if(action==='preview-cross'&&samples.every(Boolean))return openDialog({kind:'preview'},trigger)
    if(action==='stock-filters')return openDialog({kind:'stock',filters:stockFilters(),seeds:inventoryTab==='seeds'},trigger)
    if(action==='catalog-filters')return openDialog({kind:'catalog',filters:{...catalog,tier:almanacTier}},trigger)
    if(action==='catalog-progress')return openDialog({kind:'progress'},trigger)
    if(action==='draft-option'&&(dialog?.kind==='catalog'||dialog?.kind==='stock')){
      if(target.dataset.field==='rarity')dialog.filters.rarity=target.dataset.value as Rarity|'all'
      draw();return
    }
    if(action==='draft-favorite'&&dialog?.kind==='stock'){dialog.filters.favorite=!dialog.filters.favorite;draw();return}
    if(action==='draft-toggle'&&dialog?.kind==='catalog'){
      const field=target.dataset.field==='opened'?'opened':'locked'
      dialog.filters[field]=!dialog.filters[field];draw();return
    }
    if(action==='draft-reset'){
      if(dialog?.kind==='catalog')dialog.filters=catalogDefaults()
      if(dialog?.kind==='stock')dialog.filters={tier:0,rarity:'all',filter:'all',sort:'species',favorite:false,minimum:1,search:''}
      draw();return
    }
    if(action==='filter-apply'){
      if(dialog?.kind==='catalog'){catalog=dialog.filters;almanacTier=catalog.tier}
      if(dialog?.kind==='stock'){
        const f=dialog.filters
        stockTier=f.tier;stockRarity=f.rarity;inventorySort=f.sort;inventoryFilter=f.filter
        inventoryMinimum=f.minimum;favoriteOnly=f.favorite;inventorySearch=f.search;inventoryPage=0
      }
      return closeDialog()
    }
    if(action==='stock-reset'){resetStock();draw();return}
    if(action==='catalog-reset'){catalog=catalogDefaults();almanacTier=0;draw();return}
    if(action==='harvest-filter'){inventoryFilter=target.dataset.filter!;inventoryPage=0;draw();return}
    if(action==='bed-picker'&&dialog?.kind==='plant'){
      const {species,profile}=dialog
      closePanels()
      repeatPlanting=false;chosen=null;stock=undefined;notice='';inspecting=false;returnId=null
      actions.changeView({mode:'plant',selected:null,moveFrom:null,shovel:false,bedPicker:{species,profile}})
      host.querySelector<HTMLElement>('.context-panel [data-action="garden-home"],.context-inner [data-action="garden-home"]')?.focus({preventScroll:true})
      return
    }
    if(action==='close'&&view.bedPicker)return mode('garden')
    if (action==='garden-home') return mode('garden')
    if (action==='islands') return overlay==='bridge' ? showOverlay(null) : openIsland('overview')
    if (action==='open-development') return openIsland('development')
    if (action==='buy-development' && isDevelopmentUpgrade(target.dataset.id)) {
      const upgrade=target.dataset.id
      if (run({type:'buyDevelopment',upgrade})?.ok)
        host.querySelector<HTMLElement>(`[data-development-card="${upgrade}"]`)?.focus({preventScroll:true})
      return
    }
    if (action==='island-page') {
      const page=target.dataset.page
      if (page==='overview'||page==='plots'||page==='species'||page==='harmony'||page==='bridge'||page==='development') {
        islandPage=page
        draw()
        host.querySelector<HTMLElement>('.island-context .close')?.focus({preventScroll:true})
      }
      return
    }
    if (action==='island-select-plot'||action==='island-open-plot') {
      const index=Number(target.dataset.id)
      if (!plotIndices(view.state.activeIsland).includes(index)||!view.state.plots[index]) return
      if (action==='island-select-plot') {
        islandPlot=index
        draw()
        return
      }
      actions.focusTutorialPlot(index)
      mode(view.state.plots[index].open?'garden':'build',false,index)
      host.querySelector<HTMLElement>('.context .close')?.focus({preventScroll:true})
      return
    }
    if (action==='island-look-bridge') {
      mode('garden')
      actions.focusBridge()
      return
    }
    if (action==='inspect-mode') {
      const next = !inspecting
      mode('garden')
      inspecting=next
      draw()
      return
    }
    if (action==='bed-tab' && selected!==null && plot?.plant) {
      bedTab=target.dataset.tab==='bed' ? 'bed' : 'plant'
      draw()
      return
    }
    if (action==='plant-selected' && selected!==null && plot?.open && !plot.plant) return mode('plant',false,selected)
    if (action==='gather-ready') return run({type:'gatherReady',island:view.state.activeIsland})
    if (action==='clear-withered') return run({type:'clearWithered',island:view.state.activeIsland})
    if (action==='sell-ready-fruit') return run({type:'sellReadyFruit'})
    if (action==='repeat-plant-toggle') { repeatPlanting=!repeatPlanting; draw(); return }
    if (action==='repeat-plant-done') { mode('garden'); return }
    if (action==='toggle-indicators') { actions.changeView({showIndicators:view.showIndicators===false}); return }
    if (action==='plant-again' && lastHarvest && !view.state.plots[lastHarvest.plot].plant) {
      const {plot,species,profile}=lastHarvest
      const stock=profile && availableStock(view.state,species,profile)>0 ? profile :
        availableStock(view.state,species,common)>0 ? common : undefined
      return run({type:'plant',plot,species,stock})
    }
    if (action==='statistics') {overlay='statistics';draw();return}
    if (action==='stats-window') {statsWindow=target.dataset.window==='300'?300:60;draw();return}
    if (action==='stats-sort') {statsByVolume=!statsByVolume;draw();return}
    if(action==='evolution') return showOverlay(overlay==='evolution'?null:'evolution')
    if(action==='genetics') {
      if(target.closest('.tutorial-card')){
        geneticsTab='recipes'
        geneticsRecipe='solar_strawberry:main'
        return showOverlay('genetics')
      }
      return showOverlay(overlay==='genetics'?null:'genetics')
    }
    if(action==='open-genetics-recipes'||action==='open-genetics-experiments') {
      if(target.dataset.recipe)geneticsRecipe=target.dataset.recipe
      geneticsTab=action==='open-genetics-recipes'?'recipes':'experiments'
      return showOverlay('genetics')
    }
    if(action==='genetics-tab') {geneticsTab=target.dataset.tab as GeneticsTab;draw();return}
    if(action==='genetics-recipe') {
      geneticsRecipe=target.dataset.id!
      draw()
      host.querySelector<HTMLElement>('.wg03-page[data-stage-scroll="right"]')?.scrollTo(0,0)
      return
    }
    if(action==='genetics-plot') {
      const index=Number(target.dataset.id)
      if (plotIndices(view.state.activeIsland).includes(index)) return mode('garden',false,index)
      const other=view.state.activeIsland==='green'?'valley':'green'
      if (plotIndices(other).includes(index) && actions.command({type:'travel',island:other}).ok) mode('garden',false,index)
      return
    }
    if(action==='storage') {overlay='nursery';draw();return}
    if(action==='market') return showOverlay(overlay==='market'?null:'market')
    if(action==='market-product') {
      const kind=target.dataset.kind
      if(kind==='fruit'||kind==='seed'||kind==='orders') marketView={...initialMarketView(),tab:kind,buying:marketView.buying}
      draw();return
    }
    if(action==='stage04-market-back') {
      Object.assign(marketView,{item:null,detail:null,order:null,lot:null,amount:1})
      draw()
      return
    }
    if(action==='stage04-product'||action==='stage04-demand') {
      const species=target.dataset.species
      if(!isSpecies(species)) return
      Object.assign(marketView,{item:species,lot:null,amount:1,detail:action==='stage04-demand'?'demand':'item'})
      if(action==='stage04-demand') marketView.tab='fruit'
      draw()
      host.querySelector<HTMLElement>('[data-action=stage04-market-back]')?.focus({preventScroll:true})
      return
    }
    if(action==='stage04-seed-mode') {
      marketView={...initialMarketView(),tab:'seed',buying:target.dataset.buy==='true'}
      draw()
      return
    }
    if(action==='stage04-order') {
      marketView.order=Number(target.dataset.id)
      draw()
      return
    }
    if(action==='stage04-lot') {
      marketView.lot=target.dataset.lot??null
      marketView.amount=1
      draw()
      return
    }
    if(action==='stage04-amount') {
      marketView.amount=Math.max(1,Math.floor(Number(target.dataset.amount)||1))
      draw()
      return
    }
    if(action==='stage04-trade') {
      const selectedOfferNow=selectedOffer(view.state,marketView)
      if(!selectedOfferNow?.count || selectedOfferNow.offer.key!==target.dataset.lot ||
        selectedOfferNow.count!==Number(target.dataset.amount) || selectedOfferNow.value!==Number(target.dataset.value)) return tradeChanged()
      const command=selectedOfferNow.offer.command(selectedOfferNow.count)
      marketView.amount=1
      marketView.lot=null
      if(command.type==='buySeeds') return run(command)
      if(command.type==='sellHarvest'||command.type==='sellSeeds') return run({type:'bulk',commands:[command]})
      return
    }
    if(action==='stage04-save-reserve') {
      const command=selectedOffer(view.state,marketView)?.offer.command(1)
      const input=host.querySelector<HTMLInputElement>('[data-stage04-reserve]')
      if (command?.type!=='sellSeeds'||!input||!input.checkValidity()) return
      return run({type:'setReserve',species:command.species,profile:command.profile,count:Number(input.value)})
    }
    if(action==='stage04-quick') return openDialog({kind:'market-quick'},'[data-action="stage04-quick"]')
    if(action==='stage04-stall') return openDialog({kind:'stall-upgrade'},'[data-action="stage04-stall"]')
    if(action==='stage04-greenhouse') return openDialog({kind:'greenhouse-upgrade'},'[data-action="stage04-greenhouse"]')
    if(action==='stage04-production-stats') return openDialog({kind:'nursery-stats'},'[data-action="stage04-production-stats"]')
    if(action==='stage04-collect') return openDialog({kind:'nursery-collect'},'[data-action="stage04-collect"]')
    if(action==='stage04-upgrade') {
      const result=run({type:target.dataset.kind==='stall'?'upgradeStall':'upgradeGreenhouse',target:Number(target.dataset.level)})
      if (result?.ok) closeDialog()
      return
    }
    if(action==='stage04-quick-confirm') {
      const {key,value}=quickSalePreview(view.state)
      if(key!==target.dataset.plan || value!==Number(target.dataset.value)) return tradeChanged()
      if(run({type:'sellMarketFruit',expectedValue:value})?.ok) closeDialog()
      return
    }
    if(action==='stage04-collect-confirm') {
      if(collectionPreview(view.state).key!==target.dataset.plan) return tradeChanged()
      if(run({type:'collectProduction'})?.ok) closeDialog()
      return
    }
    if(action==='stage04-nursery-configure') {
      const draft=assignmentDraft(view.state,Number(target.dataset.slot))
      if(draft) openDialog(draft,'[data-action="stage04-nursery-configure"]')
      return
    }
    if(dialog?.kind==='nursery-assign') {
      if(action==='stage04-production-profile') {dialog.key=target.dataset.key??null;draw();return}
      if(action==='stage04-production-mode') {
        const mode=target.dataset.mode
        if(mode==='fruit'||mode==='seed'||mode==='wholesale') dialog.mode=mode
        draw()
        return
      }
      if(action==='stage04-production-assign') {
        const assignment=chosenNurseryAssignment(view.state,dialog)
        if(!assignment) return tradeChanged()
        if(run({type:'assignProduction',slot:dialog.slot,assignment})?.ok) closeDialog()
        return
      }
    }
    if(action==='stage04-bed'||action==='stage04-nursery-back') {
      const previous=nurserySlot
      nurserySlot=action==='stage04-bed'?Number(target.dataset.slot):null
      draw()
      const selector=nurserySlot===null?`[data-action=stage04-bed][data-slot="${previous}"]`:'[data-action=stage04-nursery-back]'
      host.querySelector<HTMLElement>(selector)?.focus({preventScroll:true})
      return
    }
    if(action==='trading-toggle') {
      const key=target.dataset.setting==='overflow'?'overflow':'reserveOrders'
      return run({type:'setTrading',settings:{...view.state.trading,[key]:!view.state.trading[key]}})
    }
    if(action==='plot-template-all') {
      const plots=plotIndices(view.state.activeIsland).filter(i=>view.state.plots[i]?.open)
      const template=target.dataset.mode as PlotMode
      const details=templateDetails[view.state.lang][plotModes.indexOf(template)]
      const count=view.state.lang==='ru' ? 'Грядок' : 'Beds'
      if (!window.confirm(`${details}. ${count} · ${plots.length}`)) return
      return run({type:'plotTemplate',mode:template,plots})
    }
    if(action==='cross-parent') {
      const id=Number(target.dataset.id)
      crossParents=crossParents.includes(id)?crossParents.filter(p=>p!==id):[...crossParents,id].slice(-2)
      draw();return
    }
    if(action==='cross-start' && crossParents.length===2) {
      return run({type:'startCross',parents:[crossParents[0],crossParents[1]]})
    }
    if(action==='cross-collect') return run({type:'collectCross',id:Number(target.dataset.id)})
    if(action==='clone-start') return run({type:'startClone',id:Number(target.dataset.id)})
    if(action==='clone-collect') return run({type:'collectClone',id:Number(target.dataset.id)})
    if(action==='greenhouse-upgrade') return run({type:'upgradeGreenhouse',target:Number(target.dataset.level)})
    if(action==='stall-upgrade') return run({type:'upgradeStall',target:Number(target.dataset.level)})
    if(action==='restore-bridge') return run({type:'restoreBridge'})
    if(action==='travel-green'||action==='travel-valley') {
      mode('garden')
      const result=run({type:'travel',island:action==='travel-green'?'green':'valley'})
      if (result?.ok) {
        actions.center()
        host.querySelector<HTMLElement>('.modes [data-action="islands"]')?.focus({preventScroll:true})
      }
      return
    }
    if(action==='order-complete'||action==='order-decline') {
      if(action==='order-decline' && !window.confirm(view.state.lang==='ru'?'Отказаться от заказа?':'Decline this order?'))return
      return run({type:action==='order-complete'?'fulfillOrder':'declineOrder',id:Number(target.dataset.id)})
    }
    if(action==='inventory') {
      if (overlay!=='inventory' && view.state.basket.length && !view.state.firstExtraction) inventoryTab='harvest'
      return showOverlay(overlay==='inventory'?null:'inventory')
    }
    if(action==='research-batch') {
      const id=Number(target.dataset.id), batch=view.state.basket.find(item=>item.id===id)
      if (!batch || !batch.lots.some(lot=>lot.crossPending)){draw();return}
      resetStock()
      inventorySelected=[]
      overlay='inventory';inventoryTab='harvest';inventoryFilter=batch.species;inventorySearch='';inventorySort='species'
      inventoryPage=Math.floor(view.state.basket.filter(item=>item.species===batch.species).findIndex(item=>item.id===id)/12)
      inventoryDetail='h'+id
      openStockDetail()
      return
    }
    if(action==='inventory-tier') {
      const tier=Number(target.dataset.tier)
      stockTier=tier
      inventoryDetail=null;inventoryPage=0;draw();return
    }
    if(action==='inventory-page') {inventoryPage=Number(target.dataset.page);draw();return}
    if(action==='inventory-select') {
      const key=target.dataset.key!
      inventorySelected=inventorySelected.includes(key)?inventorySelected.filter(v=>v!==key):[...inventorySelected,key]
      draw();return
    }
    if(action==='bulk-plant') {
      const packs=speciesIds.flatMap(species=>[{species,...common,count:view.state.seeds[species]},...view.state.variants.filter(p=>p.species===species)])
      const pack=packs.find(p=>inventorySelected.includes(`s${p.species}-${p.rarity}-${p.plus}-${p.minus}`) && p.count>0)
      if(!pack) return
      inventorySelected=[]
      mode('plant');chosen=pack.species;stock=canonical(pack);draw();return
    }
    if(action==='bulk-sell'||action==='bulk-extract') {
      const commands:BulkItem[]=[]
      const excluded:string[]=[]
      let total=0, attempts=0
      const selling=action==='bulk-sell'
      const draft=selling ? structuredClone(view.state) : view.state
      if(inventoryTab==='harvest') {
        for(const batch of view.state.basket.filter(b=>inventorySelected.includes('h'+b.id))) {
          const count=Math.min(batch.count,inventoryAmounts['h'+batch.id]??1)
          const yieldInfo=extractionYield(batch,count)
          const command=selling ? {type:'sellHarvest',id:batch.id,count} as const : {type:'extractSeeds',id:batch.id,count} as const
          if (command.type==='sellHarvest' ? batch.lots.some(lot=>lot.crossPending) || groupedSaleIssue(draft,command) || !trade(draft,command).ok
            : protectedHarvest(draft,batch) || !batch.profile || !yieldInfo.seeds && !yieldInfo.attempts) {
            excluded.push(name(batch.species)+' #'+batch.id)
            continue
          }
          commands.push(command)
          total+=selling?harvestSaleValue(batch,count,view.state):yieldInfo.seeds
          if (!selling) attempts+=yieldInfo.attempts
        }
      } else {
        for(const species of speciesIds) {
          const packs=[{species,...common,count:view.state.seeds[species]},...view.state.variants.filter(p=>p.species===species)]
          for(const pack of packs) {
            const key=`s${pack.species}-${pack.rarity}-${pack.plus}-${pack.minus}`
            if(!inventorySelected.includes(key) || !pack.count) continue
            const count=Math.min(pack.count,inventoryAmounts[key]??1)
            const command={type:'sellSeeds',species,profile:pack,count} as const
            if(groupedSaleIssue(draft,command) || !trade(draft,command).ok) {
              excluded.push(name(species)+' · '+describe(view.state.lang,pack));continue
            }
            commands.push(command)
            total+=seedPackSaleValue(species,pack,count,view.state)
          }
        }
      }
      const exclusions=excluded.slice(0,8).join(', ')+(excluded.length>8 ? ' …' : '')
      const message=(view.state.lang==='ru'
        ? `Количество ${commands.reduce((n,c)=>n+('count' in c?c.count:0),0)}. Операций ${commands.length}. Исключено ${excluded.length}. ${exclusions} Итог ${total} ${selling?'монет':'собственных семян'}.`
        : `${commands.reduce((n,c)=>n+('count' in c?c.count:0),0)} items. ${commands.length} operations. ${excluded.length} excluded. ${exclusions} Total ${total} ${selling?'coins':'own seeds'}.`) +
        (attempts ? (view.state.lang==='ru' ? ` Попыток скрещивания ${attempts}.` : ` Hybridization attempts ${attempts}.`) : '')
      if(!commands.length) { notice=message;draw();return }
      if(!window.confirm(message)) return
      inventorySelected=[]
      return run({type:'bulk',commands})
    }
    if(action==='bulk-sell-all') {
      const batches=view.state.basket
      const eligible=readyFruitSalePlan(view.state).length
      const excluded=batches.length-eligible
      const value=readyFruitSaleValue(view.state)
      const prompt=view.state.lang==='ru' ? `Продать ${eligible} партий за ${value} ◈? Сохранится ${excluded} партий.` :
        `Sell ${eligible} batches for ${value} ◈? ${excluded} batches will be retained.`
      if (eligible && window.confirm(prompt)) return run({type:'sellReadyFruit'})
      return
    }
    if (action==='inventory-tab') {
      inventoryTab=target.dataset.tab as InventoryTab
      resetStock()
      inventorySelected=[]
      inventoryPage=0
      draw()
      return
    }
    if (action==='inventory-detail') {
      const key=target.dataset.key!
      inventoryDetail=key
      openStockDetail()
      return
    }
    if(action==='inventory-minus'||action==='inventory-plus'||action==='inventory-all') {const key=target.dataset.key!, current=inventoryAmounts[key]??1;inventoryAmounts[key]=action==='inventory-minus'?Math.max(1,current-1):action==='inventory-all'?Number(target.dataset.max):Math.min(Number(target.dataset.max),current+1);draw();return}
    if(action==='inventory-plant')return openDialog({kind:'plant',species:target.dataset.seed as Species,profile:JSON.parse(target.dataset.profile!)},trigger)
    if (action==='inventory-sell-h' || action==='inventory-extract') {
      const id=Number(target.dataset.id), batch=view.state.basket.find(b=>b.id===id)
      if (!batch) return
      const key=target.dataset.key!, count=Math.min(batch.count,inventoryAmounts[key]??1)
      const sell=action==='inventory-sell-h'
      const wouldLoseCross=extractionYield(batch,count).attempts>0
      if (sell && (wouldLoseCross || !quickSaleEligible(view.state,batch) && count===batch.count) &&
        !window.confirm(inventoryWords[view.state.lang].confirmHarvest)) return
      delete inventoryAmounts[key]
      run(sell?{type:'sellHarvest',id,count}:{type:'extractSeeds',id,count})
      return
    }
    if(action==='profile-reserve'||action==='species-reserve') {
      const species=target.dataset.seed as Species, profile=JSON.parse(target.dataset.profile!) as Profile
      const individual=action==='profile-reserve'
      const current=view.state.reserves[individual?profileKey(species,profile):species] ?? 0
      const answer=window.prompt(view.state.lang==='ru'?(individual?'Минимальный резерв этого профиля':'Минимальный резерв вида'):(individual?'Minimum reserve for this profile':'Minimum reserve for this species'),String(current))
      if(answer===null) return
      const count=Number(answer)
      if(!Number.isSafeInteger(count) || count<0) return
      return run({type:'setReserve',species,profile:individual?profile:undefined,count})
    }
    if(action==='profile-protect'||action==='profile-favorite') {
      const species=target.dataset.seed as Species, profile=JSON.parse(target.dataset.profile!) as Profile
      const enabled=action==='profile-protect' ? !protectedProfile(view.state,species,profile) : !view.state.favorites.includes(profileKey(species,profile))
      return run({type:action==='profile-protect'?'protectProfile':'favoriteProfile',species,profile,enabled})
    }
    if (action==='inventory-sell-s') {
      const species=target.dataset.seed as Species, profile=JSON.parse(target.dataset.profile!) as Profile
      const key=target.dataset.key!, count=Math.min(stockCount(view.state,species,profile),inventoryAmounts[key]??1)
      if (count<1) return
      const remaining=view.state.seeds[species]+view.state.variants.filter(v=>v.species===species).reduce((n,v)=>n+v.count,0)-count
      if (!remaining && !window.confirm(inventoryWords[view.state.lang].confirmSeed+' '+name(species)+' ×'+count)) return
      delete inventoryAmounts[key]
      run({type:'sellSeeds',species,profile,count})
      return
    }
    if(action==='research-direction' && selected!==null && plot?.plant) return run({type:'researchDirection',plot:selected,expectedId:plot.plant.id,recipeId:target.dataset.recipeId!})
    if(action==='research-donor' && selected!==null && plot?.plant) return run({type:'researchDonor',plot:selected,expectedId:plot.plant.id,recipeId:target.dataset.recipeId!,donor:target.dataset.donor as Species,donorId:target.dataset.id ? Number(target.dataset.id) : null})
    if(action==='nursery'){controller.nursery();return}
    if(action==='nursery-protect') {
      const id=Number(target.dataset.id)
      return run({type:'protectPlant',id,enabled:!view.state.protectedPlants.includes(id)})
    }
    if(action==='nursery-return'){mode('plant');returnId=Number(target.dataset.id);draw();return}
    if (action==='pick-bed') {controller.pick(Number(target.dataset.id));return}
    if (action==='inspect-bed') {controller.inspect(Number(target.dataset.id));return}
    const newOverProtected = action==='enter' && !view.started && (warning==='future' || warning==='damaged')
    if (action==='enter' && !newOverProtected) {
      if (view.menu && (view.started || warning!=='otherTab')) {
        actions.enter()
        host.querySelector<HTMLElement>('.top-actions [data-action="settings"]')?.focus({preventScroll:true})
      }
      return
    }
    if (action==='menu') {settings=null;mode('garden');actions.menu();return}
    if (action==='new-game' || action==='reset' || newOverProtected) {
      if (warning==='otherTab') return
      resetFrom = newOverProtected ? 'enter' : action
      draw()
      host.querySelector<HTMLElement>('[data-action="cancel-reset"]')?.focus({preventScroll:true})
      return
    }
    if (action==='confirm-reset') {
      if (!resetFrom || resetting || warning==='otherTab') return
      resetting = true
      resetFrom=null
      settings=null
      samples=[null,null];crossParents=[];catalog=catalogDefaults();resetStock();dialog=null
      mode('garden');outcomes=[];cornerPlanted=false;branch=null;entry=null;chapter=null
      almanacTier=0;almanacTab='plant';geneticsTab='selection';geneticsRecipe='solar_strawberry:main'
      inventoryAmounts={}; inventoryDetail=null; inventoryFilter='all'; inventoryTab='harvest'
      lastHarvest=null
      try {
        actions.reset()
        actions.enter()
        host.querySelector<HTMLElement>('.top-actions [data-action="settings"]')?.focus({preventScroll:true})
      } finally { resetting=false }
      return
    }
    if (action==='shovel') {mode('garden',!view.shovel,view.shovel ? null : selected);return}
    if (action==='branch-seed') {mode('plant');chosen=target.dataset.seed as Species;stock=view.state.seeds[chosen]?common:view.state.variants.find(p=>p.species===chosen);actions.changeView({sunflower:chosen==='sunflower'});return}
    if (action==='corner-shovel') {mode('garden',true);return}
    if (action==='collect') {mode('garden');return}
    if (action==='compost') {confirmId=Number(target.dataset.id);draw();return}
    if (action==='cancel-compost') {confirmId=null;draw();return}
    if ((action==='confirm-compost' || action==='store') && selected!==null) {
      run({type:action==='store'?'store':'compost',plot:selected,expectedId:Number(target.dataset.id)})
      confirmId=null;actions.select(null);return
    }
    if (action==='tutorial-focus') {
      const index=Number(target.dataset.id)
      if (!overlay && plotIndices(view.state.activeIsland).includes(index)) actions.focusTutorialPlot(index)
      return
    }
    if (action==='skip') return run({type:'skipTutorial'})
    if (action==='tutorial-next') return run({type:'tutorialSeen',id:target.dataset.id!})
    if (action==='restart-tutorial') {
      run({type:'restartTutorial'})
      const guide=host.querySelector<HTMLDetailsElement>('.guide-chapters')
      if (guide) {
        guide.open=true
        guide.querySelector('summary')?.focus()
      }
      return
    }
    if (action==='music') return run({type:'music',muted:!view.state.musicMuted})
    if (action==='cancel-seed') {chosen=null;stock=undefined;actions.changeView({sunflower:false});return}
    if (action==='later') return dismissResult(true)
    if (action==='reward-almanac') {
      entry=target.dataset.seed as Species
      catalog=catalogDefaults();almanacTier=0
      almanacTab='plant'
      dismissResult(false)
      return showOverlay('collection')
    }
    if (action==='plant-reward') {
      const species=target.dataset.seed as Species
      const profile=canonical(JSON.parse(target.dataset.profile!))
      dismissResult(false)
      if (availableStock(view.state,species,profile)>0) {
        inventoryTab='seeds';resetStock()
        inventoryFilter=species
        inventoryDetail=`s${species}-${profile.rarity}-${profile.plus}-${profile.minus}`
        const profiles=[...(view.state.seeds[species]?[common]:[]),...view.state.variants.filter(p=>p.species===species)]
        inventoryPage=Math.max(0,Math.floor(profiles.findIndex(p=>profileKey(species,p)===profileKey(species,profile))/12))
        showOverlay('inventory')
        return openDialog({kind:'plant',species,profile:canonical(profile)},'[data-action="inventory-tab"][data-tab="seeds"]')
      }
      draw();return
    }
    if (action==='experiment' || action==='corner') {
      branch=action;actions.command({type:'tutorialBranch',branch:action});mode(action==='experiment'?'breed':'build');return
    }
    if (action==='almanac-tier') {almanacTier=Number(target.dataset.tier);entry=null;draw();return}
    if (action==='almanac-tab') {
      const species=target.dataset.entry as Species
      if(target.dataset.tab==='traits'&&visibleSpecies(view.state,species))
        return openDialog({kind:'traits',species,rarity:catalog.rarity},trigger+'[data-tab="traits"]')
      almanacTab='plant';draw();return
    }
    if (action==='entry') {
      entry=target.dataset.entry as Species
      if(!visibleSpecies(view.state,entry))
        return openDialog({kind:'locked',species:entry,rarity:catalog.rarity},trigger+`[data-entry="${entry}"]`)
      draw()
      const detail=host.querySelector<HTMLElement>('.wg03-page[data-stage-scroll="right"]')
      detail?.scrollTo(0,0)
      if (window.matchMedia('(orientation: portrait)').matches) detail?.scrollIntoView({block:'start'})
      return
    }
    if (action === 'helper' || action === 'collection' || action === 'journal' || action === 'decor') {
      if (action==='decor' && !decorUnlocked(view.state)) return
      return showOverlay(action === overlay ? null : action)
    }
    if ((action==='close' && overlay) || action==='exit-build') return showOverlay(null)
    if (action === 'chapter') { chapter = Number(target.dataset.id); draw(); return }
    if (action === 'decor-slot') { if (target.dataset.id) pickDecor(target.dataset.id); return }
    if (action === 'decor-type') { decorChoice = {newType:target.dataset.id as DecorType}; updateDecor(); return }
    if (action === 'decor-item') { decorChoice = {id:Number(target.dataset.id)}; updateDecor(); return }
    if (action === 'cancel-decor') { decorChoice = null; updateDecor(); return }
    if (action === 'store-decor') return run({type:'storeDecor',id:Number(target.dataset.id)})
    if (action === 'confirm-decor' && slot && decorChoice) {
      const replaceId = target.dataset.occupant ? Number(target.dataset.occupant) : null
      const choice = decorChoice
      decorChoice = null
      run('newType' in choice ? {type:'buyDecor',decor:choice.newType,slot,replaceId} :
        {type:'placeDecor',id:choice.id,slot,replaceId})
      updateDecor()
      return
    }
    if (action === 'upgrade-basket') return run({type:'upgradeBasket',target:Number(target.dataset.level)})
    if (action === 'automation-toggle') {
      const key=target.dataset.setting as 'enabled'|'replant'|'extractPollinated'|'sellSeeds'|'sellFruit'
      return run({type:'setAutomation',settings:{...view.state.automation,[key]:!view.state.automation[key]}})
    }
    if (action === 'sound') return run({type:'sound',muted:!view.state.muted})
    if (action === 'export-save') return actions.exportSave()
    if (action === 'upgrade-helper') {
      const level = Number(target.dataset.level)
      if (level >= 1 && level <= 5) run({type:'upgradeHelper',target:level as BedLevel})
      return
    }
    if (action === 'buy-auto-sell') return run({type:'buyAutoSell'})
    if (action === 'mode') { mode(target.dataset.mode as Mode); return }
    if (action === 'seed') {
      stock=target.dataset.profile?JSON.parse(target.dataset.profile):undefined
      chosen=target.dataset.seed as Species; returnId=null
      if (selected!==null && plot?.open && !plot.plant) {
        const result=actions.command(repeatPlanting && stock ? {type:'repeatPlant',plot:selected,species:chosen,stock} : {type:'plant',plot:selected,species:chosen,stock})
        if (result.ok) {
          showRewards(result.events)
          if (repeatPlanting && stock && availableStock(view.state,chosen,stock)>0) actions.changeView({mode:'plant',selected:null,sunflower:false})
          else { chosen=null; stock=undefined; repeatPlanting=false; actions.changeView({mode:'garden',selected:null,sunflower:false}) }
        } else notice=(t() as Record<string,string>)[result.reason] ?? t().error
        draw();return
      }
      actions.changeView({sunflower:chosen==='sunflower'});draw();return
    }
    if (action === 'cancel-return') { returnId = null; draw(); return }
    if (action === 'return') { returnId = Number(target.dataset.id); draw(); return }
    if (action === 'sell') return run({type:'sell'})
    if (action === 'center') {
      if (!(event instanceof PointerEvent) || event.pointerType!=='touch') actions.center()
      return
    }
    if (action === 'zoomIn') return actions.zoom(1)
    if (action === 'zoomOut') return actions.zoom(-1)
    if (action === 'close' || action === 'cancel') return mode('garden')
    if (action === 'move' && selected !== null) { actions.changeView({mode:'build',selected,moveFrom:selected}); return }
    if (action === 'bed-settings' && selected !== null) { actions.changeView({mode:'build',selected}); return }
    if (action === 'dig' && selected !== null) { actions.changeView({mode:'garden',selected,shovel:true}); return }
    if (selected === null || !plot) return
    if(action==='plant-protect' && plot.plant?.id===Number(target.dataset.id)) {
      return run({type:'protectPlant',id:plot.plant.id,enabled:!view.state.protectedPlants.includes(plot.plant.id)})
    }
    if(action==='plot-mode') return run({type:'plotTemplate',plots:[selected],mode:target.dataset.mode as PlotMode})
    if(action==='plot-harvest' || action==='plot-replant') {
      const policy={...(plot.policy ?? defaultPolicy)}
      if(action==='plot-harvest') policy.harvest=!policy.harvest
      if(action==='plot-replant' && plot.plant) policy.replant=policy.replant ? null :
        {species:plot.plant.species,profile:{rarity:plot.plant.rarity,plus:plot.plant.plus,minus:plot.plant.minus}}
      return run({type:'plotPolicy',plot:selected,policy})
    }
    if (action === 'emergencyRadish') return run({type:'emergencyRadish',plot:selected})
    if (action === 'clear' && !window.confirm(`${t().confirmClear} ${expansionCost(view.state)} ◈`)) return
    if(action==='harvest') return run({type:'harvest',plot:selected,expectedId:Number(target.dataset.id),cycle:Number(target.dataset.cycle)})
    if(action==='cleanup') {
      run({type:'cleanup',plot:selected,expectedId:Number(target.dataset.id)})
      return
    }
    if (action === 'clear' || action === 'upgrade') {
      if (action==='upgrade' && (Number(target.dataset.plot)!==selected || Number(target.dataset.level)!==plot.level ||
          target.dataset.plant!==String(plot.plant?.id ?? ''))) return
      run({type:action,plot:selected})
      if (action==='clear') actions.changeView({mode:'garden',selected:null})
      return
    }
  })
  const controller:UI = {
    market(){if(view.menu || settings)return;showOverlay('market')},
    bridge(){
      if (view.menu || settings) return
      openIsland('bridge')
      actions.focusBridge()
    },
    helper(){if(view.menu || settings)return;showOverlay('helper')},
    inspect(index) {
      if (view.menu || settings || overlay || view.mode!=='garden' || view.shovel ||
        !plotIndices(view.state.activeIsland).includes(index)) return
      mode('garden',false,index)
    },
    nursery(){if(view.menu || settings)return;showOverlay('evolution')},
    notify: showRewards,
    pickDecor,
    render(next, storageWarning) { view=next;branch=next.state.tutorialBranch;warning=storageWarning; draw() },
    pick(index) {
      if (!view || view.menu || settings || overlay) return
      if(view.bedPicker){
        const {species,profile}=view.bedPicker
        if(!plotIndices(view.state.activeIsland).includes(index))return
        const issue=stockPlantingIssue(view.state,index,species,profile)
        if(issue){notice=(t() as Record<string,string>)[issue]??evolutionErrors[view.state.lang][issue]??t().occupied;draw();return}
        const result=actions.command({type:'plant',plot:index,species,stock:profile})
        if(result.ok){mode('garden');showRewards(result.events)}
        else {notice=(t() as Record<string,string>)[result.reason]??t().error;draw()}
        return
      }
      if (inspecting) { controller.inspect(index); return }
      confirmId=null
      if (view.shovel) { actions.select(index); return }
      const plot = view.state.plots[index]

      if (view.mode==='garden' && plot.plant?.lives===0) {
        run({type:'cleanup',plot:index,expectedId:plot.plant.id})
        return
      }

      if (view.mode === 'garden' && !plot.plant) {
        actions.changeView({mode:plot.open?'plant':'build',selected:index}); return
      }
      if (view.mode === 'garden' && plot.plant?.readySince != null) {
        run({type:'harvest',plot:index,expectedId:plot.plant.id,cycle:plot.plant.lives})
        return
      }
      if (view.mode === 'build' && view.moveFrom !== null) {
        const from = view.moveFrom
        run({type:'move',from,to:index})
        actions.changeView({mode:view.mode,selected:index,moveFrom:null})
        return
      }
      if (view.mode === 'plant' && plot.open) {
        if (returnId !== null) {
          if (!plot.plant) { run({type:'return',plot:index,id:returnId}); returnId = null }
          else notice = t().occupied
          actions.select(index)
          return
        }
        if (!chosen || canRecoverGarden(view.state)) { actions.select(index); return }
        if (plot.plant) {
          notice=t().occupied
          draw()
          return
        } else {
          run(repeatPlanting && stock ? {type:'repeatPlant',plot:index,species:chosen,stock} : {type:'plant',plot:index,species:chosen,stock})
          if (stock && availableStock(view.state,chosen,stock)===0) {
            chosen=null; stock=undefined; repeatPlanting=false
            actions.changeView({mode:'garden',selected:null,sunflower:false})
            return
          }
        }
      }
      if (view.mode==='garden') bedTab='plant'
      actions.select(index)
    }
  }
  return controller
}

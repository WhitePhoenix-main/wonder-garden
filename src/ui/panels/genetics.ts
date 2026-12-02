import { breedingRecipes, speciesInfo } from '../../game/config'
import { reactionHasSymbiosis, researchStatus } from '../../game/queries'
import type { GameState, Species } from '../../game/model'
import { uiIcon } from '../art'
import { portrait } from '../specimens'
import { plantName } from '../strings'
import { greenhousePanel } from './evolution'
import { recipeCard, resonanceNames } from './recipes'
import { mysteryPortrait, specimenName, stageButton, tierBadge } from './stage03'

export type GeneticsTab = 'selection' | 'recipes' | 'experiments'

export function geneticsPanel(s: GameState, tab: GeneticsTab, recipeId: string, parents: number[]) {
  const ru = s.lang === 'ru'
  const name = (id: Species) => plantName(s.lang,id)
  const routes = breedingRecipes.map(recipe => researchStatus(s, recipe.result, recipe.id))
    .filter(status => !status.recipe.alternate || status.observed || status.labelKnown)
  const status = routes.find(({recipe}) => recipe.id === recipeId) ?? routes[0]
  const r = status.recipe
  const hybridKnown = s.revealed.includes(r.result)
  const routeTitle = status.labelKnown ? name(r.result) : status.observed
    ? resonanceNames[r.result][ru?0:1] : ru ? 'Неизвестный вид' : 'Unknown species'
  const tabs: [GeneticsTab,string,string][] = [
    ['selection','menu_sprout',ru?'Селекция':'Breeding'],
    ['recipes','guide',ru?'Рецепты':'Recipes'],
    ['experiments','genetics',ru?'Опыты':'Experiments']
  ]
  const tabBar = `<div class="wg03-tabs">${tabs.map(([id,icon,label]) => stageButton('genetics-tab',uiIcon(icon)+label,
    `data-tab="${id}" aria-pressed="${tab===id}"`)).join('')}</div>`
  const book = (left:string,right:string) => `${tabBar}<div class="wg03-book" data-genetics-tab="${tab}">
    <section class="wg03-page" data-stage-scroll="left">${left}</section>
    <section class="wg03-page" data-stage-scroll="right">${right}</section></div>`
  if (tab==='experiments') {
    const [controls,results]=greenhousePanel(s,parents)
    return book(`<h2>${ru?'Генетические опыты':'Genetic experiments'}</h2>${controls}
      ${stageButton('storage',uiIcon('greenhouse')+(ru?'Хранилище растений':'Stored plants'))}`,
      `<h2>${ru?'Исследования':'Research'}</h2>${results}
      <details data-stage-details="compatibility"><summary>${ru?'Журнал совместимости':'Compatibility journal'}</summary>${compatibility(s)}</details>`)
  }
  if (tab==='recipes') {
    return book(`<h2>${ru?'Рецепты гибридов':'Hybrid recipes'}</h2>
      <div class="wg03-recipe-list">${routes.map((item) => {
        const {recipe} = item
        const title = item.labelKnown ? name(recipe.result) : item.observed
          ? resonanceNames[recipe.result][ru?0:1] : ru?'Неизвестное направление':'Unknown route'
        return stageButton('genetics-recipe',(s.revealed.includes(recipe.result) ? portrait(recipe.result) : uiIcon('lock'))+
          `<span>${title}${recipe.alternate ? `<small>${ru?'Альтернативный рецепт':'Alternate recipe'}</small>` : ''}</span>`+
          tierBadge(s.lang,speciesInfo[recipe.result].generation),`data-id="${recipe.id}" aria-pressed="${r.id===recipe.id}"`)
      }).join('')}</div>`,
      `<h2>${routeTitle}</h2>${recipeCard(s,r,null)}
      ${stageButton('genetics-tab',uiIcon('continue')+(ru?'К селекции':'Open breeding'),`data-tab="selection" class="wg03-primary"`)}`)
  }

  const sample = (species:Species, tag:string) => {
    const known = status.labelKnown || status.observed || s.planted.includes(species)
    return `<article class="wg03-parent">
      <b class="wg03-ribbon">${tag}</b>${known ? specimenName(s.lang,species) : mysteryPortrait()+`<strong>???</strong>`}
      ${known ? tierBadge(s.lang,speciesInfo[species].generation) : ''}
      ${known ? `<span class="wg03-parent-stock">${uiIcon('continue')}${ru?'В саду':'In garden'} · ${s.plots.filter(p=>p.plant?.species===species && p.plant.lives).length}</span>` : ''}
      </article>`
  }
  const plantPlot = status.activePlots[0]
  const garden = stageButton('garden-home',uiIcon('continue')+(ru?'В сад':'To garden'),'class="wg03-primary"')
  const action = status.batchId !== undefined
    ? stageButton('research-batch',uiIcon('basket')+(ru?'Открыть опылённый урожай':'Open pollinated harvest'),`data-id="${status.batchId}" class="wg03-primary"`)
    : plantPlot !== undefined
      ? stageButton('genetics-plot',uiIcon('continue')+(ru?'Перейти к грядке':'Go to bed'),`data-id="${plantPlot}" class="wg03-primary"`)
      : garden
  const showChance = status.observed || status.labelKnown
  const pct = new Intl.NumberFormat(s.lang,{style:'percent',maximumFractionDigits:1})
  const chances = showChance ? `<div class="wg03-odds">
    <div><span>${uiIcon('seeds')}${ru?'Семя гибрида':'Hybrid seed'}</span><b>${pct.format(status.chance)}</b></div>
    <div><span>${ru?'Без гибрида':'No hybrid'}</span><b>${pct.format(1-status.chance)}</b></div>
    <div><span>${ru?'До гарантии':'Until guarantee'}</span><b>${status.chance >= 1 ? 1 : Math.max(1,status.pity-status.failures)}</b></div>
  </div>` : ''
  const {tier,current,required,unlocked} = status.progress
  const setup = status.labelKnown || status.observed ? `<p class="wg03-note">${ru?'Грядка матери':'Mother’s bed'} ≥ ${r.minBedLevel}
    ${unlocked ? '' : `<br>${ru?'Требования тира':'Tier requirements'} ${tier} · ${ru?'Виды':'Species'} ${current.species}/${required.species} · ${ru?'Грядки':'Beds'} ${current.plots}/${required.plots}
    · ${ru?'Теплица':'Greenhouse'} ${current.greenhouse}/${required.greenhouse}`}</p>` : ''
  return book(`<h2>${ru?'Растения для опыления':'Plants for pollination'}</h2>
    <div class="wg03-parents" data-parents="${r.neighbors.length+1}">${sample(r.primary,ru?'Мать':'Mother')}
      <span class="wg03-cross" aria-hidden="true">×</span>
      ${r.neighbors.map((id,i)=>sample(id,r.neighbors.length===1 ? (ru?'Донор':'Donor') : (ru?'Донор ':'Donor ')+(i+1))).join('')}</div>
    <div class="wg03-selection-guide"><p class="wg03-note">${ru?'Посадите мать и доноров на соседние по стороне грядки. Опыление происходит автоматически.':'Plant the mother and donors in beds that share an edge. Pollination is automatic.'}</p>
    ${setup}</div>`,
    `<h2>${ru?'Возможный результат':'Possible outcome'}</h2>
    <div class="wg03-preview">${hybridKnown ? portrait(r.result) : mysteryPortrait()}
    <strong>${hybridKnown ? name(r.result) : ru?'Новый гибрид':'New hybrid'}</strong></div>
    ${chances}<p class="wg03-note wg03-selection-status">${status.batchId!==undefined ? (ru?'Партия готова к извлечению семян.':'The batch is ready for seed extraction.')
      : plantPlot!==undefined ? (ru?'Опыление активно. Соберите урожай с материнского растения.':'Pollination is active. Harvest the mother plant.')
        : (ru?'Соберите урожай матери и извлеките семена из опылённой партии.':'Harvest the mother plant and extract seeds from the pollinated batch.')}</p>
    ${action}`)
}

function compatibility(s: GameState) {
  const ru = s.lang === 'ru'
  const names = ru
    ? {none:'Нет реакции',symbiosis:'Симбиоз',resonance:'Генетический резонанс',strong:'Сильный резонанс'}
    : {none:'No reaction',symbiosis:'Symbiosis',resonance:'Genetic resonance',strong:'Strong resonance'}
  const observed = Object.entries(s.research.combinations)
  if (!observed.length) return `<p>${ru?'Посадите растения рядом, чтобы изучить их взаимодействие.':'Plant neighbors to study their interactions.'}</p>`
  const name = (species:Species) => plantName(s.lang,species)
  return `<p>${ru?'Материнское растение указано первым.':'The mother is listed first.'}</p>
    <div class="collection-matrix"><table><thead><tr><th>${ru?'Мать / донор':'Mother / donor'}</th>${s.planted.map(id=>`<th>${name(id)}</th>`).join('')}</tr></thead>
    <tbody>${s.planted.map(mother=>`<tr><th>${name(mother)}</th>${s.planted.map(donor=>{
      const reaction=s.research.combinations[mother+'+'+donor]
      return `<td>${reaction ? names[reaction] : '—'}</td>`
    }).join('')}</tr>`).join('')}</tbody></table></div>
    ${observed.map(([pair, reaction])=>{
      const [mother,...donors] = pair.split('+') as Species[]
      const extra = reactionHasSymbiosis(pair) && reaction !== 'symbiosis' ? ' · '+names.symbiosis : ''
      return `<p><b>${name(mother)} ← ${donors.map(name).join(' + ')}</b><br>${names[reaction]}${extra}</p>`
    }).join('')}`
}

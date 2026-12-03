import { breedingRecipes, speciesInfo } from '../../game/config'
import { traits } from '../../game/genetics'
import { greenhouseTime } from '../../game/greenhouse'
import { reactionHasSymbiosis, researchStatus } from '../../game/queries'
import type { GameState, Species } from '../../game/model'
import { uiIcon } from '../art'
import { portrait, describe, field } from '../specimens'
import { plantName } from '../strings'
import { greenhousePanel } from './evolution'
import { recipeCard, resonanceNames } from './recipes'
import { stageButton, tierBadge } from './stage03'

export type GeneticsTab = 'selection' | 'recipes' | 'experiments'

export function geneticsPanel(s: GameState, tab: GeneticsTab, recipeId: string, parents: number[], samples:readonly (Species|null)[]=[null,null]) {
  const ru = s.lang === 'ru'
  const name = (id: Species) => plantName(s.lang,id)
  const ready=!!samples[0]&&!!samples[1]
  const book = (left:string,right:string) => `<div class="wg03-book" data-genetics-tab="${tab}" data-pair="${ready}">
    <section class="wg03-page" data-stage-scroll="left">${left}</section>
    <section class="wg03-page" data-stage-scroll="right">${right}</section></div>`
  if (tab==='experiments') {
    const [controls,results]=greenhousePanel(s,parents)
    const current=s.crosses.find(c=>!c.collected)
    const lab=current ? `<h2>${ru?'Родители опыта':'Experiment parents'} #${current.id}</h2>
      <div class="wg03-parents">${current.parentProfiles.map((p,i)=>`<article class="wg03-parent">
        <b class="wg03-ribbon">${ru?'Родитель':'Parent'} ${i?'B':'A'}</b>${portrait(current.species)}
        <strong>${name(current.species)} #${current.parents[i]}</strong><small>${describe(s.lang,p)}</small></article>`).join('<span class="wg03-cross">×</span>')}</div>
      <details data-stage-details="lab-controls"><summary>${ru?'Новый опыт и улучшения':'New experiment and upgrades'}</summary>${controls}</details>`
      : `<h2>${ru?'Новый эксперимент':'New experiment'}</h2>${controls}`
    const heading=current ? (current.readyAt>greenhouseTime(s)?(ru?'Исследование в процессе':'Research in progress'):(ru?'Семя готово':'Seed ready')) : (ru?'Результаты опытов':'Experiment results')
    return book(`${lab}
      ${stageButton('storage',uiIcon('greenhouse')+(ru?'Хранилище растений':'Stored plants'))}`,
      `<h2>${heading}</h2>${results}
      <details data-stage-details="compatibility"><summary>${ru?'Журнал совместимости':'Compatibility journal'}</summary>${compatibility(s)}</details>`)
  }
  if (tab==='recipes') {
    const routes = breedingRecipes.map(recipe => researchStatus(s,recipe.result,recipe.id))
      .filter(status => !status.recipe.alternate || status.observed || status.labelKnown)
    const status = routes.find(({recipe}) => recipe.id === recipeId) ?? routes[0]
    const r = status.recipe
    const routeTitle = status.labelKnown ? name(r.result) : status.observed
      ? resonanceNames[r.result][ru?0:1] : ru ? 'Неизвестный вид' : 'Unknown species'
    const opened=routes.filter(item=>item.labelKnown).length
    return book(`<h2>${ru?'Рецепты гибридов':'Hybrid recipes'}</h2>
      <p class="wg03-recipe-caption">${ru?`Открыто ${opened} из ${routes.length}`:`Unlocked ${opened} of ${routes.length}`}</p>
      <div class="wg03-recipe-list">${routes.map((item) => {
        const {recipe} = item
        const title = item.labelKnown ? name(recipe.result) : item.observed
          ? resonanceNames[recipe.result][ru?0:1] : ru?'Скрытый рецепт':'Hidden recipe'
        return stageButton('genetics-recipe',(item.labelKnown ? portrait(recipe.result) : uiIcon('lock'))+
          `<span>${title}${recipe.alternate ? `<small>${ru?'Альтернативный рецепт':'Alternate recipe'}</small>` : ''}</span>`+
          tierBadge(s.lang,speciesInfo[recipe.result].generation),`data-id="${recipe.id}" aria-pressed="${r.id===recipe.id}"`)
      }).join('')}</div>`,
      `<h2>${routeTitle}</h2><p class="wg03-recipe-caption">${status.labelKnown?(ru?'Рецепт открыт':'Recipe unlocked'):(ru?'Рецепт скрыт':'Hidden recipe')}</p>${!status.labelKnown?`<div class="wg03-outcome-art"><span aria-hidden="true">?</span><strong>${tierBadge(s.lang,speciesInfo[r.result].generation)}</strong></div>`:''}${recipeCard(s,r,null,true)}
      ${status.activePlots.length ? stageButton('genetics-plot',ru?'К грядке':'Go to bed',`data-id="${status.activePlots[0]}"`) : ''}
      ${stageButton('genetics-tab',uiIcon('continue')+(ru?'К селекции':'Open breeding'),`data-tab="selection" class="wg03-primary"`)}`)
  }

  const gold=(asset:string)=>`<img class="ui-icon" src="/art/cozy-premium/stage03/golden/${asset}.webp" alt="">`
  const profiles=samples.map(id=>id ? s.collection.find(row=>row.species===id)?.profile : undefined)
  const chips=(profile:typeof profiles[number])=>{
    if(!profile) return ''
    const labels=field[s.lang]
    return `<div class="wg03-traits">${traits(profile).map(trait=>
      `<span>${gold(trait==='stable'?'trait-shield':trait==='early'?'trait-hourglass':'trait-leaf')}${labels[trait]}</span>`).join('')}
      ${profile.minus?`<span data-negative>${gold(profile.minus==='slow'?'trait-hourglass':'trait-minus')}${labels[profile.minus]}</span>`:''}</div>`
  }
  const label=ru?'Предпросмотр':'Preview'
  const slot=(id:Species|null,index:number)=>{
    const letter=index?'B':'A'
    const tag=(ru?'Родитель ':'Parent ')+letter
    const action=id ? (ru?'Заменить':'Replace') : (ru?'Выбрать':'Choose')
    const profile=profiles[index]
    const art=id==='solar_strawberry'||id==='blueberry' ? gold('portrait-'+id) : id ? portrait(id) : ''
    return `<article class="wg03-parent"><b class="parent-tag" data-slot="${letter}">${tag}</b>
      ${id ? '<span data-chosen>'+art+'<strong>'+name(id)+'</strong></span>'+tierBadge(s.lang,speciesInfo[id].generation) : '<span class="wg03-placeholder"><img src="/art/cozy-premium/stage03/golden/sprout.webp" alt=""></span><small>'+(ru?'Растение не выбрано':'No plant selected')+'</small>'}
      ${id ? `<span class="wg03-parent-stock">${gold('seed')}${ru?'Семена':'Seeds'}: ${s.seeds[id]+s.variants.filter(p=>p.species===id).reduce((n,p)=>n+p.count,0)}</span>` : ''}
      ${profile && (traits(profile).length || profile.minus) ? `<div class="wg03-selection-traits"><h3>${ru?'Признаки':'Traits'}</h3>${chips(profile)}</div>` : ''}
      ${stageButton('parent-picker',action,`data-slot="${index}" aria-label="${action} · ${tag}"`)}
    </article>`
  }
  return book(`<h2>${ru?(ready?'Выберите родителей для скрещивания':'Выберите родителей'):'Choose parents for breeding'}</h2>
    ${ready?'':`<p class="wg03-selection-note">${ru?'Для предпросмотра скрещивания':'For the breeding preview'}</p>`}
    <div class="wg03-parents">${slot(samples[0],0)}<span class="wg03-cross">×</span>${slot(samples[1],1)}</div>`,
    `<h2>${ru?'Возможный результат':'Possible outcome'}</h2><div class="wg03-preview wg03-outcome-art"><span aria-hidden="true">?</span><strong>${ru?'Новый гибрид':'New hybrid'}</strong></div>
    ${ready?`<div class="wg03-forecast-title"><img src="/art/cozy-premium/stage03/golden/odds-clover.webp" alt=""><b>${ru?'Вероятности результата':'Outcome probabilities'}</b><small>${label}</small></div><div class="wg03-odds">${(ru?['Новый вид','Вариация вида','Один из родителей']:['New species','Variation','One parent']).map((v,i)=>`<div><img class="wg03-odds-icon" src="/art/cozy-premium/stage03/golden/${['hybrid-sprout','variation-sprout','seed'][i]}.webp" alt="">${v}<b>${[20,50,30][i]}%</b></div>`).join('')}</div>`:
    `<p class="wg03-selection-note">${samples.some(Boolean)?(ru?'Выберите второго родителя.':'Choose the other parent.'):(ru?'Выберите двух родителей.':'Choose two parents.')}</p><p class="wg03-selection-note">${ru?'Здесь появится прогноз результата.':'The outcome forecast will appear here.'}</p>`}
    ${ready&&profiles.some(p=>p&&(traits(p).length||p.minus))?`<div class="wg03-inheritance wg03-selection-traits"><h3>${ru?'Признаки родителей':'Parent traits'}</h3>${profiles.map(p=>`<div>${chips(p)}</div>`).join('')}</div>`:''}
    <div class="wg03-cross-actions">${stageButton('preview-cross',ru?'Скрестить':'Cross',`class="wg03-primary cross-cta" lang="${s.lang}"`,!ready)}
    ${ready ? `<img src="/art/cozy-premium/stage03/golden/cross-seed-price.webp" alt="${ru?'1 семя + 1 семя':'1 seed + 1 seed'}">`:''}</div>`)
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

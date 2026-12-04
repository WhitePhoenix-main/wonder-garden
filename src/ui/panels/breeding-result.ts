import { breedingRecipes, speciesInfo } from '../../game/config'
import type { BreedingOutcome, GameState, Species } from '../../game/model'
import { traits } from '../../game/genetics'
import { allSeedPacks, availableStock } from '../../game/stock-policy'
import { uiIcon } from '../art'
import { field, portrait } from '../specimens'
import { plantName } from '../strings'
import { plantMetrics, rarityBadge, stageButton, tierBadge, traitChips } from './stage03'

export function breedingResult(s:GameState, recorded:readonly BreedingOutcome[], pending:Species|undefined) {
  const ru=s.lang==='ru'
  const outcome = recorded[0] ?? (pending && pendingDiscovery(s,pending))
  if (!outcome) return ''
  const {kind,species,seed,parents}=outcome
  const name=plantName(s.lang,species)
  const title={
    discovery:ru?'Новый вид открыт!':'New species discovered!',
    variation:ru?'Новая вариация!':'New variation!',
    known:ru?'Получен известный вид':'A known species',
    failed:ru?'Эксперимент не удался':'Experiment unsuccessful'
  }[kind]
  const failed=kind==='failed'
  const variation=kind==='variation'
  const showParents=parents.length>0 && !failed
  const artwork=failed?'outcome-wilted-sprout':species==='solar_strawberry'?'outcome-solar-strawberry':species==='moonberry'?'outcome-moonberry':null
  const next=recorded.length>1
  const separateContinue=next||failed
  const close=stageButton('later','×',`class="dialog-x" aria-label="${ru?'Закрыть':'Close'}" ${separateContinue?'':'data-focus-result'}`)
  const done=separateContinue ? stageButton('later',next?(ru?'Следующий результат':'Next result'):(ru?'Продолжить':'Continue'),
    `class="wg03-result-dismiss${failed?' wg03-primary':''}" data-focus-result`) : ''
  const received=seed ? `<div class="wg03-received"><span>${ru?'Получено семян':'Seeds received'}</span>
    <b><img src="/art/cozy-premium/stage03/golden/seed.webp" alt="">×${seed.count}</b></div>` : ''
  const hasTraits=seed&&(traits(seed).length>0||seed.minus)
  const inherited=new Set(outcome.parentProfiles?.flatMap(p=>[...traits(p),p.minus]))
  const features=seed ? [...traits(seed),seed.minus].filter(t=>t!==null) : []
  const labels=field[s.lang]
  return `<div class="wg03 wg03-result-screen">
    <section class="wg03-result" role="dialog" aria-modal="true" aria-labelledby="wg03-result-title" data-result-kind="${kind}">
      ${close}
      <div class="wg03-sign"><h1 id="wg03-result-title">${title}</h1></div>
      <div class="wg03-result-body" data-stage-scroll="result">
        <div class="wg03-result-plant">
          <div class="wg03-result-art" data-art="${artwork??'portrait'}">${artwork ? `<img src="/art/cozy-premium/stage03/${artwork}.png" alt="">` : portrait(species)}</div>
          ${failed?'':`<div class="wg03-result-label">${kind==='known'?'':`<h2>${name}</h2>`}
            <div>${tierBadge(s.lang,speciesInfo[species].generation)} ${seed?rarityBadge(s.lang,seed):''}</div></div>`}
        </div>
        ${showParents ? `<div class="wg03-result-parents"><h3>${ru?'Родители':'Parents'}</h3>
          <div class="wg03-result-lineage">${parents.map(id=>`<figure>${portrait(id)}<figcaption>${plantName(s.lang,id)}</figcaption></figure>`)
            .join('<span class="wg03-result-plus" aria-hidden="true">+</span>')}</div></div>` : ''}
        <div class="wg03-result-facts">${failed ? `
          <img class="wg03-result-flask" src="/art/cozy-premium/stage03/golden/menu-recipes.webp" alt="">
          <h2>${ru?'Скрещивание не дало стабильного результата.':'The cross yielded no stable result.'}</h2>
          <p>${ru?'Следующая попытка учитывает прогресс до гарантии.':'Your next attempt counts toward the guarantee.'}</p>`
          : seed ? `${kind==='known'?`<h2>${name}</h2>`:received+`<h3>${variation?(ru?'Сравнение с базовым видом':'Compared with the base species'):(ru?'Характеристики':'Characteristics')}</h3>`}
          ${plantMetrics(s.lang,species,seed,variation)}
          ${hasTraits?`<div class="wg03-result-traits"><h3>${ru?'Гены и признаки':'Genes and traits'}</h3>${traitChips(s.lang,seed,true)}
            ${outcome.parentProfiles ? `<p>${ru?'Унаследовано':'Inherited'} · ${features.filter(t=>inherited.has(t)).map(t=>labels[t]).join(', ')||'—'}</p>
            <p>${ru?'Новые признаки':'New traits'} · ${features.filter(t=>!inherited.has(t)).map(t=>labels[t]).join(', ')||'—'}</p>` : ''}</div>`:''}
          ${kind==='known'?received:''}`
          : `<p>${ru?'Вид записан в альманах.':'This species is recorded in the almanac.'}</p>`}</div>
      </div>
      <div class="wg03-result-actions">${!failed ? stageButton('reward-almanac',uiIcon('guide')+(ru?'В альманах':'To almanac'),`data-seed="${species}"`) : ''}
        ${seed ? stageButton('plant-reward',uiIcon('menu_sprout')+(ru?'Посадить':'Plant'),`data-seed="${species}" data-profile='${JSON.stringify(seed)}' class="wg03-primary"`,availableStock(s,species,seed)===0) : ''}
        ${done}</div>
    </section>
  </div>`
}

function pendingDiscovery(s:GameState,species:Species):BreedingOutcome {
  // Legacy saves identify the discovery by species alone.
  const packs=allSeedPacks(s).filter(p=>p.species===species&&p.count>0)
  const routes=breedingRecipes.filter(r=>r.result===species && s.research.recipes[r.id]?.successes)
  return {kind:'discovery',species,parents:routes.length===1 ? [routes[0].primary,...routes[0].neighbors] : [],
    seed:packs.length===1?{...packs[0],count:1}:undefined}
}

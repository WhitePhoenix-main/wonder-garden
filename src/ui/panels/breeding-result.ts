import { breedingRecipes, speciesInfo } from '../../game/config'
import { common, stockCount } from '../../game/genetics'
import type { BreedingOutcome, GameState, Species } from '../../game/model'
import { uiIcon } from '../art'
import { portrait } from '../specimens'
import { plantName } from '../strings'
import { mysteryPortrait, plantMetrics, rarityBadge, stageButton, tierBadge, traitChips } from './stage03'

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
    failed:ru?'Гибрид не получен':'No hybrid this time'
  }[kind]
  const next=recorded.length>1
  const done=stageButton('later',next ? (ru?'Следующий результат':'Next result') : (ru?'Продолжить':'Continue'),
    'class="wg03-result-dismiss" data-focus-result')
  return `<div class="wg03 wg03-result-screen">
    <section class="wg03-result" role="dialog" aria-modal="true" aria-labelledby="wg03-result-title" data-result-kind="${kind}" data-stage-scroll="result">
      <div class="wg03-sign"><h1 id="wg03-result-title">${title}</h1></div>
      <div class="wg03-result-body">
        ${parents.length ? `<div class="wg03-result-parents"><h3>${ru?'Родители':'Parents'}</h3>
          ${parents.map(id=>`<figure>${portrait(id)}<figcaption>${plantName(s.lang,id)}</figcaption></figure>`).join('')}</div>` : ''}
        <div class="wg03-result-plant">${seed ? portrait(species) : mysteryPortrait()}
          ${seed ? `<h2>${name}</h2><div>${tierBadge(s.lang,speciesInfo[species].generation)} ${rarityBadge(s.lang,seed)}</div>` : ''}</div>
        <div class="wg03-result-facts">${seed ? `<h2>${uiIcon('seeds')}${ru?'Получено семян':'Seeds received'} ×${seed.count}</h2>
          ${plantMetrics(s.lang,species,seed)}${traitChips(s.lang,seed)}` :
          `<p>${ru?'Из этой партии не получилось получить семя гибрида. Следующая попытка учитывает прогресс до гарантии.':'This batch yielded no hybrid seed. Your next attempt counts toward the guarantee.'}</p>`}</div>
      </div>
      <div class="wg03-result-actions">${seed ? stageButton('reward-almanac',uiIcon('guide')+(ru?'В альманах':'To almanac'),`data-seed="${species}"`) : ''}
        ${seed ? stageButton('plant-reward',uiIcon('continue')+(ru?'Посадить':'Plant'),`data-seed="${species}" class="wg03-primary"`,stockCount(s,species,seed)===0) : ''}
        ${done}</div>
    </section>
  </div>`
}

function pendingDiscovery(s:GameState,species:Species):BreedingOutcome {
  const profile=s.seeds[species] ? common : s.variants.find(seed=>seed.species===species) ?? common
  const route=breedingRecipes.find(r=>r.result===species && s.research.recipes[r.id]?.successes)
  // Older saves record the discovery, while the original result count was one seed.
  return {kind:'discovery',species,parents:route ? [route.primary,...route.neighbors] : [],seed:{species,rarity:profile.rarity,plus:profile.plus,minus:profile.minus,count:1}}
}

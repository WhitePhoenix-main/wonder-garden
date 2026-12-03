import { auras, breedingRecipes, isHybrid, speciesIds, speciesInfo } from '../../game/config'
import { availableTraits, common, plantStats } from '../../game/genetics'
import { rarities, type GameState, type Species, type Rarity } from '../../game/model'
import { researchStatus, seedUnlocked } from '../../game/queries'
import { uiIcon } from '../art'
import { describe, field, plantDescriptions, portrait } from '../specimens'
import { plantName, words } from '../strings'
import { recipeCard, recipeKnown } from './recipes'
import { mysteryPortrait, plantMetrics, rarityBadge, stageButton, tierBadge, tierFilters, traitChips } from './stage03'

export interface CatalogFilters {tier:number; rarity:Rarity|'all'; opened:boolean; locked:boolean}
export const catalogDefaults=():CatalogFilters=>({tier:0,rarity:'all',opened:true,locked:true})
export const visibleSpecies=(s:GameState,id:Species)=>s.planted.includes(id)||seedUnlocked(s,id)

export type AlmanacTab = 'plant' | 'traits'

export function almanacPanel(s:GameState, tier:number, entry:Species|null, tab:AlmanacTab, filters:CatalogFilters=catalogDefaults()) {
  const ru = s.lang==='ru'
  const w = words[s.lang]
  const f = field[s.lang]
  const name = (id:Species) => plantName(s.lang,id)
  const known = (id:Species) => visibleSpecies(s,id)
  const filtered = speciesIds.filter(id=>(!tier || speciesInfo[id].generation+1===tier) &&
    (known(id)?filters.opened:filters.locked) && (filters.rarity==='all'||known(id)&&s.collection.some(row=>row.species===id&&row.rarity===filters.rarity)))
  const tools=stageButton('catalog-filters',ru?'Фильтры':'Filters')+stageButton('catalog-progress',ru?'Прогресс':'Progress')
  if(!filtered.length)return `<div class="wg03-tabs">${tools}</div><div class="wg03-book"><section class="wg03-page"><h2>${ru?'Ничего не найдено':'No results found'}</h2>${stageButton('catalog-reset',ru?'Сбросить фильтры':'Reset filters')}</section></div>`
  const id = entry && filtered.includes(entry) ? entry : filtered.find(id=>s.planted.includes(id)) ?? filtered.find(known) ?? filtered[0]
  const info = speciesInfo[id]
  const {profile}=studiedProfiles(s,id,filters.rarity)
  const recipe=catalogRecipe(id)
  const completed = s.planted.length
  const tiers = tierFilters(s.lang,'almanac-tier',tier,`${ru?'Все':'All'} (${speciesIds.filter(known).length}/${speciesIds.length})`)
  const tabs: [AlmanacTab,string,string][] = [
    ['plant','continue',ru?'О растении':'About the plant'],['traits','genetics',ru?'Гены и признаки':'Genes and traits']
  ]
  return `<div class="wg03-tabs">${tiers}${tools}</div><div class="wg03-book wg03-almanac">
    <section class="wg03-page" data-stage-scroll="left">
      <div class="wg03-plant-grid">${filtered.map(species=>stageButton('entry',
        (known(species) ? portrait(species) : mysteryPortrait())+`<strong>${known(species)?name(species):'???'}</strong>`+
        tierBadge(s.lang,speciesInfo[species].generation)+(s.planted.includes(species)?`<i class="wg03-studied" aria-label="${w.studied}">✓</i>`:''),
        `data-entry="${species}" aria-pressed="${species===id}"`)).join('')}</div>
      <p class="wg03-collection-total">${ru?'Изучено видов':'Species studied'} <b>${completed}/${speciesIds.length}</b> · ${ru?'Редкости':'Rarities'} <b>${s.collection.length}/${speciesIds.length*rarities.length}</b></p>
    </section>
    <section class="wg03-page" data-stage-scroll="right">
      <h2>${known(id)?name(id):(ru?'Неизвестное растение':'Unknown plant')}</h2>
      <div class="wg03-specimen">
        ${known(id)?portrait(id):mysteryPortrait()}
        <div>${tierBadge(s.lang,info.generation)} ${known(id) ? rarityBadge(s.lang,profile) : uiIcon('lock')}
          <p>${known(id)?plantDescriptions[id][ru?0:1]:ru?'Изучайте рецепты гибридов и выращивайте новые виды.':'Study hybrid recipes and grow new species.'}</p></div>
      </div>
      ${known(id) ? `<div class="wg03-subtabs">${tabs.map(([key,icon,label])=>stageButton('almanac-tab',uiIcon(icon)+label,
        `data-tab="${key}" data-entry="${id}" aria-pressed="${key===tab}"`)).join('')}</div>
        ${tab==='plant' ? `${plantMetrics(s.lang,id,profile)}<p class="wg03-note">${info.lifecycle==='single' ?
          (ru?'Один сбор':'Single harvest') : (ru?'Повторный рост':'Regrowth')+' · '+plantStats(id,profile).regrowSec.toFixed(1)+' '+w.sec}
          · ${f.lives} ${plantStats(id,profile).maxLives}</p>${plantRelations(s,id)}`
          : genesCard(s,id,filters.rarity)}`
          : stageButton('open-genetics-recipes',uiIcon('genetics')+(ru?'К рецептам':'View recipes'),`class="wg03-primary" data-recipe="${recipe?.id??''}"`)}
    </section>
  </div>`
}

function plantRelations(s:GameState,id:Species) {
  const ru = s.lang==='ru'
  const w = words[s.lang]
  const name=(species:Species)=>plantName(s.lang,species)
  const related=breedingRecipes.filter(r=>(!r.alternate || researchStatus(s,r.result,r.id).observed) &&
    (r.result===id || recipeKnown(s,r) && (r.primary===id || r.neighbors.includes(id))))
  return `${!isHybrid(id) ? `<p>${ru?'Магазин семян в саду':'Seed shop in the garden'}</p>` : ''}
    ${auras.filter(a=>a.source===id).map(a=>{
      const targets = Array.isArray(a.targets) ? a.targets.map(species=>name(species as Species)).join(', ') : a.targets==='all' ? w.allPlants : w.hybrids
      return `<p>${w.aura} · ${w[a.kind as 'growth'|'price'|'propagation']} ${Math.round(100*a.bonus)}% (${targets})</p>`
    }).join('')}
    ${related.length ? `<details data-stage-details="almanac-recipes"><summary>${ru?'Рецепты с этим растением':'Related recipes'}</summary>
      ${related.map(r=>recipeCard(s,r,null)).join('')}</details>` : ''}`
}

function profileRecords(s:GameState,id:Species,profiles:GameState['collection'][number]['profiles']) {
  if (profiles.length<2) return ''
  const ru = s.lang==='ru'
  const candidates=profiles.map(profile=>({profile, stats:plantStats(id,profile)}))
  const measures=[
    {label:ru?'Самый быстрый первый рост':'Fastest first growth',value:(p:typeof candidates[number])=>-p.stats.growthSec},
    {label:ru?'Наибольший запас сборов':'Highest harvest capacity',value:(p:typeof candidates[number])=>p.stats.maxLives},
    {label:ru?'Самый ценный урожай':'Highest fruit value',value:(p:typeof candidates[number])=>p.stats.fruitPriceMultiplier},
    {label:ru?'Самое стабильное размножение':'Most stable propagation',value:(p:typeof candidates[number])=>p.stats.copyChance}
  ]
  return `<details data-stage-details="almanac-records"><summary>${ru?'Рекорды характеристик':'Trait records'}</summary>
    ${measures.map(({label,value})=>`<p>${label} · ${describe(s.lang,candidates.reduce((a,b)=>value(a)>=value(b)?a:b).profile)}</p>`).join('')}</details>`
}

export function catalogRecipe(id:Species) {
  return breedingRecipes.find(r=>!r.alternate&&r.result===id) ?? breedingRecipes.find(r=>!r.alternate&&(r.primary===id||r.neighbors.includes(id)))
}

function studiedProfiles(s:GameState,id:Species,rarity:CatalogFilters["rarity"]) {
  const rows=s.collection.filter(row=>row.species===id).sort((a,b)=>rarities.indexOf(b.rarity)-rarities.indexOf(a.rarity))
  const profile=rows.find(row=>row.rarity===rarity)?.profile ?? rows[0]?.profile ?? common
  return {rows,profile}
}

export function genesCard(s:GameState,id:Species,rarity:CatalogFilters["rarity"]) {
  const {rows,profile}=studiedProfiles(s,id,rarity)
  const ru=s.lang==="ru", f=field[s.lang]
  return `<div class="wg03-odds wg03-rarity-status">${rarities.map(r=>`<div>${f[r]} <b>${rows.some(p=>p.rarity===r)?'✓':'—'}</b></div>`).join('')}</div>
            <h3>${ru?'Текущий профиль':'Current profile'}</h3>${describe(s.lang,profile)}${traitChips(s.lang,profile)}
            <p class="wg03-note">${ru?'Возможные признаки':'Available traits'} · ${availableTraits(id).map(trait=>f[trait]).join(', ') || '—'}</p>
            <h3>${ru?'Изученные профили':'Studied profiles'}</h3>
            ${rows.length ? rows.map(row=>`<article class="wg03-record"><strong>${describe(s.lang,row.profile)}</strong>
              <p>${ru?'Посадки':'Plantings'} ${row.planted} · ${ru?'Плоды собраны':'Fruit collected'} ${row.harvested}</p>
              <ul>${row.profiles.map(p=>`<li>${describe(s.lang,p)}</li>`).join('')}</ul></article>`).join('')
              : `<p>${ru?'Посадите экземпляр этого вида.':'Plant a specimen of this species.'}</p>`}
            ${profileRecords(s,id,rows.flatMap(row=>row.profiles))}`
}

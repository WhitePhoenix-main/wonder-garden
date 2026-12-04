import { speciesInfo } from '../../game/config'
import { common, plantStats, traits } from '../../game/genetics'
import type { GameState, Lang, Profile, Species } from '../../game/model'
import { basketCount, basketCapacity } from '../../game/queries'
import { leafIcon } from './development'
import { gardenCopy } from '../../runtime/garden-copy'
import { uiIcon } from '../art'
import { field, portrait } from '../specimens'
import { plantName, words } from '../strings'

export type StageScreen = 'genetics' | 'collection' | 'inventory' | 'market' | 'evolution'
export const isStageScreen = (screen: string | null): screen is StageScreen =>
  screen === 'genetics' || screen === 'collection' || screen === 'inventory' || screen === 'market' || screen === 'evolution'

export const stageButton = (action: string, label: string, attrs = '', disabled = false) =>
  `<button type="button" data-action="${action}" ${attrs} ${disabled ? 'disabled' : ''}>${label}</button>`

const roman = ['I', 'II', 'III', 'IV']
export function tierBadge(lang: Lang, generation: number) {
  return `<span class="wg03-tier" data-tier="${generation + 1}">${lang === 'ru' ? 'Тир' : 'Tier'} ${roman[generation]}</span>`
}

export function rarityBadge(lang: Lang, profile: Profile) {
  return `<span class="wg03-rarity" data-rarity="${profile.rarity}">${field[lang][profile.rarity]}</span>`
}

export function traitChips(lang: Lang, profile: Profile, illustrated = false) {
  const icon = (asset: string) => `<img class="ui-icon" src="/art/cozy-premium/stage03/golden/${asset}.webp" alt="">`
  return `<div class="wg03-traits">${traits(profile).map(trait => {
    const marker = illustrated ? icon(trait==='stable'?'trait-shield':trait==='early'?'trait-hourglass':'trait-leaf') : '+ '
    return `<span>${marker}${field[lang][trait]}</span>`
  }).join('')}
    ${profile.minus ? `<span data-negative>${illustrated ? icon(profile.minus==='slow'?'trait-hourglass':'trait-minus') : '− '}${field[lang][profile.minus]}</span>` : ''}</div>`
}

export function plantMetrics(lang: Lang, species: Species, profile: Profile, compareBase=false) {
  const ru = lang === 'ru'
  const stats = plantStats(species, profile)
  const format = new Intl.NumberFormat(lang, {maximumFractionDigits: 1})
  const bases = Object.entries(speciesInfo).map(([id]) => plantStats(id as Species, common))
  const growth=(seconds:number)=>format.format(seconds)+(ru?' с':' s')
  const baseline=compareBase ? plantStats(species,common) : undefined
  const prior=baseline ? [growth(baseline.growthSec),baseline.fruits.join('–'),baseline.ownSeeds.join('–')] : []
  const rows = [
    {icon:'watering', label:ru ? 'Время роста' : 'Growth time', value:stats.growthSec, max:Math.max(...bases.map(p => p.growthSec)), text:growth(stats.growthSec)},
    {icon:'basket', label:ru ? 'Урожайность' : 'Yield', value:stats.fruits[1], max:Math.max(...bases.map(p => p.fruits[1])), text:stats.fruits.join('–')},
    {icon:'seeds', label:ru ? 'Семена за сбор' : 'Seeds per harvest', value:stats.ownSeeds[1], max:Math.max(...bases.map(p => p.ownSeeds[1])), text:stats.ownSeeds.join('–')},
  ]
  return `<dl class="wg03-metrics">${rows.map(({icon,label,value,max,text},index) =>
    `<div><dt>${uiIcon(icon)}${label}</dt><dd><meter aria-label="${label}" value="${value}" min="0" max="${Math.max(value,max)}"></meter><b>${prior[index] && prior[index]!==text ? `<del aria-label="${ru?'Базовое значение':'Base value'} ${prior[index]}">${prior[index]}</del>` : ''}${text}</b></dd></div>`).join('')}</dl>`
}

export function mysteryPortrait() {
  return `<span class="wg03-mystery" aria-hidden="true">${portrait('solar_strawberry')}<b>?</b></span>`
}

export function tierFilters(lang: Lang, action: string, tier: number, all: string, compact=false) {
  return [0,1,2,3,4].map(number => stageButton(action, number ? compact ? roman[number-1] : tierBadge(lang, number - 1) : all,
    `data-tier="${number}" aria-pressed="${tier === number}"`)).join('')
}

export function stageShell(s: GameState, screen: StageScreen, content: string, notices: string, tab='selection') {
  const ru = s.lang === 'ru'
  const copy = gardenCopy[s.lang]
  const labels = {
    genetics: [copy.genetics, ru ? 'Селекция растений' : 'Plant breeding', 'genetics'],
    collection: [ru ? 'Альманах' : 'Almanac', ru ? 'Коллекция растений' : 'Plant collection', 'guide'],
    inventory: [ru ? 'Инвентарь' : 'Inventory', ru ? 'Семена и урожай' : 'Seeds and harvest', 'basket'],
    market: [copy.market, '', 'market'],
    evolution: [copy.nursery, '', 'greenhouse']
  }
  const [title,subtitle,icon] = labels[screen]
  const nav = [
    ['garden-home','menu_sprout',copy.garden],
    ['genetics','genetics',copy.genetics],
    ['evolution','greenhouse',copy.nursery],
    ['collection','guide',labels.collection[0]],
    ['market','market',copy.market]
  ]
  const gold=(key:string)=>`<img class="ui-icon${key==='coin-add'?' wg03-add':''}" src="/art/cozy-premium/stage03/golden/${key}.webp" alt="">`
  const bookNav=[['selection','breeding',ru?'Селекция':'Breeding'],['recipes','recipes',ru?'Рецепты':'Recipes'],['experiments','research',ru?'Исследования':'Research'],['garden','return',ru?'Вернуться в сад':'Return to garden']]
  return `<div class="wg03" data-stage-screen="${screen}">
    <header class="wg03-hud">
      <span class="wg03-xp" aria-disabled="true">${ru?'Опыт':'Experience'}</span>
      <div class="wg03-counters">
        <span class="wg03-count wg03-resource wg03-coins" aria-label="${words[s.lang].coins}">${gold('coin')}<b data-counter="coins">${s.coins.toLocaleString(s.lang)}</b>${gold('coin-add')}</span>
        <span class="wg03-count wg03-resource wg03-crystals" aria-label="${ru?'Кристаллы недоступны':'Crystals unavailable'}">${gold('crystal')} — ${gold('coin-add')}</span><button type="button" class="wg03-count wg03-resource wg03-leaves" data-action="open-development"
          aria-label="${ru?'Листики':'Leaves'}: ${s.development.leaves}">${leafIcon()}${s.development.leaves}</button>
        ${stageButton('inventory',uiIcon('basket')+`<b data-counter="basket">${basketCount(s)}/${basketCapacity(s)}</b>`,
          `class="wg03-count wg03-inventory-shortcut wg03-extra" aria-label="${labels.inventory[0]}" aria-pressed="${screen==='inventory'}"`)}
        ${stageButton('settings',uiIcon('settings'),`class="wg03-settings wg03-extra" aria-label="${words[s.lang].settings}"`)}
      </div>
    </header>
    <div class="wg03-layout">
      <nav class="wg03-nav" aria-label="${words[s.lang].title}">${screen==='genetics' ? bookNav.map(([id,key,label])=>stageButton(id==='garden'?'garden-home':'genetics-tab',gold('menu-'+key)+`<span>${label}</span>`,`data-tab="${id}" aria-current="${id===tab?'page':'false'}"`)).join('') : nav.map(([action,key,label]) =>
        stageButton(action,uiIcon(key)+`<span>${label}</span>`,`aria-current="${action===screen ? 'page' : 'false'}"`)).join('')}</nav>
      <main class="wg03-main" data-stage-scroll="main" aria-labelledby="wg03-title">
        <div class="wg03-sign">${screen==='genetics'?gold('genetics'):uiIcon(icon)}<div><h1 id="wg03-title">${title}</h1><p>${subtitle}</p></div></div>
        ${stageButton('close',uiIcon('close'),`class="wg03-close" aria-label="${words[s.lang].close}"`)}
        ${content}
      </main>
    </div>${notices}</div>`
}

export function specimenName(lang: Lang, species: Species) {
  return portrait(species) + `<strong>${plantName(lang,species)}</strong>`
}

import { speciesInfo } from '../../game/config'
import { common, plantStats, traits } from '../../game/genetics'
import type { GameState, Lang, Profile, Species } from '../../game/model'
import { basketCount, basketCapacity } from '../../game/queries'
import { gardenCopy } from '../../runtime/garden-copy'
import { uiIcon } from '../art'
import { field, portrait } from '../specimens'
import { plantName, words } from '../strings'

export type Stage03Screen = 'genetics' | 'collection' | 'inventory'
export const isStage03 = (screen: string | null): screen is Stage03Screen =>
  screen === 'genetics' || screen === 'collection' || screen === 'inventory'

export const stageButton = (action: string, label: string, attrs = '', disabled = false) =>
  `<button type="button" data-action="${action}" ${attrs} ${disabled ? 'disabled' : ''}>${label}</button>`

const roman = ['I', 'II', 'III', 'IV']
export function tierBadge(lang: Lang, generation: number) {
  return `<span class="wg03-tier" data-tier="${generation + 1}">${lang === 'ru' ? 'Тир' : 'Tier'} ${roman[generation]}</span>`
}

export function rarityBadge(lang: Lang, profile: Profile) {
  return `<span class="wg03-rarity" data-rarity="${profile.rarity}">${field[lang][profile.rarity]}</span>`
}

export function traitChips(lang: Lang, profile: Profile) {
  return `<div class="wg03-traits">${traits(profile).map(trait => `<span>+ ${field[lang][trait]}</span>`).join('')}
    ${profile.minus ? `<span data-negative>− ${field[lang][profile.minus]}</span>` : ''}</div>`
}

export function plantMetrics(lang: Lang, species: Species, profile: Profile) {
  const ru = lang === 'ru'
  const stats = plantStats(species, profile)
  const format = new Intl.NumberFormat(lang, {maximumFractionDigits: 1})
  const bases = Object.entries(speciesInfo).map(([id]) => plantStats(id as Species, common))
  const rows = [
    {icon:'watering', label:ru ? 'Время роста' : 'Growth time', value:stats.growthSec, max:Math.max(...bases.map(p => p.growthSec)), text:format.format(stats.growthSec) + (ru ? ' с' : ' s')},
    {icon:'basket', label:ru ? 'Урожайность' : 'Yield', value:stats.fruits[1], max:Math.max(...bases.map(p => p.fruits[1])), text:stats.fruits.join('–')},
    {icon:'seeds', label:ru ? 'Семена за сбор' : 'Seeds per harvest', value:stats.ownSeeds[1], max:Math.max(...bases.map(p => p.ownSeeds[1])), text:stats.ownSeeds.join('–')},
  ]
  return `<dl class="wg03-metrics">${rows.map(({icon,label,value,max,text}) =>
    `<div><dt>${uiIcon(icon)}${label}</dt><dd><meter aria-label="${label}" value="${value}" min="0" max="${Math.max(value,max)}"></meter><b>${text}</b></dd></div>`).join('')}</dl>`
}

export function mysteryPortrait() {
  return `<span class="wg03-mystery" aria-hidden="true">${portrait('solar_strawberry')}<b>?</b></span>`
}

export function tierFilters(lang: Lang, action: string, tier: number, all: string) {
  return [0,1,2,3,4].map(number => stageButton(action, number ? tierBadge(lang, number - 1) : all,
    `data-tier="${number}" aria-pressed="${tier === number}"`)).join('')
}

export function stage03Shell(s: GameState, screen: Stage03Screen, content: string, notices: string) {
  const ru = s.lang === 'ru'
  const copy = gardenCopy[s.lang]
  const labels = {
    genetics: [copy.genetics, ru ? 'Селекция растений' : 'Plant breeding', 'genetics'],
    collection: [ru ? 'Альманах' : 'Almanac', ru ? 'Коллекция растений' : 'Plant collection', 'guide'],
    inventory: [ru ? 'Инвентарь' : 'Inventory', ru ? 'Семена и урожай' : 'Seeds and harvest', 'basket']
  }
  const [title,subtitle,icon] = labels[screen]
  const nav = [
    ['garden-home','menu_sprout',copy.garden],
    ['genetics','genetics',copy.genetics],
    ['evolution','greenhouse',copy.nursery],
    ['collection','guide',labels.collection[0]],
    ['market','market',copy.market]
  ]
  return `<div class="wg03" data-stage-screen="${screen}">
    <header class="wg03-hud">
      ${stageButton('garden-home','Wonder<br>Garden',`class="wg03-brand" aria-label="${copy.garden}"`)}
      <div class="wg03-counters">
        <span class="wg03-count" aria-label="${words[s.lang].coins}">${uiIcon('coin')}<b data-counter="coins">${s.coins.toLocaleString(s.lang)}</b></span>
        ${stageButton('inventory',uiIcon('basket')+`<b data-counter="basket">${basketCount(s)}/${basketCapacity(s)}</b>`,
          `class="wg03-count" aria-label="${labels.inventory[0]}" aria-pressed="${screen==='inventory'}"`)}
        ${stageButton('settings',uiIcon('settings'),`class="wg03-settings" aria-label="${words[s.lang].settings}"`)}
      </div>
    </header>
    <div class="wg03-layout">
      <nav class="wg03-nav" aria-label="${words[s.lang].title}">${nav.map(([action,key,label]) =>
        stageButton(action,uiIcon(key)+`<span>${label}</span>`,`aria-current="${action===screen ? 'page' : 'false'}"`)).join('')}</nav>
      <main class="wg03-main" data-stage-scroll="main" aria-labelledby="wg03-title">
        <div class="wg03-sign">${uiIcon(icon)}<div><h1 id="wg03-title">${title}</h1><p>${subtitle}</p></div></div>
        ${stageButton('close',uiIcon('close'),`class="wg03-close" aria-label="${words[s.lang].close}"`)}
        ${content}
      </main>
    </div>${notices}</div>`
}

export function specimenName(lang: Lang, species: Species) {
  return portrait(species) + `<strong>${plantName(lang,species)}</strong>`
}

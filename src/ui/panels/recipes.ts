import { crossing, recipeExperiment } from '../../game/config'
import { researchStatus } from '../../game/queries'
import type { GameState, Recipe } from '../../game/model'
import { plantName } from '../strings'
import { portrait } from '../specimens'
import { mysteryPortrait } from './stage03'

export function recipeKnown(s:GameState,r:Recipe) {
  return researchStatus(s,r.result,'id' in r ? String(r.id) : undefined).labelKnown
}

export function recipeCard(s:GameState,r:Recipe) {
  const ru=s.lang==='ru'
  const t=(a:string,b:string)=>ru?a:b
  const status=researchStatus(s,r.result,'id' in r ? String(r.id) : undefined)
  const {current,required}=status.progress
  const names=status.parents.map(id=>s.planted.includes(id) || status.recipe.id===crossing.guidedRecipe
    ? portrait(id)+plantName(s.lang,id) : mysteryPortrait()+t('Неизвестный родитель','Unknown parent'))
  const {cost,seconds}=recipeExperiment(r)
  return `<section class="wg03-illustrated-recipe">
    <div class="wg03-recipe-pair">${names.map(name=>'<article>'+name+'</article>').join('')}</div>
    <div class="wg03-recipe-fact">${t('Изученные виды','Studied species')}<b>${current.species}/${required.species}</b></div>
    <div class="wg03-recipe-fact">${t('Открытые грядки','Open beds')}<b>${current.plots}/${required.plots}</b></div>
    <div class="wg03-recipe-fact">${t('Уровень теплицы','Greenhouse level')}<b>${current.greenhouse}/${required.greenhouse}</b></div>
    ${r.minBedLevel>1?`<div class="wg03-recipe-fact">${t('Уровень лучшей грядки','Highest bed level')}<b>${status.bedLevel}/${r.minBedLevel}</b></div>`:''}
    <div class="wg03-recipe-fact">${t('Шанс успеха','Success chance')}<b>${Math.round(status.chance*100)}%</b></div>
    <div class="wg03-recipe-fact">${t('До гарантии','Attempts to guarantee')}<b>${status.chance===1?1:status.pity-status.failures}</b></div>
    <p>${cost} ◈ · ${seconds} ${t('с','s')}</p>
    ${status.available?'':`<p>${t('Выполните требования и изучите виды родителей.','Meet the requirements and study the parent species.')}</p>`}
    </section>`
}

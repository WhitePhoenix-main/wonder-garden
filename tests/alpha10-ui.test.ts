import { initialState } from '../src/game/state'
import { expect, it } from 'vitest'
import { breedingRecipes } from '../src/game/config'
import { recipeCard } from '../src/ui/panels/recipes'
import { guideChapters } from '../src/ui/onboarding'
import { common } from '../src/game/genetics'
import { specializations } from '../src/ui/specimens'

it('provides bilingual requirements and real odds for each directed recipe',()=>{
  for (const recipe of breedingRecipes) {
    const state=initialState(1)
    expect(recipeCard(state,recipe)).toContain('Шанс успеха')
    expect(recipeCard(state,recipe)).not.toMatch(/опыл|резонанс/i)
    state.lang='en'
    expect(recipeCard(state,recipe)).toContain('Success chance')
    expect(recipeCard(state,recipe)).not.toMatch(/pollinat|resonance/i)
  }
})

it('offers seven nonempty guide chapters in both languages',()=>{
  for (const chapters of Object.values(guideChapters)) {
    expect(chapters).toHaveLength(7)
    expect(chapters.every(([title,text])=>title.length>0 && text.length>40)).toBe(true)
  }
})

it('derives line labels from the actual effect for the species',()=>{
  expect(specializations('ru','strawberry',common)).toEqual([])
  const fast={rarity:'uncommon',plus:['early'],minus:null} as const
  expect(specializations('ru','strawberry',fast)).toContain('Быстрорастущая линия')
  expect(specializations('en','strawberry',fast)).toContain('Breeding line')
})

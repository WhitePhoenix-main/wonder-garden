import { auras, breedingRecipes, isSpecies } from '../game/config'
import { auraApplies } from '../game/queries'
import type { CompatibilityReaction, Species } from '../game/model'

function reactionHasSymbiosis(key:string):boolean {
  const [mother,...donors]=key.split('+')
  return isSpecies(mother) && donors.some(donor=>isSpecies(donor) && auras.some(aura=>aura.bonus>0 &&
    (auraApplies(mother,donor,aura) || auraApplies(donor,mother,aura))))
}

export function combinationKey(mother:Species, donors:readonly Species[]):string {
  return [mother,...[...donors].sort()].join('+')
}

export function compatibilityReaction(mother:Species, donors:Species[]):CompatibilityReaction {
  const key=combinationKey(mother,donors)
  const matches=breedingRecipes.some(recipe=>combinationKey(recipe.primary,recipe.neighbors)===key)
  if (matches) return donors.length>1 ? 'strong' : 'resonance'
  return reactionHasSymbiosis(key) ? 'symbiosis' : 'none'
}

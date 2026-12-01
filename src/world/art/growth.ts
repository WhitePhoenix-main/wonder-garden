import type { Plant } from '../../game/model'

const seedEnd = 0.22
const sproutEnd = 0.45
const vegetativeEnd = 0.80
type Growth = Pick<Plant,'species'|'lives'|'readySince'|'mature'|'progress'>

export function plantTexture(plant:Growth): string {
  if (plant.lives === 0) return 'stage_withered'
  if (plant.readySince !== null) return `plant_${plant.species}_ripe`
  if (!plant.mature && plant.progress < seedEnd) return 'stage_seed'
  if (!plant.mature && plant.progress < sproutEnd) return 'stage_sprout'
  return `plant_${plant.species}_${plant.progress < vegetativeEnd ? 'vegetative' : 'adult'}`
}

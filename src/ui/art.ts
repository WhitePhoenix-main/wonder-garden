export const uiArt = `${import.meta.env.BASE_URL}art/cozy-premium/ui/`
const worldArt = `${import.meta.env.BASE_URL}art/cozy-premium/world/`

const colors = {
  coin:'coins', basket:'basket', seeds:'seeds', harvest:'harvest', continue:'plants',
  market:'market', greenhouse:'greenhouse', genetics:'genetics', journal:'journal',
  achievements:'achievements', islands:'islands', settings:'settings', shovel:'shovel',
  watering:'watering', compost:'compost', lock:'locked'
} as const
const gardenIcons = new Set(['garden_sprout','menu_sprout','genetics','market','greenhouse','islands','coin','basket','settings','center','interface','inspect','shovel'])

export function uiIcon(name:string,gardenHud=false): string {
  const color = colors[name as keyof typeof colors]
  const src = gardenHud && gardenIcons.has(name) ? `${uiArt}garden-icon-${name}.png`
    : name==='harvest-basket' ? `${worldArt}marker_harvest.png`
    : `${uiArt}${color ? `v1.2/icon_${color}` : `icon_${name}`}.png`
  const image=`<img class="ui-icon" data-icon="${name}" src="${src}" alt="" draggable="false">`
  return gardenHud ? `<span class="s05-icon">${image}</span>` : image
}

export const controlLabel = (text:string) => `<span class="s05-control-label">${text}</span>`

// The DOM previews share the bed textures used by the world renderer.
const beds = [[3,1562,1462,2004],[3,1562,1722,2004],[4,2,2,1952],[4,262,2,1952],[4,522,2,1952]]

export function bedThumbnail(level:number, grade = '', green = false): string {
  const illustrated = ['','wood-bed','iron-bed','stone-bed'][level]
  if (green && illustrated) {
    return `<span class="bed-thumb" data-bed-level="${level}" aria-hidden="true" style="--bed-thumb:url('${worldArt}garden-${illustrated}.webp');--bed-thumb-size:contain;--bed-thumb-position:center"></span>`
  }
  const caption=grade ? `<span class="bed-thumb-grade">${grade}</span>` : ''
  const [atlas,x,y,height] = beds[level-1]
  const file=`wg-atlas-0${atlas}.png`
  const size=`${1820/256*100}% ${height/256*100}%`
  const position=`${x/(1820-256)*100}% ${y/(height-256)*100}%`
  return `<span class="bed-thumb" data-bed-level="${level}" aria-hidden="true" style="--bed-thumb:url('${worldArt}${file}');--bed-thumb-size:${size};--bed-thumb-position:${position}">${caption}</span>`
}

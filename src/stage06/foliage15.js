// 06.15 — single rooted silhouettes, same frame selector as in the plot card.
const aura15=Object.freeze({
 solar_strawberry:'#ffb73f',moonberry:'#a8aaff',honey_clover:'#ffc349',
 golden_flower:'#ffe18a',crystal_flower:'#86dcff',star_orchid:'#e699ff'
})
function tint15(species){return aura15[species]||'#fdd582'}
function canopy15(phase,ratio,bw,bh,plantH,yStep,row,port){
 const seed=phase==='seed',sprout=phase==='sprout',dry=phase==='withered'
 const early=phase.endsWith('_v'),adult=phase.endsWith('_b')
 const maxW=seed?.239:sprout?.348:dry?.425:early?.504:adult?.604:.658
 const scale=seed?.29:sprout?.505:dry?.596:early?.67:adult?.84:1
 // Keep the roots just behind the top of the front plank. The view on a narrow
 // phone can use some of the free space above a plot, but never the row above.
 const root=bh*(seed?.023:phase==='radish'?.101:.068)
 const limit=yStep*((row||port)?1.036:1.003)-bh*.44
 const h=Math.min(plantH*scale*1.07,limit,bw*(maxW+(port?.066:.032))/ratio)
 return {h,w:h*ratio,root}
}
function growView15({phase,img,cx,cy,bw,bh,plantH,yStep,row,port,a,warm}){
 const {w,h,root}=canopy15(phase,aspect6[phase],bw,bh,plantH,yStep,row,port)
 const base=cy+root
 // The soft part of the cast shadow travels a little to the right of the stem.
 const shadow={x:cx+w*.052,y:base-bh*.032,w:w*1.18,h:Math.min(bh*.39,w*.49),alpha:.92,color:'#290f1f'}
 const plant=img(phase,cx,base,w,h,{alpha:a,shadow})
 if(phase!=='seed'&&phase!=='withered')plant.wind=cx*.0034+row*.43
 if(aura15[phase]){
  // Follow the blossoms instead of placing every lamp at the same height.
  const [x,y]=({moonberry:[.51,.55],solar_strawberry:[.53,.66],honey_clover:[.48,.32],
   golden_flower:[.48,.33],crystal_flower:[.49,.36],star_orchid:[.46,.38]})[phase]
  plant.glow=warm(plant,x,y,.605,.235,tint15(phase))
 }
 return plant
}
// Reflected light is composed only on layout changes, in the cached meadow.
window.lightGround15=function({w,h,port,coords,buildings,valley}){
 if(valley)return ''
 const nodes=[]
 const grad=(id,col,mid)=>nodes.push(`<radialGradient id="wg15${id}"><stop stop-color="${col}"/><stop offset=".48" stop-color="${mid}" stop-opacity=".53"/><stop offset="1" stop-color="${mid}" stop-opacity="0"/></radialGradient>`)
 nodes.push('<defs>')
 grad('lamp','#fff2a6','#ffae40');grad('leaf','#2b2450','#36224b')
 grad('air','#5d5c9d','#57528d');grad('petal','#ffbfdd','#de82f3')
 nodes.push('</defs>')
 const spill=(id,x,y,rx,ry,opacity,deg=0)=>nodes.push(`<ellipse transform="translate(${x} ${y}) rotate(${deg})" rx="${rx}" ry="${ry}" fill="url(#wg15${id})" opacity="${opacity}"/>`)
 // Cool shade of the overhanging canopy. Warm clearings along the approach.
 spill('leaf',.13*w,.46*h,w*.26,h*.31,.28,-12)
 spill('air',.84*w,.68*h,w*.38,h*.17,.20,-14)
 spill('lamp',.52*w,.49*h,w*.344,h*.234,.13,-10)
 spill('leaf',.44*w,.835*h,w*.43,h*.126,.16,4)
 buildings.forEach(({x,y,w:b,h:d,glow},i)=>{
  const xpos=x+b*(i===0?.402:.51), floor=y+d
  if(!glow?.length)return
  spill('lamp',xpos,floor+.07*d,b*.35,d*.167,.285)
  if(i===1)for(let f of [.25,.75])spill('petal',x+f*b,floor,b*.14,d*.162,.296)
 })
 for(let [k,b] of Object.entries(coords)){
  // Lit moss on the left edge, dusk on the opposite side of each frame.
  const r=(Number(k)*7%13)/13
  spill('leaf',b.x+b.w*.193,b.y+b.h*.37,b.w*.478,b.h*.41,.32+r*.09,3)
  spill('lamp',b.x-b.w*.455,b.y-b.h*.162,b.w*(.14+r*.07),b.h*.32,.18+r*.175,-12)
 }
 if(!port){
  spill('lamp',w*.203,h*.700,w*.092,h*.052,.395,3)
  spill('lamp',w*.829,h*.594,w*.057,h*.069,.31,5)
  spill('lamp',w*.916,h*.73,w*.067,h*.095,.18,-39)
  spill('lamp',w*.156,h*.322,w*.071,h*.084,.24)
 }else{
  spill('lamp',w*.29,h*.839,w*.23,h*.043,.49)
  spill('lamp',w*.81,h*.84,w*.21,h*.046,.28)
 }
 return nodes.join('')
}

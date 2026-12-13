// A fixed, seeded underpainting. It never touches the game RNG or plot state.
// Anchors and ambient shadows follow layout changes, not the simulation clock.
let meadowCache13=null
function meadow13(w,h,port,coords,buildings,valley){
 const ground=$('under13')
 const key=[w,h,port,valley,...buildings.map(b=>[b.w,b.h].join('x'))].join(':')
 if(ground.dataset.key===key)return
 ground.dataset.key=key
 if(valley){ground.replaceChildren();return}
 if(meadowCache13?.key===key){
  ground.replaceChildren(meadowCache13.image);return
 }
 const round=v=>Math.round(v*10)/10
 const shapes=[]
 const shade=(x,y,rx,ry,a)=>shapes.push(`<ellipse cx="${round(x)}" cy="${round(y)}" rx="${round(rx)}" ry="${round(ry)}" opacity="${a}" fill="url(#shade13)"/>`)
 for(const b of buildings){
   shade(b.x+b.w*.5,b.y+b.h*.968,b.w*.59,b.h*.14,.285)
 }
 const all=Object.values(coords)
 for(const {x,y,w:bw,h:bh} of all){
   shade(x,y+bh*.31,bw*.65,bh*.51,.36)
   shade(x,y+bh*.46,bw*.57,bh*.222,.48)
 }
 const detail=meadowDetails16(w,h,port,coords,buildings)
 for(const d of detail)shade(d.x,d.y-d.h*.12,d.w*.54,d.h*.32,.45)
 const {ax,ay,aw}=passage16(w,h,port)
 for(const s of [-1,1])shade(ax+s*aw*.304,ay-aw*.012,aw*.173,aw*.06,.695)
 const feet=port?Math.min(.30*w,.143*h):Math.min(207*w/1600,225*h/900)
 for(const s of [-.14,.091])shade((port?.179:250/1600)*w+feet*s,(port?.852:658/900)*h-.02*feet,feet*.135,feet*.058,.73)
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>
 <radialGradient id="shade13"><stop stop-color="#381628"/><stop offset=".52" stop-color="#462415" stop-opacity=".73"/><stop offset="1" stop-color="#854124" stop-opacity="0"/></radialGradient>
 <radialGradient id="sun" gradientTransform="translate(.48 .56) scale(.46 .32)" cx="0" cy="0" r="1">
   <stop stop-color="#ff9f24" stop-opacity=".104"/>
   <stop offset="1" stop-color="#ff9f24" stop-opacity="0"/>
 </radialGradient>
 <radialGradient id="dusk" gradientTransform="translate(.51 .51) scale(.74 .64)" cx="0" cy="0" r="1">
   <stop offset=".33" stop-color="#bd5330" stop-opacity=".082353"/>
   <stop offset=".56" stop-color="#9b4431" stop-opacity=".090196"/>
   <stop offset=".84" stop-color="#330d42" stop-opacity=".141176"/>
   <stop offset="1" stop-color="#210b35" stop-opacity=".231373"/>
 </radialGradient>
 </defs>
 <rect width="100%" height="100%" fill="url(#dusk)" opacity=".55"/>
 <rect width="100%" height="100%" fill="url(#sun)"/>
${shapes.join('')}${window.lightGround15?.({w,h,port,coords,buildings,valley})||''}</svg>`
 // Stage 06.15: the two original elliptical gradients now share this SVG
 // with the foot shadows. The ordinary image is the fallback while decoding.
 // Keep one illustration across route changes, with one DOM node.
 const image=new Image(w,h)
 image.alt=''
 image.style.display='block'
 image.wgScenery=detail
 image.wgBackdrop = A6[port?'b-tall':'b-field']
 image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
 meadowCache13={key,image}
 ground.replaceChildren(image)
}

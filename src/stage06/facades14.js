// 06.14 · One facade for each real level. The existing 06.13 sprites are level II.
// "ruin" is selected only until the first hybrid is actually collected.
function facade14(family,level){
 if(family==='greenhouse'&&!level)return 'ruin'
 if(family==='laboratory'||level===2)return family
 return family+'_'+level
}
function level14(family){
 return family==='stall'?S.stallLevel:family==='greenhouse'?(S.revealed.length?S.greenhouseLevel:0):null
}
const upgrade14=(()=>{
 const cache=new Map()
 return family=>{
  const level=level14(family)
  if(!level||level===5)return false
  const price=(family==='stall'?WG.evolution.stallCosts:WG.evolution.greenhouseCosts)[level]
  const token=[level,S.coins>=price,S.sold,S.helperLevel,S.revealed.length>0].join('/')
  const prev=cache.get(family)
  if(prev?.token===token)return prev.ok
  // Run the project's own upgrade command on an isolated state once per change
  // of eligibility. Camera, draw and hover paths must never charge the player.
  const type=family==='stall'?'upgradeStall':'upgradeGreenhouse'
  const draft=typeof structuredClone==='function'?structuredClone(S):JSON.parse(JSON.stringify(S))
  const ok=WG.evolve(draft,{type,target:level+1}).ok
  cache.set(family,{token,ok})
  return ok
 }
})()
function experiment14(){
 const now=WG.greenhouseTime(S)
 const jobs=[...S.crosses,...S.clones].filter(j=>!j.collected)
 const ready=jobs.filter(j=>j.readyAt<=now).length
 if(ready)return {state:'ready',label:'Забрать · '+ready,tip:'Результатов к получению · '+ready}
 if(jobs.length){
  const n=Math.max(1,Math.ceil(Math.min(...jobs.map(j=>j.readyAt))-now))
  return {state:'busy',label:(n<60?n+' с':Math.floor(n/60)+' мин '+n%60+' с'),tip:'Идёт опыт · осталось '+n+' с'}
 }
 return {state:'idle',label:'',tip:'Рецепты и исследования'}
}
function lamps14(it,family,lv,lab,warm){
 const glow=(x,y,r,p,color)=>warm(it,x,y,r,p,color)
 if(family==='laboratory'){
   const ready=lab.state==='ready',busy=lab.state==='busy'
   return [glow(.49,.31,ready?.30:busy?.235:.16,ready?.83:busy?.72:.33,ready?'#ffcb54':'#f383ff'),
    glow(.225,.59,busy?.18:.11,busy?.75:.44,'#d369ff'),
    ...(busy||ready?[glow(.784,.59,.17,.69,ready?'#ffdb68':'#ed92ff')]:[])]
 }
 if(!lv)return []
 if(family==='stall'){
   const posts=[[],[[.887,.335]],[[.913,.555]],[[.155,.492],[.813,.492]],[[.126,.577],[.756,.589]],[[.212,.601],[.781,.601]]]
   return posts[lv].map(([x,y])=>glow(x,y,lv===1?.12:.142,.48,'#ff9e16'))
 }
 if(lv<3)return [glow(.52,.58,.34,lv===1?.12:.20,'#ffba34')]
 return [glow(.319,.53,.135,.42,'#ffab20'),glow(.684,.53,.135,.42,'#ffab20'),
   ...(lv===5?[glow(.5,.309,.21,.35,'#ff6e93')]:[])]
}
// Stable art selection uses plot identity, never the simulation RNG.
function fallow14(i){
 return ['thicket_3','thicket_2','thicket_3','thicket_1','thicket_1','thicket_3','thicket_2','thicket_3',
  'thicket_2','thicket_1','thicket_3','thicket_2','thicket_3','thicket_2','thicket_1','thicket_3'][i%16]
}
function buildings14({w,h,port,tiny,houseY,img,hit,buildings,warm}){
 const sx=w/1600,sy=h/900,u=Math.min(sx,sy)
 const lab=experiment14()
 const defs=[
  ['stall','Рынок','market',410,[0,271,300,315,322,334]],
  ['laboratory','Лаборатория','genetics',755,[332]],
  ['greenhouse','Питомник','nursery',1100,[304,277,297,311,319,330]]
 ]
 for(const [i,[family,label,routeName,x0,sizes]] of defs.entries()){
  const lv=level14(family),asset=facade14(family,lv),isLab=i===1
  const showOffer=!isLab&&upgrade14(family)
  const x=port?w*[.174,.5,.829][i]:x0*sx
  const sw=sizes[lv||0]
  const bw=port?Math.min(w*[.331,.352,.335][i]*(lv===1?.916:1),h*.215):Math.min(sw*sx,sw*sy*1.086)
  const bh=port?Math.min(.143*h,bw/aspect6[asset]*1.035):Math.min(sy*[242,253,246][i],bw/aspect6[asset])
  const it=img(asset,x,houseY,bw,bh,{shadow:{w:bw*1.07,h:bh*.154,alpha:.71,y:houseY-bh*.018}})
  buildings.push(it)
  it.glow=lamps14(it,family,lv,lab,warm)
  const compact=tiny||port
  const pw=port?Math.min(w*[.23,.292,.265][i],h*.204):tiny?Math.min(w*[.137,.168,.154][i],h*[.216,.255,.25][i]):u*[157,197,166][i]
  const ph=port?Math.min(.072*w,h*.041):tiny?Math.min(w*.047,h*.072):u*(isLab&&!lab.label?48:60)
  // The left sign has to clear the title even when the stall is upgraded.
  const cx=port?x-(showOffer?w*.014:0):i===0?Math.max(x,w*.226+pw/2):x
  const cy=port?Math.max(h*.146,it.y-.004*h):Math.max(h*[tiny?.133:.113,.098,tiny?.146:.131][i],it.y+h*.006)
  const head=Math.min(it.y,cy-ph*.54)
  const desc=isLab?lab.tip:(lv?'Уровень '+rom[lv-1]:'Откроется после первого гибрида')
  const sub=isLab?lab.label:lv?(compact?'': 'Ур. ')+rom[lv-1]:compact?art6('lock'):'Закрыто'
  const cls=isLab?'lab14 '+lab.state:showOffer?'next14':!lv?'closed14':''
  const plate=`<span class="plate6 name14 ${cls}" style="width:${pw}px;height:${ph}px;top:${cy-head}px;left:calc(50% + ${cx-x}px)"><strong>${label}</strong>${sub?'<b>'+sub+'</b>':''}</span>`
  hit('go/'+routeName,label+' · '+desc,'house6 '+family+' facade-'+asset+(isLab?' lab-'+lab.state:''),x,(head+houseY)*.5,bw*.966,houseY-head,plate)
  if(showOffer){
   const d=port?Math.max(26,Math.min(.077*w,.048*h)):Math.max(25,u*46)
   const px=Math.min(w-d*.55,cx+pw*.473)
   const arrow='<i><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 20V5m-6.5 7 6.5-7 6.5 7" fill="none" stroke="currentColor" stroke-width="3.1" stroke-linejoin="round" stroke-linecap="round"/></svg></i>'
   hit('offer14/'+routeName,label+' · улучшить до '+rom[lv]+' уровня','offer14',px,cy+d*.115,d,d,arrow)
  }
 }
}

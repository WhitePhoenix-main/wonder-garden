// 06.16 | Painted borders. Only ambient objects live in this layer.
// It never reads the simulation clock or consumes the game's random sequence.
const verge16=Object.freeze({
  "stargrass": {
    "x": 8,
    "y": 37,
    "w": 240,
    "h": 76
  },
  "sedge": {
    "x": 260,
    "y": 29,
    "w": 245,
    "h": 87
  },
  "gold": {
    "x": 516,
    "y": 31,
    "w": 243,
    "h": 84
  },
  "daisy": {
    "x": 8,
    "y": 151,
    "w": 233,
    "h": 88
  },
  "pink": {
    "x": 261,
    "y": 144,
    "w": 242,
    "h": 96
  },
  "viola": {
    "x": 516,
    "y": 153,
    "w": 246,
    "h": 85
  },
  "single": {
    "x": 5,
    "y": 279,
    "w": 243,
    "h": 82
  },
  "pair": {
    "x": 258,
    "y": 266,
    "w": 246,
    "h": 97
  },
  "steps": {
    "x": 516,
    "y": 276,
    "w": 248,
    "h": 83
  },
  "fern": {
    "x": 13,
    "y": 390,
    "w": 231,
    "h": 105
  },
  "spires": {
    "x": 259,
    "y": 384,
    "w": 238,
    "h": 110
  },
  "moss": {
    "x": 508,
    "y": 400,
    "w": 251,
    "h": 92
  }
})
function passage16(w,h,port){
 const aw=port?Math.min(.326*w,.18*h):Math.min(.194*w,341*h/900)
 // Register the opening to the curve on each painting. Keep the arch off the
 // right HUD panel even on very narrow landscapes.
 return {ax:w*(port?.813:1435/1600),ay:h*(port?.84:.586),aw}
}
function meadowDetails16(w,h,port,coords,buildings){
 const stamps=[]
 const {ax,ay,aw}=passage16(w,h,port)
 const small=port?Math.min(w/390,h/740):Math.min(w/1600,h/900)
 const add=(kind,x,base,width,ratio=1,flip=false,opacity=1)=>{
  const tile=verge16[kind],height=width*tile.h/tile.w*ratio
  stamps.push({kind,x,y:base,w:width,h:height,flip,opacity})
 }
 // Stagger neighbouring marks. Islands in portrait belong between rows,
 // not in the sub-finger-width spaces at the sides of the planters.
 const plots=Object.values(coords).sort((a,b)=>a.y-b.y||a.x-b.x)
 const edge=['sedge','stargrass','gold','sedge','gold','stargrass','sedge','gold']
 const mix=['daisy','pink','stargrass','daisy','gold','viola','sedge','pink','daisy','gold','pink','stargrass']
 plots.forEach(({x,y,w:b,h:d},j)=>{
  const row=j>>2,c=j%4,q=(j*29+17)%41/41,side=[-1,1,1,-1,1,-1,-1][j%7]
  if(!port||j%3!==1)add(edge[(j*5)%8],x+side*b*(.37+.087*q),y+d*(.584+.045*q),b*(port?.214:.232+q*.084),.82,side===1,.88)
  if(c<3){
   const right=plots[j+1]
   const gap=right.x-x-b
   const xx=(right.x+x)/2
   const k=row*3+c
   if(port){
    const dy=row===3?h*.046:plots[j+4].y-y
    if(row<3&&k!==2&&k!==6)add(mix[k],xx+(q-.5)*b*.36,y+dy*(.56+q*.084),Math.min(b*.46,dy*.50),.99,k%2===1,.90)
    else add(edge[j%8],xx,y+d*.58,b*.22,.75,k%2===1)
   }else{
    if(k!==1&&k!==8)add(mix[k],xx+(q-.45)*gap*.26,y+d*(.37+q*.27),Math.min(gap*1.39,b*.29),1.06,c===0)
    if((k+1)%3!==0)add(edge[k%8],xx+(q-.5)*gap*.64,y-d*(.23+q*.16),Math.min(gap*.98,b*.21),.93,true,.86)
   }
  }
  if(!port&&row===3&&c!==1)add(['daisy','sedge','stargrass','pink'][c],x+b*(.32-q*.5),y+d*(.77+q*.172),b*(.29+q*.085),1,c===0)
 })
 // Hearths and stepping stones sit behind the building sprites. All levels
 // have the same functional anchors; no steps or rocks are click targets.
 buildings.forEach(({x,y,w:b,h:d},j)=>{
  const foot=y+d
  add(['single','steps','pair'][j],x+b*[.38,.548,.485][j],foot+d*(port?.118:.077),b*[.245,.264,.24][j],.92,j===2)
  add(['pink','stargrass','gold'][j],x+b*.106,foot+d*.036,b*.217,.89,j===1)
  add(['sedge','daisy','viola'][j],x+b*.89,foot+d*.048,b*.221,.99,j!==1)
 })
 if(port){
  add('spires',.058*w,.313*h,85*small,1.08)
  add('fern',.955*w,.322*h,74*small,1.04,true)
  add('gold',.47*w,.327*h,36*small)
  add('moss',.035*w,.762*h,80*small,1)
  add('viola',.115*w,.864*h,81*small)
  add('pink',.33*w,.877*h,67*small,1.05,true)
  add('fern',.993*w,.886*h,100*small)
  add('sedge',.96*w,.729*h,61*small,.96,true)
  add('stargrass',.602*w,.862*h,41*small)
 }else{
  const group=(kind,x,y,width,r=1,flip=false)=>add(kind,x*w,y*h,width*small,r,flip)
  group('fern',.141,.425,125,1.13,true)
  group('pink',.161,.438,84)
  group('spires',.086,.563,110,1.27)
  group('stargrass',.103,.592,111)
  group('fern',.108,.756,88)
  group('viola',.113,.831,121)
  group('sedge',.170,.807,70)
  group('daisy',.214,.768,62)
  group('gold',.22,.576,49)
  group('spires',.786,.379,111,1.19,true)
  group('moss',.784,.424,82,1.02,true)
  group('stargrass',.765,.459,68)
  group('pair',.772,.514,79)
  group('viola',.783,.553,77)
  group('gold',.768,.612,58)
  group('fern',.787,.691,95,1.14,true)
  group('spires',.762,.787,96,1.2)
  group('pink',.745,.809,91)
  group('sedge',.723,.825,126)
  group('stargrass',.487,.837,71)
  group('stargrass',.386,.849,68)
  group('viola',.311,.868,90)
  group('gold',.65,.84,97)
  group('fern',.979,.913,171,1.26,true)
 }
 add('moss',ax-aw*.366,ay+.064*aw,.34*aw)
 add('daisy',ax-aw*.281,ay+.083*aw,.265*aw,1,true)
 add('sedge',ax+aw*.36,ay+.062*aw,.31*aw,.86,true)
 return stamps
}
// Underpaint onto the single static landscape surface. No per-frame draws.
function paintVerge16(ctx,atlas,vector){
 if(!atlas||!vector.wgScenery)return
 ctx.save()
 ctx.scale(ctx.canvas.width/vector.width,ctx.canvas.height/vector.height)
 ctx.imageSmoothingEnabled=true
 ctx.imageSmoothingQuality='high'
 for(const item of vector.wgScenery){
  const {kind,x,y,w,h,flip,opacity}=item,f=verge16[kind]
  ctx.save()
  ctx.translate(x,y)
  ctx.globalAlpha=opacity
  if(flip)ctx.scale(-1,1)
  ctx.drawImage(atlas,f.x,f.y,f.w,f.h,-w/2,-h,w,h)
  ctx.restore()
 }
 ctx.restore()
}
// A few blades break the hard silhouette at the outer edge of a plank or
// foundation. No frame covers the plant, level, price, lock or progress bar.
function overlap16(img,key,x,bottom,width,opacity=1){
 const crop=verge16[key]
 return img('verge',x,bottom,width,width*crop.h/crop.w,{crop,alpha:opacity})
}
function fringe16(img,coords,port,buildings){
 const sorted=Object.values(coords).sort((a,b)=>a.y-b.y||a.x-b.x)
 for(const j of (port?[4,9,14]:[0,3,5,6,8,11,12,14,15])){
  const {x,y,w,h}=sorted[j],side=j%2===0?1:-1
  overlap16(img,['sedge','stargrass','gold'][j%3],x+w*side*.429,y+h*.56,w*(port?.177:.213),.92)
 }
 for(const [i,b] of buildings.entries()){
  overlap16(img,['stargrass','sedge','gold'][i],b.x+b.w*(i===2?.885:.126),b.y+b.h*1.033,b.w*.19)
 }
}


// Ambient light is drawn into a small procedural FX strip once. The built-in
// frame clock advances the wings without any per-tick surface allocations.
// The first frame is an open-wing pose for reduced motion.
const willows16=new Map()
function winglight16(tone){
 if(willows16.has(tone))return willows16.get(tone)
 const s=96,n=12
 const sheet=document.createElement('canvas')
 sheet.width=s*n;sheet.height=s
 const c=sheet.getContext('2d')
 const frames=[]
 for(let k=0;k<n;k++){
  const u=k*Math.PI*2/n
  const flight=.5+.5*Math.cos(u*2)
  frames.push({x:k*s,y:0,w:s,h:s,ms:90})
  c.save()
  c.translate(k*s+48+4*Math.sin(u),48+4*Math.sin(u+.55))
  c.rotate(tone==='#73edff'?-.28:.43)
  const haze=c.createRadialGradient(0,0,1,0,0,43)
  haze.addColorStop(0,'#ffffe8ee');haze.addColorStop(.25,tone+'9a')
  haze.addColorStop(.62,tone+'39');haze.addColorStop(1,tone+'00')
  c.fillStyle=haze;c.fillRect(-46,-46,92,92)
  c.fillStyle='#fffcea'
  for(const side of [-1,1]){
   c.save()
   c.scale(side*(.26+.74*flight),1)
   c.beginPath();c.moveTo(0,4)
   c.bezierCurveTo(2,-7,15,-19,20,-17)
   c.bezierCurveTo(22,-11,15,-3,8,1)
   c.bezierCurveTo(18,-2,14,10,8,9)
   c.quadraticCurveTo(2,8,0,4)
   c.fill();c.restore()
  }
  c.beginPath();c.ellipse(0,2,2.3,7.5,0,0,2*Math.PI);c.fill()
  c.restore()
 }
 const asset={sheet,frames};willows16.set(tone,asset);return asset
}
function breeze16(objs,w,h,port){
 const unit=port?Math.min(w/390,h/740):Math.min(w/1600,h/900)
 const placements=port?[[.757,.717,30],[.842,.702,24]]:[[.808,.335,49],[.782,.387,40]]
 placements.forEach(([x,y,r],i)=>{
  const {sheet,frames}=winglight16(i?'#ffcf49':'#73edff'),size=unit*r
  objs.push({src:sheet,x:w*x-size/2,y:h*y-size/2,w:size,h:size,frames,offset:i*358,alpha:.91})
 })
}

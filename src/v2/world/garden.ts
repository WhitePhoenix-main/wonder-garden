import Phaser from 'phaser'
import {D,P,type GameState} from '../domain/model'
import {decorations,bedOffer} from '../application'
import {auras,harvestable,remaining,protectedPlant} from '../domain/garden'
import {art,esc,img,name,plantKey,roman,t,time,trait} from '../ui/kit'

type Camera={z:number,x:number,y:number}
export type Options={labels:boolean;reduced:boolean;low:boolean;gesture:boolean;selected:number[];preview?:string;spot:number;camera:Camera}
type Point={x:number,y:number}

// All hit targets and layout are in CSS pixels. Only the canvas uses a denser
// backing store, so a change of monitor or orientation cannot offset a tap.
function geometry(w:number,h:number,insets:CSSStyleDeclaration){
 const safe=(edge:string)=>parseFloat(insets.getPropertyValue('--safe'+edge))||0
 const compact=h<560&&w>h
 const portrait=w<740&&!compact
 const top=safe('T')+(compact?44:portrait?110:Math.max(58,h*.068))
 const footer=compact?56:portrait?78:Phaser.Math.Clamp(h*.112,83,120)
 const bottom=h-safe('B')-footer
 const room=w-safe('L')-safe('R')
 const cx=(w+safe('L')-safe('R'))*.5
 const flank=portrait?Math.max(60,Math.min(room*.26,h*.147)):0
 const available=bottom-top-flank
 const village=Math.max(44,Math.min(available-179,room*.324,h*(compact?.22:portrait?.18:.275)))
 const start=top+village+(compact?3:Math.min(18,h*.013))
 const pitch=Math.max(44,(bottom-flank-start)/4)
 const field=Math.min(room*(portrait?.93:compact?.59:.70),pitch*5.96)
 const margin=(room-field)/2
 const size=portrait?flank*.87:Math.min(margin*.71,h*.208)
 const inset=portrait?flank*.68:margin*.53
 const base=bottom-flank*.46
 return {portrait,compact,top,cx,field,pitch,start,village,
  bearX:safe('L')+inset,archX:w-safe('R')-inset,
  bearY:portrait?base:start+pitch*2.7,
  archY:portrait?base:start+pitch*1.6,
  bearSize:size*.81,archSize:size}
}

export function createWorld(get:()=>GameState,options:Options,action:(a:string,arg:string)=>void){
 const elem=document.querySelector<HTMLElement>('#world')!
 const hits=document.createElement('div')
 hits.id='targets'
 elem.append(hits)
 let renderer:Meadow|undefined,dirty=true,last='',pending=0,active=true
 let density=1
 const camera=options.camera
 const clamp=(n:number,v:number)=>Math.max(-v,Math.min(v,n))
 function transform(){
   const w=elem.clientWidth,h=elem.clientHeight
   camera.z=Phaser.Math.Clamp(camera.z,1,2.4)
   camera.x=clamp(camera.x,(camera.z-1)/2);camera.y=clamp(camera.y,(camera.z-1)/2)
   const x=w*(camera.x-(camera.z-1)/2),y=h*(camera.y-(camera.z-1)/2)
   hits.style.transform='translate('+x+'px,'+y+'px) scale('+camera.z+')'
   renderer?.layer?.setScale(camera.z*density).setPosition(x*density,y*density)
 }
 function zoom(z:number,x=elem.clientWidth/2,y=elem.clientHeight/2){
  const k=Phaser.Math.Clamp(z,1,2.4)/camera.z
  camera.x+=(x/elem.clientWidth-.5-camera.x)*(1-k)
  camera.y+=(y/elem.clientHeight-.5-camera.y)*(1-k)
  camera.z*=k;transform()
 }
 const pointers=new Map<number,Point>()
 let drag=false,pinching=false,start:Point={x:0,y:0},distance=0
 const pinch=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
 const swipe=new Set<number>()
 function visit(e:PointerEvent){
  const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-bed]')
  if(hit&&harvestable(get(),Number(hit.dataset.bed)))swipe.add(Number(hit.dataset.bed))
 }
 elem.addEventListener('pointerdown',e=>{
   if(e.button!==0)return
   start={x:e.clientX,y:e.clientY}
   if(!pointers.size){drag=false;pinching=false;swipe.clear()}
   pointers.set(e.pointerId,start)
   // Once a second finger joins, this gesture remains a camera operation
   // until *both* fingers lift. Never harvest the crop beneath a pinch.
   if(pointers.size===2){drag=pinching=true;distance=pinch();swipe.clear()}
   if(options.gesture&&!pinching)visit(e)
 })
 elem.addEventListener('pointermove',e=>{
   const prev=pointers.get(e.pointerId)
   if(!prev)return
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
   if(Math.hypot(start.x-e.clientX,start.y-e.clientY)>6)drag=true
   if(!drag)return
   if(pointers.size===2){
    const [a,b]=[...pointers.values()],next=pinch()
    if(distance>0)zoom(camera.z*next/distance,(a.x+b.x)/2,(a.y+b.y)/2)
    distance=next
   }else if(options.gesture&&!pinching)visit(e)
   else {camera.x+=(e.clientX-prev.x)/elem.clientWidth;camera.y+=(e.clientY-prev.y)/elem.clientHeight;transform()}
 })
 window.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);swipe.clear()})
 window.addEventListener('pointerup',e=>{
  if(pointers.delete(e.pointerId)&&!pointers.size&&drag&&!pinching&&options.gesture&&swipe.size)action('swipe',[...swipe].join())
 })
 elem.addEventListener('wheel',e=>{e.preventDefault();zoom(camera.z*Math.exp(-e.deltaY*.0012),e.clientX,e.clientY)},{passive:false})
 hits.addEventListener('click',e=>{
   const target=(e.target as HTMLElement).closest<HTMLElement>('button')
   if(target&&(!drag||!e.detail))action(target.dataset.world!,target.dataset.arg??'')
 })
 const requested=new Set<string>()
 class Meadow extends Phaser.Scene{
  layer!:Phaser.GameObjects.Container
  motes:Phaser.GameObjects.Image[]=[]
  flames:Phaser.GameObjects.Image[]=[]
  bear?:Phaser.GameObjects.Image
  create(){
   renderer=this;this.layer=this.add.container();dirty=true
   // Two soft masks shared by all footprints and warm light sources.
   for(const [key,color] of [['shade','#24152b'],['light','#fff68c']]){
    const tex=this.textures.createCanvas(key,128,128)!
    const g=tex.context,brush=g.createRadialGradient(64,64,0,64,64,64)
    brush.addColorStop(0,color)
    brush.addColorStop(.52,color+(key==='shade'?'b0':'58'))
    brush.addColorStop(1,color+'00')
    g.fillStyle=brush;g.fillRect(0,0,128,128)
   }
  }
  texture(key:string){
   if(this.textures.exists(key))return true
   if(!requested.has(key)){
    requested.add(key)
    const source=new Image()
    pending++
    source.onload=()=>{this.textures.addImage(key,source);dirty=true;pending--}
    source.onerror=()=>{pending--;console.error('Missing art',key)}
    source.src=art(key)
   }
   return false
  }
  update(ms:number){
   if(!active){this.game.loop.sleep();return}
   if(dirty){dirty=false;this.draw()}
   if(options.reduced)return
   this.motes.forEach((p,i)=>{
    const phase=ms*.001+i*2.399
    p.setPosition(this.scale.width/density*(.08+(i*61%84)/100)+Math.cos(phase*.68)*19+Math.sin(phase*.24)*21,
      this.scale.height/density*(.18+(i*37%68)/100)+Math.sin(phase*.77)*24)
    p.alpha=.1+.75*Math.pow(.5+.5*Math.sin(phase*1.55),2)
   })
   this.flames.forEach((p,i)=>{p.alpha=.33+.085*Math.sin(ms*.003+i)+.045*Math.sin(ms*.009+i*2)})
   const key='rc3-friend'+(ms%6500>6100?2:ms%6500>4750?1:0)
   if(this.bear&&this.bear.texture.key!==key&&this.texture(key))this.bear.setTexture(key)
  }
  draw(){
   const s=get(),w=elem.clientWidth,h=elem.clientHeight
   if(!w||!h)return
   density=options.low?1:Math.max(1,Math.min(window.devicePixelRatio||1,2,Math.sqrt(2600000/(w*h))))
   const rw=Math.round(w*density),rh=Math.round(h*density)
   if(rw!==this.scale.width||rh!==this.scale.height)this.scale.resize(rw,rh)
   const region=s.region,valley=region==='valley',forest=region==='moonwood'
   const {portrait:port,compact:tiny,cx,field,start,pitch,top,village,bearX,bearY,bearSize,archX,archY,archSize}=geometry(w,h,getComputedStyle(elem))
   const tall=h>w*1.28
   const background=valley?(tall?'m3-portrait':'m3-valley'):forest?(tall?'wood-tall':'wood'):(tall?'rc3-phone':'rc3-lawn')
   const l=this.layer;l.removeAll(true);this.motes=[];this.flames=[];this.bear=undefined
   function hit(page:string,label:string,x:number,y:number,width:number,height:number,html='',arg='',cls=''){
    const key=page==='bed'?'data-bed="'+arg+'"':page==='map'?'data-act="map"':''
    htmls.push(`<button data-world="${page}" ${key} class="hit ${cls}" data-arg="${arg}" aria-label="${esc(label)}" style="left:${x}px;top:${y}px;width:${Math.max(44,width)}px;height:${Math.max(44,height)}px">${html}</button>`)
   }
   const sprite=(key:string,x:number,bottom:number,width:number,height?:number)=>{
    if(!this.texture(key))return
    const a=this.add.image(x,bottom,key).setOrigin(.5,1)
    a.setDisplaySize(width,height??width*a.height/a.width)
    l.add(a);return a
   }
   const htmls:string[]=[]
   if(this.texture(background)){
    const bg=this.textures.get(background).getSourceImage()
    const scale=Math.max(w/bg.width,h/bg.height)
    sprite(background,w/2,h+(bg.height*scale-h)*.82,bg.width*scale)
   }
   const fit=(key:string,x:number,base:number,width:number,height:number)=>{
    if(!this.texture(key))return
    const src=this.textures.get(key).getSourceImage()
    return sprite(key,x,base,Math.min(width,height*src.width/src.height))
   }
   const shade=(x:number,y:number,width:number,alpha=.5)=>{
    sprite('shade',x,y+width*.11,width*1.22,width*.28)?.setAlpha(alpha)
   }
   const glow=(x:number,y:number,size:number)=>{
    if(options.low)return
    const light=sprite('light',x,y+size*.5,size)
    if(light)this.flames.push(light.setAlpha(.32))
   }
   const homes=[s.stats.orders<8?'market':'market2',s.lab<4?'lab':'lab2',!s.nursery?'closed':'nursery']
   const titles=[t('Рынок','Market'),t('Лаборатория','Laboratory'),t('Питомник','Nursery')]
   const interval=Math.min(field*(port?.33:.36),village*1.46)
   const baseline=top+village
   const flank=(w-field)*.5
   function trim(key:string,x:number,base:number,width:number,flip=false){
    if(width<16)return
    shade(x,base,width,.34)
    sprite('rc3-'+key,x,base,width)?.setFlipX(flip)
   }
   if(!options.low){
    const bush=Math.min(interval*.52,village*.54)
    for(const [i,dx] of [-1.4,-.54,.56,1.4].entries()){
     trim(['roses','sun','blue','fence'][i],cx+dx*interval,baseline-village*.09,bush,i>1)
    }
    if(!port){
     // A garden walk connects the gate to the nursery without occupying any plot.
     const reach=Math.min(h*.26,flank*.58)
     const lane=archX-cx-interval
     const stone=Math.min(pitch*.8,flank*.38)
     const steps=Math.ceil(Math.hypot(lane,1.66*pitch)/(stone*.59))
     for(let i=0;i<=steps;i++){
      const t=i/steps,ox=Math.sin(t*Math.PI)*lane*.132
      trim('path',cx+interval+lane*t+ox,baseline+pitch*(.12+1.60*t**1.36),stone*(.89+.12*t),i%2===0)
     }
     trim('tree',cx-interval-bush*.98,baseline-village*.17,reach*1.04)
     trim('roses',cx-interval-bush*1.42,baseline-.03*village,reach*.59)
     trim('fence',cx+interval+bush*.99,baseline-village*.21,reach*.65)
     trim('tree',cx+interval+bush*1.58,baseline-village*.18,reach*.87,true)
     if(flank>h*.308){
      trim('steps',bearX+reach*.31,bearY-reach*.51,reach*.41)
      trim('steps',bearX+reach*.1,bearY-reach*.32,reach*.51)
      trim('well',bearX-reach*.06,start+pitch*1.36,reach*.86)
      trim('blue',bearX-reach*.44,start+pitch*1.46,reach*.56)
      trim('lamp',archX+reach*.34,archY+pitch*1.58,reach*.63)
      trim('sun',archX,archY+pitch*1.81,reach*.61)
     }else{
      trim('blue',bearX*.39,bearY+pitch*.91,reach*.81)
      trim('fence',bearX*.51,bearY+pitch*.02,reach*1.23)
      trim('lamp',bearX*.64,bearY-pitch*.59,reach*.84)
     }
     trim('sun',0,h*.88,reach*1.09)
     trim('blue',w,h*.87,reach*1.11)
     trim('roses',w-reach*.47,h*1.03,reach*.79)
    }else{
     trim('blue',w*.024,baseline+3,bush*.77)
     trim('sun',w*.981,baseline+4,bush*.72)
     trim('roses',w*.052,h-41,bearSize*1.08)
     trim('fence',w*.91,h-40,bearSize*1.29)
     trim('steps',archX-archSize*.08,archY+archSize*.52,archSize*.71)
    }
   }
   homes.forEach((key,i)=>{
    const x=cx+(i-1)*interval
    const bh=village*(i===1?1:.90)
    const bw=Math.min(interval*.97,bh*1.1)
    const base=baseline-(i===1?village*.04:0)
    shade(x,base,bw,.68)
    fit('rc3-'+key,x,base,bw,bh)
    const ready=i===1?s.jobs.filter(j=>j.end<=s.time).length:0
    if(ready)glow(x,base-bh*.76,bw*.55)
    const label=titles[i]+(ready?' · '+ready:'')
    const caption=(options.labels||ready)?`<b class="plaque">${label}</b>`:''
    hit(['market','lab','nursery'][i],label,x,base-bh*.5,bw,bh,caption,'','building')
   })
   const by=bearY+bearSize*.70
   shade(bearX,by,bearSize*.93)
   this.bear=sprite('rc3-friend0',bearX,by,bearSize)
   if(!options.reduced){
    this.texture('rc3-friend1');this.texture('rc3-friend2')
   }
   glow(bearX-bearSize*.323,bearY+bearSize*.32,bearSize*.34)
   hit('helper',t('Листик','Leafy'),bearX,bearY,bearSize,bearSize*1.32)
   shade(archX,archY+archSize*.38,archSize,.36)
   sprite('rc2w-arch',archX,archY+archSize*.38,archSize)
   for(const dx of [-.22,.22])glow(archX+dx*archSize,archY-.025*archSize,archSize*.25)
   hit('map',t('Карта','Map'),archX,archY,archSize,archSize,img('rc3-map',70)+(options.labels?`<b class="plaque">${t('Карта','Map')}</b>`:''),'','arch')
   const rows=D.regions.find(r=>r.id===region)!.height
   const gap=pitch*4/rows
   for(const [i,b] of s.beds.entries()){
    if(b.region!==region)continue
    const row=rows-1-Math.floor(b.index/4),col=b.index%4
    const depth=1+(row-(rows-1)/2)*(port?.018:.034)
    const x=cx+field*.25*(col-1.5)*depth
    const y=start+(row+.5)*gap
    const sw=Math.min(field*.238*depth,gap*1.49)
    const sh=Math.min(sw*.68,gap*.947)
    const p=b.plant
    const size=Math.min(gap*.99,sw*.82)
    const edge=!b.level&&bedOffer(s,i).issue!=='adjacent'
    const thicket=['blue','log','grass','rocks','sun','stump','rocks','stump','grass','rocks','blue','log','stump','sun','log','rocks'][b.index]
    const patch=b.level?1:edge?.84:.77+((i*3)%5)*.064
    const dx=b.level||edge?0:sw*(i%2?.064:-.05)
    const base=y+sh*(b.level?.48:edge?.43:.34+(i%3)*.087)
    shade(x+dx,base,sw*patch,b.level?.59:.36)
    const plot=fit('rc3-'+(b.level?'bed-'+b.level:edge?'grass':thicket),x+dx,base,sw*patch,sh*patch)
    if(plot&&!b.level)plot.setFlipX(i%3===0)
    let mark='',text=t('Свободная грядка','Free bed')
    if(p){
     const key=plantKey(p.species,p.readyAt!==null||p.mature&&p.rarity>=2?'ripe':p.mature||p.progress>=.66?'adult':p.progress>=.3?'young':'sprout',p.rarity)
     if(this.texture(key)){
      const source=this.textures.get(key).getSourceImage()
      const a=source.width/source.height
      const scale=p.progress<.29&&!p.mature?.58:1
      sprite(key,x,y+sh*.15,Math.min(sw*.86,size*a)*scale)
     }
     if(p.rarity>0&&p.rarity<4)sprite(['','spark','butterfly','halo'][p.rarity],x+size*(p.rarity===3?0:.41),y-size*(p.rarity===3?-.26:.28),size*(p.rarity===3?1.36:.46))
     text=name(p.species)+' · '+(p.readyAt===null?time(remaining(s,i)):protectedPlant(s,p)?t('Под защитой','Protected'):t('Созрело','Ripe'))
     if(p.readyAt!==null)mark=img(protectedPlant(s,p)?'shield':'done',port||tiny?20:27)
     if(!options.labels&&!options.preview&&p.readyAt===null){
      mark='<span class="meter growth" aria-hidden="true"><i style="width:'+Math.min(100,Math.round(p.progress*100))+'%"></i></span>'
     }
     if(options.labels){
      const effect=Object.entries(auras(s,i)).filter(([,n])=>n>0).map(([k,n])=>trait(k)+' +'+Math.round(n*100)+'%').join(' ')
      mark+='<small>'+roman(b.level)+' · '+time(remaining(s,i))+(effect?'<br>'+effect:'')+'</small>'
     }
    }else if(!b.level){
     if(edge||options.labels)mark=img('lock',Phaser.Math.Clamp(sh*.35,18,32))
     text=edge?t('Расчистить','Expand'):t('Сначала откройте соседний участок','Clear a neighbouring plot first')
    }
    const cls=(p?'planted ':b.level?'free ':'locked ')+(options.selected.includes(i)?'picked ':'')+(!s.stats.planted&&i===12?'guide':'')
    hit('bed',text+' №'+(b.index+1),x,y,sw,Math.max(sh,Math.min(gap*.81,sh+10)),mark,String(i),cls)
   }
   // Intersections between beds accommodate ten personalised ornaments.
   // Their touch targets only exist in the dedicated placement mode.
   for(let i=0;i<10;i++){
    const id=options.preview&&options.spot===i?options.preview:s.placements[region+':'+i]
    const d=decorations.find(d=>d.id===id)
    const size=Math.min(68,field*.098,gap*.625)
    const x=Phaser.Math.Clamp(cx+(i%5-2)*field*.245,23,w-23)
    const y=start+(i<5?1:rows-1)*gap
    if(d&&(!options.preview||options.preview!==id||options.spot===i)){
     shade(x,y+size*.32,size)
     sprite(d.art,x,y+size*.35,size)
    }
    if(options.preview)hit('spot',t('Место ','Position ')+(i+1),x,y,size,size,'<b>'+(i+1)+'</b>',String(i),'spot'+(options.spot===i?' picked':''))
   }
   if(!options.low&&!options.reduced)for(let i=0;i<(port||tiny?11:20);i++){
    const a=sprite('spark',w/2,h/2,7+i%4*3);if(a)this.motes.push(a)
   }
   const markup=htmls.join('')
   if(markup!==last){
    const active=(document.activeElement as HTMLElement)?.dataset
    hits.innerHTML=markup;last=markup
    if(active?.world)hits.querySelector<HTMLElement>('[data-world="'+active.world+'"][data-arg="'+active.arg+'"]')?.focus({preventScroll:true})
   }
   transform()
   elem.dataset.loaded=String(pending===0)
  }
 }
 const game=new Phaser.Game({type:Phaser.CANVAS,parent:elem,width:innerWidth,height:innerHeight,
  banner:false,audio:{noAudio:true},input:{mouse:false,touch:false,keyboard:false},backgroundColor:'#352039',scene:Meadow})
 new ResizeObserver(()=>{dirty=true}).observe(elem)
 return {refresh(){dirty=true},zoom:(factor:number)=>zoom(camera.z*factor),center:()=>zoom(1),visible(on:boolean){
    active=on
    elem.style.visibility=on?'visible':'hidden'
    if(on){if(renderer)game.loop.wake();dirty=true}else if(renderer)game.loop.sleep()
 }}
}

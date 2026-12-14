import Phaser from 'phaser'
import {D,P,type GameState} from '../domain/model'
import {decorations} from '../application'
import {auras,harvestable,remaining,protectedPlant} from '../domain/garden'
import {art,esc,img,name,plantKey,roman,t,time,trait} from '../ui/kit'

type Camera={z:number,x:number,y:number}
export type Options={labels:boolean;reduced:boolean;low:boolean;gesture:boolean;selected:number[];preview?:string;spot:number;camera:Camera}
type Point={x:number,y:number}

// Keep the interactive centres on a single perspective grid. The four mobile
// rows need 176 px even on short landscape screens. The houses yield first.
function geometry(w:number,h:number,insets:CSSStyleDeclaration){
 const desktop=w>=900&&h>=560
 const compact=!desktop&&w/h>=1.04&&h<560
 const portrait=!desktop&&!compact
 const tallTablet=desktop&&h>=w
 const safe=(edge:string)=>parseFloat(insets.getPropertyValue('--safe'+edge))||0
 const nav=portrait?Phaser.Math.Clamp(h*.093,68,85):compact?52:0
 const bottom=h-nav-safe('B')
 const left=(desktop?116:compact?85:0)+safe('L')
 const right=(desktop?w*.1:compact?95:0)+safe('R')
 const usable=w-left-right
 const cx=(w+left-right)/2
 const top=(portrait?100:desktop?Math.max(80,h*(tallTablet?.116:.085)):48)+safe('T')
 const end=bottom-(portrait?110:tallTablet?Math.min(h*.238,316):desktop?94:2)
 const field=Math.min(usable*(portrait||tallTablet?.970:.665),h*(portrait?.94:1.04))
 const spare=end-top-176
 const gap=Math.min(Math.max(0,spare-44),h*(portrait?.027:compact?.018:.032))
 const village=Math.max(44,Math.min(spare-gap,h*(portrait?.164:compact?.222:.265),field*.33))
 const start=top+village+gap
 const pitch=Math.max(44,(end-start)/4)
 const margin=(usable-field)/2
 const wing=Math.min(margin*.88,h*(desktop?.18:.232))
 const side=portrait?Math.max(28,Math.min(usable*.14,(usable-184)*.25)):tallTablet?usable*.157:margin*.51
 const corner=tallTablet?Math.min(166,usable*.201):portrait?Math.min(94,side*1.95):0
 const base=tallTablet?bottom-99-corner*.63:bottom-55
 return {desktop,portrait,compact,top,cx,field,pitch,start,village,
  bearX:left+side,archX:w-right-side,
  bearY:corner?base:start+pitch*2.7,
  archY:corner?base:start+pitch*1.7,
  bearSize:corner||wing*.92,
  archSize:corner||wing}
}

export function createWorld(get:()=>GameState,options:Options,action:(a:string,arg:string)=>void){
 const elem=document.querySelector<HTMLElement>('#world')!
 const hits=document.createElement('div')
 hits.id='targets'
 elem.append(hits)
 let renderer:Meadow|undefined,dirty=true,last='',pending=0,active=true
 const camera=options.camera
 const clamp=(n:number,v:number)=>Math.max(-v,Math.min(v,n))
 function transform(){
   const w=elem.clientWidth,h=elem.clientHeight
   camera.z=Phaser.Math.Clamp(camera.z,1,2.4)
   camera.x=clamp(camera.x,(camera.z-1)/2);camera.y=clamp(camera.y,(camera.z-1)/2)
   const x=w*(camera.x-(camera.z-1)/2),y=h*(camera.y-(camera.z-1)/2)
   hits.style.transform='translate('+x+'px,'+y+'px) scale('+camera.z+')'
   renderer?.layer?.setScale(camera.z).setPosition(x,y)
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
    p.setPosition(this.scale.width*(.08+(i*61%84)/100)+Math.cos(phase*.68)*19+Math.sin(phase*.24)*21,
      this.scale.height*(.18+(i*37%68)/100)+Math.sin(phase*.77)*24)
    p.alpha=.1+.75*Math.pow(.5+.5*Math.sin(phase*1.55),2)
   })
   this.flames.forEach((p,i)=>{p.alpha=.33+.085*Math.sin(ms*.003+i)+.045*Math.sin(ms*.009+i*2)})
   const key='rc2w-leafy'+(ms%5500>5200?2:ms%5500>2750?1:0)
   if(this.bear&&this.bear.texture.key!==key&&this.texture(key))this.bear.setTexture(key)
  }
  draw(){
   const s=get(),w=elem.clientWidth,h=elem.clientHeight
   if(!w||!h)return
   if(w!==this.scale.width||h!==this.scale.height)this.scale.resize(w,h)
   const region=s.region,valley=region==='valley',forest=region==='moonwood'
   const {portrait:port,compact:tiny,cx,field,start,pitch,top,village,bearX,bearY,bearSize,archX,archY,archSize}=geometry(w,h,getComputedStyle(elem))
   const tall=h>w
   const background=valley?(tall?'m3-portrait':'m3-valley'):forest?(tall?'wood-tall':'wood'):(tall?'rc2w-grove':'rc2w-meadow')
   const l=this.layer;l.removeAll(true);this.motes=[];this.flames=[];this.bear=undefined
   function hit(page:string,label:string,x:number,y:number,width:number,height:number,html='',arg='',cls=''){
    htmls.push(`<button data-world="${page}" ${page==='bed'?'data-bed="'+arg+'"':''} class="hit ${cls}" data-arg="${arg}" aria-label="${esc(label)}" style="left:${x}px;top:${y}px;width:${Math.max(44,width)}px;height:${Math.max(44,height)}px">${html}</button>`)
   }
   const sprite=(key:string,x:number,bottom:number,width:number,height?:number)=>{
    if(!this.texture(key))return
    const a=this.add.image(x,bottom,key).setOrigin(.5,1)
    a.setDisplaySize(width,height??width*a.height/a.width)
    l.add(a);return a
   }
   const htmls:string[]=[]
   sprite(background,w/2,h,w,h)
   const shade=(x:number,y:number,width:number,alpha=.5)=>{
    sprite('shade',x,y+width*.11,width*1.22,width*.28)?.setAlpha(alpha)
   }
   const glow=(x:number,y:number,size:number)=>{
    if(options.low)return
    const light=sprite('light',x,y+size*.5,size)
    if(light)this.flames.push(light.setAlpha(.32))
   }
   const homes=[s.stats.orders<8?'market':'market-2',
     s.lab<4?'lab':'lab-2',!s.nursery?'ruin':s.nursery<4?'nursery':'nursery-2']
   const titles=[t('Рынок','Market'),t('Лаборатория','Laboratory'),t('Питомник','Nursery')]
   if(!options.low){
    const hedge=Math.min(field*.22,village*.78)
    for(const [i,dx] of [-.50,-.18,.18,.50].entries()){
     sprite(i%2?'rc2w-rose':'rc2w-lupine',cx+dx*field,top+village-17,hedge)?.setFlipX(i>1)
    }
   }
   homes.forEach((key,i)=>{
    const x=cx+(i-1)*field*(port?.33:.35)
    const bh=(village-(tiny?7:13))*(i===1?1:.94)
    const bw=Math.min(field*(port?.327:.348),bh*1.23)
    const base=top+village-(tiny?7:13)
    shade(x,base,bw)
    sprite('rc2w-'+key,x,base,bw,bh)
    const ready=i===1?s.jobs.filter(j=>j.end<=s.time).length:0
    if(i===1){
     glow(x,base-bh*.44,bw*.30)
     if(ready)glow(x,base-bh*.69,bw*.49)
    }else if(i===2&&s.nursery)glow(x,base-bh*.38,bw*.41)
    const label=titles[i]+(ready?' · '+ready:'')
    hit(['market','lab','nursery'][i],label,x,top+village/2,
      Math.max(bw,field*.274),village,`<b class="plaque">${label}</b>`,'','building')
   })
   const by=bearY+bearSize*.55
   shade(bearX,by,bearSize*.93)
   this.bear=sprite('rc2w-leafy0',bearX,by,bearSize)
   if(!options.reduced){
    this.texture('rc2w-leafy1');this.texture('rc2w-leafy2')
   }
   glow(bearX-bearSize*.385,bearY,bearSize*.43)
   hit('helper',t('Листик','Leafy'),bearX,bearY,bearSize,bearSize*1.14)
   shade(archX,archY+archSize*.38,archSize,.36)
   sprite('rc2w-arch',archX,archY+archSize*.38,archSize)
   for(const dx of [-.22,.22])glow(archX+dx*archSize,archY-.025*archSize,archSize*.25)
   hit('map',t('Карта','Map'),archX,archY,archSize,archSize,`<b class="plaque">${t('Карта','Map')}</b>`,'','arch')
   const rows=D.regions.find(r=>r.id===region)!.height
   const gap=pitch*4/rows
   for(const [i,b] of s.beds.entries()){
    if(b.region!==region)continue
    const row=rows-1-Math.floor(b.index/4),col=b.index%4
    const depth=1+(row-(rows-1)/2)*(port?.015:.037)
    const x=cx+field*.25*(col-1.5)*depth
    const y=start+(row+.5)*gap
    const sw=Math.min(field*.229*depth,pitch*2.08)
    const sh=Math.min(sw*(tall?.665:.508),pitch*.755)
    const p=b.plant
    const size=Math.min(gap*.89,sw*.753)
    shade(x,y+sh*.425,sw,.52)
    const thicket=['bed-wild','rock','log','stump','vine'][(i*3+b.index%4)%5]
    const plot=sprite('rc2w-'+(b.level?'bed-'+b.level:thicket),x,y+sh/2,sw,sh)
    if(plot&&!b.level)plot.setFlipX(i%3===0).setAlpha(.90)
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
    }else if(!b.level){mark=img('lock',Phaser.Math.Clamp(sh*.495,19,39));text=t('Расчистить','Expand')}
    else mark=img('m5-sow',Math.max(22,Math.min(33,sh*.45)))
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

import Phaser from 'phaser'
import {D,P,type GameState} from '../domain/model'
import {decorations} from '../application'
import {auras,harvestable,remaining,protectedPlant} from '../domain/garden'
import {art,esc,img,name,plantKey,roman,t,time,trait} from '../ui/kit'

type Camera={z:number,x:number,y:number}
export type Options={labels:boolean;reduced:boolean;low:boolean;gesture:boolean;selected:number[];preview?:string;spot:number;camera:Camera}
type Point={x:number,y:number}
export function createWorld(get:()=>GameState,options:Options,action:(a:string,arg:string)=>void){
 const elem=document.querySelector<HTMLElement>('#world')!
 const hits=document.createElement('div')
 hits.id='targets'
 elem.append(hits)
 let renderer:Meadow|undefined,dirty=true,last='',pending=0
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
 let drag=false,start:Point={x:0,y:0},distance=0
 const pinch=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
 const swipe=new Set<number>()
 function visit(e:PointerEvent){
  const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-bed]')
  if(hit&&harvestable(get(),Number(hit.dataset.bed)))swipe.add(Number(hit.dataset.bed))
 }
 elem.addEventListener('pointerdown',e=>{
   if(e.button!==0)return
   start={x:e.clientX,y:e.clientY}
   if(!pointers.size){drag=false;swipe.clear()}
   pointers.set(e.pointerId,start)
   if(pointers.size===2){drag=true;distance=pinch()}
   if(options.gesture)visit(e)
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
   }else if(options.gesture)visit(e)
   else {camera.x+=(e.clientX-prev.x)/elem.clientWidth;camera.y+=(e.clientY-prev.y)/elem.clientHeight;transform()}
 })
 window.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);swipe.clear()})
 window.addEventListener('pointerup',e=>{
  if(pointers.delete(e.pointerId)&&!pointers.size&&drag&&options.gesture&&swipe.size)action('swipe',[...swipe].join())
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
  bear?:Phaser.GameObjects.Image
  create(){renderer=this;this.layer=this.add.container();dirty=true}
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
   if(dirty){dirty=false;this.draw()}
   if(options.reduced)return
   this.motes.forEach((p,i)=>{
    const phase=ms*.001+i*4.8
    p.setPosition(this.scale.width*(.05+(i*61%91)/100)+Math.cos(phase*.4)*21,
      this.scale.height*(.21+(i*37%61)/100)+Math.sin(phase*.6)*17)
    p.alpha=.45+.41*Math.sin(phase*1.1)
   })
   const key='leafy'+(ms%5500>5200?2:ms%5500>2750?1:0)
   if(this.bear&&this.texture(key))this.bear.setTexture(key)
  }
  draw(){
   const s=get(),w=elem.clientWidth,h=elem.clientHeight,port=w/h<1.04,tiny=!port&&h<=540
   if(!w||!h)return
   if(w!==this.scale.width||h!==this.scale.height)this.scale.resize(w,h)
   const region=s.region,valley=region==='valley',forest=region==='moonwood'
   const background=valley?(port?'m3-portrait':'m3-valley'):forest?(port?'wood-tall':'wood'):(port?'grove':'meadow')
   const l=this.layer;l.removeAll(true);this.motes=[];this.bear=undefined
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
   const houseY=h*(port?.29:tiny?.334:.344)
   const y0=h*(port?.369:tiny?.414:.417)
   const gap=port?h*.092:Math.max(44,h*(tiny?.109:.111))
   const bwidth=port?Math.min(.225*w,.16*h):Math.min(w*.1113,h*.235)
   const bheight=port?Math.min(.063*h,bwidth*.505):Math.min(.084*h,bwidth*.515)
   const homes=[s.stats.orders<2?'stall_1':s.stats.orders<8?'stall':'stall_4','laboratory',
     !s.nursery?'ruin':s.nursery===2?'greenhouse':'greenhouse_'+s.nursery]
   const titles=[t('Рынок','Market'),t('Лаборатория','Laboratory'),t('Питомник','Nursery')]
   homes.forEach((key,i)=>{
    const x=w*(port?[.174,.5,.829]:[.256,.472,.688])[i]
    const bw=port?Math.min(w*[.322,.35,.32][i],h*.206):Math.min(w*[.184,.207,.19][i],h*.361)
    const bh=Math.min(bw/[1.5,1.323,1.286][i],h*(port?.143:tiny?.223:.262))
    sprite(key,x,houseY,bw,bh)
    const lab=i===1?s.jobs.filter(j=>j.end<=s.time).length:0
    hit(['market','lab','nursery'][i],titles[i],x,houseY-bh*.56,bw,bh*1.12,`<b class="plaque">${titles[i]}${lab?' · '+lab:''}</b>`,'','building')
   })
   const bx=w*(port?.16:.152),by=h*(port?.862:.732),bw=port?Math.min(.293*w,.14*h):Math.min(.13*w,.242*h)
   this.bear=sprite('leafy0',bx,by,bw)
   this.texture('leafy1');this.texture('leafy2')
   hit('helper',t('Листик','Leafy'),bx,by-bw*.58,bw,bw*1.15)
   const ax=w*(port?.835:.897),ay=h*(port?.851:.572),aw=port?Math.min(.30*w,.165*h):Math.min(.172*w,.32*h)
   sprite('gate',ax,ay,aw)
   hit('map',t('Карта','Map'),ax,ay-aw*.39,aw,aw*.78,`<b class="plaque">${t('Карта','Map')}</b>`,'','arch')
   const slots=port?[[.07,.31],[.31,.31],[.68,.31],[.93,.31],[.10,.695],[.26,.70],[.72,.7],[.91,.7],[.335,.84],[.675,.84]]:[[.18,.44],[.125,.40],[.79,.415],[.79,.54],[.817,.69],[.90,.73],[.22,.805],[.366,.826],[.58,.82],[.741,.823]]
   slots.forEach(([px,py],i)=>{
    const id=options.preview&&options.spot===i?options.preview:s.placements[region+':'+i]
    const d=decorations.find(d=>d.id===id)
    const size=Math.min(w*(port?.108:.058),h*(port?.052:.096))
    if(d&&(!options.preview||options.preview!==id||options.spot===i))sprite(d.art,w*px,h*py,size)
    if(options.preview)hit('spot',t('Место ','Position ')+(i+1),w*px,h*py-size*.35,size,size,'<b>'+(i+1)+'</b>',String(i),'spot'+(options.spot===i?' picked':''))
   })
   const rows=D.regions.find(r=>r.id===region)!.height
   for(const [i,b] of s.beds.entries()){
    if(b.region!==region)continue
    const row=rows-1-Math.floor(b.index/4),col=b.index%4
    const depth=port?1:1+(row-1.3)*.033
    const x=port?w*(.142+.239*col):w*(.4875+.1375*(col-1.5)*depth)
    const y=y0+(row+(rows===3?.46:0))*gap
    const sw=bwidth*depth,sh=bheight*depth,p=b.plant
    const size=port?Math.min(.079*h,w*.169):Math.min(h*.09,w*.066)
    if(!options.low)sprite('grass'+((i*5)%12),x+sw*(i%2?.46:-.46),y+sh*.56,sw*.42)
    sprite(b.level?'bed_'+b.level:'thicket_'+(i%3+1),x,y+sh/2,sw,sh)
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
     text=name(p.species)+' '+time(remaining(s,i))
     if(p.readyAt!==null)mark=img(protectedPlant(s,p)?'shield':'done',port||tiny?20:27)
     if(options.labels){
      const effect=Object.entries(auras(s,i)).filter(([,n])=>n>0).map(([k,n])=>trait(k)+' +'+Math.round(n*100)+'%').join(' ')
      mark+='<small>'+roman(b.level)+' · '+time(remaining(s,i))+(effect?'<br>'+effect:'')+'</small>'
     }
    }else if(!b.level){mark=img('lock',Math.max(20,sh*.61));text=t('Расчистить','Expand')}
    else mark=img('m5-sow',Math.max(22,Math.min(33,sh*.45)))
    const cls=(p?'planted ':b.level?'free ':'locked ')+(options.selected.includes(i)?'picked ':'')+(!s.stats.planted&&i===12?'guide':'')
    hit('bed',text+' №'+(b.index+1),x,y,sw,Math.max(sh,gap*.81),mark,String(i),cls)
   }
   if(!options.low&&!options.reduced)for(let i=0;i<16;i++){
    const a=sprite('spark',w/2,h/2,8+i%4*3);if(a)this.motes.push(a)
   }
   const markup=htmls.join('')
   if(markup!==last){
    const focus=(document.activeElement as HTMLElement)?.dataset.bed
    hits.innerHTML=markup;last=markup
    if(focus)hits.querySelector<HTMLElement>('[data-bed="'+focus+'"]')?.focus({preventScroll:true})
   }
   transform()
   elem.dataset.loaded=String(pending===0)
  }
 }
 const game=new Phaser.Game({type:Phaser.CANVAS,parent:elem,width:innerWidth,height:innerHeight,
  banner:false,audio:{noAudio:true},input:{mouse:false,touch:false,keyboard:false},backgroundColor:'#352039',scene:Meadow})
 new ResizeObserver(()=>{dirty=true}).observe(elem)
 return {refresh(){dirty=true},zoom:(factor:number)=>zoom(camera.z*factor),center:()=>zoom(1),visible(on:boolean){
    elem.style.visibility=on?'visible':'hidden'
    if(on){game.loop.wake();dirty=true}else if(renderer)game.loop.sleep()
 }}
}

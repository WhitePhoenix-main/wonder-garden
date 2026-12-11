await document.fonts.ready
stage.classList.add('reduced')
let n=0,errors=[]
const one=selector=>modal.querySelector(selector)
const test=(cond,context)=>{n++;if(!cond)errors.push(context)}
const extra=(el)=>el.scrollWidth-el.clientWidth
const snapshots=[]
function bounds(tag){
 const C=one('.content')
 test(extra(C)<3,tag+' content overflow')
 const q=one('.p6Cta .primary')
 if(q)test(q.getBoundingClientRect().bottom<C.getBoundingClientRect().bottom+2,tag+' action below viewport')
 const tool=one('.p6Tools')
 if(tool&&tool.getBoundingClientRect().bottom>C.getBoundingClientRect().bottom+2)snapshots.push([tag,Math.round(tool.getBoundingClientRect().bottom-C.getBoundingClientRect().bottom)])
 for(const e of C.querySelectorAll('.btn,.p6Bio,.p6State,.p6Stats,.p6SeedText'))test(extra(e)<3,tag+' '+e.className+' '+extra(e))
}
for(const [x,y] of [[320,568],[360,640],[390,844],[568,320],[667,375],[844,390],[1366,768],[1600,900]]){
 Object.assign(stage.style,{width:x+'px',height:y+'px'})
 stage.classList.toggle('phone',x<670);stage.classList.toggle('short',x>=670&&y<=540);stage.classList.toggle('portrait6',x/y<1.04)
 reset('mid');stopGuide();home()
 const i=12,p=S.plots[i].plant
 for(const [phase,progress,label] of [['seed',0,'seed'],['sprout',.22,'sprout'],['young',.48,'_v'],['adult',.85,'_b'],['adult',0,'_b'],['ripe',1,''],['dried',0,'withered']]){
   p.lives=phase==='dried'?0:3;p.progress=progress;p.mature=phase==='adult'&&!progress;p.readySince=phase==='ripe'?1:null
   plotBox(i)
   const t=one('.p15View')
   test(t.dataset.phase===phase,phase)
   test(t.dataset.stage===(label===''||label.startsWith('_')?p.species+label:label),phase+' asset')
   test(t.querySelector('.p15Plant').classList.contains('p6-'+t.dataset.stage),phase+' painted')
   bounds(x+' '+phase)
   closePop(false)
 }
 for(const mode of ['mid','late']){
   reset(mode);stopGuide();home()
   const data=JSON.stringify(S)
   for(let i of landIDs()){
     plotBox(i)
     const t=one('.p15View'), b=S.plots[i]
     const tag=x+' '+mode+' '+i
     test(t.dataset.bed===(b.open?'bed_'+b.level:fallow14(i)),tag+' bed')
     test(t.dataset.stage===(b.plant?growth6(b.plant):''),tag+' plant')
     test(!!one('.p15Lock')===!b.open,tag+' lock')
     bounds(tag)
     closePop(false)
   }
   test(JSON.stringify(S)===data,'view mutated state')
 }
}
console.info('DETAIL',n,'fails',errors.length,JSON.stringify(errors.slice(0,30)),'below',snapshots.length,JSON.stringify(snapshots.slice(0,14)))
document.title=errors.length?'FAIL':'DONE'

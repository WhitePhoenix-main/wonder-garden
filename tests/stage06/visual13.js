let checks=0
const verify=(ok,note)=>{checks++;if(!ok)throw new Error(note)}
const rect=el=>el.getBoundingClientRect(),one=sel=>document.querySelector(sel),all=sel=>Array.from(document.querySelectorAll(sel))
const noOverlap=(a,b)=>a.right<=b.left+.5||b.right<=a.left+.5||a.bottom<=b.top+.5||b.bottom<=a.top+.5
const inside=(a,b)=>a.top>=b.top-1&&a.left>=b.left-1&&a.bottom<=b.bottom+1&&a.right<=b.right+1
for(const mode of ['start','mid','late']){
 reset(mode);stopGuide();home()
 const screen=rect(stage)
 const data=JSON.stringify(S)
 const q=WG.gardenBatchTargets(S,S.activeIsland,'harvest')
 const objects=all('.house6 .plate6,.arch6 span,.side6 button,.reap6,.task6,.resources6,.record6,.logo6,#nav')
 for(let j=0;j<objects.length;j++){
  const a=objects[j]
  verify(inside(rect(a),screen),a.className+' clipped')
  for(const b of objects.slice(j+1))verify(noOverlap(rect(a),rect(b)),mode+' overlap '+a.className+' and '+b.className)
 }
 verify(noOverlap(rect(one('.logo6')),rect(one('.gem6 .paint6'))),mode+' coin covers the title')
 verify(all('#nav button').length===5,'nav')
 verify(all('.bed.opened').length===({start:4,mid:12,late:16})[mode],mode+' open')
 verify(all('.bed .ripe6:not(.solo13)').length===q.length,'harvest count')
 const ids=landIDs()
 for(const [j,i] of ids.entries()){
  const e=one('[data-act="plot/'+i+'"]'),box=rect(e),p=S.plots[i].plant
  const due=!!p?.lives&&p.readySince!==null
  verify(!!e.querySelector('.solo13')===(due&&!q.includes(i)),i+' manual badge')
  verify(!!e.querySelector('.ripe6:not(.solo13)')===q.includes(i),i+' group badge')
  verify(inside(box,screen)&&box.height>=Math.min(42,stage.clientHeight*.09),'tap zone '+i)
  verify(!(p?.lives&&(!A6[growth6(p)]||!aspect6[growth6(p)])),i+' art')
  if(stage.clientWidth===1600&&stage.clientHeight===900){
   const {x,y,w,h}=positions6[i]
   verify(x===450+j%4*220&&y===365+(j>>2)*100&&w===178&&h===76,'04.1 geometry')
  }
 }
 const layer=one('#under13 img')
 showWorld6()
 verify(layer&&one('#under13 img')===layer,'ground cache')
 verify(JSON.stringify(S)===data,'render changed state')
}
reset('mid');home()
const excluded=all('.bed:has(.solo13)').map(e=>+e.dataset.act.split('/')[1])
const prev=excluded.map(i=>JSON.stringify(S.plots[i]))
verify(excluded.length===3,'mid solo')
one('button[data-act=gather]').click()
verify(excluded.every((j,i)=>JSON.stringify(S.plots[j])===prev[i]),'manual harvest safety')
verify(!one('.bed .ripe6:not(.solo13)'),'green badges after harvest')
console.info('Visual13',checks,'checks')

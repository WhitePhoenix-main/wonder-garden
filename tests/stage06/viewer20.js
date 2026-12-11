const choose=(k,v)=>document.querySelector('button[data-'+k+'="'+v+'"]').click()
const firstDevice=device,firstMode=mode
let n20=0
const check=(ok,msg)=>{
 n20++
 if(!ok){document.title='FAIL';throw Error(msg+' · '+[stage,device,mode,focusMode].join(' '))}
}
const fits=()=>{
 const root=document.documentElement
 check(root.scrollWidth<=innerWidth+1&&root.scrollHeight<=innerHeight+1,'Overflow '+root.scrollWidth+'×'+root.scrollHeight)
 for(const el of document.querySelectorAll('button,select,.eye,.tag,#board')){
  if(!el.getClientRects().length)continue
  const r=el.getBoundingClientRect()
  check(r.width*r.height&&r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1,'Offscreen '+el.textContent.slice(0,24))
  if(el.matches('button,.tag'))check(el.scrollWidth<=el.clientWidth+1,'Overflow label '+el.textContent)
 }
}
const report=async()=>{
 await Promise.all(pics.map(el=>el.decode()))
 check($('missing').hidden,'Broken images')
 for(let i=0;i<2;i++){
  const el=pics[i],panel=eyes[i]
  check(el.getAttribute('src')===files[stage][device][i],'Wrong source')
  check(el.naturalWidth===sizes[device][0]&&el.naturalHeight===sizes[device][1],'Wrong resolution')
  if(!panel.getClientRects().length)continue
  const r=el.getBoundingClientRect(),box=panel.getBoundingClientRect()
  check(r.left<=box.left+1&&r.top<=box.top+1&&r.right>=box.right-1&&r.bottom>=box.bottom-1,'Blank edges')
  if(magnification===1&&cx===.5&&cy===.5)check(Math.abs(r.left+r.width*.5-box.left-box.width*.5)<1.2&&Math.abs(r.top+r.height*.5-box.top-box.height*.5)<1.2,'Off center')
 }
 check(pics[0].style.cssText===pics[1].style.cssText,'Registration')
 fits()
}
await document.fonts.ready
for(const a of ['harvest','seeds','buy','orders','upgrade','stats']){
 choose('state',a)
 for(const b of ['desktop','portrait','landscape']){
  choose('device',b)
  for(const m of ['pair','slide','after','before']){choose('mode',m);await report()}
  choose('focus','native');await report()
  check(pics[0].style.width===sizes[device][0]+'px','Native size')
  choose('focus','all');await report()
  check(Math.abs(w/sizes[device][0]-h/sizes[device][1])<1e-6,'Aspect ratio')
 }
}
$('stage').value='harvest';$('stage').onchange();check(stage==='harvest','Dropdown')
choose('mode','slide')
slider.value=23;slider.oninput()
check($('lval').value==='23%'&&$('rval').value==='77%','Range')
slider.ondblclick();check(slider.value==='50','Reset divider')
for(const m of ['slide','pair']){
 choose('mode',m)
 for(const b of ['desktop','portrait','landscape']){
  choose('device',b)
  $('enlarge').click();await report()
  pan(150,-175);await report()
  $('reduce').click();await report()
  zoomTo(99);pan(-8000,8000);await report()
  zoomTo(.01);pan(8000,-8000);await report()
  $('reset').click();await report()
 }
}
choose('device',firstDevice)
choose('mode',firstMode)
await report()
console.info('VIEWER PASS',innerWidth,innerHeight,n20)
document.title='DONE'

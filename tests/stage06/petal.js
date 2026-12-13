// Bloom II. Exercise rendered hit areas and growth art without any special grants.
const ensure=(value,note)=>{ if(!value)throw Error('Bloom II · '+note) }
const panel=(sel)=>{const el=main.querySelector(sel);ensure(el,sel+' missing');return el}
const middle=b=>{
 const r=b.getBoundingClientRect()
 return b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
}
reset('mid')
stopGuide()
home()
const initial=JSON.stringify(S)
for(const name of ['gate','laboratory','stall_3','greenhouse_3']){
 ensure(artKey6(name)==='c-'+name&&A6[artKey6(name)],'new garden '+name)
}
go('more')
const entries=Array.from(main.querySelectorAll('.shortcut'))
ensure(entries.length===10&&entries.every(middle),'destinations')
ensure(entries.every(b=>b.querySelector('img')?.src&&b.getAttribute('aria-label')),'image and label')
go('dev')
for(const gem of main.querySelectorAll('.gem24')){
 ensure(middle(gem),gem.dataset.dv+' not reachable')
}
panel('[data-dv="node horizons"]').click()
ensure(panel('[data-dv="node horizons"]').ariaPressed==='true'&&panel('.foot24 [data-dv^="node "]'),'prerequisite')
go('medals')
for(const group of ['tasks','achievements']){
 panel('[data-dv="journal '+group+'"]').click()
 for(let i=0;i<5;i++){
  const sel='[data-dv="chapter '+i+'"]'
  ensure(middle(panel(sel)),sel+' not reachable')
  panel(sel).click()
  ensure(panel(sel).ariaPressed==='true'&&panel('.goals25').clientHeight>=45,group+' chapter '+i)
 }
}
go('book')
panel('[data-act="bookTab/matrix"]').click()
const matrix=panel('.matrix23')
ensure(matrix.scrollWidth<=matrix.clientWidth+1,'last rarity off page')
const stamps=matrix.querySelectorAll('.stamp')
ensure(stamps.length===60,'rarity count')
for(const stamp of stamps){
 const {width,height}=stamp.getBoundingClientRect()
 ensure(width>=44&&height>=44,'small rarity target')
 if(stamp.classList.contains('filled'))ensure(stamp.querySelector('img')?.offsetWidth,'invisible specimen')
}
go('genetics')
ensure(panel('.al-catalog').querySelectorAll('button').length>0,'recipes')
const bench=panel('.al-bench')
ensure(bench.querySelectorAll('[data-lab=pick]').length>=2,'parents')
ensure(getComputedStyle(stage,'::before').backgroundImage.includes(stage.classList.contains('portrait6')?'lab-portrait.webp':'lab-hall.webp'),'laboratory')
go('decor')
ensure(panel('.m3-houses img').src.includes('c-stall_3.webp'),'market preview')
ensure(panel('.dv-plots i').style.backgroundImage.includes('b-bed_'),'bed preview')
ensure(initial===JSON.stringify(S),'reading changed the save')
go('nursery')
const slot=i=>panel('[data-tg="slot:'+i+'"]')
const soil=i=>slot(i).querySelector('.n21-soil')
for(let i=0;i<2;i++){
 const crop=slot(i).querySelector('.n21-crop')
 ensure(crop.src===new URL(A6[growth6(S.passive.beds[i].plant)],location.href).href,'actual growth phase')
 const plantBox=crop.getBoundingClientRect(),soilBox=soil(i).getBoundingClientRect()
 ensure(plantBox.bottom>soilBox.top&&plantBox.bottom<soilBox.bottom-3,'roots on soil')
 ensure(Math.abs(plantBox.x+plantBox.width/2-soilBox.x-soilBox.width/2)<1,'centered crop')
}
ensure(!slot(2).querySelector('.n21-crop')&&slot(2).querySelector('.n21-slot-plus'),'empty plot')
slot(2).click()
ensure(panel('.pot-view img').src,'preview')
panel('[data-tg=assign]').click()
ensure(S.passive.beds[2].assignment&&Save06.valid(S),'real assignment')
advance(1)
ensure(S.passive.beds[2].plant&&slot(2).querySelector('.n21-crop'),'seed planted')
const born=S.passive.beds[2].plant.id
slot(2).click()
panel('[data-tg=pause]').click()
ensure(!S.passive.beds[2].assignment&&S.passive.beds[2].plant?.id===born,'pausing keeps the specimen')
ensure(Save06.valid(S),'valid final save')

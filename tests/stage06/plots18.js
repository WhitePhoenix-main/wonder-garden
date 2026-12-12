// Compare read-only projections to the actual engine on a separate state.
let n=0
const ok=(yes,why)=>{if(!yes)throw Error('PLOTS18 '+why);n++}
const find=sel=>modal.querySelector(sel)
const act=k=>find('[data-act="'+k+'"]')
const open=i=>{plotBox(i);ok(find('.folio18 .plot6'),'missing frame '+i)}
ok(['glade18','frame18','tools18'].every(k=>A6[k]),'missing art')
ok(new Set(glyphs18).size===12,'icon keys')
reset('mid');stopGuide();home()
for(const level of [1,3,5]){
 S.plots[5].level=level
 const initial=JSON.stringify(S)
 open(5)
 const packs=allPacks()
 ok(modal.querySelectorAll('.p6Seed').length===packs.length,'packs')
 packs.forEach((v,j)=>{
  const button=act('seed/5/'+j)
  ok(!!button.querySelector(`.seedArt18 .packets19[data-species="${v.species}"]`),'seed art '+v.species)
  const why=WG.stockPlantingIssue(S,5,v.species,v)
  ok(button.disabled===!!why,'eligibility')
  if(why)return
  const test=JSON.parse(initial)
  const result=WG.execute(test,{type:'plant',plot:5,species:v.species,stock:WG.canonical(v)})
  ok(result.ok&&WG.secondsLeft(test,5)===Number(button.dataset.seconds),'first growth '+j+' level '+level)
 })
 closePop(false)
 ok(initial===JSON.stringify(S),'projection changed save')
}
reset('mid');stopGuide();home()
const first=JSON.stringify(S)
open(12)
ok(find('.p6State.p6Ready')&&find('.p15Plant.p6-strawberry'),'ripe')
ok(+find('.p6Stats>div:nth-child(2) strong').textContent===WG.gardenFruitCount(S,S.plots[12].plant),'ripe count')
act('improve/12').click()
ok(find('.p6Pair .p6-bed_1')&&find('.p6Pair .p6-bed_2')&&find('.steps18'),'upgrade')
ok(!act('confirm').disabled,'can upgrade')
closePop(false)
open(0)
ok(find('.p15Lock')&&find('.count18 b').textContent.includes('13'),'expansion preview')
closePop(false)
open(10)
ok(find('[role=progressbar]')?.getAttribute('aria-valuenow')==Math.floor(S.plots[10].plant.progress*100),'growth')
closePop(false)
ok(JSON.stringify(S)===first,'cards changed state')
S.basket=[{count:WG.basketCapacity(S)}]
open(12)
ok(act('go/bag')&&!act('bedcmd/12/harvest')&&find('.p6Warn'),'full basket')
closePop(false)
reset('mid');stopGuide();home()
const p=S.plots[8].plant
p.lives=1
ok(WG.execute(S,{type:'harvest',plot:8,expectedId:p.id,cycle:p.lives}).ok,'final harvest')
open(8)
ok(find('[data-phase=dried]')&&find('.g18-broom')&&act('bedcmd/8/cleanup'),'withered')
closePop(false)
reset('mid');stopGuide();home()
console.info('PLOTS18 checks',n)

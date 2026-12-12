setScreen("auto");go("dev");const clk=x=>document.querySelector('[data-dv="'+x+'"]').click();
let n=0;const ok=(b,msg)=>{if(!b)throw new Error(msg||String(n));n++}
const value=()=>WG.harmony(S,'green')
const item=(type)=>S.decorations.find(d=>d.type===type)
const at=(id)=>WG.decorationAt(S,id)?.type
const overflow=(k)=>ok($('page').scrollWidth<=$('page').clientWidth+1,'overflow '+k)
for (const mode of ['start','first','late','mid']){
 reset(mode)
 for(const r of ['dev','decor','medals']){
  go(r);overflow(r)
  if(r==='dev'){
   for(const k of Object.keys(WG.developmentUpgrades)){clk('node '+k);overflow(k)}
   ok(document.querySelectorAll('.tree24 .gem24').length===Object.keys(WG.developmentUpgrades).length,'all upgrades in the development tree')
  }
  if(r==='medals'){
    for(const key of ['tasks','achievements']){clk('journal '+key);for(let i=0;i<5;i++){clk('chapter '+i);overflow(key+i)}}
  }
  if(r==='decor'){
    for(let i=0;i<5;i++){clk('spot '+i);overflow('spot'+i)}
    for(let item of WG.decorIds){clk('shop '+item);overflow(item)}
  }
 }
}
reset('mid');go('dev');let balance=S.development.leaves
for (const id of ['soil','harvest','seeds','breeder','landscaping','horizons','trade','storage','nursery']){
  const price=WG.developmentUpgrades[id].cost;if(balance<price)break
  clk('node '+id);clk('buy '+id);balance-=price;ok(S.development.leaves===balance,'leaves '+id)
}
go('decor');ok(WG.decorSlotUnlocked(S,'garden_clearing'),'landscaping')
let before=value(),coins=S.coins
clk('spot 1');clk('shop lantern');ok(devBack());ok(S.coins===coins&&value()===before)
clk('shop lantern');clk('confirm');ok(S.coins===coins-120&&value()===before&&at('garden_clearing')==='lantern')
clk('shop sakura');clk('confirm');ok(S.coins===coins-470&&value()===before+15&&at('garden_clearing')==='sakura')
clk('shelf owned');clk('spot 0');clk('item '+item('sakura').id);clk('confirm');ok(at('southwest')==='sakura'&&at('garden_clearing')==='lantern')
clk('item '+item('sakura').id);clk('confirm');ok(item('sakura').slot===null&&value()===before)
clk('spot 2');clk('item '+item('sakura').id);clk('confirm');ok(item('sakura').slot==='southeast'&&value()===before+15)
clk('shelf shop');S.coins=15;clk('shop statue');ok(document.querySelector('[data-dv="confirm"]').disabled);clk('confirm');ok(S.coins===15)
console.log("DEV OK",n)
console.log("overflow", $("page").scrollWidth, $("page").clientWidth, $("page").scrollHeight,$("page").clientHeight)

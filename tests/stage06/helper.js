setScreen("auto");go("helper");const clk=x=>document.querySelector('[data-dv="'+x+'"]').click();
const p=x=>document.querySelector('[data-lf="'+x+'"]').click(),ch=(k,v)=>{let el=document.querySelector('[data-lf-field="'+k+'"]');el.value=String(v);el.dispatchEvent(new Event("change",{bubbles:true}))}
let n=0;const ok=(test,label)=>{if(!test)throw new Error(label);n++}
for(const sc of ['start','first','mid','late']){
 reset(sc);go("helper")
 ok($("page").scrollWidth<=$("page").clientWidth,"overflow 1")
 if(sc==='start'){ok(document.querySelector('[data-lf="upgrade"]').disabled,"lock");continue}
 if(sc==='first'){p('upgrade');ok(S.helperLevel===1,'hire')}
 if(sc==='mid'){p('upgrade');ok(S.helperLevel===3,'upgrade')}
 if(S.automation.enabled)p('toggle enabled');ok(!S.automation.enabled,'disable');p('toggle enabled');ok(S.automation.enabled,'enable')
 ch('preferred','commercial');ok(S.automation.preferred==='commercial','preferred')
 if(sc==='late'){ch('saleRarity','epic');ok(S.automation.saleRarity==='epic','rarity')}
 p('tab beds');ok(document.querySelectorAll('.lf-bed').length===16,'beds')
 ok($("page").scrollWidth<=$("page").clientWidth,"overflow 2")
 p('bed 12');ch('mode','seed');ok(S.plots[12].policy.mode==='seed','mode');ch('priority',2);ok(S.plots[12].policy.priority===2,'priority')
 ch('target',5);ok(S.plots[12].policy.target===5,'target');ch('profile','');ok(!S.plots[12].policy.replant,'clear')
 ch('profile',0);ok(!!S.plots[12].policy.replant,'profile');p('group');p('all');ch('template','support');p('assign');const fn=modalAction;closePop();fn()
 ok(landIDs().map(j=>S.plots[j]).every(plot=>!plot.open||plot.policy.mode==="support"&&!plot.policy.harvest&&!plot.policy.replant),'group')
 ok(S.plots[12].policy.priority===2&&S.plots[12].policy.target===5,'retain')
}
console.log('HELPER OK',n)
console.log("overflow", $("page").scrollWidth, $("page").clientWidth, $("page").scrollHeight,$("page").clientHeight)

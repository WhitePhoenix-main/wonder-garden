// Stage 06.21. Isolated game-state tests; the nursery view uses original engine commands.
let checks21=0;
const ok21=(condition,label)=>{if(!condition)throw Error('NURSERY21 '+label);checks21++};
const tap21=(key)=>{const b=document.querySelector('[data-tg="'+key+'"]');ok21(b&&!b.disabled,'action '+key);b.click()};
reset('mid');go('nursery');
ok21(!!document.querySelector('.nursery21'),'nursery interface');
ok21(S.passive.beds.length===4,'nursery level III auto beds');
ok21(document.querySelectorAll('.n21-bed').length===4,'all bed actions present');
const counters21=[...document.querySelectorAll('.r2-counts [role=meter]')];
ok21(counters21.length===2&&Number(counters21[0].ariaValueNow)===WG.productionCount(S)&&
 Number(counters21[1].ariaValueNow)===WG.seedProductionCount(S),'fruit and seed totals');
tap21('session');
ok21(document.querySelectorAll('.r2-session b').length===6,'production, sales, lab capacity and offline hours');
tap21('session');
let before21=JSON.stringify(S);
tap21('slot:0');ok21(!!document.querySelector('.n21-editor'),'auto editor');
tap21('production:seed');ok21(!!document.querySelector('.n21-mode.chosen'),'mode highlighted');
tap21('assign');ok21(S.passive.beds[0].assignment.mode==='seed','seed assignment');
tap21('slot:0');tap21('pause');ok21(!S.passive.beds[0].assignment,'pause');
tap21('slot:0');const id21=S.passive.beds[0].plant.id;tap21('out:'+id21);ok21(S.nursery.some(x=>x.id===id21),'store live plant');
let snapshot21=JSON.stringify(S);
tap21('offline');tap21('hours:24');ok21(document.querySelectorAll('.m4-almanac [data-scroll=night-24] .m4-income>div').length===6,'offline preview');tap21('back');ok21(JSON.stringify(S)===snapshot21,'preview leaves GameState unchanged');
tap21('tab:storage');ok21(!!document.querySelector('[data-tg="move:'+id21+'"]'),'stored plant listed');tap21('move:'+id21);tap21('in:0');ok21(S.passive.beds[0].plant?.id===id21,'return to production bed');
tap21('tab:upgrade');ok21(document.querySelector('.tgDuo14')!==null,'upgrade visual comparison');
reset('first');go('nursery');ok21(document.querySelectorAll('.n21-bed').length===0,'locked production until first hybrid');ok21(document.querySelector('.tgReveal14')!==null,'locked presentation');
reset('late');go('nursery');ok21(S.passive.beds.length===6,'level IV production bed count');const bench21=()=>[...document.querySelectorAll('.n21-bed')].map(b=>b.dataset.tg)
ok21(bench21().join(',')==='slot:0,slot:1,slot:2,slot:3','level IV first bench');
tap21('bench:1');ok21(bench21().join(',')==='slot:4,slot:5','level IV second bench');
tap21('bench:0');
for(const mode21 of ['fruit','seed','wholesale'])ok21(WG.productionModesFor(S).includes(mode21),'available mode '+mode21);
console.info('PASS nursery 06.21 · '+checks21+' checks');

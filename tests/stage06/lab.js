reset('first'); go('genetics')
const it=(a,i=0)=>document.querySelectorAll('[data-lab="'+a+'"]:not(:disabled)')[i];
const act=(a,i=0)=>{if(!it(a,i))throw Error('MISSING '+a+i);it(a,i).click()};
const assert=(v,t)=>{if(!v)throw new Error('FAIL '+t)}
for(let i=0;i<2;i++){act('pick',i);act('choose')}
act('start');act('pay');assert(S.coins===170&&S.crosses.length===1,'cost');
advance(20);act('collect');assert(S.revealed.includes('solar_strawberry')&&S.seeds.solar_strawberry===1&&S.planted.length===4,'discovery');console.info('passed cross!')
reset('mid');go('genetics');act('research');
for(let i=0;i<2;i++){act('pick',i);act('choose')}
act('start');act('pay');advance(20);act('collect');console.info('passed research!',S.coins)
act('research');act('clone');act('pick');act('choose');act('start');act('pay');advance(60);act('collect');console.info('passed clone!',S.coins)
act('back');act('history');console.info('passed history!',document.body.innerText.slice(-460))

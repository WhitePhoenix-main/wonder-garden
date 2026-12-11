let total=0, abort=[], fails=[];
const ck=(a,label)=>{if(!a)throw Error(label);total++}
const choose=a=>{const e=modal.querySelector('[data-act="'+a+'"]:not(:disabled)')||main.querySelector('[data-act="'+a+'"]:not(:disabled)');ck(e,a);e.click()}
const bounds=()=>{let pg=modal.querySelector('.content');if(!pg)return;let extra=pg.scrollWidth-pg.clientWidth;let m=modal.querySelector('h2').innerText;
if(extra>2)fails.push(m+' overflow '+extra);for(let e of pg.querySelectorAll('button'))if(e.scrollWidth-e.clientWidth>3)fails.push(m+' '+e.innerText+' wide '+(e.scrollWidth-e.clientWidth));
if(pg.innerText.includes('NaN')||pg.innerText.includes('undefined'))fails.push('invalid values '+m)};
for(let sc of ['start','first','mid','late']){
 reset(sc);stopGuide();home();
 for(let i of landIDs()){plotBox(i);bounds();let btn=modal.querySelector('[data-act="improve/'+i+'"]');if(btn){btn.click();bounds()}closePop()}
}
reset('mid');home();let money=S.coins;choose('plot/0');choose('confirm');ck(S.plots[0].open&&S.coins===money-690,'open');choose('plot/0');choose('improve/0');choose('confirm');ck(S.plots[0].level===2&&S.coins===money-940,'upgrade');
let seeds=S.seeds.radish;choose('plot/0');choose('seed/0/0');ck(S.seeds.radish===seeds-1&&S.plots[0].plant.species==='radish','plant');choose('plot/0');ck(!!modal.querySelector('.p6Bar'),'growth');choose('close');advance(9);choose('plot/0');choose('bedcmd/0/harvest');ck(!!modal.querySelector('.p6Decision'),'last confirmation');choose('close');ck(S.plots[0].plant.lives===1,'cancel');choose('plot/0');choose('bedcmd/0/harvest');choose('confirm');ck(S.plots[0].plant.lives===0,'harvest');choose('plot/0');choose('bedcmd/0/cleanup');ck(!S.plots[0].plant,'cleanup');
reset('mid');home();let from=S.plots[12].plant;choose('plot/12');choose('protect/12');ck(WG.isProtectedPlant(S,from),'lock');choose('bedcmd/12/harvest');ck(!!modal.querySelector('.p6Decision'),'confirm');choose('close');choose('plot/12');choose('move/12');choose('plot/5');choose('confirm');ck(S.plots[5].plant===from,'move');choose('plot/5');choose('move/5');choose('plot/9');choose('confirm');ck(S.plots[9].plant===from&&S.plots[5].plant,'swap');choose('plot/9');choose('bedcmd/9/store');ck(S.nursery.includes(from)&&!S.plots[9].plant,'store');
reset('mid');home();S.coins=0;choose('plot/8');choose('improve/8');ck(modal.querySelector('[data-act="confirm"]').disabled,'no money');choose('close');choose('plot/0');ck(modal.querySelector('[data-act="confirm"]').disabled,'no money2');choose('close');S.reserves.radish=S.seeds.radish;choose('plot/5');ck(modal.querySelector('[data-act="seed/5/0"]').disabled,'reserved');choose('close');
reset('late');home();WG.execute(S,{type:'travel',island:'valley'});home();choose('plot/16');choose('seed/16/0');ck(!!S.plots[16].plant,'valley');reset('start');choose('plot/12');ck(S.seeds.radish===1,'guide planted');advance(6);choose('plot/12');ck(guide.step===2&&WG.basketCount(S)>0,'guide done');console.info('CARD6 OK '+innerWidth,total,JSON.stringify([...new Set(fails)]));

if(fails.length)throw Error(fails.join(' · '))

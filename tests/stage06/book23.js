// 06.23: original collection records, non-disclosure, profile navigation and catalogue UI.
let n23=0;const ck23=(v,t)=>{if(!v)throw Error('BOOK23 '+t);n23++};
const q23=s=>main.querySelector(s),all23=s=>[...main.querySelectorAll(s)];
const tap23=k=>{const el=document.querySelector('[data-act="'+k+'"]:not(:disabled)');ck23(!!el,'button '+k);el.click()};
const stable23=()=>JSON.stringify(S);
reset('mid');go('book');
ck23(all23('.bot').length===12,'catalogue twelve');ck23(all23('.bot.unknown').length===3,'unknown three');
ck23(all23('.bookTabs23 button').length===4,'four sections');ck23(q23('.totals').innerText.includes('8 / 12')&&q23('.totals').innerText.includes('20 / 60'),'original totals');
ck23(!q23('.bot[data-act="species/star_orchid"]').querySelector('img'),'unknown image hidden');
ck23(!q23('.bot[data-act="species/star_orchid"]').getAttribute('aria-label').includes(nameOf('star_orchid')),'unknown name hidden');
let before23=stable23();tap23('species/moonberry');tap23('rank/rare');let rr23=bySpecies('moonberry').find(c=>c.rarity==='rare');
ck23(q23('.rareTag23').innerText===rare('rare'),'rank selection');ck23(q23('.metrics').innerText.includes(roundT(WG.plantStats('moonberry',rr23.profiles[0]).growthSec)),'engine stats');
tap23('sub/genes');ck23(all23('.profiles23 .profile23').length===rr23.profiles.length,'all profiles');tap23('profile/1');ck23(q23('.profile23.selected23').dataset.act==='profile/1','selected profile');tap23('sub/plant');ck23(q23('.metrics').innerText.includes(roundT(WG.plantStats('moonberry',rr23.profiles[1]).growthSec)),'updated metrics');ck23(stable23()===before23,'read-only browsing');
if(stage.classList.contains('phone')||stage.classList.contains('short')){back();ck23(!book.show&&getComputedStyle(q23('.catalog')).display!=='none','mobile back')}
tap23('bookTab/matrix');ck23(all23('.stamp').length===60,'matrix 60');ck23(all23('.stamp.filled').length===S.collection.length,'filled matrix');tap23('record/moonberry/rare');ck23(book.s==='moonberry'&&book.rank==='rare','matrix deep link');tap23('bookTab/matrix');tap23('record/star_orchid/legendary');ck23(!modal.hidden&&!modal.innerText.includes(nameOf('star_orchid')),'missing record safe');tap23('close');
tap23('bookTab/traits');ck23(all23('.traitCard').length===12&&all23('.traitCard.flaw23').length===5,'12 traits');tap23('trait/quality');ck23(!modal.hidden&&modal.innerText.includes(T.quality),'trait entries');tap23('close');
tap23('bookTab/log');ck23(all23('.logEntry23').length===S.planted.length&&all23('.logEntry23')[0].dataset.act==='look/'+S.planted.at(-1),'log order');
tap23('bookTab/plants');tap23('filters');$('bf0').value='II';$('bf1').value='rare';$('bf2').value='studied';tap23('apply');ck23(all23('.bot').every(b=>tier(b.dataset.act.split('/')[1])==='II'&&bySpecies(b.dataset.act.split('/')[1]).some(x=>x.rarity==='rare'))&&all23('.bot').length>0,'combined filters');tap23('filters');tap23('bfreset');
let finder23=$('finder');finder23.value='орхидея';finder23.dispatchEvent(new Event('input',{bubbles:true}));ck23(q23('.empty23')&&all23('.bot').length===0,'unknown search');tap23('bfreset');ck23(all23('.bot').length===12,'reset filters');
tap23('species/honey_clover');ck23(q23('.speciesIntro23 .tag').innerText.includes('Семя получено')&&q23('.rareTag23').innerText==='Базовый профиль','seed vs studied');
reset('start');stopGuide();go('book');tap23('bookTab/matrix');ck23(all23('.stamp.filled').length===0,'new garden empty');tap23('bookTab/log');ck23(all23('.logEntry23').length===0,'empty history');
reset('late');go('book');tap23('bookTab/matrix');ck23(all23('.stamp.filled').length===60&&q23('.totals').innerText.includes('12 / 12'),'full collection');ck23(Save06.valid(S),'save valid');
console.info('PASS book23 · '+n23+' checks');

// 06.22: screen routing, filtered specimen picker, original quote/seed transactions.
let checks22=0;
const ok22=(v,t)=>{if(!v)throw Error('LAB22 '+t);checks22++};
const tap22=(a,i=0)=>{const b=document.querySelectorAll('[data-lab="'+a+'"]:not(:disabled)')[i];ok22(!!b,'button '+a);b.click();return b};
const el22=s=>document.querySelector(s);
const tabs22=()=>[...document.querySelectorAll('.lab-tabs [data-lab]')].map(b=>b.dataset.lab);
const choose22=(i)=>{tap22('pick',i);const choice=el22('[data-lab=choose]:not(:disabled)');ok22(!!choice,'available specimen');const id=+choice.dataset.lid;choice.click();return id};
const sel22=(filter,value)=>{
 const e=el22('[data-lab-filter="'+filter+'"]');ok22(!!e,'filter '+filter);e.click()
 const option=el22('[data-lab=option][data-lid="'+value+'"]');ok22(!!option,'option '+value);option.click()
}
reset('mid');go('genetics');ok22(tabs22().join(',')==='recipes,selection,research,queue','four canonical tabs');ok22(el22('.lab22').dataset.labMode==='recipes','recipe route');tap22('selection');ok22(el22('.lab22').dataset.labMode==='selection','selection route');
reset('first');go('genetics');tap22('pick');sel22('where','nursery');ok22(!el22('[data-lab=choose]'),'empty nursery filter');sel22('where','garden');sel22('rarity','legendary');ok22(!el22('[data-lab=choose]'),'legendary filter empty');sel22('rarity','all');ok22(!!el22('[data-lab=choose]:not(:disabled)'),'filter reset');tap22('choose');choose22(1);
ok22([...document.querySelectorAll('.lab-odds22 b')].map(x=>x.textContent).join(',')==='100%,0%,0%,0%,0%','guided odds');
let old22=JSON.stringify(S);tap22('start');tap22('back');ok22(JSON.stringify(S)===old22,'cancel no charge');tap22('start');tap22('pay');ok22(S.coins===170&&WG.freeGreenhouseSlots(S)===0,'real payment and slot');ok22(!!el22('.al-job [data-lab=collect]:disabled')&&!el22('[data-lab=collect]:not(:disabled)'),'running locked');advance(15);ok22(!!el22('.al-job [data-lab=collect]:enabled'),'ready state');tap22('collect');ok22(S.seeds.solar_strawberry===1&&!!el22('.m4-gift .packets19[data-species=solar_strawberry]'),'seed result');tap22('back');ok22(!el22('[data-lab=collect]')&&WG.freeGreenhouseSlots(S)===1,'collect once');
reset('mid');go('genetics');tap22('research');const ids22=[choose22(0),choose22(1)];const q22=WG.experimentQuote(S,ids22).quote;ok22(!!q22,'engine quote');const sum22=q22.weights.reduce((a,b)=>a+b,0);ok22([...document.querySelectorAll('.lab-odds22 b')].every((x,i)=>x.textContent===(100*q22.weights[i]/sum22).toLocaleString('ru-RU',{maximumFractionDigits:2})+'%'),'exact odds');ok22(!!el22('.lab-inherit22'),'inheritance notes');tap22('clone');const cloneId22=choose22(0),p22=S.nursery.find(x=>x.id===cloneId22);ok22(WG.canClone(p22)&&!!el22('.lab-clone22 .stock19'),'clone exact profile preview');const n22=WG.stockCount(S,p22.species,p22);tap22('start');tap22('pay');advance(120);tap22('collect');ok22(WG.stockCount(S,p22.species,p22)===n22+1,'exact clone seed');ok22(Save06.valid(S),'valid save');
reset('first');selectRecipe('star_orchid:main');go('genetics');ok22(!el22('.lab-wrap').innerText.includes('Звёздная орхидея')&&!el22('[data-lab=start]'),'unknown result and locked recipe');
console.info('PASS lab22 · '+checks22+' checks');

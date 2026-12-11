const it=(a,i=0)=>document.querySelectorAll('[data-lab="'+a+'"]:not(:disabled)')[i];
const act=(a,i=0)=>{if(!it(a,i))throw Error('MISSING '+a+i);it(a,i).click()};
const assert=(v,t)=>{if(!v)throw new Error('FAIL '+t)},ok=t=>console.info('PASS '+t);
const pair=(n=2)=>{for(let i=0;i<n;i++){act('pick',i);act('choose')}};
const pay=()=>{act('start');act('pay')};
const full=()=>document.querySelector('.lab-wrap').innerText;
reset('first');S.coins=32;render(true);pair();assert(!it('start')&&full().includes('Не хватает 18 монет'),'no coins');ok('no coins');
S.coins=220;render(true);act('start');act('back');assert(S.coins===220&&S.crosses.length===0,'cancel');ok('cancel');
pay();assert(!it('collect')&&WG.freeGreenhouseSlots(S)===0,'no slots');ok('busy');
advance(15);assert(WG.freeGreenhouseSlots(S)===0&&!WG.isBusy(S,S.crosses[0].parents[0]),'ready parent');ok('release');
act('collect');act('back');assert(!it('collect')&&S.seeds.solar_strawberry===1&&WG.freeGreenhouseSlots(S)===1,'claim once');ok('claim once');
reset('first');selectRecipe('star_orchid:main');render();assert(!full().includes('Кристальный цветок')&&!full().includes('Звёздная орхидея')&&!it('pick')&&!it('start'),'locked');ok('no leakage');
reset('mid');S.failures.golden_flower=5;selectRecipe('golden_flower:main');go('genetics');pair();
assert(!full().includes('Золотой цветок')&&full().includes('100%'),'guarantee');pay();advance(16);act('collect');assert(full().includes('Золотой цветок')&&S.revealed.includes('golden_flower'),'guaranteed');ok('hard pity');
reset('mid');S.rng=1500;selectRecipe('golden_flower:main');go('genetics');pair();pay();advance(16);act('collect');
console.info(full().slice(-220));
if(!S.crosses.at(-1).profile){assert(!S.seeds.golden_flower&&!it('sow')&&!full().includes('Золотой цветок'),'fail');ok('failed attempt')}
reset('late');selectRecipe('star_orchid:main');go('genetics');pair(3);pay();act('research');pair();pay();assert(WG.freeGreenhouseSlots(S)===0,'2 filled');advance(61);assert(WG.freeGreenhouseSlots(S)===0&&it('collect',1),'2 ready');act('collect',1);act('back');act('collect');assert(WG.freeGreenhouseSlots(S)===2,'2 collected');ok('2 late slots, 3 parents');
reset('mid');go('genetics');act('research');pair();console.info('dimensions',main.querySelector('.page').scrollWidth,main.querySelector('.page').clientWidth);

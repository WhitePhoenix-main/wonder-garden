;(()=>{
'use strict';
const w=WG, no=['','I','II','III','IV','V'],fmt=n=>n.toLocaleString('ru-RU'),coin=n=>'<span class="tgMoney">'+(route==='market'?ink17('coin'):icon('coin',18))+fmt(n)+'</span>',
modes={fruit:'Урожай',seed:'Семена',wholesale:'Опт'},
buyers={baker:'Пекарь',merchant:'Торговец',florist:'Флорист',alchemist:'Алхимик',botanist:'Ботаник',collector:'Коллекционер'},
tr={hardy:'Выносливость',early:'Скороспелость',fruitful:'Плодоношение',seedy:'Семенной',quality:'Качество',stable:'Стабильность',aura:'Сильная аура',fragile:'Хрупкость',slow:'Медленный рост',small:'Мелкие плоды',sparse:'Мало семян',unfruitful:'Низкая урожайность'},
desc=p=>[rare(p.rarity),...w.traits(p).map(t=>tr[t]),...(p.minus?['−'+tr[p.minus]]:[])].join(' · '),
time=n=>n>=3600?Math.floor(n/3600)+' ч '+Math.floor(n%3600/60)+' мин':n>=60?Math.floor(n/60)+' мин '+Math.floor(n%60)+' с':Math.ceil(n)+' с',
btn=(a,t,c='',d=false,more='')=>'<button type="button" data-tg="'+a+'" class="btn '+c+'" '+(d?'disabled':'')+' '+more+'>'+t+'</button>',
nav=(a,t)=>btn('go:'+a,t), tags=(arr,act,op='tab')=>'<div class="tabs">'+arr.map(([k,v])=>'<button type="button" data-tg="'+op+':'+k+'" class="'+(k===act?'active':'')+'" aria-pressed="'+(k===act)+'">'+v+'</button>').join('')+'</div>',
row=(a,b)=>'<div class="between tgLine"><span>'+a+'</span><b>'+b+'</b></div>',
note=t=>'<div class="muted tgNote">'+t+'</div>', block=(a,b,c='')=>'<section class="card tgCard '+c+'"><h3>'+a+'</h3>'+b+'</section>',
split=(left,right)=>'<div class="tgSplit"><div class="stack">'+left+'</div><div class="stack">'+right+'</div></div>',
bar=(a,b)=>'<div class="tgMeter" role="meter" aria-valuemin="0" aria-valuenow="'+Math.round(a)+'" aria-valuemax="'+b+'"><i style="width:'+Math.min(100,100*a/b)+'%"></i></div>',
sum=(xs,f=x=>x.count)=>xs.reduce((n,x)=>n+f(x),0),actClass=t=>t?'primary':'',
back=t=>btn('back',icon('back',18)+t,'tgBack'),
empty=(t,d,b,i='market')=>'<div class="tgEmpty card">'+facadeImage14(i==='nursery',i==='nursery'?S.greenhouseLevel:S.stallLevel)+'<h3>'+t+'</h3>'+note(d)+b+'</div>',
select=(a,l,arr,v)=>'<select aria-label="'+l+'" data-tg-select="'+a+'">'+arr.map(([k,t])=>'<option value="'+k+'" '+(v==k?'selected':'')+'>'+t+'</option>').join('')+'</select>';
let M,N,currentTrade,history,detail,kind,sort,species,buy,amount,cached,slot,pick,mode,transferId,hours,span,orderId,selectKey;
let showPrices8=false
function reset(){
 showPrices8=false
 M='harvest';N='beds';history=[];detail='';sort='price';species='strawberry';buy=false;amount=1;cached=null;slot=0;pick='';mode='fruit';transferId=0;hours=4;span=300;orderId=0;selectKey='';
}
reset();window.resetTrade=reset;
function record(){
 if(!S.sold||history.at(-1)?.n===S.market.tick)return;
 const x={n:S.market.tick};
 for(const s of w.speciesIds)for(const k of ['fruit','seed']) x[k+s]=w.marketQuote(S,s,k).pricePercent;
 history.push(x);if(history.length>16)history.shift()
}
if(import.meta.env.DEV) window.seedTrade=()=>{
 if(scenario==='mid'||scenario==='late'){
 const late=scenario==='late';
 Object.assign(S,{sold:true,stallLevel:late?4:3,helperLevel:late?4:2,autoSell:true,sellRemaining:w.autoSellOffer.intervalSec});
 S.harvestRemaining=w.helperLevels[S.helperLevel].intervalSec;S.automation.sellFruit=false;
 if(!S.nursery.length)S.nursery.push(w.newPlant(S.nextId++,'strawberry'));
 w.unlockProduction(S);
 const choices=['strawberry','radish','blueberry','sunflower','clover'];
 S.passive.beds.slice(0,late?4:2).forEach((bed,i)=>{
 const s=choices[i];if(S.planted.includes(s)){bed.assignment={species:s,profile:w.common,mode:!i?'fruit':(i===1&&S.greenhouseLevel>=3?'seed':i===2&&S.greenhouseLevel>=4?'wholesale':'fruit')};
 bed.plant=w.newPlant(S.nextId++,s,w.common,.36);bed.plant.progress=.2+i*.12}
 });
 // A saved example of work before this session. Keep catch-up separate from the live clock.
 w.advanceProduction(S,55);
 for(let i=0;i<9;i++){record();if(i===3||i===5)w.recordDelivery(S,'strawberry','fruit',22);if(i===7)w.recordDelivery(S,'blueberry','fruit',24);w.settleMarket(S)}
 record();w.refreshOrders(S)
 }
 w.beginObservation(S);
};
function tab(r,t,fromBag){currentTrade=r;orderId=0;
 showPrices8=false
 detail='';amount=1;buy=false;selectKey='';cached=null;
 if(r==='market'){
  M=t==='buy'?'seeds':t;buy=t==='buy';
  if(fromBag && route==='bag' && w.speciesInfo[fromBag]){
   species=fromBag;if(stage.classList.contains('phone')) detail='item'
  }
  if(buy&&route==='book'&&book?.s&&w.seedUnlocked(S,book.s)&&w.speciesInfo[book.s].seedPrice){
   species=book.s;if(stage.classList.contains('phone'))detail='item'
  }
 }
 else{N=t==='offline'?'beds':t;if(t==='offline')detail='offline'}
}
window.tradeTab=tab;
window.openSeeds9=s=>{tab('market','buy');species=s;if(stage.classList.contains('phone'))detail='item'}
window.tradeBack=()=>{
 if(route==='market'&&showPrices8&&!detail){showPrices8=false;render(true);return true}
 if(!detail||!['market','nursery'].includes(route))return false;
 detail='';
 amount=1;render();return true
};
function commandFor(x,count){
 return x.kind==='fruit'?{type:'sellHarvest',id:x.item.id,count}:{type:'sellSeeds',species:x.s,profile:w.canonical(x.item),count}
}
const profileId=p=>w.profileKey(p.species,p);
function quoteRows(){
 const rows=w.speciesIds.filter(s=>buy?w.seedUnlocked(S,s)&&w.speciesInfo[s].seedPrice:S.planted.includes(s)||S.revealed.includes(s)||w.allSeedPacks(S).some(p=>p.species===s)||S.basket.some(b=>b.species===s)).map(s=>({s,quote:w.marketQuote(S,s,kind),parts:[],stock:0,n:0,v:0}));
 const entries=Object.fromEntries(rows.map(r=>[r.s,r]));
 if(buy){
  for(const r of rows){r.stock=w.stockCount(S,r.s,w.common);r.n=w.seedPurchaseLimit(S,r.s);r.v=w.speciesInfo[r.s].seedPrice}
 }else if(kind==='fruit'){
  for(const b of S.basket)if(entries[b.species])entries[b.species].stock+=b.count;
  for(const {batch:b,count:n} of w.marketFruitSalePlan(S)){
   const r=entries[b.species];if(!r||w.harvestSaleIssue(S,b,n))continue;
   const v=w.harvestSaleValue(b,n,S);r.n+=n;r.v+=v;
   r.parts.push({item:b,s:b.species,n,v,kind,key:''+b.id,prof:b.profile||w.common});
  }
 }else{
  const reserved=w.orderReservations(S).seed,draft=structuredClone(S);
  for(const p of w.allSeedPacks(S)){
   const r=entries[p.species];if(!r)continue;r.stock+=p.count;
   // A single species may span multiple profiles. Hold the full order reserve
   // across all of them, as in the engine's seedsForSale calculation.
   const held=[...reserved].reduce((v,[k,n])=>v+(k.startsWith(p.species+'/')?n:0),0)
   const left=w.allSeedPacks(draft).reduce((v,b)=>v+(b.species===p.species?b.count:0),0)
   let n=Math.max(0,Math.min(w.marketSeedStock(draft,p.species,p,reserved),left-(draft.reserves[p.species]||0)-held));
   if(n&&w.seedSaleIssue(draft,p.species,p,n)==='lastProfile')n--;
   if(!n||w.seedSaleIssue(draft,p.species,p,n))continue;
   const v=w.seedPackSaleValue(p.species,p,n,S);r.n+=n;r.v+=v;
   r.parts.push({item:p,s:p.species,n,v,kind,key:profileId(p),prof:p});
   w.changeStock(draft,p.species,p,-n)
  }
 }
 if(!buy)rows.sort((a,b)=>Number(b.n>0)-Number(a.n>0)||(sort==='price'?b.quote.pricePercent-a.quote.pricePercent:b.v-a.v));
 return rows
}
// Market artwork is keyed by the existing buyer, species and quote identifiers.
const emblem20=(i,cls='')=>`<i class="wares20 ${cls}" aria-hidden="true" style="background-position:${(i%4)*100/3}% ${Math.floor(i/4)*100}%"></i>`
const portrait20=buyer=>{
 const i=['baker','merchant','florist','alchemist','botanist','collector'].indexOf(buyer)
 return i<0?emblem20(1):`<i class="buyer20" aria-hidden="true" style="background-position:${(i%3)*50}% ${Math.floor(i/3)*100}%"></i>`
}
const goods20=(s,k=kind)=>stockArt19(s,k==='seed')
const shade20=q=>q>100?'high20':q<100?'low20':''
const rate20=q=>`<span class="rate20 ${shade20(q.pricePercent)}">${q.pricePercent}%</span>`
function marketHeader20(){
 const icons=[ink17('basket'),glyph18('seed'),spriteM2('scroll',30),spriteM2('fruitstand',32)]
 const list=[['harvest','Урожай'],['seeds','Семена'],['orders','Заказы'],['upgrade','Лавка']]
 return `<div class="tabs20" role="group" aria-label="Разделы рынка">${list.map(([id,t],i)=>btn('tab:'+id,icons[i]+t,M===id?'primary':'',false,'aria-pressed="'+(M===id)+'"')).join('')}</div>`
}
function graph(r){
 const h=history.slice(-12),q=r.quote,vals=h.map(p=>p[kind+r.s]),n=vals.length
 const title=`<div class="chartCaption20"><strong>Цена от базовой</strong><span>${S.sold?'Через '+time(S.market.remaining)+' в саду':'До первой продажи'}</span></div>`
 if(n<2)return `<div class="trend20 waiting20">${title}${note(S.sold?'График появится после следующего обновления.':'После первой продажи цены начнут меняться.')}</div>`
 const x=i=>6+388*(i/(n-1)),y=v=>6+(120-v)*1.44
 const path=vals.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' ')
 const points=vals.map((v,i)=>{
  const last=i===n-1
  const dot=(color,d)=>`<path d="M${x(i)} ${y(v)}h.001" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke="${color}" stroke-width="${d}"/>`
  return `<g><title>${v}%</title>${dot(last?'#993e0c':'#447022',last?10.6:7.7)}${dot(last?'#ffb021':'#fffbea',last?7.2:4.5)}</g>`
 }).join('')
 return `<div class="trend20">${title}<div class="graph20">
 <div class="ticks20"><span>120%</span><span>100%</span><span>70%</span></div>
 <svg class="tgGraph" role="img" aria-label="Цена в процентах от базовой. ${vals.join(', ')}" viewBox="0 0 400 84" preserveAspectRatio="none">
 <defs><linearGradient id="priceWash" x2="0%" y2="100%"><stop stop-color="#96bd3c" stop-opacity=".53"/><stop offset="1" stop-color="#c8d858" stop-opacity=".06"/></linearGradient></defs>
 <path d="M2 6H399 M2 78H399" stroke="#bd773a" stroke-opacity=".34" fill="none" vector-effect="non-scaling-stroke"/>
 <path d="M2 34.8H399" stroke="#ad702b" stroke-dasharray="5 4" stroke-width="1.3" vector-effect="non-scaling-stroke"/>
 <path d="${path} L394 78H6Z" fill="url(#priceWash)"/><path d="${path}" stroke="#497827" fill="none" stroke-linejoin="round" vector-effect="non-scaling-stroke" stroke-width="3"/>${points}</svg></div></div>`
}
function kindRow(r,sel){
 const selected=r===sel&&(!stage.classList.contains('phone')||detail==='item')
 const caption=buy?'В запасе '+fmt(r.stock):r.stock?'Доступно '+fmt(r.n)+' из '+fmt(r.stock):'Нет в запасе'
 const value=buy?'Цена за штуку':'Выручка за весь доступный запас'
 const price=buy||r.n?value+' — '+fmt(r.v)+' мон.':''
 const info=[nameOf(r.s),caption,buy?'':r.quote.pricePercent+'%',price].filter(Boolean).join('. ')
 return `<button type="button" class="product20 ${selected?'chosen20':''} ${!r.n?'none20':''}" data-tg="item:${r.s}" aria-pressed="${selected}" aria-label="${info}" title="${info}">
 ${goods20(r.s)}<span class="mLabel${nameOf(r.s).length>11?' long-name':''}">${nameOf(r.s)}</span><span class="mAmount">${buy||r.stock===r.n&&r.n?'× '+fmt(r.stock):r.stock?fmt(r.n)+' / '+fmt(r.stock):'Нет'}</span>
 <span class="mPrice">${buy?'<small>за шт.</small>':rate20(r.quote)}${buy||r.n?coin(r.v):'<small>—</small>'}</span>${selected?stampM2('done'):''}</button>`
}

function unit(r){
 const q=r.quote
 const p=r.parts.find(y=>y.key===selectKey)||r.parts[0]
 if(p)selectKey=p.key
 const max=buy?r.n:p?.n||0
 amount=Math.max(0,Math.min(max,Math.trunc(amount||1)))
 const price=buy?r.v*amount:!p?0:kind==='fruit'?w.harvestSaleValue(p.item,amount,S):w.seedPackSaleValue(p.s,p.item,amount,S)
 const command=buy&&amount?{type:'buySeeds',species:r.s,count:amount}:p?{type:'bulk',commands:[commandFor(p,amount)]}:null
 cached={price,command,receipt:JSON.stringify({command,price})}
 const caption=buy?'Обычные семена':kind==='seed'?'Продажа семян':'Продажа урожая'
 const art=`<div class="stand20">${goods20(r.s)}</div>`
 const meta=buy?`<span>Цена за штуку ${coin(r.v)}</span>`:`<span>Спрос <b>${q.demand}%</b></span><span>Насыщение <b>${q.saturation}%</b></span>`
 const head=`<div class="display20">${art}<div class="describe20"><small>${caption}</small><h2 class="${nameOf(r.s).length>11?'longM2':''}">${nameOf(r.s)}</h2><div class="marketMeta20">${meta}</div></div>${buy?'':rate20(q)}</div>`

 const parts=r.parts.length>1?select('part','Партия для продажи',r.parts.map((y,i)=>[y.key,(i+1)+'. '+desc(y.prof)+' × '+y.n]),selectKey):p?`<div class="part20"><span>${desc(p.prof)}</span><b>Доступно ${fmt(max)} шт.</b></div>`:''
 const qty=`<div class="count20">${btn('minus','−','',amount<=1,'aria-label="Уменьшить количество"')}<input type="number" inputmode="numeric" required step="1" data-tg-select="quantity" aria-label="Количество" min="1" max="${max}" value="${amount}">${btn('plus','+','',amount>=max,'aria-label="Увеличить количество"')+btn('max','Все','',amount===max)}</div>`
 const submit=btn('trade',(buy?'Купить ':'Продать ')+fmt(amount)+' шт. · '+coin(price),buy?'primary deal20':'gold deal20')
 const block=buy?'Не хватает монет.':r.stock?'Продажа ограничена. Проверьте защиту, резерв и последний источник семян.':'В наличии нет товара.'
 const proceeds=!buy&&max?`<div class="purchase20 mReceipt">${row('Монет после продажи',coin(S.coins+price))}</div>`:''
 const buyer=`<div class="purchase20">${row('В запасе',fmt(r.stock)+' шт.')+row('Хватит на',fmt(max)+' шт.')+row('Останется монет',coin(S.coins-price))}</div>`
 const reserve=!buy&&kind==='seed'&&S.stallLevel>=3?`<div class="hold20"><label>Резерв вида<input aria-label="Резерв вида" required type="number" inputmode="numeric" min="0" step="1" value="${S.reserves[r.s]||0}" data-tg-reserve></label>${btn('save-reserve','Сохранить')}</div>`:''
 const floor=!buy&&r.stock>r.n&&max?note('В запасе останется не меньше '+fmt(r.stock-r.n)+' шт.'):''
 const action=max?`<div class="action20">${qty}${submit}</div>`:`<div class="blocked20">${note(block)}${nav(buy?'garden':'bag',buy?'В сад':'В инвентарь')}</div>`
 return `<section tabindex="0" aria-label="Сделка" class="ticket20 panel20 ${buy?'isBuy20':''}" data-scroll="unit-${M}-${buy}-${r.s}">${detail==='item'?'<div class="back20">'+back('К товарам')+'</div>':''}${head}${buy?buyer:graph(r)+parts+proceeds}${action}${floor}${reserve}</section>`
}
function review20(rows,total,qty){
 const command={type:'bulk',commands:rows.flatMap(r=>r.parts.map(p=>commandFor(p,p.n)))}
 const capped=command.commands.length>256
 cached={price:total,command,receipt:JSON.stringify({command,price:total})}
 const available=rows.filter(r=>r.n)
 const list=available.map(r=>line8(r.s,kind,r.v,'<span class="m8-count">× '+fmt(r.n)+'</span>'))
 const remain=sum(rows,r=>r.stock)-qty
 const after=S.coins+total
 const caution=capped?'За раз можно продать до 256 партий. Выберите товары по отдельности.':
  kind==='seed'?'Резерв, защищённые семена и последние источники семян останутся у вас.':'Защищённые плоды и резерв заказов останутся у вас.'
 const summary=fact8(kind==='fruit'?'fruit':'seed','К продаже',fmt(qty)+' шт.')+
  fact8('bag','Останется в запасе',fmt(remain)+' шт.')+
  fact8('coin','Монет после сделки','<span data-after="'+after+'">'+fmt(after)+'</span>')
 const actions=back('Отмена')+btn('trade','Продать за '+coin(total),'gold',!qty||capped)
 const name=kind==='seed'?'Семена':'Урожай'
 return `<div class="m8-view m8-check">
   ${lines8(name,list,'Свободных партий нет.',kind,available[0]?.s,kind,total)}
   <section class="m8-panel">
    <div class="m8-panel-body">
     <h2 class="m8-hero">${spriteM2('quill',27)}Проверка продажи</h2>
     <div class="m8-facts">${summary}</div>
     <p class="m8-policy${capped?' low20':''}">${spriteM2('shield',28)}${caution}</p>
    </div>
    <div class="m8-submit">${actions}</div>
   </section>
  </div>`
}
function line8(s,k,value,extra){
 return `<div class="m8-entry">${goods20(s,k)}<div><b>${nameOf(s)}</b>${extra}</div>${coin(value)}</div>`
}
function lines8(name,items,missing,key,s,artKind,revenue){
 const count=items.length
 const display=s&&count<=3?`<div class="m8-scale" aria-hidden="true">
    <strong>Выручка${coin(revenue)}</strong>${goods20(s,artKind)}
   </div>`:''
 return `<section class="m8-lines">
  <h2>${spriteM2(key==='sold'?'journal':key==='seed'?'seed':'basket',36)}${name}${count&&key!=='sold'?' · '+count:''}</h2>
  <div class="m8-scroll" tabindex="0" aria-label="${name}" data-scroll="lines-${key}">${display}${items.join('')||
   '<div class="m8-quiet"><img src="'+A6['m2-ledger']+'" alt=""><b>'+missing+'</b></div>'}</div>
 </section>`
}
function advice8(prices){
 const advice=prices?'Процент показывает цену относительно базовой. Товар появится после сбора урожая.':
  buy?'Купленные семена появятся в инвентаре. Посадите их на свободной грядке.':
  kind==='seed'?'Оставьте семена для посадки. Выберите вид, чтобы продать только часть запаса.':
  'Выберите плод, чтобы продать часть урожая. Кнопка внизу покажет все партии.'
 return `<aside class="m8-advice"><img src="${A6['m8-fox']}" alt=""><div><h3>Совет торговца</h3>${advice}</div></aside>`
}
function marketList(){
 cached=null
 kind=M==='harvest'?'fruit':'seed'
 if(kind==='fruit')buy=false
 const rows=quoteRows(),selected=rows.find(v=>v.s===species)||rows[0]
 const prices=kind==='fruit'&&!sum(rows,r=>r.stock)
 if(prices&&!showPrices8&&detail!=='all'){
  return '<div class="scroll20 m8-scroll" data-scroll="welcome8">'+today8()+'</div>'
 }
 if(selected)species=selected.s
 const total=sum(rows,r=>r.v),qty=sum(rows,r=>r.n)
 if(detail==='all'&&!buy)return review20(rows,total,qty)
 const mode=M==='seeds'?`<div class="modes20">${btn('mode:sell','Продать',!buy?'primary':'',false,`aria-pressed="${!buy}"`)}${btn('mode:buy','Купить',buy?'primary':'',false,`aria-pressed="${buy}"`)}</div>`:
 `<span class="capacity20">${ink17('basket')}<span>Корзина</span><b>${fmt(w.basketCount(S))} / ${fmt(w.basketCapacity(S))}</b></span>`
 const sortBy=buy?'<b class="each20">Цена за штуку</b>':select('sort','Сортировка товаров',[['price','По цене, %'],['value','По выручке']],sort)
 const controls=`<div class="sort20">${mode}${buy?"":`<small class="mSum">Цена партии</small>`}${sortBy}</div>`
 const review=prices?back('К корзине'):btn('all',emblem20(2)+'К продаже · '+coin(total),'gold',!qty,'aria-label="Проверить продажу доступного запаса за '+fmt(total)+' монет"')
 const actions=buy?'':`<div class="footer20">${review}${btn('stats',emblem20(4)+'<span>Статистика</span>','','','aria-label="Статистика продаж"')}</div>`
 if(!selected)return `<div class="scroll20">${controls}${empty('На прилавке пока пусто','Посадите первые семена и соберите урожай.',btn('buy','Купить семена','primary')+nav('garden','В сад'))}</div>`
 return `<div class="counter20 ${detail==='item'?'single20':''}"><div class="shelf20">${controls}<div class="catalog20${rows.length<3?' m8-few':''}" tabindex="0" aria-label="Прилавок" data-scroll="goods-${kind}-${buy}-${sort}">${rows.map(r=>kindRow(r,selected)).join('')}${rows.length<3?advice8(prices):''}</div>${actions}</div>${unit(selected)}</div>`
}
function stats(){
 const {elapsed,total:t,crops}=w.sessionStats(S,span)
 const receipts=t.fruitRevenue+t.seedRevenue+t.orders,net=receipts-t.seedCost
 const range=`<div class="pair20">${[60,300].map(n=>btn('span:'+n,n===60?'За минуту':'За 5 минут',n===span?'primary':'',false,'aria-pressed="'+(span===n)+'"')).join('')}</div>`
 const details=fact8('time','Время наблюдения',time(elapsed))+fact8('fruit','Продажа урожая',coin(t.fruitRevenue))+
  fact8('seed','Продажа семян',coin(t.seedRevenue))+fact8('mail','Заказы',coin(t.orders))+
  fact8('bag','Покупка семян',coin(-t.seedCost||0))
 const data=Array.from(crops).filter(([,m])=>m.fruitRevenue||m.seedRevenue).sort((a,b)=>(b[1].fruitRevenue+b[1].seedRevenue)-(a[1].fruitRevenue+a[1].seedRevenue))
 const sumByCrop=data.map(([s,m])=>{
  const v=m.fruitRevenue+m.seedRevenue
  return line8(s,m.fruitRevenue?'fruit':'seed',v,bar(v,Math.max(1,t.fruitRevenue+t.seedRevenue)))
 })
 return `<div class="m8-view m8-stats">
   ${lines8('Продажи по видам',sumByCrop,'За это время продаж не было.','sold',data[0]?.[0],data[0]?.[1].fruitRevenue?'fruit':'seed',t.fruitRevenue+t.seedRevenue)}
   <section class="m8-panel">
    ${range}
    <div class="m8-panel-body">
     <div class="m8-facts">${details}</div>
    </div>
    <div class="m8-net ${net<0?'low20':'high20'}">Итог торговли ${coin(net)}</div>
    ${back('К товарам')}
   </section>
  </div>`
}
function orders(){
 if(!S.sold||!S.revealed.length)return ordersWelcome8()
 const slots=w.evolution.orderSlots[S.stallLevel-1]
 const card=o=>{
  const q=w.orderQuote(S,o),leaves=w.specialOrderLeaves(S,o)
  const lines=o.requirements.map((r,i)=>{
   const label=[r.species?nameOf(r.species):'Тир '+no[r.tier],modes[r.kind].toLowerCase()].join(' · ')
   const extra=[r.rarity?rare(r.rarity)+(r.kind==='fruit'?' и выше':''):'',tr[r.trait],r.clean?'без изъяна':''].filter(Boolean).join(' · ')
   const count=q.lines[i].available
   return `<div class="need20">${r.species?goods20(r.species,r.kind):emblem20(7)}<span><b>${label}</b>${extra?'<small>'+extra+'</small>':''}${bar(count,r.count)}</span><strong class="${count>=r.count?'high20':'low20'}">${count} / ${r.count}</strong></div>`
  }).join('')
  const reward=coin(o.reward)+(leaves?' <span class="tgMoney">'+ink17('leaf')+'+'+leaves+'</span>':'')
  const head=`<div class="orderHead20"><div class="mBuyer">${portrait20(o.buyer)}</div><h3>${buyers[o.buyer]}</h3><div class="reward20"><small>Награда</small><div>${reward}</div></div></div>`
  const missing=o.requirements.reduce((n,r,i)=>n+Math.max(0,r.count-q.lines[i].available),0)
  const bonus=q.complete?`<span>На рынке ${coin(q.marketValue)}</span><b class="${q.bonus<0?'low20':'high20'}">Разница ${q.bonus>0?'+':''}${fmt(q.bonus)}</b>`:
   '<span class="m8-need">'+spriteM2('basket',27)+'Не хватает '+fmt(missing)+' шт.</span>'
  const actions=orderId===o.id?btn('refuse:'+o.id,'Подтвердить отказ','danger')+btn('cancel','Отмена'):btn('fulfill:'+o.id,'Передать товары','primary',!q.complete)+btn('decline:'+o.id,'Отказаться')
  return `<section class="card order20 panel20${q.complete?' m8-ready':''}">${head}<div class="requests20">${lines}</div><div class="bonus20">${bonus}</div><div class="pair20">${actions}</div></section>`
 }
 const reserved=S.stallLevel>=4?btn('reserve-orders',S.trading.reserveOrders?'Резерв включён':'Включить резерв',actClass(!S.trading.reserveOrders),false,'aria-pressed="'+S.trading.reserveOrders+'"'):btn('tab:upgrade','С уровня IV')
 const next=S.orders.length<slots?`<section class="m8-later"><img src="${A6['m8-letters']}" alt=""><div><h3>Следующее письмо</h3>${S.orderRefreshAt>S.playTime?'Через '+time(S.orderRefreshAt-S.playTime)+' игрового времени.':'Придёт при следующем ходе.'}</div></section>`:''
 return `<div class="orderCounter20"><b>Заказы · ${S.orders.length} / ${slots}</b><span>Выполнено · ${fmt(S.ordersCompleted)}</span></div><div class="orders20" data-scroll="letters8" tabindex="0" aria-label="Письма с заказами">${S.orders.map(card).join('')}${next}</div><div class="reserve20">${emblem20(7)}<span><b>Резерв для заказов</b><small>Сохраняет нужные товары при ручной и автоматической продаже.</small></span>${reserved}</div>`
}

const reasons={idle:'Свободно',protected:'Под защитой',full:'Склад заполнен',growing:'Растёт',reserve:'Семена в резерве',empty:'Нет семян',ready:'Готово к посадке'};
const offers=['Ручная торговля','Автопродажа','Резерв семян','Стратегии торговли','Составные заказы'];
// Render the same level-specific assets as the garden. Only the confirmed
// upgrade command can change the building level or deduct coins.
function facadeImage14(nursery,level){
 const name=nursery?'Питомник':'Рынок';
 const key=facade14(nursery?'greenhouse':'stall',level);
 return `<img data-facade14="${key}" data-level="${level}" src="${A6[artKey6(key)]}" alt="${level?name+' · '+no[level]:'Заброшенная оранжерея'}">`;
}
function facadePair14(nursery,lv,max){
 const frame=(level,caption)=>'<figure><figcaption>'+caption+'</figcaption>'+facadeImage14(nursery,level)+'</figure>';
 const label=max?'Высший уровень · '+no[lv]:lv?'Сейчас · '+no[lv]:'До открытия';
 return `<div class="tgDuo14${max?' tgFinal14':''}">${frame(lv,label)}${max?'':'<i aria-hidden="true">'+icon('chev',23)+'</i>'+frame(lv+1,lv?'После · '+no[lv+1]:'Открытие · I')}</div>`;
}
function today8(){
 const {plants,ready,seeds}=stock8()
 const growing=plants.length>0,wait=growing&&!ready
 const status=ready?'Урожай созрел':wait?'Урожай растёт':'Корзина пока пуста'
 const hint=ready?'Соберите спелые плоды в саду. Они сразу появятся на прилавке.':
  wait?'Соберите плоды, когда над грядкой появится отметка готовности.':
  seeds?'Посадите семя на свободной грядке. Я куплю урожай, когда он созреет.':
  'Купите семена и посадите их в саду. Урожай появится здесь после сбора.'
 const next=!growing&&!seeds?btn('buy',spriteM2('seed')+'Купить семена','primary'):btn('go:garden',spriteM2('garden')+(ready?'В сад за урожаем':'В сад'),'primary')
 return vignette8({className:'m8-market',art:'m8-fox',alt:'Лисёнок встречает садовода у пустой корзины',
   caption:spriteM2('basket')+'Корзина · 0 / '+fmt(w.basketCapacity(S)),title:status,copy:hint,
   rows:fact8('seed','Семена в запасе',fmt(seeds))+fact8('garden','Растения в саду',fmt(plants.length))+fact8('fruit','Готовы к сбору',fmt(ready),!!ready),
   actions:next+'<div class="m8-duet">'+(growing||seeds?btn('buy',spriteM2('seed')+'Семена'):nav('garden','В сад'))+btn('stats',spriteM2('journal')+'Статистика')+'</div>'+
    (S.planted.length?btn('prices','Цены','m8-link'):'')
 })
}
function ordersWelcome8(){
 const basket=w.basketCount(S)
 const sale=!!S.sold,hybrid=!!S.revealed.length
 const next=!sale?(basket?btn('tab:harvest',spriteM2('basket')+'К урожаю','primary'):btn('go:garden',spriteM2('garden')+'В сад','primary')):toLab8()
 return vignette8({className:'m8-mail',art:'m8-letters',alt:'Совёнок принёс письмо с печатью в виде листа',
  title:'Первые заказы',caption:spriteM2('mail')+'Письма из деревни',
  copy:'Выполните оба условия, и жители начнут присылать заказы на плоды и семена.',
  rows:fact8('stall','Продать товар',sale?'Готово':'',sale)+fact8('genetics','Открыть гибрид',hybrid?'Готово':'',hybrid),
  actions:next
 })
}
function toLab8(){
 const live=S.crosses.some(job=>!job.collected)
 return btn(live?'experiments':'recipe',spriteM2(live?'time':'genetics')+(live?'К опытам':'К первому рецепту'),'primary')
}
function lockedNursery14(){
 const p=w.nurseryProduction.levels[1]
 const content={
  beds:['m8-conservatory','Закрытая оранжерея в сумеречном саду','Оживите питомник','Первый гибрид восстановит питомник. На уровне II откроются автогрядки.',
    fact8('nursery','После открытия','Хранилище')+fact8('garden','Автогрядки · II',p.beds)+fact8('time','Вне игры · II',p.hours+' ч')],
  storage:['m4-gallery','Внутри оранжереи','Живые растения','После первого гибрида переносите сюда растения из сада. Они освободят грядки и смогут участвовать в опытах.',
    fact8('move','Перенос из сада','Уровень I')+fact8('genetics','Селекция внутри вида','Уровень II')+fact8('sapling','Клонирование','Уровень III')],
  upgrade:['m8-conservatory','До восстановления питомника','Восстановление','Первый гибрид откроет питомник бесплатно. За монеты можно будет улучшить его.',
    fact8('genetics','Открытие · I','Первый гибрид')+fact8('up','Улучшение · II',coin(w.evolution.greenhouseCosts[1]))+fact8('fruit','Склад плодов · II',p.capacity)]
 }
 const [art,alt,title,copy,rows]=content[N]||content.beds
 return vignette8({className:'tgReveal14 m8-ruin',art,alt,title,copy,rows,caption:spriteM2('lock')+'Питомник закрыт',actions:toLab8()})
}
function upgrade(nursery){
 const lv=nursery?S.greenhouseLevel:S.stallLevel, max=lv===no.length-1;
 const costs=nursery?w.evolution.greenhouseCosts:w.evolution.stallCosts, price=costs[lv];
 const needsHelper=!nursery&&lv===1&&S.helperLevel<w.autoSellOffer.minHelperLevel;
 const why=max?'':!nursery&&!S.sold?'Сначала продайте товар.':needsHelper?'Для автопродажи нужен помощник Листик.':'';
 const shortfall=!max&&S.coins<price;
 const levels=w.nurseryProduction.levels, orders=w.evolution.orderSlots;
 const list=costs.map((c,i)=>{
  const p=levels[i],unlocked=i+1<=lv;
  const symbol=(nursery?['nursery','garden','seed','basket','genetics']:['stall','time','seed','shield','mail'])[i]
  const line=nursery?(i?p.beds+' гр. · '+p.hours+' ч · '+p.capacity+' плодов':'Хранилище растений'):offers[i]+' · '+orders[i]+' зак.';
  return '<div class="tgTier '+(lv===i+1?'on':'')+'"'+(lv===i+1?' aria-current="step"':'')+'><b>'+no[i+1]+'</b><span>'+spriteM2(symbol,28)+line+'</span>'+(unlocked?icon('check',20):coin(c))+'</div>'
 }).join('');
 const what=nursery?['','Откроются автогрядки и скрещивание внутри вида.','Откроются производство семян и клонирование.','Станут доступны оптовые продажи и второй слот опытов.','Третий слот опытов и усиленное наследование.','Доступны все режимы производства.'][lv]:['','Автопродажа каждые '+w.autoSellOffer.intervalSec+' с.','Можно хранить резерв и принимать заказы на семена.','Появятся резерв под заказы и порог цены.','Станут доступны составные заказы.','Все улучшения лавки открыты.'][lv];
 const delta=(label,key,unit='')=>{
  const value=i=>(nursery?levels[i][key]:orders[i])+unit;
  const now=value(lv-1),after=max?now:value(lv);
  return `<div><span>${label}</span><b>${now}${now===after?'':'<i> → </i><strong>'+after+'</strong>'}</b></div>`;
 };
 const metrics=nursery?delta('Автогрядки','beds')+delta('Вне игры','hours',' ч')+delta('Склад плодов','capacity'):delta('Заказы');
 const wallet=max?'':`<div class="tgBalance14"><span>В наличии ${coin(S.coins)}</span>${shortfall?'<span class="tgBad">Не хватает '+coin(price-S.coins)+'</span>':'<span>Останется '+coin(S.coins-price)+'</span>'}</div>`;
 const action=max?'':btn('upgrade:'+lv,'Улучшить за '+coin(price),'primary tgWide',!!why||shortfall)
  +(needsHelper&&S.sold?nav('helper','К Листику'):'');
 const proposal=block(max?'Высший уровень достигнут':'Улучшение до уровня '+no[lv+1],
  '<div class="tgDiff14">'+metrics+'</div><div class="tgGain14">'+what+'</div>'+wallet+
  (why?'<b class="tgBad">'+why+'</b>':'')+action,'tgProposal14');
 const support=nursery?block(spriteM2('genetics',32)+'Лаборатория',
  row('Свободные места',w.freeGreenhouseSlots(S)+' / '+w.labCapacity(S))+btn('experiments','Перейти к опытам','primary')):policies()
 const side=`<div class="m8-support"><img alt="" src="${A6[nursery?'m4-twin':'m8-fox']}">${support}</div>`
 return '<div class="tgReveal14">'+facadePair14(nursery,lv,max)+proposal+'</div>'+
  split(block(nursery?spriteM2('nursery',33)+'Уровни питомника':emblem20(3)+'Уровни лавки',list,'tgPath14'),side);
}

function policies(){
 const policy=S.trading;
 return block(emblem20(5)+'Автопродажа',(S.stallLevel<2?note('Со второго уровня Листик сможет продавать урожай каждые '+w.autoSellOffer.intervalSec+' с.'):row('Урожай',btn('auto',S.automation.sellFruit?'Отключить':'Включить',actClass(!S.automation.sellFruit))))+(S.stallLevel<4?note('На уровне IV можно выбирать стратегию.'):
 select('strategy','Стратегия автопродажи',[['quick','Сразу · от 70%'],['balanced','Баланс · от 95%'],['profit','Выгода · от 105%'],['custom','Свой порог']],policy.strategy)+
 (policy.strategy==='custom'?'<div class="tgReserve"><label>Порог, % <input type="number" data-tg-select="threshold" value="'+policy.minimum+'" min="70" max="120"></label>'+btn('overflow','При заполнении · '+(policy.overflow?'Вкл':'Выкл'))+'</div>':'')+
 note(w.allowsOverflow(policy)?'При заполнении корзины от 90% порог цены снимается.':'Выбранный порог действует при любой загрузке корзины.')))
}
// Stage 06.21: the nursery shares the current GameState with the garden.
// This markup never simulates production or awards resources; those changes
// are performed by the unchanged WG production commands.
const N21=(kind,size=22)=>icon(kind,size);
const n21Bar=(v,max)=>`<span class="n21-meter" role="meter" aria-valuemin="0" aria-valuemax="${Math.max(1,max)}" aria-valuenow="${Math.min(Math.max(0,v),Math.max(1,max))}"><i style="width:${Math.min(100,100*v/Math.max(1,max))}%"></i></span>`;
const n21Stat=(title,val,iconName,hint='')=>`<div class="n21-stat">${N21(iconName,24)}<span><small>${title}</small><b>${val}</b>${hint?`<em>${hint}</em>`:''}</span></div>`;
function nurseryHeader21(){
 const list=[['beds','Автогрядки','garden'],['storage','Живые растения','bag'],['upgrade','Улучшения','dev']];
 return `<div class="n21-tabs" role="group" aria-label="Разделы питомника">${list.map(([id,label,mark])=>btn('tab:'+id,ink17(mark==='dev'?'hammer':mark)+label,N===id?'primary':'',false,'aria-pressed="'+(N===id)+'"')).join('')}</div>`;
}
let benchR2=0;
function nurseryHome(){
 const l=w.productionLevel(S),beds=S.passive.beds,fr=w.productionCount(S),sd=w.seedProductionCount(S),sCap=w.seedProductionCapacity(S),p=w.productionCollectionPlan(S),stats=w.productionSession(S);
 if(!l.beds)return `<div class="n21-empty"><div class="n21-upgrade-art">${facadeImage14(true,S.greenhouseLevel)}</div><section class="card n21-panel"><h2>Первые автогрядки</h2><p>Хранилище живых растений уже доступно. На II уровне питомника появятся две автоматические грядки и производство урожая до двух часов вне игры.</p><div class="n21-actions">${btn('tab:upgrade','Улучшить питомник','primary')}${btn('tab:storage','Хранилище растений')}</div></section></div>`;
 const statusNames={...reasons,idle:'Пауза',ready:'К посадке'};
 if(beds.length<=4)benchR2=0;
 const banks=beds.length>4?'<div class="banks">'+[0,1].map(n=>btn('bench:'+n,'Грядки '+(n*4+1)+'–'+Math.min(n*4+4,beds.length),n===benchR2?'primary':'',false,'aria-pressed="'+(benchR2===n)+'"')).join('')+'</div>':'';
 const bedsMarkup=beds.map(({assignment:a,plant:t},i)=>{
  if(Math.floor(i/4)!==benchR2)return '';
  const s=t?.species||a?.species,status=w.productionStatus(S,i),hasPlant=!!t,full=status.reason==='full';
  const modeName=a?modes[a.mode]:'Без задания';
  const timer=hasPlant&&status.reason==='growing'?time(w.productionSecondsLeft(S,t)):statusNames[status.reason]||'Ожидает';
  // Assignment may be waiting for a free seed. Only a live plant has a growth stage.
  const phase=t?growth6(t):null;
  const crop=t?`<img class="n21-crop phase-${phase}" src="${A6[phase]}" alt="">`:
    s?`<span class="n21-pending">${stockArt19(s,true)}</span>`:`<span class="n21-slot-plus">${N21('plus',32)}</span>`;
  const plantText=s?nameOf(s):'Свободная грядка';
  return `<button type="button" class="n21-bed ${t&&!a?"paused":""} ${a?'n21-assigned':''} n21-${status.reason}" data-tg="slot:${i}" aria-label="Автогрядка ${i+1}. ${plantText}. ${modeName}. ${timer}"><span class="n21-bed-top"><b>№ ${String(i+1).padStart(2,'0')}</b><em>${modeName}</em></span><span class="n21-bed-scene"><img class="n21-soil" src="${A6['b-bed_'+Math.min(5,S.greenhouseLevel)]}" alt="">${crop}</span><span class="n21-bed-title">${beds.length>4?(i+1)+" · ":""}${beds.length>4&&!s?"Свободно":plantText}</span><span class="n21-bed-foot"><small>${timer}</small><span class="n21-status ${full?'n21-warn':''}">${N21(a?'check':'plus',17)}</span></span>${n21Bar(t?.progress||0,1)}</button>`;
 }).join('');
 const space=Math.max(0,w.basketCapacity(S)-w.basketCount(S)),uncollected=fr-p.fruit,items=p.fruit+sd;
 const free=w.freeGreenhouseSlots(S);
 return `<div class="n21-dashboard">
<section class="n21-main"><div class="n21-garden">${banks}<div class="n21-beds">${bedsMarkup}</div></div>
 <div class="shelf">
 <div class="r2-store"><img class="trug" alt="" src="${A6.trugR2}"><div><h2>Склад питомника</h2><small>В корзине свободно ${space} мест</small></div></div>
 <div class="r2-counts">
 <div>${glyph18('fruit')}<div><div class="between"><b>Урожай</b><strong>${fr} / ${l.capacity}</strong></div>${n21Bar(fr,l.capacity)}</div></div>
 ${S.greenhouseLevel>=3?`<div>${glyph18('seed')}<div><div class="between"><b>Семена</b><strong>${sd} / ${sCap}</strong></div>${n21Bar(sd,sCap)}</div></div>`:''}</div>
 <div class="r2-get">${btn('collect',ink17('bag')+' Забрать · '+items,'primary tgWide',!items,'aria-label="Забрать '+items+' единиц продукции"')}
 ${uncollected?btn('go:bag','Освободить корзину'):''}</div>
 <div class="r2-diary">${btn('offline',ink17('journal')+' Отчёт вне игры','tgWide')}<button class="r2-more wg-button" type="button" aria-expanded="${sessionR2}" data-tg="session">${sessionR2?'Скрыть статистику':'За игровую сессию'} ${icon('chev',16)}</button></div>
 ${uncollected?'<p class="r2-rest">На складе останется '+uncollected+' плодов. Партии перемещаются целиком.</p>':''}
 ${sessionR2?`<div class="r2-session"><span>Плоды <b>${stats.fruit}</b></span><span>Семена <b>${stats.seeds}</b></span><span>Посеяно <b>${stats.spent}</b></span><span>Монеты <b>${fmt(stats.coins)}</b></span><span>Свободно в лаборатории <b>${free} / ${w.labCapacity(S)}</b></span><span>Автономно <b>${l.hours} ч</b></span></div>`:''}
 </div></section></div>`;
}
let sessionR2=false;
function autoEditor(){
 const bed=S.passive.beds[slot];if(!bed)return nurseryHome();
 const t=bed.plant,a=bed.assignment;
 const pool=w.allSeedPacks(S).filter(p=>S.planted.includes(p.species)),active=t||a&&{...a.profile,species:a.species};
 if(active&&!pool.some(p=>profileId(p)===profileId(active)))pool.unshift({...active,count:0});
 if(!pool.length)return `<div class="n21-editor">${block('Автогрядка № '+(slot+1),note('Нужны семена уже изученного вида.')+back('К грядкам')+nav('market','Купить семена'))}</div>`;
 const p=t||pool.find(p=>profileId(p)===pick)||active||pool[0];pick=profileId(p);
 const status=w.productionStatus(S,slot),available=w.availableStock(S,p.species,p),stock=w.stockCount(S,p.species,p);
 const opts=w.productionModesFor(S),speed=1+w.developmentEffect(S,'nursery')/100;
 if(!opts.includes(mode))mode='fruit';
 const stats=w.plantStats(p.species,p);
 const choose=t?note('Чтобы сменить вид, переместите живое растение в хранилище.'):select('pick','Вид и профиль',pool.map(d=>[profileId(d),nameOf(d.species)+' · '+desc(d)+' × '+d.count]),pick);
 const isProtected=t&&w.isProtectedPlant(S,t),modesHtml=opts.map(o=>`<button type="button" data-tg="production:${o}" class="n21-mode ${mode===o?'chosen':''}" aria-pressed="${mode===o}">${o==='fruit'?'<img alt="" src="'+A6.trugR2+'">':o==='seed'?glyph18('seed'):ink17('coin')}<b>${modes[o]}</b><small>${({fruit:'На склад',seed:'Создать семена',wholesale:'Сразу монеты'})[o]}</small></button>`).join('');
 return `<div class="n21-editor"><div class="n21-editor-grid"><section class="card n21-panel n21-picker"><header>${glyph18("trowel")}<h2>Автогрядка № ${slot+1}</h2></header><div class="pot"><span class="pot-view"><img src="${FLORA[alias[p.species]||p.species]}" alt=""></span><b>${nameOf(p.species)}</b></div><div class="lineR2">${desc(p)}${t?n21Bar(t.progress,1):""}</div>${choose}<div class="n21-facts">${row(glyph18('seed')+' Свободно семян',available+' из '+stock)}${row(glyph18('time')+' Первый рост',time(w.nurseryProduction.cycleMultiplier*stats.growthSec/speed))}${t?row('Осталось сборов',String(t.lives))+row('Состояние',a?reasons[status.reason]:'Пауза'):row('Состояние',reasons[status.reason])}</div>${back('К грядкам')}</section><section class="card n21-panel n21-config"><header>${glyph18("nursery")}<h2>Режим работы</h2></header><div class="n21-modes" style="--options:${opts.length}">${modesHtml}</div><p class="n21-hint">${({fruit:'Урожай поступает на склад питомника.',seed:'Семена поступают на склад питомника.',wholesale:'Оптовая продажа приносит монеты сразу по текущим правилам.'})[mode]}</p><p class="n21-hint">На каждую посадку уходит одно свободное семя. Резерв и защита сохраняются.</p>${isProtected?'<p class="n21-warning">Защищённое растение не участвует в автоматическом производстве.</p>':!t&&!available?'<p class="n21-warning">Автогрядка будет ожидать свободных семян выбранного профиля.</p>':''}${btn('assign',a?'Сохранить режим':'Назначить растение','primary tgWide')}<div class="n21-actions">${a?btn('pause','Остановить производство'):''}${t?btn('out:'+t.id,'В хранилище'):''}${!t&&S.nursery.length?btn('tab:storage','Выбрать из хранилища'):''}</div></section></div></div>`;
}
function benchPlant(t){
 return `<div class="m4-sprout">${pic(t.species,210)}</div>`
}
function storeView(){
 const info=t=>`<h2>${nameOf(t.species)} <small>№ ${t.id}</small></h2>
  <div class="m4-traits">${desc(t)}</div>
  <div class="m4-state"><span>Сборов · ${t.lives}</span><span>${w.isBusy(S,t.id)?'Идёт опыт':'Рост · '+Math.floor(100*t.progress)+'%'}</span></div>
  ${bar(t.progress*100,100)}`
 if(detail==='return'||detail==='move'){
  const t=S.nursery.find(x=>x.id===transferId)
  if(t){
   const move=detail==='move',targets=move?S.passive.beds.flatMap((b,i)=>!b.plant&&(!b.assignment||(b.assignment.species===t.species&&w.sameProfile(b.assignment.profile,t)))?[i]:[]):w.plotIndices(S.activeIsland).filter(i=>S.plots[i]?.open&&!S.plots[i].plant)
   const target=i=>`<button class="m4-field" type="button" data-tg="${move?'in':'return'}:${i}"><img src="${A6['b-bed_'+Math.min(5,S.greenhouseLevel)]}" alt=""><span class="wg-button primary">${move?'Автогрядка':'Грядка'} ${i+1}</span></button>`
   return `<div class="m4-store m4-carry">
    <article class="m4-exhibit"><div class="m4-window m4-img">${benchPlant(t)}</div><div class="m4-caption m4-panel">${info(t)}</div></article>
    <div class="m4-destination m4-panel">
     <h2>${move?'Выберите автогрядку':'Выберите грядку'}</h2>
     <p>Прогресс роста и запас сборов сохранятся.</p>
     <div class="m4-targets" data-scroll="transfer-${t.id}">${targets.length?targets.map(target).join(''):'<p>Нет подходящих свободных грядок.</p>'}</div>
     ${back('К растениям')}
    </div>
   </div>`
  }
 }
 if(!S.nursery.length)return `<div class="m4-store m4-free">
  <div class="m4-window m4-img"></div><div class="m4-panel"><h2>Хранилище пока пусто</h2>
  <p>Здесь можно оставить живое растение. Прогресс роста и запас сборов сохранятся.</p>${nav('garden','В сад')}</div></div>`
 const plant=t=>{
  const busy=w.isBusy(S,t.id)
  return `<article class="m4-living" data-plant="${t.id}">
   ${benchPlant(t)}
   <div class="m4-caption m4-panel">
    ${info(t)}
    <div class="m4-two">${btn('take:'+t.id,'В сад','primary',busy)}${S.passive.beds.length?btn('move:'+t.id,'На автогрядку','',busy):''}</div>
   </div>
  </article>`
 }
 return `<div class="m4-store m4-stock" data-scroll="living-plants">${Array.from({length:Math.ceil(S.nursery.length/3)},(_,i)=>`<section class="m4-shelf">${S.nursery.slice(i*3,i*3+3).map(plant).join('')}</section>`).join('')}</div>`
}

function offline(){
 const d=structuredClone(S);d.passive.checkpoint=1
 const r=w.catchUp(d,1+hours*3600000),a=w.productionLevel(S),worked=r?.workedSeconds||0
 const item=(k,t,v)=>`<div>${spriteM2(k,28)}<span>${t}</span><b>${v}</b></div>`
 const status=a.beds?d.passive.beds.map((b,i)=>'№ '+(i+1)+' · '+reasons[w.productionStatus(d,i).reason].toLowerCase()).join(' / '):'Автогрядки откроются с уровня II.'
 return `<section class="m4-almanac">
  <div class="m4-watch"><div class="m4-night m4-img"></div>
   <div class="m4-clock m4-panel">
    <h2>Отчёт вне игры</h2>
    ${tags([1,4,8,24].map(h=>[h,h+' ч']),hours,'hours')}
    <p>Предварительный расчёт. Сохранение, баланс и склад не меняются.</p>
   </div>
  </div>
  <div class="m4-totals m4-panel">
   <div class="m4-scroll" data-scroll="night-${hours}">
    <h2>Прогноз на ${hours} ч</h2>
    <div class="m4-span">${spriteM2('time',28)} Учтено ${time(worked)} · лимит ${a.hours} ч</div>
    <div class="m4-income">
     ${item('fruit','Урожай',r?.fruit||0)}${item('seed','Семена',r?.seeds||0)}
     ${item('trowel','Посадок',r?.spent||0)}${item('coin','Монеты от опта',fmt(r?.coins||0))}
     ${item('garden','Созреет в саду',r?.ready||0)}${item('genetics','Готовых опытов',r?.experiments||0)}
    </div>
    <p>${status}</p>
   </div>
   ${back('Вернуться в питомник')}
  </div>
 </section>`
}

window.tradeView=r=>{
 record();cached=null;
 const market=r==='market',k=market?M:N;
 if(detail&&!(market?['item','stats','all']:['edit','offline','return','move']).includes(detail))detail='';
 const list=[['beds','Автогрядки'],['storage','Хранилище'],['upgrade','Улучшение']];
 const html=market?k==='orders'?orders():k==='upgrade'?upgrade(false):detail==='stats'?stats():marketList():
  detail==='offline'?offline():!S.revealed.length?lockedNursery14():
  k==='storage'?storeView():k==='upgrade'?upgrade(true):detail==='edit'?autoEditor():nurseryHome();
 if(market){
   const inside=k==='upgrade'||k==='orders'?'<div class="scroll20 '+k+'20" data-scroll="'+k+'">'+html+'</div>':html
   return '<div class="tg market20">'+marketHeader20()+inside+'</div>'
 }
 return '<div class="tg market20 nursery21">'+nurseryHeader21()+'<div class="n21-scroll '+(S.revealed.length?'':'m8-scroll')+'" data-scroll="nursery21">'+html+'</div></div>';
};
function redraw(top=false){render();if(top){const sc=document.querySelector('.tg')?.closest('.page');if(sc)sc.scrollTop=0}}
function policy(obj){run({type:'setTrading',settings:{...S.trading,...obj}},'Настройки торговли сохранены')}
function reroute(f,txt){detail='';return run(f,txt)}
document.addEventListener('input',e=>{
 const el=e.target
 if(el.hasAttribute('data-tg-reserve')){
  const valid=el.validity.valid&&Number.isSafeInteger(el.valueAsNumber)
  main.querySelector('[data-tg="save-reserve"]').disabled=!valid
  el.setAttribute('aria-invalid',String(!valid))
  return
 }
 if(el.dataset.tgSelect!=='quantity')return
 const valid=el.validity.valid&&Number.isSafeInteger(el.valueAsNumber)
 el.setAttribute('aria-invalid',String(!valid))
 const button=main.querySelector('[data-tg="trade"]')
 if(!valid){
  button.textContent=text9('Введите от 1 до ')+fmt(+el.max)
  button.disabled=true
  const total=main.querySelector('.purchase20 .tgLine:last-child b')
  if(total)total.textContent='—'
  return
 }
 amount=el.valueAsNumber
 const frag=document.createElement('template');frag.innerHTML=ui9(marketList())
 for(const key of ['trade','plus','minus','max']){
   const sel='[data-tg="'+key+'"]',current=main.querySelector(sel),updated=frag.content.querySelector(sel)
   if(current&&updated){current.innerHTML=updated.innerHTML;current.disabled=updated.disabled}
 }
 const receipt=main.querySelector('.purchase20'),next=frag.content.querySelector('.purchase20')
 if(receipt&&next)receipt.innerHTML=next.innerHTML
});
document.addEventListener('change',e=>{
 const a=e.target.dataset.tgSelect,v=e.target.value;
 if(!a)return;
 if(a==='strategy')return policy({strategy:v});
 if(a==='threshold'){const n=e.target.valueAsNumber;if(!Number.isSafeInteger(n)||n<70||n>120){e.target.value=S.trading.minimum;return toast('Укажите порог от 70 до 120%')}return policy({minimum:n})}
 if(a==='sort')sort=v;
 if(a==='part'){selectKey=v;amount=1}
 if(a==='pick')pick=v;
 if(a==='quantity')return
 redraw()
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-tg]');
 if(!b||b.disabled||!b.isConnected)return;
 const [a,v]=b.dataset.tg.split(':'),k=+v;
 switch(a){
 case 'go':detail='';
  if(route==='market'&&v==='bag')Object.assign(bag,{tab:M==='harvest'?'harvest':'seeds',id:'',q:'',fav:false,r:'',trait:'',tier:'',minimum:0,sort:'',multi:false,checked:[],open:false})
  return go(v);
 case 'back':return tradeBack();
 case 'tab':tab(route,v);break;
 case 'mode':buy=v==='buy';detail='';amount=1;break;
 case 'buy':tab('market','buy');break;
 case 'prices':showPrices8=true;detail='';break
 case 'recipe':window.selectRecipe(w.crossing.guidedRecipe);return go('genetics')
 case 'experiments':window.openQueue14();return go('genetics')
 case 'item':species=v;amount=1;detail=stage.classList.contains('phone')?'item':'';selectKey='';break;
 case 'minus':amount--;return redraw();
 case 'plus':amount++;return redraw();
 case 'max':amount=Number.MAX_SAFE_INTEGER;return redraw();
 case 'all':detail='all';break;
 case 'stats':detail='stats';break;
 case 'span':span=k;break;
 case 'trade':{
  const entry=main.querySelector('[data-tg-select=quantity]')
  if(entry&&(!entry.validity.valid||!Number.isSafeInteger(entry.valueAsNumber)||entry.valueAsNumber!==amount))return toast('Проверьте количество')
  const c=cached;if(!c?.command||c.command.commands?.length>256)return;
  marketList();
  if(!cached||c.receipt!==cached.receipt){redraw();return toast('Цена или запас изменились. Проверьте итог.')}
  const sold=!buy;amount=1;detail='';
  return run(c.command,(sold?'Продано · +':'Куплено · −')+fmt(c.price)+' мон.')
 }
 case 'save-reserve':{
  const count=main.querySelector('[data-tg-reserve]').valueAsNumber;
  if(!Number.isSafeInteger(count)||count<0)return toast('Укажите целое количество от нуля.');
  return run({type:'setReserve',species,count},'Резерв вида · '+count)
 }
 case 'decline':orderId=k;break;
 case 'cancel':orderId=0;break;
 case 'refuse':orderId=0;return run({type:'declineOrder',id:k},'Заказ отменён');
 case 'fulfill':orderId=0;return run({type:'fulfillOrder',id:k},'Заказ выполнен');
 case 'reserve-orders':return policy({reserveOrders:!S.trading.reserveOrders});
 case 'auto':return run({type:'setAutomation',settings:{...S.automation,sellFruit:!S.automation.sellFruit}},'Настройки лавки сохранены');
 case 'overflow':return policy({overflow:!S.trading.overflow});
 case 'upgrade':return run({type:route==='market'?'upgradeStall':'upgradeGreenhouse',target:k+1},'Открыт уровень '+no[k+1]);
 case 'session':sessionR2=!sessionR2;redraw();if(sessionR2)main.querySelector('.r2-session')?.scrollIntoView({block:'nearest'});return;
 case 'bench':benchR2=k;return redraw(true);
 case 'slot':{
  benchR2=Math.floor(k/4);slot=k;detail='edit';const bed=S.passive.beds[k],p=bed.assignment;
  mode=p?.mode||'fruit';pick=p?w.profileKey(p.species,p.profile):'';break
 }
 case 'collect':return run({type:'collectProduction'},'Запасы перенесены в инвентарь');
 case 'production':mode=v;return redraw();
 case 'assign':{
  const b=S.passive.beds[slot],p=b.plant||w.allSeedPacks(S).find(t=>profileId(t)===pick)||b.assignment&&{species:b.assignment.species,...b.assignment.profile};
  if(!p||profileId(p)!==pick){redraw();return toast('Состав запаса изменился. Выберите растение снова.')}
  return reroute({type:'assignProduction',slot,assignment:{species:p.species,profile:w.canonical(p),mode}},'Автогрядка № '+(slot+1)+' · '+modes[mode])
 }
 case 'pause':return reroute({type:'assignProduction',slot,assignment:null},'Задание снято');
 case 'out':return reroute({type:'moveProduction',slot,id:k,direction:'out'},'Растение в хранилище');
 case 'take':case 'move':transferId=k;detail=a==='take'?'return':'move';break;
 case 'in':return reroute({type:'moveProduction',slot:k,id:transferId,direction:'in'},'Растение на автогрядке № '+(k+1));
 case 'return':return reroute({type:'return',plot:k,id:transferId},'Растение вернулось в сад');
 case 'offline':detail='offline';break;
 case 'hours':hours=k;break;
 default:return
 }
 redraw(true)
});
})();

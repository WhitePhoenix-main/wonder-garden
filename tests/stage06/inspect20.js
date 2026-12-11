// Тестовый сад в памяти. Откройте dist/checks.html без #qa, затем выполните
// этот файл в консоли и запустите, например, await inspect20('harvest').
window.inspect20=async function inspect20(kind='harvest'){
 const options=['harvest','seeds','buy','orders','upgrade','stats']
 const check=(v,t)=>{if(!v)throw Error(t);return v}
 const wait=n=>new Promise(res=>setTimeout(res,n))
 const get=key=>document.querySelector('[data-tg="'+key+'"]')
 const tap=key=>{
   const b=check(get(key),'Нет кнопки '+key)
   check(!b.disabled&&b.getClientRects().length,'Недоступно '+key)
   b.click()
 }
 const choose=(id,n=1)=>{
   const b=check(get('item:'+id),'Нет товара '+id)
   b.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
   tap('item:'+id)
   for(let i=1;i<n;i++)tap('plus')
   check(+main.querySelector('[data-tg-select=quantity]')?.value===n,'Количество '+id)
 }
 check(window.WG06_TEST===true&&location.hash!=='#qa','Нужна dist/checks.html без #qa')
 check(options.includes(kind),options.join(', '))
 await document.fonts.ready
 stage.classList.add('reduced')
 reset('mid');stopGuide();home()
 const end=performance.now()+28000
 do{
   await wait(70)
   check(!render6.stats().failed&&performance.now()<end,'Ошибка сцены')
 }while(!render6.stats().ready||!render6.stats().painted)
 const open=document.querySelector('[data-act="go/market"]')
 check(open&&!open.disabled,'Нет входа на рынок')
 open.click()
 check(route==='market','Нет рынка')
 if(kind==='harvest')choose('strawberry',2)
 if(kind==='seeds'||kind==='buy'){
   tap('tab:seeds')
   if(kind==='buy'){tap('mode:buy');choose('sunflower',3)}
   else choose('radish',2)
 }
 if(kind==='orders')tap('tab:orders')
 if(kind==='upgrade')tap('tab:upgrade')
 if(kind==='stats'){
   choose('strawberry',2);tap('trade')
   tap('tab:seeds');choose('radish',2);tap('trade')
   tap('mode:buy');choose('sunflower',3);tap('trade')
   WG.advance(S,35)
   tap('tab:harvest');tap('stats')
   const {total:t}=WG.sessionStats(S,300)
   check(t.fruitRevenue&&t.seedRevenue&&t.seedCost,'Нет сделок')
   const endToast=performance.now()+4000
   while(!$('message').hidden&&performance.now()<endToast)await wait(65)
 }
 const selected=({harvest:'strawberry',seeds:'radish',buy:'sunflower'})[kind]||null
 if(selected&&kind!=='buy')check(main.querySelector('.tgGraph'),'Нет графика цены')
 const tab=kind==='stats'?'harvest':kind==='buy'?'seeds':kind
 check(get('tab:'+tab),'Нет вкладки '+tab)
 if(kind==='upgrade')check(get('upgrade:3'),'Нет предложения улучшения')
 if(kind==='orders')check(S.orders.length&&get('fulfill:'+S.orders[0].id),'Нет заказов')
 check(route==='market'&&modal.hidden&&Save06.valid(S),'Некорректное состояние')
 await document.fonts.ready
 await Promise.all([...main.querySelectorAll('img')].map(i=>i.decode()))
 await wait(420)
 let hash=0
 for(const c of JSON.stringify(S,(k,v)=>k==='checkpoint'?0:v))hash=(Math.imul(hash,31)+c.charCodeAt(0))>>>0
 return {stateId:String(hash),kind,width:innerWidth,height:innerHeight,tab,selected,
  quantity:selected?+main.querySelector('[data-tg-select=quantity]').value:null,
  pricePercent:selected&&kind!=='buy'?WG.marketQuote(S,selected,kind==='harvest'?'fruit':'seed').pricePercent:null,
  coins:S.coins,fruit:WG.basketCount(S),seeds:allPacks().reduce((n,p)=>n+p.count,0),
  stallLevel:S.stallLevel,orders:S.orders.map(o=>o.id),sales:kind==='stats'?WG.sessionStats(S,300).total:null}
}

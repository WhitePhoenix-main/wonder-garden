// Introductory states read the same live inventory and unlock flags as the main UI.
function vignette8({className='',art,alt,title,copy,rows,actions,caption=''}){
 return `<article class="m8-board ${className}">
   <figure class="m8-scene">
    <img src="${A6[art]}" alt="${alt}" draggable="false">
    ${caption?'<figcaption>'+caption+'</figcaption>':''}
   </figure>
   <div class="m8-story">
    <header><h2>${title}</h2><p>${copy}</p></header>
    <div class="m8-facts">${rows}</div>
    <div class="m8-actions">${actions}</div>
   </div>
  </article>`
}
function fact8(symbol,label,value,done=false){
 return `<div class="m8-fact${done?' m8-met':''}">${spriteM2(symbol,35)}<span>${label}</span><b>${value}${done?spriteM2('done',24):''}</b></div>`
}
function stock8(){
 const plants=landIDs().map(i=>S.plots[i]?.plant).filter(p=>p?.lives)
 const ready=plants.filter(p=>p.readySince!=null).length
 const seeds=WG.allSeedPacks(S).reduce((n,p)=>n+p.count,0)
 const basket=WG.basketCount(S)
 return {plants,ready,seeds,basket}
}
function invite8(hire){
 const {basket}=stock8(), first=WG.helperLevels[1]
 const price=first.upgradeCost, enough=S.coins>=price, available=S.sold&&enough
 const message=!S.sold?'Первая продажа откроет наём.':!enough?'До найма осталось накопить '+coin(price-S.coins)+'.':'После найма останется '+coin(S.coins-price)+'.'
 const next=basket?btn('toSale',spriteM2('stall',26)+'На рынок','primary'):btn('nav/garden',spriteM2('garden',26)+'В сад','primary')
 return vignette8({
  className:'m8-invite',art:'c-helper',alt:'Листик с корзиной у питомника',
  caption:spriteM2('basket',24)+'Корзина · '+fmt(basket)+' / '+fmt(WG.basketCapacity(S)),
  title:'Листик хочет помочь',
  copy:'Я соберу спелый урожай, пока ты занят в саду. Защищённые растения оставлю тебе.',
  rows:fact8('time','Темп сбора',WG.evolution.helperThroughput[1]+' за '+first.intervalSec+' с')+
       fact8('stall','Первая продажа',S.sold?'Готово':'Впереди',S.sold)+
       fact8('coin','Монеты',fmt(S.coins)+' / '+fmt(price),enough),
  actions:`<p class="m8-hint">${message}</p>${hire}${available?'':next}`
 })
}

await document.fonts.ready;stage.classList.add('reduced');
let checks=0,issues=[],images=new Set()
function test(condition,why){checks++;if(!condition)issues.push(why)}
for (const [x,y] of [[320,568],[360,640],[390,844],[667,375],[844,390],[1366,768],[1600,900]]){
 Object.assign(stage.style,{width:x+'px',height:y+'px'});
 stage.classList.toggle('phone',x<670);stage.classList.toggle('short',x>=670&&y<=540);stage.classList.toggle('portrait6',x/y<1.04)
 for(let r of ['market','nursery']){
  const nursery=r==='nursery',lv=nursery?'greenhouseLevel':'stallLevel',costs=nursery?WG.evolution.greenhouseCosts:WG.evolution.stallCosts
  reset('start');stopGuide();tradeTab(r,'upgrade');go(r)
  if(nursery){
   test(document.querySelector('[data-level="0"]'),'ruin missing')
   test(!document.querySelector('[data-tg^="upgrade:"]'),'locked upgrade')
  }else test(document.querySelector('[data-tg^="upgrade:"]').disabled,'first sale')
  reset('mid');stopGuide();S.coins=55000;S[lv]=1;tradeTab(r,'upgrade');go(r)
  for(let l=1;l<=5;l++){
   let label=x+' '+r+' '+l;
   let figures=[...document.querySelectorAll('.tgDuo14 img')];
   test(figures.length===(l===5?1:2),label+' count')
   for(let [i,el] of figures.entries()){
    images.add(el.dataset.facade14)
    test(el.dataset.level==l+i,label+' level')
    test(el.src===A6[el.dataset.facade14],label+' asset')
   }
   test($('page').scrollWidth<=$('page').clientWidth+1,label+' overflow')
   const button=document.querySelector('[data-tg^="upgrade:"]');
   if(l===5){test(!button,label+' maximum');break}
   test(button&&!button.disabled,label+' enabled')
   let c=S.coins;
   button.click()
   test(S[lv]===l+1&&S.coins===c-costs[l],label+' upgrade')
  }
 }
}
console.info('UPGRADE14',checks,JSON.stringify(issues),JSON.stringify([...images]));
document.title=issues.length?'FAIL':'DONE'

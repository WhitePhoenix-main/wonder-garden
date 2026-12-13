document.addEventListener('click',e=>{
 if(e.target===modal){closePop();return}
 const b=e.target.closest('button');if(!b||b.disabled)return;
 if(b.dataset.f){setScreen(b.dataset.f);return}
 if(!b.dataset.act)return;
 const [k,v,w]=b.dataset.act.split('/');
 if(k==='confirm'){const callback=modalAction;closePop(false);callback?.();return}
 if(k==='close'){closePop();return}
 if(import.meta.env.DEV&&k==='series'){selectGarden6();return}
 if(import.meta.env.DEV&&k==='stage6'){askReset(v,()=>{if(v!=='start'&&v!=='first')home()});return}
 if(k==='mentor9'){showMentor9();return}
 if(k==='coach'){coach9(v,w);return}
 if(k==='quest6'){window.openGoals('tasks');go('medals');return}
 if(k==='hold'){explain6(v);return}
 if(k==='next6'){openNext6();return}
 if(k==='home'){stopGuide();home();if(!S.tutorialSkipped&&!S.firstHarvest&&S.planted.length===0)startGuide();return}
 if(k==='back'){back();return}
 if(k==='offer14'&&['market','nursery'].includes(v)){
  const kind=v==='market'?'stall':'greenhouse'
  if(upgrade14(kind)){tradeTab(v,'upgrade');go(v)}else showWorld6()
  return
 }
 if(k==='go'&&route==='garden'){
  if(v==='market'||v==='nursery')tradeTab(v,v==='market'?'harvest':'beds')
  if(v==='genetics'&&experiment14().state!=='idle')openQueue14()
 }
 if(k==='go'||k==='nav'){if(v==='map')mapTab=S.activeIsland==='valley'?'green':'valley';if(v==='garden'){stopGuide();home()}else go(v);return}
 bookActions(k,v,w,b);gardenActions(k,v,w);miscActions(k,v)
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.preventDefault();if(guide&&modal.hidden){stopGuide();render()}else back()}
 if(!modal.hidden&&e.key==='Tab'){
 let a=[...modal.querySelectorAll('button:not(:disabled),input,select')].filter(x=>x.getClientRects().length);if(e.shiftKey&&a[0]===document.activeElement){a.at(-1)?.focus();e.preventDefault()}else if(!e.shiftKey&&a.at(-1)===document.activeElement){a[0]?.focus();e.preventDefault()}
 }
});
window.addEventListener('resize',()=>{
 setScreen('auto')
 if(S&&route==='garden')render()
 if(route==='bag'&&stage.classList.contains('phone')&&modal.querySelector('.m6-view')&&!bag.open){
  bag.listTop=main.querySelector('.invList')?.scrollTop||0
  bag.open=true
  main.querySelector('.invPanes')?.classList.add('invRead')
 }
})
document.addEventListener('visibilitychange',syncAudio)
// In landscape, opening a chapter changes the list from two columns to one.
main.addEventListener('toggle',event=>{
 const chapter=event.target
 if(chapter.open&&chapter.matches('.chapters details')){
  chapter.scrollIntoView({block:'nearest',inline:'nearest'})
 }
},true)
function unlockAudio9(){
 if(!S||QA||S.muted&&S.musicMuted)return
 if(!audioSys){audioSys=WG.gardenAudio();soundReady=true}
 syncAudio()
}
document.addEventListener('pointerdown',unlockAudio9,{passive:true})
document.addEventListener('keydown',e=>{if(!e.repeat&&(e.key==='Enter'||e.key===' '))unlockAudio9()})
document.addEventListener('click',e=>{
 if(!S?.muted&&e.target.closest('button:not(:disabled)')&&route!=='menu')audioSys?.play(['Touch'],false)
},true)
// Keep the main game's 100 ms logic clock and hidden-tab semantics.
let lastPaint=0;
const gameClock=createClock(seconds=>WG.advance(S,seconds));
function tick6(){
 if(!S||QA||document.hidden||route==='menu'||!window.Save06?.canPlay()) { gameClock.reset();return }
 const now=performance.now();
 if(gameClock.frame(now)&&now-lastPaint>=500){
  lastPaint=now;
  if(!modal.hidden||pick||main.querySelector('input:focus,select:focus'))return
  if(['settings','help','more'].includes(route)){
   patch6(hud,roomHeader())
   patch6(nav,navigation6())
  }else render()
 }
}
document.addEventListener('visibilitychange',()=>gameClock.reset());
setInterval(tick6,100);
readDisplaySettings();setScreen('auto');reset('start');stopGuide();go('menu');

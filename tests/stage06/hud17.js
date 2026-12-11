// Verify real DOM labels, dispatch through the game, and compare against the engine.
let n=0
const ok=(cond,msg)=>{if(!cond)throw Error('HUD17 '+msg);n++}
const one=sel=>stage.querySelector(sel),list=sel=>[...stage.querySelectorAll(sel)]
const rect=e=>e.getBoundingClientRect()
const inside=(a,b)=>a.left>=b.left-1&&a.top>=b.top-1&&a.right<=b.right+1&&a.bottom<=b.bottom+1
const tileKeys=['hud','tab','green','tile','press','crest','amber','quest','well']
ok(tileKeys.every(k=>A6[k+'17']),'missing art')
ok(new Set(signs17).size===12,'sprite keys')
for(const mode of ['start','first','mid','late']){
 reset(mode);stopGuide();home()
 const snapshot=JSON.stringify(S), buttons=list('.hud6 button,#commands6 button,#nav button')
 const flags=WG.journal(S).chapters.flat(),idx=flags.indexOf(false)
 ok(one('.task6 b').textContent===(story6[idx]||'Открыть достижения'),mode+' task')
 ok(one('.task6 small').textContent.endsWith(flags.filter(Boolean).length+'/20'),mode+' tasks count')
 ok(one('.record6').ariaLabel.includes(S.planted.length+' из 12'),mode+' collection count')
 ok(list('#nav button').map(b=>b.dataset.act).join('|')===primary.map(k=>'nav/'+k).join('|'),mode+' tabs')
 ok(one('#nav [aria-current]').dataset.act==='nav/garden','selected garden')
 ok(list('.resources6 button').length===4&&list('.info17').length===3,'counters')
 ok(list('.hud6 .ink17').length===6&&list('#nav .ink17').length===4,'painted controls')
 for(const b of buttons){
  const a=rect(b)
  ok(document.elementFromPoint(a.x+a.width/2,a.y+a.height/2)?.closest('button')===b,mode+' hit '+b.dataset.act)
  ok(inside(a,rect(stage)),mode+' clipped '+b.dataset.act)
 }
 for(const el of list('#nav button span,.tool6 span,.gem6 b,.task6 b,.task6 small,.record6 b')){
  if(!el.getClientRects().length)continue
  ok(inside(rect(el),rect(el.closest('button'))),mode+' text '+el.textContent)
 }
 for(const [k,total] of [['coin',S.coins],['leaf',S.development.leaves],['crystal',null]]){
  const b=one('[data-act="hold/'+k+'"]')
  ok(b.querySelector('.full17').textContent===(total===null?'—':fmt(total)),mode+' '+k+' amount')
  b.click()
  ok(!modal.hidden&&one('.amount17').textContent===(total===null?'':fmt(total)),mode+' '+k+' dialog')
  closePop()
 }
 ok(JSON.stringify(S)===snapshot,mode+' view changed game')
}
reset('mid');home()
for(const [sel,r] of [['.task6','medals'],['.record6','book'],['.gear6','settings'],['.side6 button','medals'],['.side6 [data-act="go/decor"]','decor'],...primary.map(k=>['#nav [data-act="nav/'+k+'"]',k])]){
 one(sel).click()
 ok(route===r,sel+' route '+route)
 home()
}
reset('mid');home()
console.info('HUD17 checks',n)

const ok=(v,m)=>{if(!v)throw Error(m)}
const btn=a=>document.querySelector('[data-act="'+a+'"]')
const press=a=>{const b=btn(a);ok(b&&!b.disabled,a);b.click()}
reset('mid');home();press('go/map')
ok(btn('openWay6').disabled,'requirements')
reset('late');S.plots.length=16;S.development.purchased=[]
ok(WG.bridgeIssue(S)==='bridgeDevelopment','development')
for(const id of ['landscaping','horizons'])ok(WG.buyDevelopment(S,id).ok,'tree '+id)
S.coins=WG.evolution.bridge.cost-1
ok(WG.bridgeIssue(S)==='noCoins','insufficient funds')
S.coins+=2
ok(!WG.bridgeIssue(S),'available')
home();press('go/map');press('openWay6');press('close')
ok(S.plots.length===16&&S.coins===WG.evolution.bridge.cost+1,'cancel')
press('openWay6');press('confirm')
ok(S.coins===1&&S.plots.length===24&&Save06.valid(S),'pay once')
ok(!btn('openWay6'),'hide pay')
press('travel/valley');ok(S.activeIsland==='valley'&&!!btn('travel/green'),'travel')
press('travel/green');ok(S.coins===1&&S.activeIsland==='green'&&Save06.valid(S),'free return')
console.info('GATE OK')
reset('mid');home()

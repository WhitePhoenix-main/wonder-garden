// Verify the actual rendered skins, activation and the in-game save on every layout.
const verify=(ok,what)=>{if(!ok)throw Error('Bloom · '+what)}
const painted=(node,property,key)=>{
 const url=new URL(A6['b-'+key],document.baseURI).href
 verify(getComputedStyle(node)[property].includes(url),key+' missing on '+node.className)
}
reset('mid')
stopGuide()
go('menu')
const original=JSON.stringify(S)
painted(main.querySelector('.titlePage'),'backgroundImage',stage.clientWidth<=stage.clientHeight?'cover':'start')
painted(main.querySelector('h1'),'backgroundImage','logo')
painted(main.querySelector('[data-act=home]'),'borderImageSource','green')
for(const action of ['home','achieve','new','go/settings','go/help','english']){
 const b=main.querySelector('[data-act="'+action+'"]')
 const r=b.getBoundingClientRect()
 verify(b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),action+' unreachable')
}
main.querySelector('[data-act=home]').click()
for(const name of ['garden','genetics','book','bag']){
 const icon=nav.querySelector('[data-act="nav/'+name+'"] .paint6')
 painted(icon,'backgroundImage',name)
}
verify(new Set(['green','orange','cream','blue','red','purple'].map(k=>A6['b-'+k]).filter(Boolean)).size===6,'six button skins')
verify(new Set([1,2,3,4,5].map(level=>A6['b-bed_'+level]).filter(Boolean)).size===5,'bed upgrades')
nav.querySelector('[data-act="nav/bag"]').click()
painted(main.querySelector('.tabs19 .primary'),'borderImageSource','blue')
painted(hud.querySelector('.tohome'),'borderImageSource','red')
verify(main.querySelector('.invItem')&&main.querySelector('.capacity19'),'inventory stock')
hud.querySelector('.tohome').click()
verify(route==='garden'&&JSON.stringify(S)===original,'viewing the inventory changed the save')

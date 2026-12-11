const landIDs=()=>S.activeIsland==='green'?plotIDs:[20,21,22,23,16,17,18,19];
const plotIDs=Array.from({length:16},(_,i)=>(3-Math.floor(i/4))*4+i%4);
function sowPack(pack){
 const n=WG.availableStock(S,pack.species,pack);
 if(n<1){toast(WG.protectedProfile(S,pack.species,pack)?issue.protectedItem:issue.seedReserved);return}
 if(!landIDs().some(i=>S.plots[i].open&&!S.plots[i].plant)){pop('Все грядки заняты','Освободите грядку или перенесите растение в питомник.'+navBtn('garden','К грядкам','primary'));return}
 go('garden');pick={kind:'seed',pack:structuredClone(pack)};render()
}

// Every visual decision must be a pure function of the existing state.
let n15=0
function test15(ok,info){if(!ok)throw Error('06.15 · '+info);n15++}
const seen15=new Set()
const initial15=JSON.stringify(S)
const testStages15=[
 [0,false,null,2,'seed'],[.12,false,null,2,'sprout'],
 [.29,false,null,2,'_v'],[.64,false,null,2,'_b'],
 [1,true,0,2,''],[0,true,null,1,'_b'],[1,true,0,0,'withered']
]
for(const species of specie6){
 for(const [progress,mature,readySince,lives,suffix] of testStages15){
  const frame=['seed','sprout','withered'].includes(suffix)?suffix:species+suffix
  const p={species,progress,mature,readySince,lives}
  test15(frame===growth6(p),'growth '+frame)
  test15(A6[frame]&&aspect6[frame]>0,'missing '+frame)
  seen15.add(frame)
  const w=stage.clientWidth,h=stage.clientHeight,port=w/h<1.04
  const {w:bw,h:bh}=Object.values(positions6)[0]
  const step=port?h*.092:Math.max(Math.min(44,h*.123),100*h/900)
  const maxH=port?Math.min(.079*h,w*.163):Math.min(h*.089,w*.062)
  for(const row of [0,1,2,3]){
   const v=canopy15(frame,aspect6[frame],bw,bh,maxH,step,row,port)
   // The M6 portrait canopy occupies at most 72.4% of one bed.
   test15(v.w>0&&v.w<=bw*(port?.724:.71)+1e-6&&v.h-v.root<=step-bh*.45&&v.root<=bh*.11,'canopy '+frame)
  }
 }
 test15(!WG.isHybrid(species)||/^#[a-f0-9]{6}$/.test(aura15[species]),'glow '+species)
}
test15(seen15.size===39&&new Set([...seen15].map(k=>A6[k])).size===39,'39 distinct frames')
test15(new Set([1,2,3,4,5].map(n=>A6['bed_'+n]).filter(Boolean)).size===5,'five beds')
for(const i of landIDs()){
 const view=document.createElement('div')
 view.innerHTML=plot15View(i)
 const {bed,stage:key}=view.firstElementChild.dataset,b=S.plots[i]
 test15(b.open?'bed_'+b.level===bed:bed===fallow14(i),'bed in preview '+i)
 if(b.plant)test15(key===growth6(b.plant),'card stage '+i)
}
test15(JSON.stringify(S)===initial15,'drawing altered save')
console.info('BOTANICAL15 checks',n15)

// Offline production step. The game ships the packed WebP files.
import sharp from 'sharp'
import path from 'node:path'
const source=process.argv[2]||'../Stage07/art'
const sheets={
 meadow:'meadow_grass poppies steps rock bee petal',
 seals:'seal1 seal2 seal3 seal4 seal5 seal6 seal7 seal8',
 paint:'radish strawberry blueberry sunflower clover moonflower solar_strawberry moonberry honey_clover golden_flower crystal_flower star_orchid',
 props:'nursery stall tower bed bench lantern flower_arch sakura fountain apiary magic_lantern statue',
 icons:'bag potion basket book tools mail gear coin leaf sun lock daisies',
 sprouts:'seed sprout young spent bud1 bud2 bud3 bud4 bud5 bud6 bud7 bud8',
 mascot:'leafy0 leafy1 leafy2 leafy3',
 frames:'green gold teal wood paper ribbon'
}
const save=(pic,name)=>pic.webp({quality:87,alphaQuality:94,effort:5}).toFile('garden-art/'+name+'.webp')
if(!process.argv[3])for(const id of ['glade','moon','tall','workshop','cover'])
 await save(sharp(path.join(source,id+'.png')).resize({width:id==='workshop'?1100:1680,withoutEnlargement:true}),id)
for(const [id,names] of Object.entries(sheets)){
 if(process.argv[3] && process.argv[3]!==id)continue
 const pic=sharp(path.join(source,id+'.png'))
 const {width:w,height:h,hasAlpha}=await pic.metadata()
 if(!hasAlpha)throw Error('Missing transparent channel')
 const columns=id==='meadow'?3:id==='mascot'||id==='frames'?2:4
 const rows=id==='meadow'||id==='mascot'||id==='seals'?2:3
 const ys=id==='icons'?[0,387,731,h]:id==='mascot'?[0,607,h]:id==='paint'?[0,357,711,h]:Array.from({length:rows+1},(_,i)=>Math.round(h*i/rows))
 for(const [i,name] of names.split(' ').entries()){
  const x=i%columns,y=Math.floor(i/columns)
  const xs=id==='icons'?[0,373,719,1084,w]:Array.from({length:columns+1},(_,i)=>Math.round(w*i/columns))
  const tile=await pic.clone().extract({left:xs[x],top:ys[y],width:xs[x+1]-xs[x],height:ys[y+1]-ys[y]}).raw().toBuffer({resolveWithObject:true})
  const {width,height}=tile.info
  const raw={width,height,channels:4}
  // Trim only transparent borders. Preserve all disconnected brushstrokes.
  let l=width,r=0,t=height,b=0
  for(let j=0;j<height;j++)for(let k=0;k<width;k++){
   if(tile.data[(j*width+k)*4+3]<55)continue
   l=Math.min(l,k);r=Math.max(r,k);t=Math.min(t,j);b=Math.max(b,j)
  }
  const size=({meadow:206,seals:172,icons:160,frames:500,mascot:390,props:328,paint:240,sprouts:166})[id]
  await save(sharp(tile.data,{raw}).extract({left:l,top:t,width:r-l+1,height:b-t+1}).resize({width:size,height:size,fit:'inside',withoutEnlargement:true}),name)
 }
}

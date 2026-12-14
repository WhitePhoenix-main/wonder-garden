// Offline production step. The game ships the resulting WebPs, not the source sheets.
import sharp from 'sharp'
import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises'
const root='public/art/v2/',legacy='public/art/stage06/',originals='../WonderGardenV2/art/'
await mkdir(root+'plants',{recursive:true})
const registry={}
async function exportImage(src,key,px=256,rect,normalize=false){
 let image=sharp(src)
 if(rect)image=image.extract(rect)
 if(normalize){
  const {data,info}=await image.ensureAlpha().raw().toBuffer({resolveWithObject:true})
  const {width,height}=info
  const floor=src.endsWith('first.png')||src.endsWith('rare.png')?155:108
  for(let i=3;i<data.length;i+=4)data[i]=Math.min(255,Math.max(0,Math.round((data[i]-floor)*255/(228-floor))))
  image=sharp(data,{raw:{width,height,channels:4}}).trim({background:'#00000000',threshold:12})
 }
 const result=await image.resize(px,px,{fit:'inside',withoutEnlargement:true}).webp({quality:px>1024?86:90,alphaQuality:94}).toFile(root+key+'.webp')
 registry[key]={source:src.split('/').pop(),rect,width:result.width,height:result.height,anchor:key.startsWith('plants/')?[.5,.9]:[.5,1]}
}
const small='bear cheer smile bed_0 bed_1 bed_2 bed_3 bed_4 bed_5 thicket_1 thicket_2 thicket_3 gate lock badge green17 tab17 tile17 quest17 well17 active cream title m1-sealed m1-leafy flaskR2 leaf coin basket hammer genetics bag book gear journal garden map seeds trophy m6-lens m5-sow m2-cherry lantern magic_lantern bench apiary fountain sakura flower_arch statue m1-berry m2-round-moss'.split(' ')
const medium='greenhouse greenhouse_1 greenhouse_3 greenhouse_4 greenhouse_5 laboratory stall stall_1 stall_3 stall_4 stall_5 ruin frame18 buyers20 wares20 m2-cubby chapter25-1 chapter25-2 chapter25-3 chapter25-4 chapter25-5'.split(' ')
const large='meadow grove m3-valley m3-portrait lab22 m1-study bazaar20 pantry19 nursery21 m4-moon m1-folio tree24 m3-grove m2-counter'.split(' ')
for(const key of [...small,...medium,...large])await exportImage(legacy+key+'.webp',key,small.includes(key)?384:medium.includes(key)?620:({meadow:2200,grove:2000,menu:1920}[key]??1366))
for(const key of ['Alegreya.woff2','Nunito.ttf','OFL.txt','Alegreya-OFL.txt'])await copyFile('garden-art/'+key,root+key)
async function atlas(src,keys,cols,rows,px,normalize=false,xs,ys){
 const {width,height}=await sharp(src).metadata()
 for(const [i,key] of keys.entries()){
  if(!key)continue
  const x=i%cols,y=Math.floor(i/cols)
  const left=xs?.[x]??Math.round(width*x/cols),top=ys?.[y]??Math.round(height*y/rows)
  await exportImage(src,key,px,{left,top,width:(xs?.[x+1]??Math.round(width*(x+1)/cols))-left,height:(ys?.[y+1]??Math.round(height*(y+1)/rows))-top},normalize)
 }
}
await atlas(legacy+'tools18.webp','move shield nursery up heart fruit time seed trowel shop'.split(' '),4,3,150)
await atlas(legacy+'m2-stamps.webp',['done','quill','mail','award'],2,2,140)
const verge=Object.values(JSON.parse(await readFile('src/stage06/verge.json')))
for(const [i,{x,y,w,h}] of verge.entries())await exportImage(legacy+'verge.webp','grass'+i,145,{left:x,top:y,width:w,height:h})
await exportImage(originals+'menu.png','menu',1920)
await exportImage('garden-art/moon.webp','wood',1750)
await exportImage('garden-art/moon.webp','wood-tall',1500,{left:Math.floor((await sharp('garden-art/moon.webp').metadata()).width*.29),top:0,width:Math.floor((await sharp('garden-art/moon.webp').metadata()).width*.42),height:(await sharp('garden-art/moon.webp').metadata()).height})
await exportImage(legacy+'frame18.webp','paper',500,{left:180,top:172,width:410,height:410})
for(let i=0;i<3;i++)await exportImage(legacy+'leafyStrip.webp','leafy'+i,360,{left:4+592*i,top:4,width:584,height:687})
const old='radish strawberry sunflower blueberry moonflower clover solar_strawberry moonberry honey_clover star_orchid crystal_flower golden_flower'.split(' ')
for(const [sheet,stage] of [['packets19','seed'],['produce19','fruit']])await atlas(legacy+sheet+'.webp',old.map(s=>'plants/'+s+'-'+stage),4,3,180)
for(const s of old)for(const [suffix,stage] of [['','ripe'],['_b','adult'],['_v','young'],['sprout','sprout']])
 await exportImage(legacy+(stage==='sprout'?'sprout':s+suffix)+'.webp','plants/'+s+'-'+stage,205)
const stages=['seed','fruit','sprout','young','adult','ripe']
const set=id=>stages.map(stage=>'plants/'+id+'-'+stage)
const legend=id=>'plants/'+id+'-legend'
const model=JSON.parse(await readFile('config/content.v2.json'))
await atlas(originals+'first.png',[...set('amber_root'),...set('solar_vine'),...model.prototypeSpecies.map(legend),'spark','butterfly','crown','halo'],6,4,210,true)
const extra=JSON.parse(await readFile('docs/v2/sheets.json'))
for(const [file,{keys,cols,rows,x,y}] of Object.entries(extra))await atlas(originals+file+'.png',keys,cols,rows,215,true,x,y)
await writeFile('docs/v2/ASSETS.json',JSON.stringify(registry,null,2))
console.log(Object.keys(registry).length+' prepared sprites and backgrounds')


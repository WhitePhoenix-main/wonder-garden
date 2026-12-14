// Standalone texture packing. Only compact WebP assets are delivered to Vite.
import sharp from 'sharp'
import {writeFile} from 'node:fs/promises'
const root='public/art/v2/', art='../WonderGardenV2/RC2/art/'
const registry={}
const icons='garden genetics shop book bag gear coin leaf map journal hammer m6-lens time basket trophy m5-sow star lock mail trowel shield fruit seed done play heart up move music bell seeds flaskR2 flower nursery lamp treasure'.split(' ')
const source=k=>sharp(art+k+'.png')
async function output(im,file,key,max,rect,quality=88){
 const result=await im.resize(max,max,{fit:'inside',withoutEnlargement:true}).webp({quality,alphaQuality:94,effort:5}).toFile(root+'rc2-'+key+'.webp')
 registry['rc2-'+key]={sheet:file+'.png',rect,width:result.width,height:result.height,bytes:result.size}
}
async function tile(sheet,key,box,max,threshold=132){
 const [left,top,w,h]=box
 const {data}=await source(sheet).extract({left,top,width:w,height:h}).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 let x0=w,x1=0,y0=h,y1=0
 for(let i=3;i<data.length;i+=4){
  const n=(i-3)/4,x=n%w,y=Math.floor(n/w)
  data[i]=Math.max(0,Math.min(255,Math.round((data[i]-threshold)*255/(235-threshold))))
  if(data[i]>95){x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)}
 }
 const img=sharp(data,{raw:{width:w,height:h,channels:4}}).extract({left:x0,top:y0,width:x1-x0+1,height:y1-y0+1})
 await output(img,sheet,key,max,[left+x0,top+y0,x1-x0+1,y1-y0+1])
}
const box=(x,y,row,col)=>[x[col],y[row],x[col+1]-x[col],y[row+1]-y[row]]
for(const [i,name] of ['sign','banner','green','cream','red','violet','well','gold'].entries())
 await tile('jeweller',name,box([0,561,1122],[100,405,716,1013,1330],i>>1,i%2),i<2?480:228)
for(const [i,name] of ['frame','velvet','wood','card'].entries())
 await tile('panels',name,box([0,626,1254],[0,616,1254],i>>1,i%2),208)
const split=[[0,239,420,627,846,1046,1254],[0,224,414,631,829,1042,1254],[0,218,413,624,826,1037,1254],[0,214,411,618,833,1030,1254],[0,207,415,617,824,1030,1254],[0,215,391,602,822,1029,1254]]
for(const [i,key] of icons.entries()){
 const r=Math.floor(i/6)
 await tile('tokens',key,box(split[r],[0,220,443,653,853,1034,1254],r,i%6),i<5?112:88,153)
}
await tile('titlemark','logo',[0,0,1536,1024],586,185)
await tile('titlemark-ru','logo-ru',[0,0,1536,1024],586,80)
await output(source('evening').extract({left:1025,top:227,width:355,height:355}),'evening','portrait',114,[1025,227,355,355])
await output(source('evening'),'evening','evening',1440,undefined,83)
await output(source('evening').extract({left:734,top:0,width:755,height:941}),'evening','phone',840,[734,0,755,941],82)
for(const [name,y] of [['tree',0],['workshop',627]])
 await output(source('chapters').extract({left:0,top:y,width:1254,height:623}),'chapters',name,1200,[0,y,1254,623],79)
await output(source('regions'),'regions','regions',1366,undefined,82)
await writeFile('docs/v2/RC2_ASSETS.json',JSON.stringify(registry,null,2)+'\n')
console.log(Object.keys(registry).length+' images · '+Object.values(registry).reduce((s,f)=>s+f.bytes,0)+' bytes')

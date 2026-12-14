// Source PNGs stay outside the HTML5 distribution.
import sharp from 'sharp'
import {writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'

const input=resolve('../WonderGardenV2/RC3/art')
const output=resolve('public/art/v2')
const report=[]
async function encode(source,key,im,max,quality){
 const file='rc3-'+key+'.webp'
 const {width,height,size}=await im.resize(max,max,{fit:'inside',withoutEnlargement:true})
  .webp({quality,alphaQuality:85,effort:5}).toFile(resolve(output,file))
 report.push({source,file,width,height,size})
}
for(const [id,max] of [['lawn',1368],['phone',1134]]){
 const source=id+'.png'
 await encode(source,id,sharp(resolve(input,source)),max,81)
}
async function sheet(source,keys,x,y,max){
 const raw=sharp(resolve(input,source))
 const {width,hasAlpha}=await raw.metadata()
 if(!hasAlpha)throw Error('Missing transparent channel')
 const pixels=await raw.ensureAlpha().raw().toBuffer()
 for(const [i,key] of keys.entries()){
  const col=i%(x.length-1),row=Math.floor(i/(x.length-1))
  const l=x[col],t=y[row],r=x[col+1],b=y[row+1]
  let left=r,top=b,right=l,bottom=t
  for(let v=t;v<b;v++)for(let u=l;u<r;u++){
   if(pixels[(v*width+u)*4+3]<92)continue
   left=Math.min(left,u);right=Math.max(right,u)
   top=Math.min(top,v);bottom=Math.max(bottom,v)
  }
  left=Math.max(left-1,l);top=Math.max(top-1,t)
  const crop={left,top,width:Math.min(right+2,r)-left,height:Math.min(bottom+2,b)-top}
  await encode(source,key,raw.clone().extract(crop),max,86)
 }
}
await sheet('town.png',['market','lab','closed','market2','lab2','nursery'],[0,510,1018,1536],[0,457,1024],356)
await sheet('plots.png',['bed-1','bed-2','bed-3','bed-4','bed-5','grass','rocks','stump','log'],[0,416,835,1254],[0,400,804,1254],252)
await sheet('buttons.png',['book','bag','potion','shop','mail','map','gear','lens','palette','tag','coin','leaf','spade','basket','home','chest'],[0,315,630,937,1254],[0,316,628,934,1254],128)
await sheet('landscape.png',['roses','tree','fence','sun','well','blue','steps','path','lamp'],[0,415,829,1254],[0,404,836,1254],246)
await sheet('guide.png',['friend0','friend1','friend2'],[0,505,1025,1536],[0,1024],276)
await encode('guide.png','bear',sharp(resolve(input,'guide.png')).extract({left:34,top:172,width:430,height:430}),130,87)
console.log(report.length,'WebPs,',report.reduce((a,f)=>a+f.size,0),'bytes')
await writeFile(resolve('docs/v2/RC3_ASSETS.json'),JSON.stringify(report,null,2)+'\n')

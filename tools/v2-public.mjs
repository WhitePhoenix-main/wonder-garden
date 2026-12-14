import {copyFile, mkdir, readFile, readdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import sharp from 'sharp'

// Only used by V2 production. Keep the full historical art library intact for V1.
export function gardenArt(){
 const root=resolve('public/art/v2')
 return {name:'garden-art',apply:'build',async writeBundle({dir}){
  const decor=JSON.parse(await readFile(resolve('config/decor.v2.json'),'utf8'))
  const retained=['spark','halo','butterfly','buyers20','greenhouse','greenhouse_1','greenhouse_3','greenhouse_4','greenhouse_5',
    'm3-valley','m3-portrait','wood','wood-tall',...[1,2,3,5].map(i=>'chapter25-'+i),...decor.map(d=>d.art)]
  const files=[
   ...(await readdir(root)).filter(name=>/^(?:rc2[rt]?-[\w-]+|rc2w-arch|rc3-[\w-]+)\.webp$/.test(name)),
   ...retained.map(name=>name+'.webp'),
   ...(await readdir(join(root,'plants'))).filter(name=>name.endsWith('.webp')).map(name=>'plants/'+name),
   'Alegreya.woff2','Nunito.ttf','OFL.txt','Alegreya-OFL.txt'
  ]
  await mkdir(join(dir,'plants'),{recursive:true})
  for(const name of files){
   const src=join(root,name),dest=join(dir,name)
   const limit=name==='wood.webp'?1440:name.startsWith('greenhouse')?256:
    name==='buyers20.webp'?480:decor.some(d=>name===d.art+'.webp')?224:0
   if(limit){
    const image=sharp(src)
    const {width,height}=await image.metadata()
    if(Math.max(width,height)<=limit)await copyFile(src,dest)
    else await image.resize(limit,limit,{fit:'inside',withoutEnlargement:true}).webp({quality:limit===1440?82:87}).toFile(dest)
   }else await copyFile(src,dest)
  }
 }}
}

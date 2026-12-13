// Run from the repository root after pnpm build:twilight, with Playwright available to Node.
const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path')
const root=path.resolve(__dirname,'../dist/twilight'),prefix='/games/twilight/',errors=[],requests=new Set()
const host=http.createServer((r,s)=>{
 const uri=new URL(r.url,'http://127.0.0.1').pathname
 const f=path.resolve(root,uri.slice(prefix.length)||'index.html')
 if(!uri.startsWith(prefix)||!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){errors.push(uri);s.writeHead(404);return s.end()}
 requests.add(uri)
 s.writeHead(200,{'content-type':{'.html':'text/html; charset=utf-8','.webp':'image/webp','.js':'application/javascript','.css':'text/css'}[path.extname(f)]})
 fs.createReadStream(f).pipe(s)
})
;(async()=>{
 await new Promise(resolve=>host.listen(0,'127.0.0.1',resolve))
 host.unref()
 const url='http://127.0.0.1:'+host.address().port+prefix
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-gpu']})
 try{
 const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true})
 p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(url))errors.push(r.url().slice(0,100))})
 p.on('pageerror',err=>errors.push(err.message))
 p.setDefaultTimeout(13000)
 const a=k=>p.locator('[data-act="'+k+'"]:visible').first().tap()
 await p.goto(url+'#qa',{timeout:35000});await p.waitForFunction(()=>!!window.Save06)
 assert.equal(await p.locator('#qa_result,[data-act=series]').count(),0)
 assert.equal(await p.evaluate(()=>JSON.parse(Save06.encode()).coins),20)
 await a('english');await a('home');await p.locator('.wg6-canvas').waitFor()
 await a('plot/12')
 await p.reload();await p.waitForFunction(()=>!!window.Save06)
 assert.equal(await p.locator('html').getAttribute('lang'),'en')
 assert.equal(await p.evaluate(()=>JSON.parse(Save06.encode()).seeds.radish),1)
 await a('home');await p.locator('.wg6-canvas').waitFor()
 for(const k of ['book','bag','genetics','dev','medals','market','nursery','helper','decor','map','help','settings']){
  await a('nav/more');await a((['book','bag','genetics'].includes(k)?'nav/':'go/')+k)
  await p.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('img')).map(el=>el.decode())))
  assert.equal(await p.locator('#stage').getAttribute('data-route'),k)
 }
 const keys=JSON.parse(fs.readFileSync('src/stage06/assets.json','utf8'))
 await p.evaluate(async keys=>{for(let k of keys){let img=new Image();img.src='./art/stage06/'+k+'.webp';await img.decode()}},keys)
 assert.equal(errors.length,0,errors.slice(0,4).join(', '))
 console.log('PASS HTTP nested path, EN reload, inventory, 12 routes, images / requests',keys.length,requests.size)
 }finally{await b.close();host.close();console.log('Errors',errors.length,errors.slice(0,5));assert.equal(errors.length,0)}
})()

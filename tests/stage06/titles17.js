// Run via a browser in the test file without #qa.
await document.fonts.ready
stage.classList.add('reduced')
reset('mid');stopGuide();home()
const rect=x=>x.getBoundingClientRect()
const issues=[]
let checked=0,minimum=Infinity
for(const [w,h] of [[320,568],[360,640],[390,844],[430,932],[568,320],[667,375],[844,390],[1024,768],[1366,768],[1600,900],[1920,1080]]){
 Object.assign(stage.style,{width:w+'px',height:h+'px',left:0,top:0,transform:'none'})
 stage.classList.toggle('phone',w<670);stage.classList.toggle('short',w>=670&&h<=540);stage.classList.toggle('portrait6',w/h<1.04)
 showWorld6()
 const t=stage.querySelector('.task6'),title=t.querySelector('b'),sub=t.querySelector('small')
 const targets=[...stage.querySelectorAll('.house6 .plate6,.resources6,.record6')].map(rect)
 const source=title.textContent
 for(const [i,text] of [...story6,'Открыть достижения'].entries()){
  title.textContent=text
  const b=rect(t),r=rect(title),cap=rect(sub)
  const range=document.createRange();range.selectNodeContents(title)
  const a=range.getBoundingClientRect()
  const badX=a.left<b.left+2||a.right>b.right-2
  const badY=r.top<b.top+.5||r.bottom>b.bottom-.5||cap.bottom>b.bottom
  const overlap=targets.some(a=>!(a.right<=b.left+.5||b.right<=a.left+.5||a.bottom<=b.top+.5||b.bottom<=a.top+.5))
  if(badX||badY||overlap)issues.push([w,h,i,badX,badY,overlap,+(b.bottom-r.bottom).toFixed(2)])
  minimum=Math.min(minimum,b.bottom-Math.max(cap.bottom,r.bottom),r.top-b.top)
  checked++
 }
 title.textContent=source
}
console.info('TITLES17 '+JSON.stringify({checked,minimum,issues}))
setScreen('auto');home()
document.title='DONE'

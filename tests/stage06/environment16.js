// The painted terrain must be stable under simulation ticks. Its only
// activity is visual and must not be exposed as extra interactive targets.
let checked16=0
const ensure16=(ok,reason)=>{if(!ok)throw Error('environment '+reason);checked16++}
const frames16=Object.values(verge16)
ensure16(frames16.length===12,'tiles')
for(const [i,a] of frames16.entries()){
 ensure16(a.x>=0&&a.y>=0&&a.w>0&&a.h>0&&a.x+a.w<=768&&a.y+a.h<=512,'bound '+i)
 for(const b of frames16.slice(i+1))ensure16(
 a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,'gutter '+i)
}
ensure16(A6['b-field']&&A6['b-tall']&&A6.verge&&A6['b-field']!==A6['b-tall'],'landscapes')
for(const mode of ['start','mid','late']){
 reset(mode);stopGuide();home()
 const snapshot=JSON.stringify(S)
 const w=stage.clientWidth,h=stage.clientHeight,port=w/h<1.04
 const terrain=$('under13').firstElementChild
 ensure16(terrain.wgBackdrop===A6[port?'b-tall':'b-field'],'plate')
 const data=terrain.wgScenery,stamp=JSON.stringify(data)
 ensure16(data.length>20,'empty verge')
 ensure16(data.every(d=>verge16[d.kind]&&d.w>0&&d.h>0&&d.opacity<=1&&d.opacity>0&&d.x>=0&&d.x<=w&&d.y>0&&d.y<=h),'art outside')
 ensure16(document.querySelectorAll('#under13 button,#under13 a').length===0&&getComputedStyle($('under13')).pointerEvents==='none','blocked')
 const gate=document.querySelector('.arch6'),field=stage.getBoundingClientRect()
 const area=gate.getBoundingClientRect(),left=area.left-field.left,top=area.top-field.top
 // The hit box center is 49% of the sprite height above its baseline.
 const point=passage16(w,h,port)
 ensure16(Math.abs(point.ax-left-area.width/2)<1&&Math.abs(point.ay-top-area.height*.99)<1,'arch')
 ensure16(Math.abs(point.ax/w-(port?.81:.905))<.023&&Math.abs(point.ay/h-(port?.843:.59))<.021,'lane')
 const sign=gate.querySelector('span').getBoundingClientRect()
 ensure16(sign.bottom-area.top<area.height*.74,'no path visible')
 ensure16(document.querySelectorAll('#hits6 .bed').length===16&&document.querySelectorAll('#hits6 .house6').length===3,'targets')
 ensure16(document.querySelectorAll('#hits6 .cub6,#hits6 .arch6').length===2,'landmarks')
 showWorld6()
 ensure16($('under13').firstElementChild===terrain&&stamp===JSON.stringify(terrain.wgScenery),'terrain rebuilt')
 ensure16(JSON.stringify(S)===snapshot&&Save06.valid(S),'state mutation')
}
for(const tone of ['#73edff','#ffcf49']){
 const v=winglight16(tone)
 ensure16(v.frames.length===12&&v.sheet.width===1152&&v.sheet.height===96&&v===winglight16(tone),'flight')
}
reset('mid');home()
console.info('ENV16 checks',checked16)

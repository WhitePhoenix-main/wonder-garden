// Выполните в консоли dist/checks.html без #qa. Формат выбирается размером окна.
// После сообщения о готовности сделайте снимок окна с масштабом 100%.
// await capture13('early'), await capture13('mid') или await capture13('late').
async function capture13(state){
 if(!window.WG06_TEST||location.hash==='#qa')throw Error('Откройте dist/checks.html без #qa')
 if(!['early','mid','late'].includes(state))throw Error('Неизвестное состояние')
 await document.fonts.ready
 stage.classList.add('reduced')
 reset(state==='early'?'start':state)
 stopGuide()
 home()
 const wait=ms=>new Promise(r=>setTimeout(r,ms))
 const stop=performance.now()+20000
 await wait(620)
 while(!render6.stats().ready){
  if(performance.now()>stop)throw Error('Загрузка сцены не завершилась')
  await wait(75)
 }
 const ground=document.querySelector('#under13 img')
 if(ground)await ground.decode()
 const info=render6.stats()
 if(info.failed||!Save06.valid(S))throw Error('Снимок отменён')
 let stateId=0
 for(const x of JSON.stringify(S,(key,val)=>key==='checkpoint'?0:val)){
  stateId=(Math.imul(stateId,31)+x.charCodeAt(0))>>>0
 }
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
 console.info('Кадр готов',{state,stateId,width:innerWidth,height:innerHeight,dpr:devicePixelRatio})
}

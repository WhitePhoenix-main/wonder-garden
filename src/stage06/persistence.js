;(()=>{
// Stage 06 UI adapter over the main game persistence. No second game state.
const key=import.meta.env.DEV&&location.search.includes('debug=1')?'wonder-garden.dev.v1':'wonder-garden.save.v1';
const modeKey=key+'.scene',manualKey=key+'.before-import';
const scratch=new Map();
const volatile={getItem:k=>scratch.get(k)??null,setItem:(k,v)=>scratch.set(k,String(v))};
const access=()=>QA ? volatile : window.localStorage;
const vault=createPersistence(access,key);
const warning={
  future:'Сохранение из более новой версии защищено от перезаписи.',
  damaged:'Сохранение повреждено. Автозапись приостановлена.',
  otherTab:'Сад изменён в другой вкладке. Скачайте свою копию или перезагрузите страницу.',
  unavailable:'Браузер не разрешает сохранение. Скачайте файл, чтобы продолжить позднее.',
  recovered:'Сад восстановлен из запасной копии.',
  invalid:'Не удалось проверить текущее состояние. Предыдущее сохранение в безопасности.'
};
let loaded=false, inactive=false, fault='', lastMessage='', report=null, lastWrite=0, readOnly=false;
const now=()=>Date.now();
function valid(value){try{return validState(value)}catch{return false}}
function parse(text){
  if(typeof text!=='string'||!text||text.length>16*1024*1024)return null;
  try{
    const raw=JSON.parse(text,(k,v)=>{
      if(k==='__proto__'||k==='constructor'||k==='prototype'||/[<>]/.test(k)||typeof v==='string'&&/[<>]/.test(v))throw Error();
      return v;
    });
    return parseSave(JSON.stringify(raw?.type==='WG-UX-05'?raw.state:raw));
  }catch{return null}
}
function status(){return fault||vault.warning||'ok'}
function tell(){
  const msg=warning[status()];
  if(msg&&lastMessage!==msg){lastMessage=msg;toast(msg)}
  if(!msg)lastMessage='';
}
function keepMode(){
  try{access().setItem(modeKey,scenario==='start'?'start':'mid')}catch{/* garden JSON is independent */}
}
function save(){
  if(readOnly||!loaded||inactive||!S||vault.warning==='otherTab')return false;
  if(!valid(S)){fault='invalid';tell();return false}
  fault='';
  const stamp=now();
  S.passive.checkpoint=Math.max(S.passive.checkpoint??0,stamp);
  const ok=vault.save(S);
  if(ok){lastWrite=stamp;keepMode()}
  tell();
  return ok
}
function encode(){
  if(!valid(S))return null;
  const copy=structuredClone(S);
  copy.passive.checkpoint=Math.max(copy.passive.checkpoint??0,now());
  return JSON.stringify(copy,null,2)
}
function download(){
  const json=readOnly?vault.exportData(S):encode();
  if(!json){toast(warning.invalid);return}
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));
  a.download='Wonder_Garden_'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000)
}
function activate(next,mode,fromFile){
  stopGuide();closePop(false);pick=null;trail=[];mapTab='valley';S=next;
  scenario=S.plots.length>16?'late':mode==='start'?'start':'mid';
  const menu=$('scenario');
  if(menu)menu.value=menu.querySelector('option[value="'+scenario+'"]')?scenario:'mid';
  Object.assign(book,{s:S.planted[0]||'radish',show:false,tab:'plants',rank:'',filter:'',tier:'',q:'',status:'',sub:'plant',pos:0});
  bag={tab:'seeds',q:'',fav:false};
  WG.beginObservation(S);
  window.resetTrade?.();window.resetLab?.();window.resetHelper?.();window.resetDev?.();
  syncAudio();home();
  if(!S.tutorialSkipped&&!S.firstHarvest&&S.planted.length===0&&scenario==='start'&&!fromFile)startGuide();
}
function summary(){
  if(!report)return '';
  const items=[['Созрело',report.ready],['Опыты',report.experiments],['Плоды',report.fruit],['Семена',report.seeds],['Монеты',report.coins]];
  return items.filter(([,v])=>v>0).map(([k,v])=>k+' '+fmt(v)).join(' · ')
}
function resume(first=false){
  if(!loaded||readOnly||vault.warning==='otherTab'||document.hidden)return;
  inactive=false;
  if(!valid(S)){fault='invalid';tell();return}
  const stamp=now();
  report=vault.resume(S,stamp);
  if(!vault.warning||vault.warning==='recovered'){lastWrite=stamp;keepMode()}
  if(!first||report)render();
  if(report)toast('Пока вас не было · '+summary());
  tell()
}
function pause(){
  if(inactive)return;
  save();inactive=true
}
function backup(){
  try{const b=parse(access().getItem(manualKey));return b&&b!=='future'?b:null}catch{return null}
}
function apply(next){
  if(!valid(next)||readOnly||vault.warning==='otherTab'){toast('Не удалось заменить сад.');return false}
  const stamp=now();
  // Imported files are exact snapshots, never a second source of offline earnings.
  next.passive.checkpoint=stamp;
  const previous=encode();
  if(previous){
    try{access().setItem(manualKey,previous)}catch{
      if(!vault.warning){toast('Недостаточно места для запасной копии. Сад сохранён без изменений.');return false}
    }
  }
  const ok=vault.save(next,true);
  if(!ok&&vault.warning!=='unavailable'){tell();return false}
  if(ok)lastWrite=stamp;
  fault='';report=null;
  activate(next,!next.sold?'start':'mid',true);
  if(ok)keepMode();
  toast(ok?'Сад загружен из файла':'Сад загружен на время сеанса. Скачайте файл перед выходом.');
  return true
}
function confirmFile(next,isBackup=false){
  if(!next||next==='future'){toast(next==='future'?'Для этого файла нужна более новая версия игры.':'Файл повреждён или имеет другой формат. Текущий сад сохранён.');return}
  const facts=`<p>Монеты · ${fmt(next.coins)}　Виды · ${next.planted.length}/12</p><p>Грядки · ${next.plots.filter(p=>p.open).length}/${next.plots.length}</p>`;
  confirmIt(isBackup?'Вернуть предыдущий сад?':'Открыть сохранение?',facts+
    '<p>Файл заменит сад этой версии. Время до импорта не принесёт повторных наград.</p>'+
    (vault.warning==='unavailable'?'<p>Изменения останутся только до закрытия вкладки.</p>':''),()=>apply(next),'Открыть')
}
function choose(){
  const file=document.createElement('input');
  file.type='file';file.accept='.json,application/json';
  file.addEventListener('change',async()=>{
    const f=file.files?.[0];if(!f)return;
    if(f.size>16*1024*1024){toast('Слишком большой файл сохранения.');return}
    try{confirmFile(parse(await f.text()))}catch{toast('Не удалось прочитать файл.')}
  },{once:true});
  file.click()
}
function panel(){
  const unavailable=readOnly||vault.warning==='otherTab';
  const date=lastWrite?new Date(lastWrite).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'';
  const label=warning[status()]||'Автосохранение включено'+(date?' · '+date:'');
  pop('Сохранения',`<p><b>${label}</b></p>
    <p>Сад автоматически сохраняется в этом браузере. Для переноса на другое устройство скачайте JSON.</p>
    ${summary()?'<p>За время отсутствия · '+summary()+'</p>':''}
    ${btn('save06export','Скачать сад','primary')+btn('save06import','Загрузить из файла','',unavailable)}
    ${backup()?btn('save06backup','Вернуть сад до импорта','flat',unavailable):''}`)
}
window.Save06=Object.freeze({save,download,choose,panel,status,valid,parse,encode,canPlay:()=>!readOnly&&vault.warning!=='otherTab',get report(){return report}});
const existing=vault.load();
readOnly=['future','damaged'].includes(vault.warning);
if(vault.hasGarden){
  let mode='mid';try{mode=access().getItem(modeKey)}catch{}
  activate(existing,mode,false);stopGuide();go('menu')
}
loaded=true;
if(existing.lang==='en'&&!QA&&!new URLSearchParams(location.search).has('twilight')){location.replace(import.meta.env.BASE_URL+'classic.html');return}
if(!document.hidden)resume(true);else inactive=true;
tell();
document.addEventListener('click',event=>{
  const action=event.target.closest?.('button')?.dataset.act;
  switch(action){
    case 'save06':panel();return;
    case 'save06export':download();return;
    case 'save06import':choose();return;
    case 'save06backup':confirmFile(backup(),true);return
  }
  if(event.target.closest?.('button,canvas'))queueMicrotask(save)
});
document.addEventListener('change',()=>queueMicrotask(save));
window.addEventListener('storage',event=>{
  if(event.key===key||event.key===null){
    vault.markExternal(event.newValue);
    tell()
  }
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else if(inactive)resume()});
window.addEventListener('pagehide',pause);
window.addEventListener('pageshow',()=>{if(inactive&&!document.hidden)resume()});
setInterval(()=>{if(!document.hidden&&!inactive)save()},5000);


})();

import type {GameState} from '../domain/model'
import {progress} from '../application'
import {btn,img,lang,t,time,type Page} from './kit'

export function resources(s:GameState){
 const format=(n:number,key:string)=>{
  const exact=n.toLocaleString(lang)
  const compact=n<1000?exact:new Intl.NumberFormat(lang,{notation:'compact',maximumFractionDigits:1}).format(n).replace(/\s/g,'').replace('тыс.','т.')
  return img('rc3-'+key,42)+'<span title="'+exact+'">'+compact+'</span>'
 }
 return btn('bonus',format(s.coins,'coin')+'<b aria-hidden="true">+</b>','','money coins')+btn('knowledge',format(s.leaves,'leaf'),'','money leaves')
}

export function coinOffer(s:GameState,available:boolean,busy:boolean){
 const {ad}=progress
 const reason=busy?t('Идёт показ…','Playing…'):
  !available?t('Сейчас нет доступных видео.','No videos are available right now.'):
  s.ads>=ad.limit?t('На сегодня все награды получены.','All video rewards claimed for today.'):
  s.active<s.adAt?t('Следующее видео через ','Next video in ')+time(s.adAt-s.active):''
 return `<div class="paper center coinOffer">
  ${img('rc3-chest',112)}
  <h2>+${ad.coins} ${img('rc3-coin',36)}</h2>
  ${reason?'<p role="status">'+reason+'</p>':btn('reward','<i aria-hidden="true"></i>'+t('Смотреть рекламу','Watch ad'),'','primary')}
  <div class="row">${btn('market',t('Продать урожай','Sell produce'),'sell')}${btn('market',t('Заказы','Orders'),'orders')}</div>
 </div>`
}

const tabs=[['market','shop'],['lab','potion'],['garden','home'],['book','book'],['bag','bag']] as const
export function dock(s:GameState,page:Page,title:(id:Page)=>string,action=''){
 return '<nav class="'+(action?'playDock':'tabsDock')+'" aria-label="'+t('Разделы','Sections')+'">'+tabs.map(([id,key])=>{
  if(id==='garden'&&action)return action
  const count=id==='lab'?s.jobs.filter(j=>j.end<=s.time).length:0
  return btn(id,img('rc3-'+key,86)+'<span>'+title(id)+'</span>'+(count?'<b class="count">'+count+'</b>':''),'','item'+(page===id?' current':''))
 }).join('')+'</nav>'
}

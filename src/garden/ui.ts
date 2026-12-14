import * as g from './api'
import type {Command,GameState,Profile,Species,Plant,SeedPack,Positive,Letter} from '../game/model'
export {g}
export type {Command,GameState,Profile,Species,Plant,SeedPack}
export type Page='field'|'seed'|'plant'|'plot'|'lab'|'parents'|'history'|'study'|'discovery'|'bag'|'fruit'|'market'|'orders'|'store'|'nursery'|'assign'|'production'|'book'|'notes'|'folios'|'mail'|'medals'|'grow'|'decor'|'travel'|'helper'|'settings'|'confirm'|'guide'|'reward'|'home'
export type Go=(page:Page)=>void
export type Run=(cmd:Command,page?:Page)=>boolean
export interface View {
 s:GameState; page:Page; go:Go; run:Run; back:()=>void; notify:(msg:string)=>void
 plot:number; recipe:number; study:boolean; parents:number[]; slot:number; focus:Species; pack?:SeedPack
 move?:number; returning?:number; target?:SeedPack; gift?:SeedPack; newly?:boolean; prize?:string
 decorSlot?:string; detail:boolean; quiet:boolean; labels:boolean; warning:string; mobile:boolean
 reward?:(()=>void); setting:(action:string)=>void; confirm?:(()=>void); question?:string
}
export let en=false
export function locale(lang:string){en=lang==='en'}
export const t=(ru:string,eng:string)=>en?eng:ru
export const name=(id:Species)=>en?g.speciesInfo[id].nameEn:g.speciesInfo[id].nameRu
export const img=(id:string,cls='')=>`<img draggable="false" alt="" class="${cls}" src="./${id}.webp">`
export const coin=(n:number)=>`<span class="money">${img('coin')}${n.toLocaleString(en?'en-US':'ru-RU')}</span>`
export const leaves=(n:number)=>`<span class="money">${img('leaf')}${n}</span>`
export const percent=(v:number)=>v>0&&v<.001?'<0.1%':Number((v*100).toFixed(1))+'%'
export const meter=(n:number,max:number)=>`<progress value="${Math.min(n,max)}" max="${max}"></progress>`
export const time=(n:number)=>Math.ceil(Math.max(0,n))+t(' с','s')
export const line=(...contents:(string|false|undefined|null|0)[])=>contents.filter(Boolean).join(' · ')
const handlers=new Map<string,()=>void>()
let section='w', count=0
export function begin(part:string){
 section=part;count=0
 for(const key of handlers.keys())if(key.startsWith(part+':'))handlers.delete(key)
}
export function activate(b:HTMLButtonElement){handlers.get(b.dataset.act!)?.()}
export function btn(label:string,act:()=>void,cls='action',id='',aria='',extra=''){
 const key=section+':'+(++count)
 handlers.set(key,act)
 return `<button type="button" class="${cls}" data-act="${key}" ${id?'data-id="'+id+'"':''} ${aria?'aria-label="'+aria+'"':''} ${extra}>${label}</button>`
}
export const nav=(v:View,p:Page,text:string,cls='action teal')=>btn(text,()=>v.go(p),cls,p)
export const cmd=(v:View,c:Command,text:string,p?:Page,cls='action',id:string=c.type)=>btn(text,()=>v.run(c,p),cls,id)
export const row=(image:string,title:string,sub:string,controls='',cls='')=>`<article class="row ${cls}">${image?img(image,'thumb'):''}<div class="copy"><strong>${title}</strong><div>${sub}</div></div>${controls?'<div class="buttons">'+controls+'</div>':''}</article>`
export const bar=(...x:string[])=>'<div class="bar">'+x.join('')+'</div>'
export const tip=(text:string)=>'<div class="tip">'+text+'</div>'
export const title=(text:string)=>'<h3>'+text+'</h3>'
export const tab=(v:View,items:[Page,string][])=>`<nav class="tabs">${items.map(([p,text])=>nav(v,p,text,p===v.page?'selected':'')).join('')}</nav>`
export const toggle=(v:View,c:Command,label:string,on:boolean,id='')=>btn(label+' '+(on?'✓':'–'),()=>v.run(c),on?'action teal':'action gold',id)
export function ask(v:View,text:string,yes:()=>void){v.question=text;v.confirm=yes;v.go('confirm')}
export const rarity=(r:Profile['rarity'])=>(en?['Common','Uncommon','Rare','Epic','Legendary']:['Обычное','Необычное','Редкое','Эпическое','Легендарное'])[g.rarities.indexOf(r)]
export const trait=(id:Positive|NonNullable<Profile['minus']>)=>({
 hardy:t('Долголетие','Hardy'),early:t('Скороспелость','Early'),fruitful:t('Урожайность','Fruitful'),seedy:t('Семена','Seeds'),quality:t('Качество','Quality'),stable:t('Стабильность','Stable'),aura:t('Сильная аура','Strong aura'),
 fragile:t('Хрупкость','Fragile'),slow:t('Медленный рост','Slow'),small:t('Мелкие плоды','Small fruit'),sparse:t('Мало семян','Sparse'),unfruitful:t('Неурожай','Low yield')
})[id]
export const genome=(p:Profile)=>line(`<b class="${p.rarity}">${rarity(p.rarity)}</b>`,...g.traits(p).map(trait),p.minus&&'<span class="bad">'+trait(p.minus)+'</span>')
export const letterName=(id:Letter)=>({
 parcel:t('Продай первый урожай','Sell your first harvest'), sunrise:t('Посади клубнику после продажи','Plant a strawberry after a sale'),gold:t('Посади солнечную клубнику','Plant a sunberry'),branches:t('Выведи три гибрида и посади их','Plant three different hybrids'),orchard:t('Выполни три заказа','Complete three orders'),rainbow:t('Собери 20 отметок','Collect 20 stamps'),valley:t('Открой Лунную долину','Open Moon Valley'),crown:t('Собери все 60 отметок','Collect all 60 stamps')
})[id]
export function issue(code:string){
 const dict:Record<string,string>={
 noCoins:t('Мало монет. Продай урожай или выполни заказ.','Sell crops or deliver orders to earn more coins.'),
 noLeaves:t('За новые виды и заказы дают листья.','Grow new species or fill orders for leaves.'),
 basketFull:t('Корзина полна. Загляни на рынок.','Basket full. Visit the market.'),
 parentBusy:t('Родитель занят опытом','Parent busy'),parentsBusy:t('Дождись конца опыта','Wait for the experiment'),
 crossSlotsFull:t('Забери результат в лаборатории','Collect a result to free a lab slot'),
 researchUnavailable:t('Проверь требования рецепта','Check recipe requirements'),
 protectedItem:t('Сними защиту в рюкзаке','Remove protection in the bag'),
 seedReserved:t('Этот запас защищён','Stock reserved'),orderReserved:t('В запасе для заказа','Reserved for orders'),
 hireFirst:t('Сначала найми Листика','Hire Leafy first'),firstSale:t('Сначала продай урожай','Sell a crop first'),
 nurseryLocked:t('Сначала выведи гибрид','Breed a hybrid first'),decorLocked:t('Посади первый гибрид','Plant a hybrid first'),
 notAdjacent:t('Выбери участок рядом с грядкой','Choose land next to a bed'), noSeeds:t('Семена закончились','Out of seeds'),
 lastProfile:t('Это последний образец сорта','Last sample of this variety'),lastHybrid:t('Сохрани хотя бы один образец','Keep one sample'),
 notReady:t('Нет доступного урожая','No crops ready'),itemChanged:t('Запасы изменились. Проверь ещё раз.','Stock changed. Check again.'),
 occupied:t('Сначала освободи грядку','Empty the bed first'),developmentPrerequisite:t('Нужно предыдущее улучшение','Get the previous upgrade first'),
 bridgeDevelopment:t('Открой «Горизонты» в развитии','Unlock Horizons in Growth'),bridgeProgress:t('Выполни условия открытия долины','Meet the valley requirements'),
 seedLocked:t('Сначала открой вид','Unlock this species first'),replacementLocked:t('Выбери пустую грядку','Choose an empty bed'),
 sunRest:t('Луч пока восстанавливается','Sunbeam is recharging'),stallLocked:t('Повысь уровень рынка','Upgrade the market')
 }
 return dict[code]??t('Сейчас это действие недоступно','Action unavailable right now')
}
export const status=(s:GameState,id:Species)=>g.isHybrid(id)?t('Гибрид','Hybrid'):g.seedUnlocked(s,id)?t('В продаже','In store'):id==='moonflower'?t('Посади чернику','Plant blueberry'):id==='clover'?t('Получи гибрид','Breed a hybrid'):t('Посади клубнику','Plant strawberry')
export function chooseSeed(v:View,pack:SeedPack){
 v.move=v.returning=undefined;v.target=pack
 v.go('field')
}
export function openRecipe(v:View,id:Species){
 v.recipe=Math.max(0,g.breedingRecipes.findIndex(r=>r.result===id));v.study=false;v.parents=[];v.go('lab')
}

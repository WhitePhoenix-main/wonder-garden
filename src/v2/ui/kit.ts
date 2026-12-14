import type {GameState, Genome} from '../domain/model'
import {P} from '../domain/model'
import type {Command} from '../application'

export type Page='menu'|'garden'|'lab'|'market'|'book'|'bag'|'journal'|'helper'|'nursery'|'settings'|'knowledge'|'map'|'decor'|'bed'|'offline'|'discovery'|'guide'|'awards'|'backup'|'bonus'
export interface View {
 s:GameState
 page:Page
 lang:'ru'|'en'
 reward:boolean
 go:(page:Page,arg?:string)=>void
 run:(command:Command,success?:string)=>boolean
 confirm:(message:string,action:()=>void)=>void
 toast:(message:string)=>void
 sow:(genome:Genome)=>void
 place:(id:number)=>void
}
export let lang:'ru'|'en'='ru'
export function language(l:'ru'|'en'){lang=l}
export const t=(ru:string,en:string)=>lang==='ru'?ru:en
export const name=(species:string)=>P[species].name[lang]
export const regionName=(region:string)=>region==='twilight'?t('Сумеречный сад','Twilight Garden'):region==='valley'?t('Цветочная долина','Flower Valley'):t('Лунный лес','Moonwood')
export const rarity=(n:number)=>t('Обычный|Необычный|Редкий|Эпический|Легендарный','Common|Uncommon|Rare|Epic|Legendary').split('|')[n]
const words:Record<string,[string,string]>={
 early:['Скороспелость','Early growth'],rebloom:['Повторное цветение','Rebloom'],fruitful:['Урожайность','High yield'],seedy:['Семена','Seed bonus'],quality:['Качество','Quality'],stable:['Устойчивость','Stable'],aura:['Сильная аура','Strong aura'],
 slow:['Медленный рост','Slow growth'],weak_bloom:['Слабое цветение','Weak bloom'],unfruitful:['Скудный урожай','Low yield'],small:['Мелкие плоды','Small fruit'],sparse:['Мало семян','Sparse seeds'],
 earth:['Земля','Earth'],solar:['Солнце','Solar'],lunar:['Луна','Lunar'],water:['Вода','Water'],forest:['Лес','Forest'],crystal:['Кристалл','Crystal'],fire:['Огонь','Fire'],shadow:['Тень','Shadow'],astral:['Звёзды','Astral'],
 growth:['Рост','Growth'],regrowth:['Цветение','Bloom'],fertility:['Плодовитость','Fertility']
}
export const trait=(id:string)=>words[id]?t(...words[id]):id
export const genome=(g:Genome)=>[rarity(g.rarity),...g.traits.map(trait),g.defect&&trait(g.defect)].filter(Boolean).join(' · ')
export const esc=(str:string)=>str.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const time=(seconds:number)=>{const n=Math.max(0,Math.ceil(seconds));return n>=3600?Math.floor(n/3600)+t(' ч ',' h ')+Math.floor(n%3600/60)+t(' мин',' min'):n>=60?Math.floor(n/60)+':'+String(n%60).padStart(2,'0'):n+t(' с',' s')}
const interfaceArt=new Set('garden genetics shop book bag gear coin leaf map journal hammer m6-lens time basket trophy m5-sow star lock mail trowel shield fruit seed done play heart up move music bell seeds flaskR2 flower nursery lamp treasure'.split(' '))
export const art=(key:string)=>'./'+(interfaceArt.has(key)?'rc2-':'')+key+'.webp'
export const img=(key:string,size=36)=>`<img class="art" src="${art(key)}" width="${size}" height="${size}" draggable="false" alt="">`
export const plantKey=(id:string,stage='ripe',rank=0)=>'plants/'+id+'-'+(stage==='ripe'&&rank>=2?(rank===4?'legend':'rare'):stage)
export const plant=(id:string,stage:'seed'|'fruit'|'sprout'|'young'|'adult'|'ripe'='ripe',size=80,rank=0)=>`<span class="botanical rank${rank}" style="width:${size}px;height:${size}px">${img(plantKey(id,stage,rank),size)}${rank>0&&rank<4?img(['','spark','butterfly','halo'][rank],size):''}</span>`
export const btn=(act:string,label:string,arg:string|number='',cls='',disabled=false)=>`<button type="button" class="btn ${cls}" data-act="${act}" data-arg="${esc(String(arg))}" ${disabled?'disabled':''}>${label}</button>`
export const price=(n:number)=>img('coin',22)+n.toLocaleString(lang)
export const roman=(n:number)=>['–','I','II','III','IV','V'][n]


export function meter(n:number,max:number){
 return '<span class="meter" aria-hidden="true"><i style="width:'+Math.min(100,n*100/max)+'%"></i></span>'
}

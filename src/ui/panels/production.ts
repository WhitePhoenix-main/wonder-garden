import type { Lang, Result } from '../../game/model'
import type { ReturnReport } from '../../game/offline'
import type { UIActions } from '../../runtime/presentation'
import { uiIcon } from '../art'
import './production.css'

const copy={
  ru:{title:'Пока вас не было',away:'Вне игры',processed:'Учтено питомником',worked:'Время производства',fruit:'Плоды',seed:'Семена',
    coins:'Монеты оптом',spent:'Потрачено семян',experiments:'Готовые опыты и клоны',ripe:'Созрело растений в саду',close:'В сад',
    storage:'К хранилищу',minutes:'мин',hour:'ч',full:'Хранилище заполнено',protected:'Экземпляр защищён',
    reserve:'Семена защищены или в резерве',empty:'Закончились семена',production:'Производство'},
  en:{title:'While you were away',away:'Time away',processed:'Nursery time credited',worked:'Production time',fruit:'Fruit',seed:'Seeds',
    coins:'Wholesale coins',spent:'Seeds sown',experiments:'Experiments and clones ready',ripe:'Garden plants ripened',close:'Back to garden',
    storage:'Go to storage',minutes:'min',hour:'h',full:'Storage is full',protected:'Plant is protected',
    reserve:'Seeds are protected or reserved',empty:'Out of seeds',production:'Production'}
}

export function productionAction(event:Event,actions:UIActions):Result|undefined {
  if (!(event.target instanceof Element)) return
  const button=event.target.closest<HTMLButtonElement>('button[data-production]')
  if (!button) return
  const group=button.closest<HTMLElement>('[data-production-slot]')
  if (!group) return
  const slot=Number(group.dataset.productionSlot)
  switch(button.dataset.production) {
    case 'stop': return actions.command({type:'assignProduction',slot,assignment:null})
    case 'out': return actions.command({type:'moveProduction',slot,id:Number(button.dataset.id),direction:'out'})
    case 'in': return actions.command({type:'moveProduction',slot,id:Number(group.querySelector<HTMLSelectElement>('[data-production-plant]')?.value),direction:'in'})
  }
}

export function showReturnReport(report:ReturnReport,lang:Lang,openNursery?:()=>void):void {
  const w=copy[lang]
  const time=(seconds:number)=>{
    if (seconds<60) return Math.ceil(seconds)+(lang==='ru'?' с':' s')
    const minutes=Math.floor(seconds/60), hours=Math.floor(minutes/60)
    return [hours?hours+' '+w.hour:'',minutes%60?minutes%60+' '+w.minutes:''].filter(Boolean).join(' ')
  }
  document.querySelector('.return-report')?.remove()
  const modal=document.createElement('dialog')
  modal.className='return-report'
  modal.setAttribute('aria-labelledby','return-report-heading')
  const row=(label:string,value:number|string,icon?:string)=>value
    ? `<dt>${icon?uiIcon(icon):''}${label}</dt><dd>${value}</dd>` : ''
  const stops=[...new Set(report.stops)].filter(s=>s==='empty'||s==='reserve'||s==='full'||s==='protected')
  modal.innerHTML=`<h2 id="return-report-heading">${w.title}</h2><dl>
    ${row(w.away,time(report.absent))}${row(w.processed,time(report.processed))}${row(w.worked,report.workedSeconds?time(report.workedSeconds):0)}</dl>
    <h3>${w.production}</h3><dl>
    ${row(w.fruit,report.fruit,'harvest')}${row(w.seed,report.seeds,'seeds')}${row(w.coins,report.coins,'coin')}
    ${row(w.spent,report.spent,'seeds')}${row(w.experiments,report.experiments,'genetics')}${row(w.ripe,report.ready,'harvest')}
    </dl>${stops.length?`<p>${stops.map(s=>w[s]).join(' · ')}</p>`:''}
    <form method="dialog"><button type="submit" value="garden" autofocus>${w.close}</button>
    ${openNursery&&(report.fruit||report.seeds||report.coins)?`<button type="submit" value="nursery">${w.storage}</button>`:''}</form>`
  modal.addEventListener('close',()=>{
    modal.remove()
    if(modal.returnValue==='nursery') openNursery?.()
  },{once:true})
  document.body.append(modal)
  modal.showModal()
}

import type { UIActions, WorldView } from '../runtime/presentation'

export function createTutorialOverlay(host:HTMLElement, actions:UIActions) {
  let current:HTMLElement|null=null

  function render(view:WorldView) {
    const card=host.querySelector<HTMLElement>('.tutorial-card')
    if (card===current) return
    current=card
    host.querySelectorAll('.tutorial-world-ring').forEach(ring=>ring.remove())
    if (!card || card.closest('[inert]')) return
    const selector=card.dataset.tutorialSelector
    const step=card.dataset.tutorialId
    const stage=card.closest('.wg03')
    if (stage && card.classList.contains('tutorial-inline')) {
      const target=selector ? stage.querySelector(selector) : null
      const pane=target?.closest('[data-stage-scroll]:not([data-stage-scroll="main"])') ??
        stage.querySelector('.wg04-side,[data-stage-scroll="right"],.wg03-main')
      pane?.prepend(card)
    }

    const outline=(getBounds:()=>DOMRect|null, target?:()=>Element|null, label?:string, donor=false) => {
      const ring=document.createElement('div')
      ring.className='tutorial-world-ring'+(target?' tutorial-control-ring':'')+(donor?' tutorial-donor-ring':'')
      ring.setAttribute('aria-hidden','true')
      if (label) {
        const name=document.createElement('span')
        name.textContent=label
        ring.append(name)
      }
      host.append(ring)
      const follow=()=>{
        if (card!==current || !card.isConnected || !ring.isConnected) {ring.remove();return}
        const bounds=getBounds()
        const hidden=!!document.querySelector('dialog[open],.wg03-result,.wg03-dialog,.settings-panel,.reset-panel')
        if (bounds && bounds.width>0 && bounds.height>0 && !hidden) {
          const x=bounds.left+bounds.width/2
          const y=bounds.top+bounds.height/2
          const hit=document.elementFromPoint(x,y)
          if (target ? hit && target()?.contains(hit) : hit instanceof HTMLCanvasElement) {
            Object.assign(ring.style,{display:'block',left:bounds.left+'px',top:bounds.top+'px',width:bounds.width+'px',height:bounds.height+'px'})
            requestAnimationFrame(follow)
            return
          }
        }
        ring.style.display='none'
        requestAnimationFrame(follow)
      }
      requestAnimationFrame(follow)
    }

    const ru=view.state.lang==='ru'
    if (card.dataset.tutorialPlot!==undefined) {
      const index=Number(card.dataset.tutorialPlot)
      outline(()=>actions.worldTutorialBounds(index),undefined,card.dataset.tutorialDonor===undefined?undefined:ru?'Мать':'Mother')
    }
    if (card.dataset.tutorialDonor!==undefined) {
      const index=Number(card.dataset.tutorialDonor)
      outline(()=>actions.worldTutorialBounds(index),undefined,ru?'Донор':'Donor',true)
    }
    if (selector) {
      const field=()=> {
        const preferred=step==='first-sale' ? host.querySelector<HTMLElement>('[data-action="stage04-trade"]') : null
        return preferred || [...host.querySelectorAll<HTMLElement>(selector)].find(element=>element.getClientRects().length>0) || null
      }
      outline(()=>field()?.getBoundingClientRect()??null,field)
    }
  }

  return {render}
}

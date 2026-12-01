import assert from 'node:assert/strict'

const viewports = [
  [1920,1080],[1366,768],
  [844,390],[932,430],[667,375],
  [390,844],[430,932],[360,640],
]

export async function gardenVisualMatrix(browser) {
  const {viewport,load,referenceFixture,fixture,newPlant,parseSave,basketCapacity,
    screenshot,evaluate,click,action,escape,drag,project,plotPosition,bed,visibility,
    canvasTap,harvestMarker,saved,send,captureChecks,mode}=browser
  const inspect='[data-action="inspect-mode"]'
  const quick='.quick-garden-actions > summary'
  const key=name=>`${name}-${width}x${height}`
  let width, height

  function planted(all,ready) {
    const state=referenceFixture()
    const species=['sunflower','moonflower','blueberry','solar_strawberry']
    state.planted=[...new Set([...state.planted,...species])]
    state.plots.forEach((plot,i)=>{
      if (all) plot.open=true
      if (!plot.open) return
      const plant=newPlant(state.nextId++,species[i%species.length])
      Object.assign(plant,{mature:true,progress:ready?1:.82,readySince:ready?0:null})
      plot.plant=plant
    })
    assert.ok(parseSave(JSON.stringify(state)), 'The visual fixture must pass save validation')
    return state
  }
  const large=fixture()
  large.state.coins=987_654_321_012
  large.addFruit(basketCapacity(large.state)-24)
  assert.ok(parseSave(JSON.stringify(large.state)))
  const hudAnchors=()=>evaluate(`[...document.querySelectorAll('.s05-hud :is(.stat.basket,.top-actions)')].map(e=>{
    const r=e.getBoundingClientRect()
    return [Math.round(r.left),Math.round(r.right),Math.round(r.top)]
  })`)

  for (const [w,h] of viewports) {
    width=w; height=h
    await viewport(w,h,h<=500 || w<h)
    const report={viewport:`${w}×${h}`,issues:[]}
    captureChecks.push(report)
    async function probe(label,fn) {
      try { await fn() }
      catch(error) { report.issues.push(`${label}: ${error.message.split('\n')[0]}`) }
    }

    await load(null)
    await screenshot(key('tutorial'))
    await load(referenceFixture())
    const defaultHud=await hudAnchors()
    await screenshot(key('reference'))
    await probe('selected and plant card',async()=>{
      await click(inspect)
      await bed(12)
      assert.match(await evaluate('document.querySelector(".plot-context")?.textContent'),/Клубника/)
      await screenshot(key('plant-card'))
      await escape()
      await action('center')
      await click(inspect)
      await bed(10)
      assert.match(await evaluate('document.querySelector(".plot-context")?.textContent'),/Пустая грядка/)
      await screenshot(key('selected'))
    })
    await escape()
    await action('center')
    await probe('shovel',async()=>{
      await action('shovel')
      assert.equal(await evaluate('document.querySelector("[data-action=shovel]").getAttribute("aria-pressed")'),'true')
      await screenshot(key('shovel'))
      await escape()
    })
    await probe('quick actions',async()=>{
      await click(quick)
      assert.equal(await evaluate('document.querySelector(".quick-garden-actions").open'),true)
      await screenshot(key('quick'))
      if(mode==='after') {
        await escape()
        assert.equal(await evaluate('document.querySelector(".quick-garden-actions").open'),false)
      } else await click(quick)
    })
    await escape()
    await action('center')
    await probe('bridge pan and recenter',async()=>{
      await drag({x:w*.66,y:h*.50},{x:w*.12,y:h*.50})
      await screenshot(key('bridge'))
      await action('center')
      await visibility(project(plotPosition(14)))
      await screenshot(key('center'))
    })

    await load(planted(false,false))
    await screenshot(key('all-available'))
    await load(planted(true,false))
    await screenshot(key('tall'))
    await probe('open beds in the home frame',async()=>{
      for (let i=0;i<16;i++) await visibility(project(plotPosition(i)))
    })
    await probe('selection among tall plants',async()=>{
      await click(inspect)
      await bed(9)
      assert.ok(await evaluate('!!document.querySelector(".plot-context")'))
    })
    const ready=planted(true,true)
    await load(ready)
    await screenshot(key('ready'))
    if(mode==='after') await probe('harvest in the fully ripe garden',async()=>{
      const target=7
      const plant=ready.plots[target].plant
      await canvasTap(project(harvestMarker(target,plant.species,h<=500 || w<h)))
      const actual=await saved()
      assert.equal(actual.plots[target].plant.lives,plant.lives-1)
      assert.deepEqual(actual.plots.map((plot,i)=>i===target?0:plot.plant.lives),
        ready.plots.map((plot,i)=>i===target?0:plot.plant.lives))
    })
    await load(large.state)
    await screenshot(key('resources'))
    await probe('large counters fit the header',async()=>{
      assert.ok(await evaluate(`(() => {
        const stats=document.querySelector('.s05-hud .stats')
        const settings=document.querySelector('.s05-hud .top-actions')
        return stats.getBoundingClientRect().right<=settings.getBoundingClientRect().left &&
          settings.getBoundingClientRect().right<=innerWidth &&
          [...stats.querySelectorAll('strong')].every(e=>e.scrollWidth<=e.clientWidth+1)
      })()`))
      if(mode==='after') assert.deepEqual(await hudAnchors(),defaultHud,'Counter changes shifted the HUD')
    })
  }
  if(mode==='after') {
    await viewport(390,844,true,2)
    await load(referenceFixture())
    assert.deepEqual(await evaluate(`(() => {
      const canvas=document.querySelector('#world canvas')
      return [canvas.width,canvas.height,canvas.clientWidth,canvas.clientHeight]
    })()`),[780,1688,390,844])
    await screenshot('retina-390x844')
    await click(inspect)
    await bed(12)
    assert.match(await evaluate('document.querySelector(".plot-context")?.textContent'),/Клубника/)
    await viewport(1366,768,false)
    await load(referenceFixture())
    const before=await screenshot('wheel-before-1366x768')
    await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:650,y:315,deltaX:0,deltaY:-140})
    assert.notEqual(await screenshot('wheel-zoom-1366x768'),before)
    await action('center')
    await bed(10)
    assert.ok(await evaluate('!!document.querySelector(".plot-context")'))
    assert.ok(captureChecks.every(item=>!item.issues.length),JSON.stringify(captureChecks,null,2))
  }
}

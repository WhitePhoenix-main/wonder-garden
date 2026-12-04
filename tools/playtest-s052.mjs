import assert from 'node:assert/strict'

export async function stage052Crossing({viewport,load,action,click,escape,evaluate,saved,screenshot,checks,command,bed,
  tutorialBed,until,send,speciesInfo,advance,experimentQuote,origin}) {
  const has=selector=>evaluate('!!document.querySelector('+JSON.stringify(selector)+')')
  const recipe='solar_strawberry:main'
  const saveKey='wonder-garden.save.v1'
  for (const [name,width,height,mobile] of [['desktop',1366,768,false],['portrait',390,844,true],['landscape',844,390,true]]) {
    if (process.env.WONDER_S052_FORMAT && name!==process.env.WONDER_S052_FORMAT) continue
    await viewport(width,height,mobile)
    await load(null)
    await tutorialBed()
    await action('seed','[data-seed="radish"][data-profile]')
    const starter=(await saved())?.plots.findIndex(plot=>plot.plant?.species==='radish')
    assert.ok(starter>=0,await evaluate('document.body.innerText.slice(0,1000)'))
    await until(async()=>(await saved())?.plots[starter].plant?.readySince!=null,'first harvest')
    await tutorialBed()
    await tutorialBed()
    await action('market')
    await action('stage04-product','[data-species="radish"]')
    await action('stage04-trade')
    await until(async()=>(await saved())?.sold,'first sale')
    const state=await saved()
    assert.ok(state.coins>0)

    // Advance the repetition between tutorial chapters through the public
    // commands, preserving this browser garden and its random stream.
    for(let i=0;i<100 && state.coins<480;i++){
      command(state,{type:'plant',plot:8,species:'radish'})
      advance(state,speciesInfo.radish.cycleSec)
      const plant=state.plots[8].plant
      command(state,{type:'harvest',plot:8,expectedId:plant.id,cycle:plant.lives})
      command(state,{type:'cleanup',plot:8,expectedId:plant.id})
      command(state,{type:'sell'})
    }
    assert.ok(state.coins>=480)
    command(state,{type:'plant',plot:8,species:'strawberry'})
    command(state,{type:'plant',plot:13,species:'sunflower'})
    command(state,{type:'plant',plot:12,species:'blueberry'})
    command(state,{type:'clear',plot:4})
    await load(state)
    await bed(5)
    await action('clear')
    await until(async()=>(await saved()).plots[5].open,'sixth garden bed')
    await action('garden-home')
    await action('genetics')
    await action('genetics-tab','[data-tab="recipes"]')
    await action('genetics-recipe','[data-id="'+recipe+'"]')
    await screenshot(name+'-recipe')
    await action('genetics-cross','[data-id="'+recipe+'"]')
    const current=await saved()
    const ids=[current.plots[8].plant.id,current.plots[13].plant.id]
    for(const [slot,id] of ids.entries()){
      await action('parent-picker','[data-slot="'+slot+'"]')
      await action('draft-parent','[data-id="'+id+'"]')
      if(slot===1) await screenshot(name+'-parents')
      await action('parent-apply')
    }
    const {quote}=experimentQuote(current,ids,recipe)
    assert.ok(quote)
    assert.ok((await evaluate('document.querySelector(".wg03-book").innerText')).includes(Math.round(100*quote.chance)+'%'))
    await action('cross-start')
    await until(()=>has('[data-cross-status="running"]'),'paid cross')
    const running=await saved()
    assert.equal(running.coins,current.coins-quote.cost)
    assert.equal(running.revealed.length,0)
    await screenshot(name+'-running')
    await send('Page.navigate',{url:'about:blank'})
    await until(()=>evaluate('location.href==="about:blank"'),'leave garden')
    await new Promise(resolve=>setTimeout(resolve,(running.crosses[0].readyAt-running.crosses[0].startsAt+1)*1000))
    await send('Page.navigate',{url:origin})
    await until(()=>has('[data-action="enter"]'),'return to menu')
    await action('enter')
    await until(async()=>await has('.return-report[open]') || await has('.garden-ui'),'loaded garden or return report')
    if(await has('.return-report[open]')) await click('.return-report button')
    await until(()=>has('.garden-ui'),'return to garden')
    assert.ok(await evaluate('JSON.parse(localStorage.getItem('+JSON.stringify(saveKey)+')).crosses.length===1'))
    await action('genetics')
    await action('genetics-tab','[data-tab="selection"]')
    await until(()=>has('[data-cross-status="ready"]'),'offline experiment result')
    await action('cross-collect')
    await until(()=>has('[data-result-kind="discovery"]'),'new species result')
    await screenshot(name+'-result')
    await action('plant-reward')
    await action('bed-picker')
    await bed(5)
    await until(async()=>(await saved()).planted.includes('solar_strawberry'),'plant Sunberry')
    if(await has('.plot-context')) await escape()
    await action('collection')
    await action('entry','[data-entry="solar_strawberry"]')
    assert.match(await evaluate('document.querySelector(".wg03-book").innerText'),/Солнечная клубника/)
    await screenshot(name+'-almanac')
    assert.ok(!(await evaluate('/опылён|опыление|резонанс/i.test(document.body.innerText)')))
    const complete=await saved()
    assert.equal(complete.crosses.length,1)
    assert.equal(complete.crosses[0].collected,true)
    checks.push(name+' '+width+'×'+height+': new garden, harvest, market, expansion, parent confirmation, paid experiment, reload and offline result, planting, Almanac')
  }
}

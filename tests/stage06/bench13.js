// Stage 06.13. Вставьте весь файл в консоль dist/checks.html без #qa.
// Окно должно оставаться активным. Включите анимацию, масштаб 100%.
// По умолчанию 20 с сада и 5 проходов по 6 разделам с возвратом в сад.
// Результат сохраняется в window.WG13_RESULT. Параметры для повтора
// можно задать заранее, например window.WG13_OPTIONS={seconds:60,rounds:10}.
// Отсутствие performance.memory отражается как null. Это JS-куча, не RSS.
// Для RSS на Linux нужен отдельный опрос VmRSS процесса WebKitWebProcess.
;(async () => {
  if (window.WG06_TEST !== true || location.hash === '#qa')
    throw Error('Откройте только dist/checks.html без #qa')
  const {seconds = 20, rounds = 5} = window.WG13_OPTIONS || {}
  if (![seconds, rounds].every(x => Number.isInteger(x) && x > 0)) throw Error('Проверьте параметры')
  if (document.hidden || stage.classList.contains('reduced') || matchMedia('(prefers-reduced-motion: reduce)').matches)
    throw Error('Для сравнения требуется активное окно с включённой анимацией')
  if (window.WG13_RUNNING) throw Error('Тест уже запущен')
  window.WG13_RUNNING = true
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
  const quantile = (items,p) => items.slice().sort((a,b) => a-b)[Math.floor(items.length*p)]
  const round = n => Math.round(n*100)/100
  const routes = ['market','genetics','nursery','bag','book','map']
  const result = {width:innerWidth,height:innerHeight,dpr:devicePixelRatio,seconds,rounds,routes,snapshots:[]}
  let interrupted = false, timer = null, live = false
  const interrupt = () => { interrupted = true }
  const check = test => { if (!test || interrupted) throw Error('Сбой теста или смена окна в разделе ' + route) }
  const ready = async () => {
    const deadline = performance.now() + 15000
    do {
      await frame()
      const r = render6.stats()
      check(!r.failed && performance.now() < deadline)
      if (r.ready && r.frames) break
    } while (true)
    check(route === 'garden' && document.querySelectorAll('#object6 canvas').length === 1)
  }
  function sample(phase) {
    const r = render6.stats(), heap = performance.memory?.usedJSHeapSize
    const mark = {phase,time_ms:Date.now(),frames:r.frames,objects:r.objects,textures:r.textures,
      failed:r.failed,nodes:document.getElementsByTagName('*').length,canvases:document.querySelectorAll('canvas').length,
      js_heap_mib:Number.isFinite(heap) ? round(heap/1048576) : null}
    check(r.ready && r.failed === 0 && Save06.valid(S))
    result.snapshots.push(mark)
  }
  document.addEventListener('visibilitychange',interrupt)
  window.addEventListener('resize',interrupt)
  try {
    await document.fonts.ready
    reset('mid'); stopGuide(); home()
    await ready()
    await wait(850)
    await ready()
    sample('initial')
    const init = S.playTime, samples = [], f0 = render6.stats().frames
    const start = performance.now()
    let last = start
    live = true
    const step = now => {
      if (!live) return
      if (now > last) samples.push(now-last)
      last = now
      requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
    timer = setInterval(() => advance(1,true),1000)
    await wait(seconds*1000)
    live = false
    clearInterval(timer)
    const elapsed = performance.now()-start, count = render6.stats().frames-f0
    check(samples.length > 1 && count > 0)
    result.garden = {duration_ms:round(elapsed),frames:count,fps:round(1000*count/elapsed),
      median_ms:round(quantile(samples,.5)),p95_ms:round(quantile(samples,.95)),
      intervals:samples.length,over_33_ms:samples.filter(t => t > 1000/30).length,
      elapsed_game_s:S.playTime-init}
    await ready()
    sample('garden')
    let trips = 0
    const navStart = performance.now()
    for (let i=1;i<=rounds;i++) {
      for (const r of routes) {
        go(r)
        await frame()
        await frame()
        check(route === r && main.innerText.trim() && !document.querySelector('#object6 canvas'))
        home()
        await ready()
        await frame()
        trips++
      }
      sample('round_'+i)
    }
    result.navigation = {trips,duration_ms:round(performance.now()-navStart)}
    await wait(1200)
    await ready()
    sample('settled')
    window.WG13_RESULT = result
    console.info('WG13_RESULT '+JSON.stringify(result))
    console.table(result.snapshots)
    return result
  } finally {
    clearInterval(timer)
    live = false
    document.removeEventListener('visibilitychange',interrupt)
    window.removeEventListener('resize',interrupt)
    window.WG13_RUNNING = false
  }
})()

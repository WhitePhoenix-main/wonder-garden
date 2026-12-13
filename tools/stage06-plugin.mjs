import fs from 'node:fs'
import path from 'node:path'

// The approved screens share one lexical UI scope. Compose that scope at build
// time while importing the authoritative TypeScript game and persistence modules.
export const screens = 'illustrations render6 core locale atmosphere mentor shell rooms welcome book garden plot6 lab bag helper trade develop misc ground13 facades14 foliage15 environment16 scene6 events persistence'.split(' ')
export const suites = 'garden plots flow trade bag lab labedge helper dev path audit visual13 art14 botanical15 environment16 hud17 plots18 inventory19 market20 nursery21 lab22 book23 remaster unity welcome twilight bloom petal atelier'.split(' ')

export function stage06() {
  let root, development
  const id = '\0virtual:stage06'
  return {
    name: 'wonder-garden-stage06',
    configResolved(config) { root = config.root; development = config.command === 'serve' },
    resolveId(source) { if (source === 'virtual:stage06') return id },
    load(source) {
      if (source !== id) return
      const read = relative => {
        const file = path.join(root, relative)
        this.addWatchFile(file)
        return fs.readFileSync(file, 'utf8')
      }
      const keys = JSON.parse(read('src/stage06/assets.json'))
      let code = `import Phaser from 'phaser';\nimport { WG, createPersistence, parseSave, validState, createClock } from '/src/stage06/bridge.ts';\n`
      code += `const QA = import.meta.env.DEV && location.hash === '#qa';\n`
      // CSS variables can be consumed relative to a nested stylesheet in assets/.
      // Anchor shared artwork to the document, including portable subfolder builds.
      code += `const A6 = Object.fromEntries(${JSON.stringify(keys)}.map(key => [key, new URL(import.meta.env.BASE_URL + 'art/stage06/' + key + '.webp',document.baseURI).href]));\n`
      code += 'const english9 = ' + read('src/stage06/en.json') + ';\n'
      code += screens.map(name => read('src/stage06/' + name + '.js')).join('\n')
      if (development) {
        const cases = suites.map(name => `[${JSON.stringify(name)},()=>{\n${read('tests/stage06/' + name + '.js')}\n}]`).join(',\n')
        code += '\n' + read('tests/stage06/runner.js').replace('/*suites*/', cases)
      }
      return code
    },
    handleHotUpdate(context) {
      if (context.file.includes('/src/stage06/') || context.file.includes('/tests/stage06/')) {
        const mod = context.server.moduleGraph.getModuleById(id)
        if (mod) context.server.moduleGraph.invalidateModule(mod)
        context.server.ws.send({ type: 'full-reload' })
        return []
      }
    }
  }
}

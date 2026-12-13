// The portable web build contains only the main RU/EN experience. Keep the
// two-entry development/compatibility build available through pnpm build.
import { build } from 'vite'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { stage06 } from './stage06-plugin.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
const outDir=join(root,'dist','twilight')
const read=async name=>JSON.parse(await readFile(join(root,'src','stage06',name+'.json'),'utf8'))
const [keys,manifest]=await Promise.all([read('assets'),read('asset-manifest')])
if (keys.length!==new Set(keys).size||keys.length!==Object.keys(manifest).length) throw Error('Asset manifest mismatch')
await build({configFile:false,root,base:'./',plugins:[stage06()],build:{outDir,copyPublicDir:false}})
const folder='art/stage06'
await mkdir(join(outDir,folder),{recursive:true})
for (const key of keys) {
  if (!/^[a-zA-Z0-9_-]+$/.test(key)) throw Error('Unexpected artwork name')
  const file=key+'.webp', source=await readFile(join(root,'public',folder,file))
  const check=manifest[file]
  if (check?.bytes!==source.length||check.sha256!==createHash('sha256').update(source).digest('hex'))
    throw Error('Artwork mismatch: '+file)
  await writeFile(join(outDir,folder,file),source)
}
console.log('Packaged',keys.length,'verified images in',outDir)

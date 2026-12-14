import {releaseDir} from './v2-output.mjs'
import { build } from 'vite'
import sharp from 'sharp'
import { crc32, deflateRawSync, inflateRawSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { join, relative, resolve, sep } from 'node:path'
import { mkdir, readFile, readdir, writeFile, lstat, realpath } from 'node:fs/promises'
import assert from 'node:assert/strict'

// vite.v2.mjs resolves project paths relative to the working directory.
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const output = resolve(releaseDir,'builds')
const version = JSON.parse(await readFile('package.json', 'utf8')).version
const built = process.argv.includes('--built')

// ZIP32, one disk, UTF-8 names, fixed DOS date and no extras. The output
// stays reproducible and has the same layout on Windows, Linux and macOS.
function archive(entries) {
  const local = [], central = []
  let offset = 0, indexBytes = 0
  for (const [file, bytes] of entries) {
    const name = Buffer.from(file)
    const zip = deflateRawSync(bytes,{level:9})
    const useDeflate = zip.length < bytes.length
    const payload = useDeflate ? zip : bytes
    const header = Buffer.alloc(30)
    header.writeUInt32LE(0x04034b50,0)
    header.writeUInt16LE(20,4)
    header.writeUInt16LE(0x800,6)
    header.writeUInt16LE(useDeflate ? 8 : 0,8)
    header.writeUInt16LE(33,12)
    header.writeUInt32LE(crc32(bytes),14)
    header.writeUInt32LE(payload.length,18)
    header.writeUInt32LE(bytes.length,22)
    header.writeUInt16LE(name.length,26)
    local.push(header,name,payload)
    const record = Buffer.alloc(46)
    record.writeUInt32LE(0x02014b50,0)
    record.writeUInt16LE(20,4)
    header.copy(record,6,4)
    record.writeUInt32LE(offset,42)
    central.push(record,name)
    offset += header.length + name.length + payload.length
    indexBytes += record.length + name.length
  }
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50,0)
  end.writeUInt16LE(entries.length,8)
  end.writeUInt16LE(entries.length,10)
  end.writeUInt32LE(indexBytes,12)
  end.writeUInt32LE(offset,16)
  return Buffer.concat([...local,...central,end])
}

function verify(zip, entries) {
  const end = zip.length - 22
  assert.equal(zip.readUInt32LE(end),0x06054b50)
  assert.equal(zip.readUInt16LE(end+10),entries.length)
  let index = zip.readUInt32LE(end+16)
  assert.equal(index+zip.readUInt32LE(end+12),end)
  for (const [name,bytes] of entries) {
    assert.equal(zip.readUInt32LE(index),0x02014b50)
    const filenameLength = zip.readUInt16LE(index+28)
    assert.equal(zip.toString('utf8',index+46,index+46+filenameLength),name)
    const file = zip.readUInt32LE(index+42)
    assert.equal(zip.readUInt32LE(file),0x04034b50)
    assert.equal(zip.readUInt16LE(file+26),filenameLength)
    assert.equal(zip.toString('utf8',file+30,file+30+filenameLength),name)
    assert.equal(zip.readUInt16LE(file+8),zip.readUInt16LE(index+10))
    assert.equal(zip.readUInt32LE(file+18),zip.readUInt32LE(index+20))
    assert.equal(zip.readUInt32LE(file+22),bytes.length)
    assert.equal(zip.readUInt32LE(index+24),bytes.length)
    assert.equal(zip.readUInt32LE(file+14),zip.readUInt32LE(index+16))
    const start = file+30+filenameLength
    const data = zip.subarray(start,start+zip.readUInt32LE(file+18))
    const raw = zip.readUInt16LE(file+8) === 8 ? inflateRawSync(data) : data
    assert.ok(bytes.equals(raw),name)
    assert.equal(crc32(raw),zip.readUInt32LE(index+16))
    index += 46+filenameLength
  }
  assert.equal(index,end)
}

async function make(mode) {
  // "local" is reserved for .env.local in Vite. Its default production
  // mode targets the local version in vite.v2.mjs.
  if (!built) await build({
    configFile: resolve('vite.v2.mjs'),
    mode: mode === 'local' ? 'production' : mode,
    logLevel: 'warn'
  })

  const dir = resolve('dist-v2', mode)
  const files = new Map()
  const realDir = await realpath(dir)
  for (const item of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (item.isDirectory()) continue
    const path = join(item.parentPath, item.name)
    const name = relative(dir, path).split(sep).join('/')
    // On OneDrive a regular cloud-backed file can be a reparse point in
    // readdir. Check the actual entry, and reject links or escaped paths.
    assert((await lstat(path)).isFile(), name)
    assert.equal(await realpath(path),join(realDir,name),name)
    assert(/^[A-Za-z0-9._/-]+$/.test(name) && !name.startsWith('/') && !name.includes('..'), name)
    assert(!/(?:^|[/.\-_])(?:dev|v1|classic|debug)(?:[/.\-_]|$)/i.test(name), name)
    assert(!/\.(?:map|tsx?|zip|vue|md)$/i.test(name), name)
    if (/\.html?$/i.test(name)) assert.equal(name, 'index.html')
    files.set(name, await readFile(path))
  }
  const entries = [...files].sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0)
  const unpacked = entries.reduce((sum,[,data]) => sum + data.length, 0)
  assert(unpacked <= 20_000_000 && entries.length <= 1500, mode + ' exceeds the mobile distribution budget')

  let imageBytes=0,maxSide=0
  for(const [name,data] of entries){
    if(!name.endsWith('.webp'))continue
    const {width,height}=await sharp(data).metadata()
    maxSide=Math.max(maxSide,width,height)
    assert(Math.max(width,height)<=1440,name+' exceeds background limit')
    assert(data.length<400000,name+' exceeds texture size budget')
    imageBytes+=data.length
  }
  const html = files.get('index.html')?.toString()
  assert(html, mode + ' needs index.html in the ZIP root')
  const script = html.match(/<script\b[^>]*\bsrc="\.\/(assets\/[\w.-]+\.js)"/)?.[1]
  assert(script && files.has(script), mode + ' needs a relative script entry')
  for (const [,name] of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)) assert(files.has(name), name)
  const js = files.get(script).toString()
  assert(js.includes('wonder-garden.save.v2'), mode + ' missing v2 save key')
  const bundle = entries.filter(([name]) => /\.(?:m?js|html|css)$/i.test(name))
    .map(([,data]) => data.toString()).join('\n')
  for (const marker of ['wonder-garden.save.v1', 'wonder-garden.dev.', 'wg.dev.ui.', 'wg.ui.v1',
    'classic.html', '/@vite/client', '/@fs/', 'import.meta.env.DEV', '__WG_V2_HOST__', 'sourceMappingURL=']) {
    assert(!bundle.includes(marker), mode + ' contains ' + marker)
  }
  assert.equal(bundle.includes('sdk.crazygames.com/crazygames-sdk-v3.js'), mode === 'crazy', mode)
  assert.equal(bundle.includes('/sdk.js'), mode === 'yandex', mode)

  const filename = 'WonderGarden2-' + mode + '.zip'
  const zip = archive(entries)
  assert(zip.length <= 20_000_000, filename + ' exceeds the mobile distribution budget')
  verify(zip, entries)
  await writeFile(join(output, filename), zip)
  return { mode, filename, files: entries.length, imageBytes, maxSide, unpacked, bytes: zip.length,
    sha256: createHash('sha256').update(zip).digest('hex') }
}

await mkdir(output, { recursive: true })
const packages = []
for (const mode of ['local', 'basic', 'crazy', 'yandex']) packages.push(await make(mode))
await writeFile(join(output, 'manifest.json'), JSON.stringify({ version, packages }, null, 2) + '\n')
console.table(packages)
console.log(output)

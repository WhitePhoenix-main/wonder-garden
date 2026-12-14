import { build } from 'vite'
import { crc32, deflateRawSync, inflateRawSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { dirname, join, relative, sep } from 'node:path'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../',import.meta.url))
const output = join(root,'../Stage07/builds')
const art = join(root,'garden-art')
const version = JSON.parse(await readFile(join(root,'package.json'),'utf8')).version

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
  for (const [name,bytes] of entries) {
    assert.equal(zip.readUInt32LE(index),0x02014b50)
    const filenameLength = zip.readUInt16LE(index+28)
    assert.equal(zip.toString('utf8',index+46,index+46+filenameLength),name)
    const file = zip.readUInt32LE(index+42)
    assert.equal(zip.readUInt32LE(file),0x04034b50)
    const start = file+30+zip.readUInt16LE(file+26)
    const data = zip.subarray(start,start+zip.readUInt32LE(file+18))
    const raw = zip.readUInt16LE(file+8) === 8 ? inflateRawSync(data) : data
    assert.ok(bytes.equals(raw),name)
    assert.equal(crc32(raw),zip.readUInt32LE(index+16))
    index += 46+filenameLength
  }
  assert.equal(index,end)
}

async function make(mode) {
  const result = await build({root,mode,logLevel:'warn',build:{write:false,
    rollupOptions:{output:{entryFileNames:'assets/garden.js',assetFileNames:'assets/[name][extname]'}}}})
  const files = new Map()
  for (const item of await readdir(art,{recursive:true,withFileTypes:true})) {
    if (!item.isFile()) continue
    const file = join(item.parentPath,item.name)
    files.set(relative(art,file).split(sep).join('/'), await readFile(file))
  }
  for (const item of result.output) {
    files.set(item.fileName,Buffer.from(item.type === 'chunk' ? item.code : item.source))
  }
  assert(files.get('index.html')?.toString().includes('src="./assets/garden.js"'))
  const js = files.get('assets/garden.js').toString()
  assert.equal(js.includes('sdk.crazygames.com/crazygames-sdk-v3.js'),mode==='crazy')
  assert.equal(js.includes('/sdk.js'),mode==='yandex')
  // Browsers may assign a separate origin to each file:// resource. Package
  // fonts with the portable stylesheet to keep typography intact offline.
  if (mode === 'portable') {
    for (const [file,bytes] of files) if (file.endsWith('.css')) {
      let css = bytes.toString()
      for (const [name,font] of files) if (/\.(ttf|woff2)$/.test(name) && css.includes('../'+name)) {
        css = css.replaceAll('../'+name,'data:font/'+name.split('.').at(-1)+';base64,'+font.toString('base64'))
        files.delete(name)
      }
      files.set(file,Buffer.from(css))
    }
  }
  const entries = [...files.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0)
  const unpacked = entries.reduce((sum,[,data])=>sum+data.length,0)
  assert(unpacked<=20_000_000 && entries.length<=1500,'Exceeds the mobile distribution budget')
  for (const [name] of entries) {
    assert(/^[A-Za-z0-9._/-]+$/.test(name) && !name.startsWith('/') && !name.includes('..'),name)
    assert(!/\.(map|ts|zip)$/i.test(name),name)
  }
  const filename = 'WonderGarden-'+mode+'.zip'
  const zip = archive(entries)
  verify(zip,entries)
  for (const [name,bytes] of entries) {
    const path = join(output,mode,name)
    await mkdir(dirname(path),{recursive:true})
    await writeFile(path,bytes)
  }
  await writeFile(join(output,filename),zip)
  return {mode,filename,files:entries.length,unpacked,bytes:zip.length,
    sha256:createHash('sha256').update(zip).digest('hex')}
}

const packages = []
for (const mode of ['portable','basic','crazy','yandex']) packages.push(await make(mode))
await writeFile(join(output,'manifest.json'),JSON.stringify({version,packages},null,2)+'\n')
console.table(packages)
console.log(output)

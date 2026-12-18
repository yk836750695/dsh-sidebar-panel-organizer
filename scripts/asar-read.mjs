#!/usr/bin/env node
/**
 * 从 Electron app.asar 中读取一个文件（只处理打包在 asar 数据区内的文件）。
 * 用法：
 *   node scripts/asar-read.mjs <app.asar 路径> <asar 内路径> [输出文件]
 * 例：
 *   node scripts/asar-read.mjs "C:\...\resources\app.asar" "lib/preload-app.cjs" "D:\ProgramData\.dsh\.tmp\preload-app.cjs"
 */
import fs from 'node:fs'
import path from 'node:path'

const [asarPath, innerPath, outFile] = process.argv.slice(2)
if (!asarPath || !innerPath) {
  console.error('usage: node scripts/asar-read.mjs <app.asar> <innerPath> [outFile]')
  process.exit(2)
}
if (!fs.existsSync(asarPath)) {
  console.error('app.asar not found:', asarPath)
  process.exit(2)
}

const fd = fs.openSync(asarPath, 'r')
let text
try {
  const sizeBuf = Buffer.alloc(8)
  fs.readSync(fd, sizeBuf, 0, 8, 0)
  const headerSize = sizeBuf.readUInt32LE(4)
  const headerBuf = Buffer.alloc(headerSize)
  fs.readSync(fd, headerBuf, 0, headerSize, 8)
  const jsonLen = headerBuf.readUInt32LE(4)
  const header = JSON.parse(headerBuf.subarray(8, 8 + jsonLen).toString('utf8'))
  const dataOffset = 8 + headerSize

  let node = header
  for (const part of innerPath.split('/').filter(Boolean)) {
    if (!node.files || !node.files[part]) {
      console.error('not found in app.asar:', innerPath)
      process.exit(1)
    }
    node = node.files[part]
  }
  if (node.files) {
    console.error('path is a directory:', innerPath)
    process.exit(1)
  }
  if (node.unpacked) {
    console.error('unpacked member; read it from <app.asar>.unpacked instead:', innerPath)
    process.exit(1)
  }
  const buf = Buffer.alloc(node.size)
  fs.readSync(fd, buf, 0, node.size, dataOffset + Number(node.offset))
  text = buf.toString('utf8')
} finally {
  fs.closeSync(fd)
}

if (outFile) {
  fs.mkdirSync(path.dirname(outFile), { recursive: true })
  fs.writeFileSync(outFile, text)
  console.log('wrote', outFile, '(' + Buffer.byteLength(text) + ' bytes)')
} else {
  process.stdout.write(text)
}

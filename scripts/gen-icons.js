const fs = require('fs')
const zlib = require('zlib')
const path = require('path')

const base = path.join(__dirname, '..', 'miniprogram', 'images')
fs.mkdirSync(base, { recursive: true })

function crc32(buf) {
  let c = ~0
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return ~c >>> 0
}

function chunk(tag, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(tag), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

function png(w, h, fn) {
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0
    for (let x = 0; x < w; x++) {
      const [r, g, b, a] = fn(x, y)
      const o = y * (w * 4 + 1) + 1 + x * 4
      raw[o] = r
      raw[o + 1] = g
      raw[o + 2] = b
      raw[o + 3] = a
    }
  }
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ])
}

function icon(active, kind) {
  // 参考配色：樱花粉 / 灰粉
  const brand = active ? [255, 110, 155, 255] : [200, 170, 185, 255]
  const accent = active ? [255, 120, 160, 255] : [210, 175, 190, 255]
  return png(81, 81, (x, y) => {
    if (kind === 'home') {
      if (y >= 28 && y <= 36 && Math.abs(x - 40) <= (36 - y) * 1.2) return brand
      if (y >= 36 && y <= 54 && x >= 28 && x <= 52) return brand
      if (y >= 44 && y <= 54 && x >= 36 && x <= 44) {
        return active ? [255, 240, 246, 255] : [255, 255, 255, 255]
      }
      return [0, 0, 0, 0]
    }
    if (kind === 'fav') {
      const d1 = Math.hypot(x - 32, y - 34)
      const d2 = Math.hypot(x - 48, y - 34)
      if (d1 <= 11 || d2 <= 11) return accent
      if (y >= 34 && y <= 56 && Math.abs(x - 40) <= (56 - y) * 0.75) return accent
      return [0, 0, 0, 0]
    }
    if (kind === 'me') {
      if (Math.hypot(x - 40, y - 30) <= 10) return brand
      if (y >= 42 && y <= 56 && Math.abs(x - 40) <= 14 - (y - 42) * 0.15) return brand
      return [0, 0, 0, 0]
    }
    return [0, 0, 0, 0]
  })
}

for (const [kind, name] of [
  ['home', 'tab-home'],
  ['fav', 'tab-fav'],
  ['me', 'tab-me']
]) {
  fs.writeFileSync(path.join(base, `${name}.png`), icon(false, kind))
  fs.writeFileSync(path.join(base, `${name}-active.png`), icon(true, kind))
}

console.log('ok', fs.readdirSync(base))

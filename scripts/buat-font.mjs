// Mengubah Archivo Black (lisensi OFL) jadi JSON A-Z untuk FontLoader Three.js.
// Jalankan ulang hanya kalau fontnya diganti: node scripts/buat-font.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import opentype from 'opentype.js'

const buf = readFileSync('node_modules/@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff')
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
const glyphs = {}
for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
  const g = font.charToGlyph(ch)
  let o = ''
  for (const c of g.path.commands) {
    if (c.type === 'Z') continue
    o += `${c.type === 'C' ? 'b' : c.type.toLowerCase()} ${c.x} ${c.y} `
    if (c.x1 !== undefined) o += `${c.x1} ${c.y1} `
    if (c.x2 !== undefined) o += `${c.x2} ${c.y2} `
  }
  const b = g.getBoundingBox()
  glyphs[ch] = { ha: g.advanceWidth, x_min: b.x1, x_max: b.x2, o }
}
writeFileSync('src/font.json', JSON.stringify({
  glyphs, familyName: 'Archivo Black', resolution: font.unitsPerEm,
  ascender: font.ascender, descender: font.descender, underlineThickness: 0,
  boundingBox: { xMin: 0, xMax: 0, yMin: 0, yMax: 0 },
}))

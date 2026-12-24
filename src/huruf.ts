import * as THREE from 'three'
import { Font, type FontData } from 'three/examples/jsm/loaders/FontLoader.js'
import * as pc from 'polygon-clipping'
import dataFont from './font.json'
import { SENTUH } from './perangkat'

const font = new Font(dataFont as unknown as FontData)
export const TINGGI = 2.3
export const TEBAL = 0.75
const UKURAN = TINGGI / 0.686 // tinggi kapital Archivo Black kira-kira 0,686 em
const JUMLAH_X = SENTUH ? 2 : 3, JUMLAH_Y = 4 // HP: pecahan lebih sedikit

export interface PolaPecahan { geo: THREE.BufferGeometry; pusat: THREE.Vector3; jari: number }
export interface PolaHuruf { utuh: THREE.BufferGeometry; pecahan: PolaPecahan[]; lebar: number }

type Titik = [number, number]
const simpanan = new Map<string, PolaHuruf>()
const potong = (pc as unknown as { default?: typeof pc }).default ?? pc

export const bahanUtuh = new THREE.MeshStandardMaterial({ color: 0x4b4846, roughness: 0.72 })
export const bahanPecah = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })
export const bahanPetir = new THREE.MeshStandardMaterial({ color: 0x0fd2f0, emissive: 0x06a4d8, emissiveIntensity: 0.6, roughness: 0.45 })
export const bahanPutih = new THREE.MeshBasicMaterial({ color: 0xffffff })

const ABU = new THREE.Color(0x3b3837), MERAH = new THREE.Color(0x8e1116)

/** Sel Voronoi: kotak pembatas dipotong garis tengah terhadap tiap benih lain. */
function sel(benih: Titik[], i: number, kotak: Titik[]): Titik[] {
  let p = kotak
  const [ax, ay] = benih[i]
  benih.forEach(([bx, by], j) => {
    if (j === i) return
    const nx = bx - ax, ny = by - ay
    const c = (nx * (ax + bx) + ny * (ay + by)) / 2
    const jarak = (t: Titik) => nx * t[0] + ny * t[1] - c
    const hasil: Titik[] = []
    p.forEach((a, k) => {
      const b = p[(k + 1) % p.length]
      const da = jarak(a), db = jarak(b)
      if (da <= 0) hasil.push(a)
      if (da * db < 0) {
        const t = da / (da - db)
        hasil.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
      }
    })
    p = hasil
  })
  return p
}

/** Sisi hasil belahan diwarnai merah, permukaan asli huruf tetap abu gelap. */
function warnai(geo: THREE.BufferGeometry, benih: Titik[], i: number) {
  const pos = geo.getAttribute('position'), nor = geo.getAttribute('normal')
  const warna = new Float32Array(pos.count * 3)
  for (let v = 0; v < pos.count; v += 3) {
    let w = ABU
    if (Math.abs(nor.getZ(v)) < 0.5) {
      const x = (pos.getX(v) + pos.getX(v + 1) + pos.getX(v + 2)) / 3
      const y = (pos.getY(v) + pos.getY(v + 1) + pos.getY(v + 2)) / 3
      const d = benih.map(b => Math.hypot(x - b[0], y - b[1]))
      const lain = Math.min(...d.filter((_, j) => j !== i))
      if (Math.abs(lain - d[i]) < 0.004) w = MERAH
    }
    for (let k = 0; k < 3; k++) w.toArray(warna, (v + k) * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(warna, 3))
}

export function ambilHuruf(ch: string): PolaHuruf {
  const ada = simpanan.get(ch)
  if (ada) return ada

  const bentuk = font.generateShapes(ch, UKURAN)
  const cincin = bentuk.map(s => {
    const { shape, holes } = s.extractPoints(6)
    return [shape, ...holes].map(r => r.map(p => [p.x, p.y] as Titik))
  })
  const kotak = new THREE.Box2()
  cincin.forEach(p => p[0].forEach(([x, y]) => kotak.expandByPoint(new THREE.Vector2(x, y))))
  const { min, max } = kotak
  const lebar = max.x - min.x, tinggi = max.y - min.y
  const cx = (min.x + max.x) / 2
  const geser = (p: Titik): Titik => [p[0] - cx, p[1] - min.y]
  const poli = cincin.map(p => p.map(r => r.map(geser)))

  const utuh = new THREE.ExtrudeGeometry(bentuk, {
    depth: TEBAL - 0.08, curveSegments: 8, bevelEnabled: true,
    bevelSize: 0.03, bevelOffset: -0.03, bevelThickness: 0.04, bevelSegments: 2,
  })
  utuh.translate(-cx, -min.y, -TEBAL / 2 + 0.04)

  const benih: Titik[] = []
  for (let iy = 0; iy < JUMLAH_Y; iy++) for (let ix = 0; ix < JUMLAH_X; ix++) {
    benih.push([
      -lebar / 2 + ((ix + 0.1 + Math.random() * 0.8) / JUMLAH_X) * lebar,
      ((iy + 0.1 + Math.random() * 0.8) / JUMLAH_Y) * tinggi,
    ])
  }
  const m = 0.5
  const bingkai: Titik[] = [[-lebar / 2 - m, -m], [lebar / 2 + m, -m], [lebar / 2 + m, tinggi + m], [-lebar / 2 - m, tinggi + m]]

  const pecahan: PolaPecahan[] = []
  benih.forEach((_, i) => {
    const s = sel(benih, i, bingkai)
    if (s.length < 3) return
    for (const p of potong.intersection(poli as pc.MultiPolygon, [s] as pc.Polygon)) {
      const cincin2 = p.map(r => r.slice(0, -1).map(([x, y]) => new THREE.Vector2(x, y)))
      if (Math.abs(THREE.ShapeUtils.area(cincin2[0])) < 0.006) continue
      const sh = new THREE.Shape(cincin2[0])
      sh.holes.push(...cincin2.slice(1).map(r => new THREE.Path(r)))
      const geo = new THREE.ExtrudeGeometry(sh, { depth: TEBAL, bevelEnabled: false })
      warnai(geo, benih, i)
      geo.computeBoundingBox()
      const pusat = geo.boundingBox!.getCenter(new THREE.Vector3())
      geo.translate(-pusat.x, -pusat.y, -pusat.z)
      pusat.z = 0
      geo.computeBoundingSphere()
      pecahan.push({ geo, pusat, jari: geo.boundingSphere!.radius })
    }
  })
  const hasil = { utuh, pecahan, lebar }
  simpanan.set(ch, hasil)
  return hasil
}

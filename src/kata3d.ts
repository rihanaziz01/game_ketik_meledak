import * as THREE from 'three'
import { ambilHuruf, bahanPecah, bahanPutih, bahanUtuh, type PolaPecahan } from './huruf'
import { RASA } from './setelan'

const LEBAR_MAKS = 8.6
const JARAK = 0.13
const acak = (a: number, b: number) => a + Math.random() * (b - a)

export interface Serpih {
  mesh: THREE.Mesh; v: THREE.Vector3; putar: THREE.Vector3; umur: number; skala: number; lantai: number
}
interface Huruf {
  grup: THREE.Group; utuh: THREE.Mesh; pola: PolaPecahan[]; pecahan: THREE.Mesh[]
  kilat: number; sentak: number; miring: number
}

export class Kata3D {
  readonly grup = new THREE.Group()
  readonly skala: number
  private huruf: Huruf[] = []
  private vy = -9
  private gepeng = 0
  mendarat = false

  constructor(readonly teks: string, tinggiAwal: number) {
    const pola = [...teks].map(ambilHuruf)
    const total = pola.reduce((t, p) => t + p.lebar, 0) + JARAK * (teks.length - 1)
    this.skala = Math.min(1, LEBAR_MAKS / total)
    this.grup.scale.setScalar(this.skala)
    this.grup.position.y = tinggiAwal
    let x = -total / 2
    for (const p of pola) {
      const grup = new THREE.Group()
      grup.position.x = x + p.lebar / 2
      x += p.lebar + JARAK
      const utuh = new THREE.Mesh(p.utuh, bahanUtuh)
      utuh.castShadow = utuh.receiveShadow = true
      grup.add(utuh)
      this.grup.add(grup)
      this.huruf.push({ grup, utuh, pola: p.pecahan, pecahan: [], kilat: 0, sentak: 0, miring: 0 })
    }
  }

  posisiHuruf(i: number, keluar = new THREE.Vector3()) {
    return keluar.set(this.huruf[i].grup.position.x, 1.15, 0).multiplyScalar(this.skala).add(this.grup.position)
  }

  /** Huruf retak di tempat; beberapa potongan lepas dan dikembalikan sebagai serpihan. */
  retakkan(i: number): Serpih[] {
    const h = this.huruf[i]
    if (h.pecahan.length) return []
    h.utuh.visible = false
    h.kilat = 0.06
    h.sentak = 1
    h.miring = acak(-0.12, 0.12)
    h.pecahan = h.pola.map(p => {
      const m = new THREE.Mesh(p.geo, bahanPutih)
      m.castShadow = m.receiveShadow = true
      m.position.set(p.pusat.x * 1.07, p.pusat.y * 1.03 + 0.01, acak(-0.09, 0.13))
      m.rotation.set(acak(-0.1, 0.1), acak(-0.13, 0.13), acak(-0.07, 0.07))
      h.grup.add(m)
      return m
    })
    // Lepaskan potongan kecil dulu supaya hurufnya masih terbaca.
    const kecil = h.pola.map((p, k) => [p.jari, k]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(a => a[1])
    const lepas = kecil.map(k => h.pecahan[k])
    h.pecahan = h.pecahan.filter(m => !lepas.includes(m))
    return lepas.map(m => this.lepas(m, h, new THREE.Vector3(acak(-5, 5), acak(3, 8), acak(-1, 3))))
  }

  ledakkan(): Serpih[] {
    return this.huruf.flatMap(h => {
      const arah = h.grup.position.x * this.skala
      return h.pecahan.map(m => this.lepas(m, h, new THREE.Vector3(
        arah * acak(0.7, 2.2) + m.position.x * 3 + acak(-2, 2), acak(1, 9), acak(-4, 3.5))))
    })
  }

  private lepas(mesh: THREE.Mesh, h: Huruf, v: THREE.Vector3): Serpih {
    this.grup.updateWorldMatrix(true, true)
    const skala = this.skala
    const p = mesh.getWorldPosition(new THREE.Vector3()), q = mesh.getWorldQuaternion(new THREE.Quaternion())
    h.grup.remove(mesh)
    mesh.position.copy(p); mesh.quaternion.copy(q); mesh.scale.setScalar(skala)
    mesh.material = bahanPecah
    return { mesh, v, putar: new THREE.Vector3(acak(-9, 9), acak(-9, 9), acak(-9, 9)), umur: 0, skala, lantai: acak(0.1, 0.2) }
  }

  /** Mengembalikan true tepat saat kata menyentuh lantai. */
  perbarui(dt: number): boolean {
    let baru = false
    if (!this.mendarat) {
      this.vy += RASA.gravitasiKata * dt
      this.grup.position.y += this.vy * dt
      if (this.grup.position.y <= 0) {
        this.grup.position.y = 0
        this.mendarat = baru = true
        this.gepeng = 1
      }
    }
    this.gepeng *= Math.exp(-14 * dt)
    const g = this.gepeng * 0.16
    this.grup.scale.set(this.skala * (1 + g * 0.35), this.skala * (1 - g), this.skala)
    for (const h of this.huruf) {
      if (!h.pecahan.length) continue
      if (h.kilat > 0 && (h.kilat -= dt) <= 0) h.pecahan.forEach(m => { m.material = bahanPecah })
      h.sentak *= Math.exp(-11 * dt)
      h.grup.scale.setScalar(1 + h.sentak * 0.16)
      h.grup.position.z = -h.sentak * 0.35
      h.grup.rotation.z = h.miring * (0.35 + h.sentak)
    }
    return baru
  }
}

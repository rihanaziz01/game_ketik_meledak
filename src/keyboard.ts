import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

const BARIS = ['QWERTYUIOP', 'ASDFGHJKL', '↑ZXCVBNM,.←']
const JEDA = 0.86

interface Tombol { grup: THREE.Group; bahan: THREE.MeshStandardMaterial; panas: number; tekan: number; rusak: number }

function label(teks: string, lebar = 1) {
  const c = document.createElement('canvas')
  c.width = 128 * lebar; c.height = 128
  const g = c.getContext('2d')!
  const tulis = (t: string) => {
    g.clearRect(0, 0, c.width, c.height)
    g.fillStyle = '#fff'
    g.font = '76px "Archivo Black", sans-serif'
    g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(t, c.width / 2, 70)
  }
  tulis(teks)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62 * lebar, 0.62),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }))
  mesh.rotation.x = -Math.PI / 2
  return { mesh, tulis: (t: string) => { tulis(t); tex.needsUpdate = true } }
}

function geoTombol(l: number, p: number) {
  const g = new RoundedBoxGeometry(l, 0.34, p, 3, 0.07)
  const pos = g.getAttribute('position')
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0) {
    pos.setX(i, pos.getX(i) - Math.sign(pos.getX(i)) * 0.07)
    pos.setZ(i, pos.getZ(i) * 0.86)
  }
  g.computeVertexNormals()
  return g
}

export class Keyboard {
  readonly badan = new THREE.Group()   // semua yang jadi hitam di frame dampak
  readonly tulisan = new THREE.Group() // label, tetap putih
  private tombol = new Map<string, Tombol & { tanda: THREE.Mesh }>()
  private spasi: ReturnType<typeof label>
  private petunjuk = ''
  private khususLaptop: THREE.Object3D[] = []
  private alas: THREE.Mesh

  constructor() {
    const geo = geoTombol(0.79, 0.79)
    BARIS.forEach((baris, r) => {
      ;[...baris].forEach((ch, i) => {
        const bahan = new THREE.MeshStandardMaterial({ color: 0x232122, roughness: 0.55, emissive: 0xff1c10, emissiveIntensity: 0 })
        const mesh = new THREE.Mesh(geo, bahan)
        mesh.castShadow = mesh.receiveShadow = true
        const grup = new THREE.Group()
        grup.add(mesh)
        grup.position.set((i - (baris.length - 1) / 2) * JEDA, 0, r * JEDA)
        const l = label(ch)
        l.mesh.position.set(grup.position.x, 0.178, grup.position.z)
        this.badan.add(grup); this.tulisan.add(l.mesh)
        this.tombol.set(ch, { grup, bahan, panas: 0, tekan: 0, rusak: 0, tanda: l.mesh })
      })
    })
    const gelap = new THREE.MeshStandardMaterial({ color: 0x2c2a2b, roughness: 0.6 })
    const spasi = new THREE.Mesh(geoTombol(4.6, 0.72), gelap)
    spasi.position.z = 3 * JEDA - 0.02
    const alas = new THREE.Mesh(new RoundedBoxGeometry(10.1, 0.3, 5.2, 3, 0.1), new THREE.MeshStandardMaterial({ color: 0x454142, roughness: 0.7 }))
    alas.position.set(0, -0.2, 2.02)
    alas.receiveShadow = spasi.receiveShadow = true
    this.alas = alas
    this.khususLaptop.push(spasi)
    this.badan.add(alas, spasi)
    this.spasi = label('', 2)
    this.spasi.mesh.position.set(0, 0.178, spasi.position.z)
    this.tulisan.add(this.spasi.mesh)
    this.khususLaptop.push(this.spasi.mesh)
  }

  /** Susunan HP: hanya huruf, tanpa spasi dan tanda baca. */
  susunHp() {
    for (const o of this.khususLaptop) o.visible = false
    for (const [ch, t] of this.tombol) if (!/[A-Z]/.test(ch)) t.grup.visible = t.tanda.visible = false
    // Tanpa ↑ dan tanda baca, Z sampai M digeser ke tengah.
    for (const ch of 'ZXCVBNM') {
      const t = this.tombol.get(ch)!
      t.grup.position.x += JEDA
      t.tanda.position.x += JEDA
    }
    this.alas.scale.set(0.9, 1, 0.56)
    this.alas.position.z = JEDA
  }
  /** `tinggi` = perbandingan panjang tombol terhadap lebarnya. */
  pasang(posisi: THREE.Vector3, miring: number, skala: number, tinggi: number) {
    // Titik putar di baris tengah.
    const tengah = new THREE.Vector3(0, 0, -JEDA * skala * tinggi).applyAxisAngle(new THREE.Vector3(1, 0, 0), miring)
    for (const g of [this.badan, this.tulisan]) {
      g.position.copy(posisi).add(tengah)
      g.rotation.x = miring
      g.scale.set(skala, skala, skala * tinggi)
    }
    for (const t of this.tombol.values()) t.tanda.scale.y = 1 / tinggi
  }
  huruf() { return [...this.tombol.keys()].filter(ch => /[A-Z]/.test(ch)) }

  posisi(ch: string, keluar = new THREE.Vector3()) {
    return this.tombol.get(ch)!.tanda.getWorldPosition(keluar)
  }
  tekan(ch: string, benar: boolean) {
    const t = this.tombol.get(ch)
    if (!t) return
    t.tekan = 1
    if (benar) t.panas = 1
    this.spasi.tulis(ch)
  }
  /** Beberapa tombol huruf acak jadi miring dan amblas. Hanya tampilan, tetap bisa dipakai. */
  rusakkan(n: number): string[] {
    const utuh = [...this.tombol].filter(([ch, t]) => /[A-Z]/.test(ch) && !t.rusak).map(a => a[0])
    const kena = utuh.sort(() => Math.random() - 0.5).slice(0, n)
    for (const ch of kena) {
      const t = this.tombol.get(ch)!
      t.rusak = 1
      t.bahan.color.set(0x120f10)
      const miring = (Math.random() < 0.5 ? -1 : 1) * (0.16 + Math.random() * 0.12)
      t.grup.rotation.set(0.1, Math.random() * 0.4 - 0.2, miring)
      t.tanda.rotation.set(-Math.PI / 2, miring, 0)
      ;(t.tanda.material as THREE.MeshBasicMaterial).opacity = 0.45
    }
    return kena
  }
  perbaiki() {
    for (const t of this.tombol.values()) if (t.rusak) {
      t.rusak = 0
      t.bahan.color.set(0x232122)
      t.grup.rotation.set(0, 0, 0)
      t.tanda.rotation.set(-Math.PI / 2, 0, 0)
      ;(t.tanda.material as THREE.MeshBasicMaterial).opacity = 1
    }
  }
  tunjuk(ch: string) { this.petunjuk = ch }

  perbarui(dt: number) {
    for (const [ch, t] of this.tombol) {
      t.panas *= Math.exp(-3.2 * dt)
      t.tekan *= Math.exp(-13 * dt)
      t.bahan.emissiveIntensity = Math.max(t.panas, ch === this.petunjuk ? 0.3 : 0)
      t.grup.position.y = -t.tekan * 0.15 - t.rusak * 0.07
      t.tanda.position.y = 0.178 - t.tekan * 0.15 - t.rusak * 0.05
    }
  }
}

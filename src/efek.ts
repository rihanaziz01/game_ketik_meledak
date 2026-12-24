import * as THREE from 'three'
import type { Serpih } from './kata3d'
import { RASA, WARNA } from './setelan'

const acak = (a: number, b: number) => a + Math.random() * (b - a)
const datar = (warna: number) => new THREE.MeshBasicMaterial({ color: warna, side: THREE.DoubleSide })
const HITAM = datar(WARNA.hitam), ORANYE = datar(WARNA.oranye), PUTIH = datar(WARNA.putih), BIRU = datar(WARNA.biru)
// Petir selalu tergambar di atas huruf, berlapis: tepi biru tua, badan cyan, inti putih.
const LAPIS_PETIR = ([[WARNA.biruTua, 2.1], [WARNA.biru, 1.35], [WARNA.putih, 0.55]] as const).map(([warna, tebal]) => ({
  tebal, bahan: new THREE.MeshBasicMaterial({ color: warna, side: THREE.DoubleSide, depthTest: false, transparent: true }),
}))

/** Pita patah-patah yang meruncing di ujung, menghadap kamera. */
function pita(titik: THREE.Vector3[], tebal: number) {
  const pos: number[] = [], indeks: number[] = [], n = titik.length
  titik.forEach((p, i) => {
    const a = titik[Math.max(0, i - 1)], b = titik[Math.min(n - 1, i + 1)]
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1
    const l = tebal * (i === n - 1 ? 0.12 : 1 - 0.5 * (i / n))
    pos.push(p.x - dy / d * l, p.y + dx / d * l, p.z, p.x + dy / d * l, p.y - dx / d * l, p.z)
    if (i) indeks.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2)
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(indeks)
  return g
}
function jalurPetir(dari: THREE.Vector3, ke: THREE.Vector3, ruas: number, belok: number) {
  const arah = ke.clone().sub(dari), d = Math.hypot(arah.x, arah.y) || 1
  return Array.from({ length: ruas + 1 }, (_, i) => {
    const p = dari.clone().addScaledVector(arah, i / ruas)
    if (i && i < ruas) {
      const g = (i % 2 ? 1 : -1) * acak(0.25, 1) * belok
      p.x -= arah.y / d * g; p.y += arah.x / d * g
    }
    return p
  })
}

const KONFETI = [WARNA.oranye, WARNA.putih, 0xc65bff, WARNA.oranye, 0xffc12e].map(datar)

function bintang(jumlah: number, dalam: number, luarMin: number, luarMaks: number) {
  const s = new THREE.Shape()
  for (let i = 0; i < jumlah * 2; i++) {
    const a = (i / (jumlah * 2)) * Math.PI * 2 + acak(-0.06, 0.06)
    const r = i % 2 ? dalam : acak(luarMin, luarMaks)
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r)
  }
  return new THREE.ShapeGeometry(s)
}
const BINTANG = Array.from({ length: 5 }, () => bintang(11, 0.85, 1.25, 1.95))
const CINCIN = new THREE.RingGeometry(0.93, 1, 72)
const BOLA = new THREE.SphereGeometry(1, 16, 12)
const KOTAK = new THREE.PlaneGeometry(1, 1)
const JARUM = new THREE.ConeGeometry(0.5, 1, 4)
const bahanAsap = new THREE.MeshToonMaterial({ color: 0xffffff, emissive: 0x77706a })
const GARIS_ASAP = new THREE.MeshBasicMaterial({ color: WARNA.hitam, side: THREE.BackSide })

/** Efek sekali pakai: benda + fungsi yang menerima kemajuan 0..1. */
interface Efek { benda: THREE.Object3D; umur: number; lama: number; jalan: (k: number, dt: number) => void; buang?: () => void }

export class PanggungEfek {
  readonly grup = new THREE.Group()
  readonly serpihan = new THREE.Group()
  readonly garis = new THREE.Group()
  gravitasi = RASA.gravitasi
  private aksen: THREE.Material = ORANYE
  private efek: Efek[] = []
  private serpih: Serpih[] = []

  constructor() {
    this.garis.visible = false
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2 + acak(-0.06, 0.06), r = acak(4.6, 6.5), w = acak(0.006, 0.022)
      const s = new THREE.Shape([
        new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r),
        new THREE.Vector2(Math.cos(a - w) * 22, Math.sin(a - w) * 22),
        new THREE.Vector2(Math.cos(a + w) * 22, Math.sin(a + w) * 22)])
      this.garis.add(new THREE.Mesh(new THREE.ShapeGeometry(s), PUTIH))
    }
    this.garis.position.set(0, 1.4, -2)
  }

  private tambah(benda: THREE.Object3D, lama: number, jalan: Efek['jalan'], buang?: () => void) {
    this.grup.add(benda)
    this.efek.push({ benda, umur: 0, lama, jalan, buang })
    jalan(0, 0)
  }

  tambahSerpih(s: Serpih[]) {
    s.forEach(x => this.serpihan.add(x.mesh))
    this.serpih.push(...s)
  }

  /** Pecahan kata sebelumnya segera menyusut, supaya kata baru tetap terbaca saat mengetik cepat. */
  usirSerpihLama() {
    for (const s of this.serpih) if (s.umur > 0.2) s.umur = Math.max(s.umur, RASA.daurPecahan)
  }

  ledakan(p: THREE.Vector3, skala: number) {
    const g = new THREE.Group()
    const geo = BINTANG[Math.floor(Math.random() * BINTANG.length)]
    ;[[HITAM, 1.1], [this.aksen, 1], [PUTIH, 0.66]].forEach(([b, s], i) => {
      const m = new THREE.Mesh(geo, b as THREE.Material)
      m.scale.setScalar(s as number); m.position.z = i * 0.02
      g.add(m)
    })
    g.position.set(p.x, p.y, p.z - 0.5)
    g.rotation.z = acak(0, 6)
    this.tambah(g, 0.17, k => g.scale.setScalar(skala * (k < 0.3 ? 0.55 + k * 2 : 1.15 * (1 - ((k - 0.3) / 0.7) ** 3) + 0.001)))
    for (let i = 0; i < 9; i++) {
      const a = acak(0.1, Math.PI - 0.1), v = new THREE.Vector3(Math.cos(a), Math.sin(a), acak(-0.1, 0.4)).multiplyScalar(acak(7, 14))
      const m = new THREE.Mesh(JARUM, i % 3 ? this.aksen : PUTIH)
      m.position.copy(p); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize())
      this.tambah(m, acak(0.18, 0.34), (k, dt) => { m.position.addScaledVector(v, dt); m.scale.set(0.07 * (1 - k), 0.55 * (1 - k), 0.07 * (1 - k)) })
    }
  }

  cincin(p: THREE.Vector3, jari: number, lama = 0.32, pipih = 1) {
    const m = new THREE.Mesh(CINCIN, this.aksen)
    m.rotation.x = -Math.PI / 2
    m.position.copy(p)
    this.tambah(m, lama, k => {
      const r = jari * (0.25 + 0.75 * (1 - (1 - k) ** 3))
      m.scale.set(r, r * pipih, 1) // dipipihkan supaya tidak menembus keyboard
    })
  }

  /** Warna untuk efek-efek berikutnya: biru untuk kata petir, oranye untuk lainnya. */
  pakaiPetir(ya: boolean) { this.aksen = ya ? BIRU : ORANYE }

  sambaran(dari: THREE.Vector3, ke: THREE.Vector3, tebal: number, lama = 0.15, cabang = 2) {
    const geo: THREE.BufferGeometry[] = [], g = new THREE.Group(), panjang = dari.distanceTo(ke)
    // Dua bentuk bergantian, supaya petirnya berkedip.
    const bentuk = [0, 1].map(() => {
      const b = new THREE.Group(), ruas = Math.max(4, Math.min(12, Math.round(panjang * 1.6)))
      const utama = jalurPetir(dari, ke, ruas, Math.min(0.55, panjang * 0.11))
      const jalur: [THREE.Vector3[], number][] = [[utama, tebal]]
      for (let c = 0; c < cabang; c++) {
        const p = utama[1 + Math.floor(Math.random() * (ruas - 1))], l = panjang * acak(0.12, 0.26)
        const ujung = p.clone().add(new THREE.Vector3(acak(-1, 1), Math.sign(ke.y - dari.y) * acak(0.2, 1), 0).normalize().multiplyScalar(l))
        jalur.push([jalurPetir(p, ujung, 4, l * 0.16), tebal * 0.55])
      }
      LAPIS_PETIR.forEach((lapis, i) => jalur.forEach(([t, w]) => {
        const q = pita(t, w * lapis.tebal), m = new THREE.Mesh(q, lapis.bahan)
        m.renderOrder = 10 + i
        m.frustumCulled = false
        geo.push(q); b.add(m)
      }))
      g.add(b)
      return b
    })
    this.tambah(g, lama, k => { bentuk[0].visible = k < 0.45; bentuk[1].visible = k >= 0.55 }, () => geo.forEach(q => q.dispose()))
  }

  konfeti(jumlah: number) {
    for (let i = 0; i < jumlah; i++) {
      const m = new THREE.Mesh(KOTAK, KONFETI[i % KONFETI.length]), arah = i % 2 ? 1 : -1
      const v = new THREE.Vector3(-arah * acak(1, 9), acak(7, 14), acak(-3, 1)), s = acak(0.1, 0.22)
      const px = acak(-9, 9), py = acak(-9, 9)
      m.position.set(arah * acak(3.5, 5), acak(0, 1), acak(-1.5, 0))
      m.rotation.set(acak(0, 6), acak(0, 6), 0)
      this.tambah(m, acak(0.8, 1.5), (k, dt) => {
        v.y -= 16 * dt; v.multiplyScalar(1 - 0.8 * dt)
        m.position.addScaledVector(v, dt)
        m.rotation.x += px * dt; m.rotation.y += py * dt
        const besar = s * Math.min(1, (1 - k) * 4)
        m.scale.set(besar, besar * 1.7, 1)
      })
    }
  }

  percikTombol(p: THREE.Vector3) {
    this.cincin(p.clone().setY(p.y + 0.06), 1, 0.24)
    for (let i = 0; i < 6; i++) {
      const v = new THREE.Vector3(acak(-4, 4), acak(2, 5), acak(-2, 2)), m = new THREE.Mesh(KOTAK, this.aksen)
      const s = acak(0.07, 0.15)
      m.position.copy(p); m.rotation.z = acak(0, 3)
      this.tambah(m, acak(0.25, 0.45), (k, dt) => { v.y -= 14 * dt; m.position.addScaledVector(v, dt); m.rotation.z += 8 * dt; m.scale.setScalar(s * (1 - k)) })
    }
  }

  asap(p: THREE.Vector3, ukuran: number) {
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group(), tepi = new THREE.Mesh(BOLA, GARIS_ASAP)
      tepi.scale.setScalar(1.1)
      g.add(new THREE.Mesh(BOLA, bahanAsap), tepi)
      const s = ukuran * acak(0.5, 1), v = new THREE.Vector3(acak(-1.8, 1.8), acak(0.3, 1.6), acak(0, 1))
      g.position.set(p.x + acak(-0.4, 0.4) * ukuran * 2, p.y + s * 0.6, p.z + acak(0, 0.4))
      this.tambah(g, acak(0.35, 0.6), (k, dt) => { g.position.addScaledVector(v, dt); g.scale.setScalar(s * (k < 0.2 ? 0.4 + k * 3 : 1 - ((k - 0.2) / 0.8) ** 2) + 0.001) })
    }
  }

  peluru(dari: THREE.Vector3, ke: THREE.Vector3, geo: THREE.BufferGeometry, tiba: () => void) {
    const g = new THREE.Group(), h = new THREE.Mesh(geo, this.aksen)
    h.scale.setScalar(0.34); h.position.y = -0.4
    const arah = ke.clone().sub(dari), ekor = new THREE.Mesh(JARUM, this.aksen)
    ekor.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), arah.clone().normalize())
    ekor.scale.set(0.35, 1.5, 0.35); ekor.position.copy(arah.clone().normalize().multiplyScalar(-0.8))
    g.add(h, ekor)
    let sudah = false
    this.tambah(g, RASA.waktuPeluru, k => {
      g.position.lerpVectors(dari, ke, k)
      if (k >= 1 && !sudah) { sudah = true; tiba() }
    })
  }

  perbarui(dt: number) {
    const kini = this.efek
    this.efek = []
    for (const e of kini) {
      e.umur += dt
      const k = Math.min(1, e.umur / e.lama)
      e.jalan(k, dt)
      if (k < 1) this.efek.push(e)
      else { this.grup.remove(e.benda); e.buang?.() }
    }
    const putaran = new THREE.Quaternion(), sumbu = new THREE.Vector3()
    this.serpih = this.serpih.filter(s => {
      s.umur += dt
      s.v.y += this.gravitasi * dt
      s.mesh.position.addScaledVector(s.v, dt)
      const laju = s.putar.length()
      if (laju > 0.01) s.mesh.quaternion.premultiply(putaran.setFromAxisAngle(sumbu.copy(s.putar).divideScalar(laju), laju * dt))
      if (s.mesh.position.y < s.lantai && s.v.y < 0) {
        s.mesh.position.y = s.lantai
        s.v.y *= s.v.y < -3 ? -0.28 : 0
        s.v.x *= 0.62; s.v.z *= 0.62
        s.putar.multiplyScalar(0.45)
      }
      const sisa = 1 - (s.umur - RASA.daurPecahan) / 0.3
      if (sisa < 1) s.mesh.scale.setScalar(Math.max(0.001, s.skala * sisa))
      if (sisa > 0) return true
      this.serpihan.remove(s.mesh)
      return false
    })
  }
}

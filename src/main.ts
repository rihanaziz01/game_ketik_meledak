import '@fontsource/archivo-black'
import './gaya.css'
import * as THREE from 'three'
import { PanggungEfek } from './efek'
import { ambilHuruf } from './huruf'
import { Kata3D, tata } from './kata3d'
import { JUMLAH_KATA, kataBertahan, LEVEL, susunLevel } from './kata'
import { Keyboard } from './keyboard'
import { getar, SENTUH } from './perangkat'
import { bacaRekor, Catatan, simpanRekor, type Rekor } from './nilai'
import { BERTAHAN, lamaKata, PUNCAK, RASA, WARNA } from './setelan'
import { Suasana } from './suasana'
import {
  aturVolume, bunyiBahaya, bunyiCombo, bunyiHancur, bunyiHasil, bunyiGuntur, bunyiHuruf, bunyiJebol,
  bunyiMendarat, bunyiPilih, bunyiSalah, bunyiSetrum,
  gantiSuara, setelanSuara, siapkanSuara,
} from './suara'

await document.fonts.load('76px "Archivo Black"')

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const kurangiGerak = matchMedia('(prefers-reduced-motion: reduce)')
const acak = (a: number, b: number) => a + Math.random() * (b - a)

// ---------- Panggung ----------
const renderer = new THREE.WebGLRenderer({ canvas: el<HTMLCanvasElement>('layar'), antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, SENTUH ? 1.75 : 2))
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
renderer.autoClear = false

const scene = new THREE.Scene()
const kamera = new THREE.PerspectiveCamera(40, 1, 0.1, 80)
const POSISI = new THREE.Vector3(0, 3.5, 10.2), SASARAN = new THREE.Vector3(0, 0.75, 0)

const matahari = new THREE.DirectionalLight(0xfff4e6, 3.2)
matahari.position.set(-6, 9, 7)
matahari.castShadow = true
matahari.shadow.mapSize.setScalar(SENTUH ? 1024 : 2048)
matahari.shadow.radius = 4
matahari.shadow.normalBias = 0.03
Object.assign(matahari.shadow.camera, { left: -9, right: 9, top: 14, bottom: -7, near: 1, far: 45 })
const langit = new THREE.HemisphereLight(0xfff8ee, 0x8a7f78, 1.5)
scene.add(matahari, langit)
const suasana = new Suasana(matahari, langit)
const LATAR = suasana.latar
const DAMPAK_KATA = new THREE.Color(WARNA.oranye), DAMPAK_JEBOL = new THREE.Color(0xb80d0d), DAMPAK_PETIR = new THREE.Color(0x0595e6)
let warnaDampak = DAMPAK_KATA
scene.background = LATAR

const lantai = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ opacity: 0.38 }))
lantai.rotation.x = -Math.PI / 2
lantai.position.z = -18.3 // berhenti sebelum keyboard, supaya tidak menutupi tombol
lantai.receiveShadow = true
scene.add(lantai)

const papan = new Keyboard(), efek = new PanggungEfek(), grupKata = new THREE.Group()
for (const g of [papan.badan, papan.tulisan]) { g.position.set(0, 0.05, 2.2); g.rotation.x = 0.16; g.scale.setScalar(0.82) }
scene.add(papan.badan, papan.tulisan, grupKata, efek.serpihan, efek.grup, efek.garis)

document.body.classList.toggle('sentuh', SENTUH)
if (SENTUH) papan.susunHp()

let tegak = false
const pusatTombol = new Map<string, { x: number; y: number }>()
const ukuranTombol = { l: 1, t: 1 }

/** Tata letak HP: kata di atas, keyboard dimiringkan ke arah pemain dan dipaskan ke lebar layar. */
function tataHp(w: number, h: number) {
  tegak = h > w
  kamera.fov = tegak ? 54 : 40
  POSISI.set(0, tegak ? 4.3 : 3.6, tegak ? 12 : 11)
  SASARAN.set(0, tegak ? 0.1 : -0.35, 0)
  efek.garis.scale.setScalar(tegak ? 0.6 : 1)
  kamera.updateProjectionMatrix()
  kamera.position.copy(POSISI)
  kamera.lookAt(SASARAN)
  kamera.updateMatrixWorld()

  const tanV = Math.tan(kamera.fov * Math.PI / 360)
  tata.lebarMaks = Math.min(8.6, 2 * POSISI.distanceTo(SASARAN) * tanV * kamera.aspect * 0.86)

  const lebar = Math.min(w / 10.1, h * 0.165), tinggi = Math.min(lebar * 1.45, h * 0.135)
  const jarak = tegak ? 9 : 8, satuan = 2 * jarak * tanV / h // satuan dunia per piksel di jarak itu
  const bawah = h * (tegak ? 0.045 : 0.055) + tinggi * 1.6
  const MIRING = 0.5
  const arah = kamera.getWorldDirection(new THREE.Vector3()), atas = new THREE.Vector3(0, 1, 0).applyQuaternion(kamera.quaternion)
  const tengah = POSISI.clone().addScaledVector(arah, jarak).addScaledVector(atas, (bawah - h / 2) * satuan)
  const tunduk = Math.asin(-arah.y)
  papan.pasang(tengah, Math.PI / 2 - tunduk - MIRING, lebar * satuan / 0.86, tinggi / lebar / Math.cos(MIRING))

  papan.tulisan.updateMatrixWorld(true)
  for (const ch of papan.huruf()) {
    const p = papan.posisi(ch).project(kamera)
    pusatTombol.set(ch, { x: (p.x + 1) / 2 * w, y: (1 - p.y) / 2 * h })
  }
  ukuranTombol.l = lebar
  ukuranTombol.t = tinggi
}

function ukur() {
  const w = innerWidth, h = innerHeight
  renderer.setSize(w, h, false)
  kamera.aspect = w / h
  if (SENTUH) {
    tataHp(w, h)
    document.body.classList.toggle('tegak', tegak)
    document.body.classList.toggle('datar', !tegak)
    return
  }
  // Layar sempit: lebarkan sudut pandang supaya kata tetap muat.
  kamera.fov = kamera.aspect >= 1.7 ? 40 : 2 * Math.atan(Math.tan(20 * Math.PI / 180) * 1.7 / kamera.aspect) * 180 / Math.PI
  kamera.updateProjectionMatrix()
}
ukur()

/** Tombol terdekat dari titik sentuh, supaya sentuhan di celah antar tombol tetap terbaca. */
function tombolDi(x: number, y: number) {
  let dapat = '', jarak = 1.15
  for (const [ch, p] of pusatTombol) {
    const d = Math.hypot((x - p.x) / ukuranTombol.l, (y - p.y) / ukuranTombol.t)
    if (d < jarak) { jarak = d; dapat = ch }
  }
  return dapat
}

// ---------- Permainan ----------
const MODE_BERTAHAN = -1
let indeks = 0            // level yang sedang dimainkan, atau MODE_BERTAHAN
let nyawa = 0
let hancur = 0            // kata yang berhasil dihancurkan di Mode Bertahan
const nomorPetir = new Set<number>()
let setrum = 0            // sisa detik efek lambat dari kata petir
let percik = 0            // waktu ke percikan berikutnya di kata petir
let detak = 0             // waktu ke bunyi peringatan berikutnya
let daftar: string[] = []
let nomor = 0
let posisi = 0            // huruf berikutnya yang harus diketik
let catatan = new Catatan()
type Keadaan = 'menu' | 'main' | 'jeda' | 'menutup' | 'hasil'
let keadaan = 'menu' as Keadaan
let ronde = 0             // peluru dari ronde yang sudah ditinggalkan diabaikan
let sisaTutup = 0         // jeda menikmati ledakan terakhir sebelum hasil muncul
let kata: Kata3D | null = null
let trauma = 0, beku = 0, lambat = 0
el('kemajuan').append(...Array.from({ length: JUMLAH_KATA }, () => document.createElement('i')))

function perbaruiHud() {
  el('kata1').textContent = daftar[nomor + 1] ?? ''
  el('kata2').textContent = daftar[nomor + 2] ?? ''
  el('kata1').classList.toggle('petir', nomorPetir.has(nomor + 1))
  el('kata2').classList.toggle('petir', nomorPetir.has(nomor + 2))
  const bertahan = indeks === MODE_BERTAHAN
  el('hitung').textContent = bertahan ? `${hancur} KATA` : `${nomor}/${JUMLAH_KATA}`
  if (bertahan) {
    el('nyawa').innerHTML = '♥'.repeat(nyawa) + `<i>${'♥'.repeat(BERTAHAN.nyawa - nyawa)}</i>`
    el('nyawa').setAttribute('aria-label', `${nyawa} nyawa tersisa`)
  }
  ;[...el('kemajuan').children].forEach((k, i) => k.classList.toggle('isi', i < nomor))
  el('skor').textContent = String(catatan.skor).padStart(5, '0')
  const c = el('combo'), teks = `x${catatan.combo}`
  if (c.textContent !== teks) {
    c.textContent = teks
    c.classList.remove('naik')
    if (catatan.combo) { void c.offsetWidth; c.classList.add('naik') }
  }
  const sasaran = keadaan === 'main' ? daftar[nomor] ?? '' : ''
  if (el('baca').textContent !== sasaran) el('baca').textContent = sasaran
  papan.tunjuk(sasaran[posisi] ?? '')
}

function poin(p: THREE.Vector3, n: number, besar = false) {
  const v = p.clone().project(kamera), d = document.createElement('div')
  d.className = besar ? 'poin besar' : 'poin'
  d.textContent = `+${n}`
  d.style.left = `${(v.x + 1) * 50}%`
  d.style.top = `${(1 - v.y) * 50}%`
  d.addEventListener('animationend', () => d.remove())
  el('teks').append(d)
}

/** Ganti keadaan sekaligus panel yang terlihat. */
function pindah(ke: Keadaan) {
  keadaan = ke
  for (const n of ['menu', 'jeda', 'hasil'] as const) {
    document.body.classList.toggle(n, ke === n)
    el(n).hidden = ke !== n
  }
  perbaruiHud()
}

function kosongkan() {
  ronde++
  grupKata.clear()
  kata = null
  beku = lambat = sisaTutup = 0
  daftar = []
  hancur = detak = setrum = percik = 0
  nomorPetir.clear()
  warnaDampak = DAMPAK_KATA
  papan.perbaiki()
  nomor = posisi = 0
  catatan = new Catatan()
}

/** Kata ke-n dari daftar; di Mode Bertahan daftarnya tumbuh sendiri. */
function buatKata(tunda = 0) {
  if (indeks !== MODE_BERTAHAN) return new Kata3D(daftar[nomor], nomor ? 5 : 6)
  while (daftar.length < nomor + 3) daftar.push(kataBertahan(daftar.length, daftar))
  // Jadwalkan kata petir berikutnya cukup jauh di depan, supaya antrean bisa menandainya.
  const terjauh = Math.max(-1, ...nomorPetir)
  if (terjauh < nomor + 2) {
    const [a, b] = terjauh < 0 ? BERTAHAN.petirPertama.map(n => n - 1) : BERTAHAN.petirJarak.map(n => terjauh + n)
    nomorPetir.add(a + Math.floor(Math.random() * (b - a + 1)))
  }
  const teks = daftar[nomor], k = new Kata3D(teks, 0, lamaKata(teks.length, nomor), nomorPetir.has(nomor))
  k.tunda(tunda)
  return k
}

function mulai(i: number) {
  kosongkan()
  indeks = i
  const bertahan = i === MODE_BERTAHAN
  document.body.classList.toggle('bertahan', bertahan)
  nyawa = BERTAHAN.nyawa
  daftar = bertahan ? [] : susunLevel(LEVEL[i])
  efek.gravitasi = bertahan ? RASA.gravitasi : LEVEL[i].gravitasi
  el('nomor-level').textContent = String(i + 1).padStart(2, '0')
  el('nama-level').textContent = bertahan ? 'BERTAHAN' : LEVEL[i].nama
  kata = buatKata(0.8)
  grupKata.add(kata.grup)
  ;(document.activeElement as HTMLElement | null)?.blur()
  pindah('main')
}

/** Mode Bertahan: kata sampai ke keyboard sebelum selesai diketik. */
function jebol(k: Kata3D) {
  const p = new THREE.Vector3(0, 0.6, 1)
  efek.pakaiPetir(false)
  efek.usirSerpihLama()
  efek.tambahSerpih(k.ledakkan())
  grupKata.remove(k.grup)
  efek.ledakan(p, 2)
  efek.cincin(new THREE.Vector3(0, 0.04, 0.2), 6, 0.5, 0.25)
  for (const ch of papan.rusakkan(BERTAHAN.tombolRusak)) {
    const t = papan.posisi(ch)
    efek.percikTombol(t)
    efek.asap(t, 0.16)
  }
  bunyiJebol()
  getar([90, 40, 140])
  teriak('JEBOL!')
  trauma = 1
  warnaDampak = DAMPAK_JEBOL
  if (!kurangiGerak.matches) beku = RASA.jedaDampak * 1.8
  lambat = RASA.lamaLambat
  nyawa--
  catatan.combo = 0
  nomor++
  posisi = 0
  if (nyawa > 0) {
    kata = buatKata(0.7)
    grupKata.add(kata.grup)
    perbaruiHud()
  } else {
    kata = null
    catatan.selesai = performance.now()
    sisaTutup = 1.4
    pindah('menutup')
  }
}

const bintangHtml = (n: number) => `<em>${'★'.repeat(n)}</em>${'★'.repeat(3 - n)}`
function bukaMenu() {
  kosongkan()
  const rekor = bacaRekor()
  let terakhir = 0
  el('daftar').replaceChildren(...LEVEL.map((l, i) => {
    const b = document.createElement('button'), r = rekor[i]
    const terbuka = i === 0 || !!rekor[i - 1] || !!r
    if (terbuka) terakhir = i
    b.type = 'button'
    b.className = 'level'
    b.disabled = !terbuka
    b.innerHTML = `<b>${i + 1}</b><span>${l.nama}</span><i role="img" aria-label="${r?.bintang ?? 0} dari 3 bintang">${bintangHtml(r?.bintang ?? 0)}</i>`
      + `<small><span style="font-size:inherit">${terbuka ? l.ket : `Selesaikan level ${i} dulu`}</span>${r ? `<span style="font-size:inherit">${Number(r.skor)}</span>` : ''}</small>`
    b.addEventListener('click', () => { siapkanSuara(); bunyiPilih(); mulai(i) })
    return b
  }), kartuBertahan(rekor.bertahan))
  pindah('menu')
  ;(el('daftar').children[terakhir] as HTMLElement).focus()
}

function kartuBertahan(r?: Rekor) {
  const b = document.createElement('button')
  b.type = 'button'
  b.className = 'level lebar'
  b.innerHTML = `<b>7</b><span>BERTAHAN</span><i role="img" aria-label="${r?.bintang ?? 0} dari 3 bintang">${bintangHtml(r?.bintang ?? 0)}</i>`
    + `<small><span style="font-size:inherit">Hancurkan kata sebelum menghantam keyboard. 3 nyawa.</span>${r ? `<span style="font-size:inherit">Rekor ${Number(r.skor)} kata</span>` : ''}</small>`
  b.addEventListener('click', () => { siapkanSuara(); bunyiPilih(); mulai(MODE_BERTAHAN) })
  return b
}

let mulaiJeda = 0
function jeda() {
  if (keadaan !== 'main') return
  mulaiJeda = performance.now()
  beku = 0 // jangan membeku di layar oranye
  pindah('jeda')
  el('teruskan').focus()
}
function teruskan() {
  // Lama jeda tidak ikut dihitung.
  if (catatan.mulai && !catatan.selesai) catatan.mulai += performance.now() - mulaiJeda
  ;(document.activeElement as HTMLElement | null)?.blur()
  pindah('main')
}
const lanjutLevel = () => indeks === MODE_BERTAHAN ? mulai(indeks) : indeks + 1 < LEVEL.length ? mulai(indeks + 1) : bukaMenu()

function tampilkanHasil() {
  const c = catatan, bertahan = indeks === MODE_BERTAHAN, kunci = bertahan ? 'bertahan' : indeks
  const bintang = bertahan ? BERTAHAN.bintang.filter(n => hancur >= n).length : c.bintang
  const baru = simpanRekor(kunci, bertahan ? hancur : c.skor, bintang), rekor = bacaRekor()[kunci]?.skor ?? 0
  const terakhir = indeks + 1 >= LEVEL.length
  el('judul-hasil').textContent = bertahan ? 'KEYBOARD JEBOL' : `${LEVEL[indeks].nama} SELESAI`
  el('teks-lanjut').textContent = bertahan ? 'MAIN LAGI' : terakhir ? 'KEMBALI KE MENU' : `LEVEL ${indeks + 2}, ${LEVEL[indeks + 1].nama}`
  el('ulang').hidden = bertahan
  el('h-kpm').textContent = String(bertahan ? hancur : c.kpm)
  el('h-label').textContent = bertahan ? 'kata hancur' : 'kata per menit'
  el('h-akurasi').textContent = `${c.akurasi}%`
  el('h-bintang').setAttribute('aria-label', `${bintang} dari 3 bintang`)
  el('h-bintang').replaceChildren(...[0, 1, 2].map(i => {
    const b = document.createElement('i')
    b.textContent = '★'
    if (i < bintang) { b.className = 'isi'; b.style.animationDelay = `${0.25 + i * 0.16}s` }
    return b
  }))
  const target = BERTAHAN.bintang[bintang]
  el('h-saran').textContent = c.hurufLemah.length
    ? `Sering meleset: ${c.hurufLemah.join(', ')}`
    : bertahan ? (target ? `Bintang berikutnya di ${target} kata.` : 'Tiga bintang. Luar biasa.')
    : c.bintang === 3 ? 'Tanpa salah. Sempurna.' : 'Tanpa salah. Sekarang lebih cepat.'
  el('h-skor').textContent = (bertahan ? `${c.kpm} kata per menit, skor ${c.skor}. ` : `Skor ${c.skor}, combo terpanjang x${c.comboMaks}. `)
    + (baru ? 'Rekor baru!' : `Rekor ${rekor}${bertahan ? ' kata' : ''}.`)
  pindah('hasil')
  el('lanjut-level').focus()
  bunyiHasil(bintang)
}

const SERU = ['KRAK!', 'DUAR!', 'BRAK!', 'BUM!', 'REMUK!']
let sisi = 1
function teriak(teks = SERU[Math.floor(Math.random() * SERU.length)], biru = false) {
  const d = document.createElement('div')
  d.className = biru ? 'seru biru' : 'seru'
  d.textContent = teks
  sisi *= -1
  d.style.left = `${50 + sisi * (tegak ? 22 : biru ? 36 : acak(34, 38))}%`
  d.style.top = `${tegak ? acak(57, 62) : acak(36, 48)}%`
  d.style.setProperty('--r', `${acak(-14, 8)}deg`)
  d.addEventListener('animationend', () => d.remove())
  el('teks').append(d)
}

function hantam(k: Kata3D, i: number, n: number) {
  if (!k.grup.parent) return // kata sudah lebih dulu jebol
  const p = k.posisiHuruf(i)
  efek.pakaiPetir(k.petir)
  poin(p.clone().setY(p.y + 1.2 * k.skala), n)
  efek.tambahSerpih(k.retakkan(i))
  efek.ledakan(p, k.skala)
  efek.cincin(new THREE.Vector3(p.x, p.y - 1.15 * k.skala + 0.03, p.z + 0.3), 1.7 * k.skala, 0.32, 0.7)
  trauma = Math.min(1, trauma + RASA.guncangHuruf)
}

/** Dampak penuh; kata pengganti sudah bisa diketik sejak huruf terakhir ditekan. */
function hancurkan(k: Kata3D, pengganti: Kata3D | null, n: number, bonus: number) {
  hantam(k, k.teks.length - 1, n)
  poin(new THREE.Vector3(0, 3, 0), bonus, true)
  efek.usirSerpihLama()
  efek.tambahSerpih(k.ledakkan())
  grupKata.remove(k.grup)
  if (pengganti) grupKata.add(pengganti.grup)
  else { pindah('menutup'); sisaTutup = 1.1 }
  for (let i = 0; i < k.teks.length; i += 2) {
    const p = k.posisiHuruf(i)
    efek.asap(p.setY(k.grup.position.y + 0.1).setZ(p.z + 0.5), acak(0.25, 0.42) * k.skala ** 1.5)
  }
  efek.cincin(new THREE.Vector3(0, 0.04, 0.2), 7, 0.55, 0.22)
  efek.cincin(new THREE.Vector3(0, 0.04, 0.2), 4.5, 0.45, 0.3)
  bunyiHancur()
  getar(k.petir ? [30, 25, 30, 25, 60] : 45)
  if (k.petir) {
    for (const i of [0, Math.floor(k.teks.length / 2), k.teks.length - 1]) {
      const p = k.posisiHuruf(i)
      efek.sambaran(new THREE.Vector3(p.x * 1.3 + acak(-2, 2), p.y + 9, p.z), p, 0.13, 0.3, 4)
    }
    setrum = BERTAHAN.petirLama
    bunyiGuntur()
  }
  warnaDampak = k.petir ? DAMPAK_PETIR : DAMPAK_KATA
  teriak(k.petir ? 'KESETRUM!' : undefined, k.petir)
  trauma = RASA.guncangKata
  if (!kurangiGerak.matches) beku = RASA.jedaDampak
  lambat = RASA.lamaLambat
}

function rayakan(combo: number) {
  const i = PUNCAK.findIndex(p => p[0] === combo)
  if (i < 0) return
  const d = document.createElement('div')
  d.className = 'combo-besar'
  d.innerHTML = `<b>x${combo}</b><span>${PUNCAK[i][1]}</span>`
  d.addEventListener('animationend', () => d.remove())
  el('teks').append(d)
  efek.konfeti(40 + i * 25)
  bunyiCombo(i)
  trauma = Math.min(1, trauma + 0.3)
}

function ketik(ch: string) {
  if (keadaan !== 'main' || !kata || nomor >= daftar.length) return
  catatan.mulai ||= performance.now()
  const benar = ch === kata.teks[posisi]
  papan.tekan(ch, benar)
  if (!benar) {
    catatan.ketikSalah(kata.teks[posisi])
    bunyiSalah()
    getar(30)
    trauma = Math.min(1, trauma + RASA.guncangSalah)
    perbaruiHud()
    return
  }
  el('petunjuk').classList.add('hilang')
  const k = kata, i = posisi++, dari = papan.posisi(ch), n = catatan.ketikBenar(), r = ronde
  if (indeks === MODE_BERTAHAN) k.dorong(BERTAHAN.dorong)
  bunyiHuruf(i)
  getar(12)
  if (k.petir) bunyiSetrum()
  efek.pakaiPetir(k.petir)
  rayakan(catatan.combo)
  efek.percikTombol(dari)
  let tiba = () => hantam(k, i, n)
  if (posisi === k.teks.length) {
    const bonus = catatan.kataSelesai(k.teks.length)
    nomor++
    posisi = 0
    let baru: Kata3D | null = null
    if (indeks === MODE_BERTAHAN) hancur++
    if (indeks === MODE_BERTAHAN || nomor < daftar.length) baru = kata = buatKata(0.15)
    else catatan.selesai = performance.now()
    tiba = () => hancurkan(k, baru, n, bonus)
  }
  efek.peluru(dari, k.posisiHuruf(i).add(new THREE.Vector3(0, 0, 0.5)), ambilHuruf(ch).utuh, () => {
    if (r !== ronde) return
    if (k.petir && k.grup.parent) efek.sambaran(dari, k.posisiHuruf(i), 0.075)
    tiba()
  })
  perbaruiHud()
}

if (SENTUH) {
  // Terbaca sejak jari menyentuh, dan tiap jari dihitung sendiri.
  el('layar').addEventListener('pointerdown', e => {
    if (keadaan !== 'main') return
    const ch = tombolDi(e.clientX, e.clientY)
    if (ch) { e.preventDefault(); ketik(ch) }
  })
  addEventListener('contextmenu', e => e.preventDefault())
}
addEventListener('resize', () => {
  const lama = tegak
  ukur()
  kata?.aturSkala()
  if (lama !== tegak) jeda() // HP diputar di tengah permainan
})

document.addEventListener('visibilitychange', () => { if (document.hidden) jeda() })

const AKSI: Partial<Record<Keadaan, Record<string, () => void>>> = {
  main: { Escape: jeda },
  jeda: { Enter: teruskan, Backspace: () => mulai(indeks), Escape: bukaMenu },
  hasil: { Enter: lanjutLevel, Backspace: () => mulai(indeks), Escape: bukaMenu },
}
const PANAH: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }

addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (e.repeat) { if (e.key === 'Enter') e.preventDefault(); return }
  const diTombol = e.target instanceof HTMLButtonElement
  siapkanSuara()
  // Enter pada tombol yang sedang terpilih dibiarkan jadi klik biasa.
  const aksi = AKSI[keadaan]?.[e.key]
  if (aksi && !(e.key === 'Enter' && diTombol)) { e.preventDefault(); aksi(); return }
  if ((keadaan === 'menu' || keadaan === 'jeda') && e.key.toLowerCase() === 'f') { void gantiLayar(); return }
  if (keadaan === 'menu') {
    const kartu = [...el('daftar').children] as HTMLButtonElement[]
    if (/^[1-9]$/.test(e.key)) kartu[Number(e.key) - 1]?.click()
    else if (e.key in PANAH && !(e.target instanceof HTMLInputElement)) {
      e.preventDefault()
      const kini = kartu.indexOf(document.activeElement as HTMLButtonElement)
      // Baris terakhir cuma satu kartu lebar.
      const tuju = kini < 0 ? kartu[0] : kartu[e.key === 'ArrowDown' ? Math.min(kini + 3, kartu.length - 1) : kini + PANAH[e.key]]
      if (tuju && !tuju.disabled) { tuju.focus(); bunyiPilih() }
    }
    return
  }
  if (/^[a-z]$/i.test(e.key)) ketik(e.key.toUpperCase())
})

const klik = (id: string, f: () => void) => el(id).addEventListener('click', () => { siapkanSuara(); f() })
klik('lanjut-level', lanjutLevel)
klik('ulang', () => mulai(indeks))
klik('hasil-menu', bukaMenu)
klik('teruskan', teruskan)
klik('jeda-ulang', () => mulai(indeks))
klik('jeda-menu', bukaMenu)
klik('tombol-jeda', jeda)

// ---------- Layar penuh ----------
type KunciTombol = { lock?: (k: string[]) => Promise<void>; unlock?: () => void }
const kunciTombol = (navigator as Navigator & { keyboard?: KunciTombol }).keyboard
async function gantiLayar() {
  try {
    if (document.fullscreenElement) { await document.exitFullscreen(); return }
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    // Chrome/Edge: Esc tetap jadi tombol jeda; tahan Esc untuk keluar layar penuh.
    await kunciTombol?.lock?.(['Escape'])
  } catch { /* ditolak browser: tetap main di jendela biasa */ }
}
if (!document.fullscreenEnabled) el('penuh').hidden = true
klik('penuh', () => { el('penuh').blur(); void gantiLayar() })
document.addEventListener('fullscreenchange', () => {
  const penuh = !!document.fullscreenElement
  el('penuh').textContent = penuh ? 'KELUAR LAYAR PENUH' : 'LAYAR PENUH'
  if (!penuh) {
    kunciTombol?.unlock?.()
    jeda() // browser tanpa kunci tombol: Esc keluar layar penuh sekaligus menjeda
  }
})

function tampilkanSuara() {
  const { nyala, volume } = setelanSuara()
  el('suara').textContent = nyala ? 'SUARA: NYALA' : 'SUARA: MATI'
  el<HTMLInputElement>('volume').value = String(nyala ? volume : 0)
}
klik('suara', () => { gantiSuara(); tampilkanSuara(); el('suara').blur() })
el('volume').addEventListener('input', () => { aturVolume(Number(el<HTMLInputElement>('volume').value)); tampilkanSuara() })
el('volume').addEventListener('change', () => { siapkanSuara(); bunyiHuruf(2) })
tampilkanSuara()

// ---------- Putaran ----------
const hitam = new THREE.MeshBasicMaterial({ color: WARNA.hitam }), putih = new THREE.MeshBasicMaterial({ color: WARNA.putih })
const semua = [lantai, papan.badan, papan.tulisan, grupKata, efek.serpihan, efek.grup, efek.garis]
function gambarLapis(tampil: THREE.Object3D[], bahan: THREE.Material | null) {
  semua.forEach(o => { o.visible = tampil.includes(o) })
  scene.overrideMaterial = bahan
  renderer.render(scene, kamera)
}

function gambar() {
  const dampak = beku > 0
  document.body.classList.toggle('dampak', dampak)
  renderer.clear()
  if (dampak) {
    scene.background = warnaDampak
    gambarLapis([efek.garis], null)
    scene.background = null
    gambarLapis([efek.serpihan, efek.grup], putih)
    gambarLapis([papan.badan], hitam)
    gambarLapis([papan.tulisan], null)
    scene.background = LATAR
  } else gambarLapis(semua.filter(o => o !== efek.garis), null)
}

let waktu = 0
function langkah(nyata: number) {
  if (keadaan === 'jeda') return
  waktu += nyata
  let dt = nyata
  if (beku > 0) { beku -= nyata; dt = 0 }
  else if (lambat > 0) {
    dt *= THREE.MathUtils.lerp(1, RASA.gerakLambat, lambat / RASA.lamaLambat)
    lambat = Math.max(0, lambat - nyata)
  }
  papan.perbarui(nyata)
  suasana.perbarui(keadaan === 'main' ? Math.min(1, catatan.combo / RASA.comboPuncak) : 0, nyata)
  if (keadaan === 'menutup' && (sisaTutup -= nyata) <= 0) tampilkanHasil()
  if (dt > 0) {
    efek.perbarui(dt)
    // Hanya kata yang sudah masuk panggung yang jatuh.
    const k = kata
    if (setrum > 0) setrum = Math.max(0, setrum - dt)
    if (k?.petir && k.grup.parent && (percik -= dt) <= 0) {
      percik = acak(0.05, 0.13)
      const titik = () => k.posisiHuruf(Math.floor(Math.random() * k.teks.length)).add(new THREE.Vector3(acak(-0.6, 0.6), acak(-1, 1.1), 0.45).multiplyScalar(k.skala))
      const a = titik(), b = titik()
      if (a.distanceTo(b) > 2) b.lerpVectors(a, b, 2 / a.distanceTo(b))
      efek.sambaran(a, b, 0.03, 0.09, 1)
    }
    if (k?.grup.parent && k.perbarui(setrum > 0 ? dt * BERTAHAN.petirLaju : dt)) {
      if (indeks === MODE_BERTAHAN) { jebol(k); return }
      bunyiMendarat()
      trauma = Math.min(1, trauma + 0.3)
      efek.asap(new THREE.Vector3(-1.5, 0, 0.6), 0.16)
      efek.asap(new THREE.Vector3(1.5, 0, 0.6), 0.16)
    }
  }
  const bahaya = indeks === MODE_BERTAHAN && keadaan === 'main' && kata ? Math.max(0, (kata.dekat - 0.6) / 0.4) : 0
  el('listrik').style.opacity = (setrum > 0 && keadaan === 'main' ? 0.15 + 0.6 * setrum / BERTAHAN.petirLama : 0).toFixed(2)
  el('bahaya').style.opacity = (bahaya * 0.75).toFixed(2)
  if (bahaya > 0 && (detak -= nyata) <= 0) { bunyiBahaya(); detak = 0.34 - bahaya * 0.16 }
  trauma = Math.max(0, trauma - nyata * 2.4)
  const g = kurangiGerak.matches ? 0 : trauma * trauma
  const goyang = (s: number) => Math.sin(waktu * 61 + s) * 0.6 + Math.sin(waktu * 97 + s * 2.3) * 0.4
  kamera.position.set(POSISI.x + goyang(1) * g * 0.28, POSISI.y + goyang(5) * g * 0.24, POSISI.z - g * 0.45)
  kamera.lookAt(SASARAN)
  kamera.rotation.z += goyang(9) * g * 0.022
}

// Pola pecahan semua huruf disiapkan di awal supaya tidak tersendat saat main.
for (const ch of new Set(LEVEL.flatMap(l => l.kata).join(''))) ambilHuruf(ch)

// Susun semua shader sekarang, bukan saat pukulan pertama.
{
  const jauh = new THREE.Vector3(0, -30, 0), contoh = new Kata3D('API', -30), contohPetir = new Kata3D('API', -30, 0, true)
  efek.sambaran(jauh, jauh.clone().setX(3), 0.1)
  efek.tambahSerpih(contohPetir.retakkan(0))
  efek.ledakan(jauh, 1)
  efek.asap(jauh, 0.3)
  efek.tambahSerpih(contoh.retakkan(0))
  renderer.compile(scene, kamera)
  beku = 1; gambar()
  beku = 0; gambar()
  efek.konfeti(5)
  efek.perbarui(10)
}
bukaMenu()

// HP yang kewalahan diringankan bertahap: resolusi dulu, lalu bayangan.
const RINGANKAN = [
  () => renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25)),
  () => renderer.setPixelRatio(1),
  () => { matahari.castShadow = false },
]
let rataFrame = 16, tahapRingan = 0, tungguRingan = 2
function pantauKelancaran(dt: number) {
  if (!SENTUH || tahapRingan >= RINGANKAN.length || keadaan === 'jeda') return
  rataFrame += (Math.min(dt, 0.1) * 1000 - rataFrame) * 0.03
  if ((tungguRingan -= dt) > 0 || rataFrame < 23) return
  RINGANKAN[tahapRingan++]()
  tungguRingan = 2
  rataFrame = 16
}

let lalu = performance.now()
let otomatis = true
renderer.setAnimationLoop(kini => {
  const dt = Math.min(0.05, Math.max(0, (kini - lalu) / 1000))
  lalu = kini
  if (!otomatis) return
  pantauKelancaran(dt)
  langkah(dt)
  gambar()
})

if (import.meta.env.DEV) {
  // Untuk pengujian: jalankan waktu secara manual, frame demi frame.
  Object.assign(window, { uji: {
    manual() { otomatis = false },
    maju(d: number) { for (let t = 0; t < d - 1e-6; t += 1 / 120) langkah(1 / 120); gambar() },
    get keadaan() { return { nyawa, hancur, petir: !!kata?.petir, setrum, dekat: kata?.dekat ?? null, keadaan, skor: catatan.skor, combo: catatan.combo, kata: kata?.teks ?? '', posisi, nomor, serpih: efek.serpihan.children.length, efek: efek.grup.children.length } },
    info: renderer.info,
    tombol: () => Object.fromEntries(pusatTombol),
    get ringan() { return tahapRingan },
  } })
}

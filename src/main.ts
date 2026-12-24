import '@fontsource/archivo-black'
import './gaya.css'
import * as THREE from 'three'
import { PanggungEfek } from './efek'
import { ambilHuruf } from './huruf'
import { Kata3D } from './kata3d'
import { JUMLAH_KATA, LEVEL, susunLevel } from './kata'
import { Keyboard } from './keyboard'
import { bacaRekor, Catatan, simpanRekor } from './nilai'
import { PUNCAK, RASA, WARNA } from './setelan'
import { Suasana } from './suasana'
import {
  aturVolume, bunyiCombo, bunyiHancur, bunyiHasil, bunyiHuruf, bunyiMendarat, bunyiPilih, bunyiSalah,
  gantiSuara, setelanSuara, siapkanSuara,
} from './suara'

await document.fonts.load('76px "Archivo Black"')

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const kurangiGerak = matchMedia('(prefers-reduced-motion: reduce)')
const acak = (a: number, b: number) => a + Math.random() * (b - a)

// ---------- Panggung ----------
const renderer = new THREE.WebGLRenderer({ canvas: el<HTMLCanvasElement>('layar'), antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
renderer.autoClear = false

const scene = new THREE.Scene()
const kamera = new THREE.PerspectiveCamera(40, 1, 0.1, 80)
const POSISI = new THREE.Vector3(0, 3.5, 10.2), SASARAN = new THREE.Vector3(0, 0.75, 0)

const matahari = new THREE.DirectionalLight(0xfff4e6, 3.2)
matahari.position.set(-6, 9, 7)
matahari.castShadow = true
matahari.shadow.mapSize.set(2048, 2048)
matahari.shadow.radius = 4
matahari.shadow.normalBias = 0.03
Object.assign(matahari.shadow.camera, { left: -9, right: 9, top: 8, bottom: -7, near: 1, far: 30 })
const langit = new THREE.HemisphereLight(0xfff8ee, 0x8a7f78, 1.5)
scene.add(matahari, langit)
const suasana = new Suasana(matahari, langit)
const LATAR = suasana.latar, LATAR_DAMPAK = new THREE.Color(WARNA.oranye)
scene.background = LATAR

const lantai = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ opacity: 0.38 }))
lantai.rotation.x = -Math.PI / 2
lantai.position.z = -18.3 // berhenti sebelum keyboard, supaya tidak menutupi tombol
lantai.receiveShadow = true
scene.add(lantai)

const papan = new Keyboard(), efek = new PanggungEfek(), grupKata = new THREE.Group()
for (const g of [papan.badan, papan.tulisan]) { g.position.set(0, 0.05, 2.2); g.rotation.x = 0.16; g.scale.setScalar(0.82) }
scene.add(papan.badan, papan.tulisan, grupKata, efek.serpihan, efek.grup, efek.garis)

function ukur() {
  renderer.setSize(innerWidth, innerHeight, false)
  kamera.aspect = innerWidth / innerHeight
  // Layar sempit: lebarkan sudut pandang supaya kata tetap muat.
  kamera.fov = kamera.aspect >= 1.7 ? 40 : 2 * Math.atan(Math.tan(20 * Math.PI / 180) * 1.7 / kamera.aspect) * 180 / Math.PI
  kamera.updateProjectionMatrix()
}
addEventListener('resize', ukur)
ukur()

// ---------- Permainan ----------
let indeks = 0            // level yang sedang dimainkan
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
  el('hitung').textContent = `${nomor}/${JUMLAH_KATA}`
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
  nomor = posisi = 0
  catatan = new Catatan()
}

function mulai(i: number) {
  kosongkan()
  indeks = i
  daftar = susunLevel(LEVEL[i])
  efek.gravitasi = LEVEL[i].gravitasi
  el('nomor-level').textContent = String(i + 1).padStart(2, '0')
  el('nama-level').textContent = LEVEL[i].nama
  kata = new Kata3D(daftar[0], 6)
  grupKata.add(kata.grup)
  ;(document.activeElement as HTMLElement | null)?.blur()
  pindah('main')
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
  }))
  pindah('menu')
  ;(el('daftar').children[terakhir] as HTMLElement).focus()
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
const lanjutLevel = () => indeks + 1 < LEVEL.length ? mulai(indeks + 1) : bukaMenu()

function tampilkanHasil() {
  const c = catatan, baru = simpanRekor(indeks, c.skor, c.bintang), rekor = bacaRekor()[indeks]?.skor ?? c.skor
  el('judul-hasil').textContent = `${LEVEL[indeks].nama} SELESAI`
  el('teks-lanjut').textContent = indeks + 1 < LEVEL.length ? `LEVEL ${indeks + 2}, ${LEVEL[indeks + 1].nama}` : 'KEMBALI KE MENU'
  el('h-kpm').textContent = String(c.kpm)
  el('h-akurasi').textContent = `${c.akurasi}%`
  el('h-bintang').setAttribute('aria-label', `${c.bintang} dari 3 bintang`)
  el('h-bintang').replaceChildren(...[0, 1, 2].map(i => {
    const b = document.createElement('i')
    b.textContent = '★'
    if (i < c.bintang) { b.className = 'isi'; b.style.animationDelay = `${0.25 + i * 0.16}s` }
    return b
  }))
  el('h-saran').textContent = c.hurufLemah.length
    ? `Sering meleset: ${c.hurufLemah.join(', ')}`
    : c.bintang === 3 ? 'Tanpa salah. Sempurna.' : 'Tanpa salah. Sekarang lebih cepat.'
  el('h-skor').textContent = `Skor ${c.skor}, combo terpanjang x${c.comboMaks}. `
    + (baru ? 'Rekor baru!' : `Rekor ${rekor}.`)
  pindah('hasil')
  el('lanjut-level').focus()
  bunyiHasil(c.bintang)
}

const SERU = ['KRAK!', 'DUAR!', 'BRAK!', 'BUM!', 'REMUK!']
let sisi = 1
function teriak() {
  const d = document.createElement('div')
  d.className = 'seru'
  d.textContent = SERU[Math.floor(Math.random() * SERU.length)]
  sisi *= -1
  d.style.left = `${50 + sisi * acak(34, 38)}%`
  d.style.top = `${acak(36, 48)}%`
  d.style.setProperty('--r', `${acak(-14, 8)}deg`)
  d.addEventListener('animationend', () => d.remove())
  el('teks').append(d)
}

function hantam(k: Kata3D, i: number, n: number) {
  const p = k.posisiHuruf(i)
  poin(p.clone().setY(p.y + 1.2 * k.skala), n)
  efek.tambahSerpih(k.retakkan(i))
  efek.ledakan(p, k.skala)
  efek.cincin(new THREE.Vector3(p.x, 0.03, 0.3), 1.7 * k.skala, 0.32, 0.7)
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
    efek.asap(p.setY(0.1).setZ(0.5), acak(0.25, 0.42) * k.skala ** 1.5)
  }
  efek.cincin(new THREE.Vector3(0, 0.04, 0.2), 7, 0.55, 0.22)
  efek.cincin(new THREE.Vector3(0, 0.04, 0.2), 4.5, 0.45, 0.3)
  bunyiHancur()
  teriak()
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
    trauma = Math.min(1, trauma + RASA.guncangSalah)
    perbaruiHud()
    return
  }
  el('petunjuk').classList.add('hilang')
  const k = kata, i = posisi++, dari = papan.posisi(ch), n = catatan.ketikBenar(), r = ronde
  bunyiHuruf(i)
  rayakan(catatan.combo)
  efek.percikTombol(dari)
  let tiba = () => hantam(k, i, n)
  if (posisi === k.teks.length) {
    const bonus = catatan.kataSelesai(k.teks.length)
    nomor++
    posisi = 0
    let baru: Kata3D | null = null
    if (nomor < daftar.length) baru = kata = new Kata3D(daftar[nomor], 5)
    else catatan.selesai = performance.now()
    tiba = () => hancurkan(k, baru, n, bonus)
  }
  efek.peluru(dari, k.posisiHuruf(i).setZ(0.5), ambilHuruf(ch).utuh, () => { if (r === ronde) tiba() })
  perbaruiHud()
}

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
      const tuju = kini < 0 ? kartu[0] : kartu[kini + PANAH[e.key]]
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
    scene.background = LATAR_DAMPAK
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
    if (kata?.grup.parent && kata.perbarui(dt)) {
      bunyiMendarat()
      trauma = Math.min(1, trauma + 0.3)
      efek.asap(new THREE.Vector3(-1.5, 0, 0.6), 0.16)
      efek.asap(new THREE.Vector3(1.5, 0, 0.6), 0.16)
    }
  }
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
  const jauh = new THREE.Vector3(0, -30, 0), contoh = new Kata3D('API', -30)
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

let lalu = performance.now()
let otomatis = true
renderer.setAnimationLoop(kini => {
  const dt = Math.min(0.05, Math.max(0, (kini - lalu) / 1000))
  lalu = kini
  if (!otomatis) return
  langkah(dt)
  gambar()
})

if (import.meta.env.DEV) {
  // Untuk pengujian: jalankan waktu secara manual, frame demi frame.
  Object.assign(window, { uji: {
    manual() { otomatis = false },
    maju(d: number) { for (let t = 0; t < d - 1e-6; t += 1 / 120) langkah(1 / 120); gambar() },
    get keadaan() { return { keadaan, skor: catatan.skor, combo: catatan.combo, kata: kata?.teks ?? '', posisi, nomor, serpih: efek.serpihan.children.length, efek: efek.grup.children.length } },
    info: renderer.info,
  } })
}

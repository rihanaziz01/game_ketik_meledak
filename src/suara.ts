// Semua suara dibuat langsung dengan Web Audio, tanpa file.
let ctx: AudioContext | null = null
let induk: GainNode
let derau: AudioBuffer
let nyala = true
let volume = 75
const KUNCI = 'ketik-meledak.suara'
try {
  const s = JSON.parse(localStorage.getItem(KUNCI) ?? '{}')
  if (typeof s.nyala === 'boolean') nyala = s.nyala
  if (typeof s.volume === 'number') volume = Math.min(100, Math.max(0, s.volume))
} catch { /* pakai bawaan */ }
const keras = () => nyala ? volume / 100 : 0
function terapkan() {
  if (ctx) induk.gain.setTargetAtTime(keras(), ctx.currentTime, 0.01)
  try { localStorage.setItem(KUNCI, JSON.stringify({ nyala, volume })) } catch { /* abaikan */ }
}
export const setelanSuara = () => ({ nyala, volume })
export function aturVolume(v: number) { volume = v; nyala = v > 0; terapkan() }

export function siapkanSuara() {
  if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return }
  ctx = new AudioContext({ latencyHint: 'interactive' })
  induk = ctx.createGain()
  induk.gain.value = keras()
  const tekan = ctx.createDynamicsCompressor()
  tekan.threshold.value = -14; tekan.ratio.value = 6; tekan.attack.value = 0.002; tekan.release.value = 0.12
  induk.connect(tekan).connect(ctx.destination)
  derau = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const d = derau.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
}
export function gantiSuara() {
  nyala = !nyala
  if (nyala && volume === 0) volume = 75
  terapkan()
}

function nada(tipe: OscillatorType, f0: number, f1: number, lama: number, keras: number, tunda = 0) {
  if (!ctx) return
  const t = ctx.currentTime + tunda, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = tipe
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + lama)
  g.gain.setValueAtTime(keras, t); g.gain.exponentialRampToValueAtTime(0.001, t + lama)
  o.connect(g).connect(induk); o.start(t); o.stop(t + lama)
}
function desis(tipe: BiquadFilterType, f0: number, f1: number, lama: number, keras: number, tunda = 0) {
  if (!ctx) return
  const t = ctx.currentTime + tunda, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  s.buffer = derau; f.type = tipe
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + lama)
  g.gain.setValueAtTime(keras, t); g.gain.exponentialRampToValueAtTime(0.001, t + lama)
  s.connect(f).connect(g).connect(induk); s.start(t, Math.random() * 0.4, lama)
}

const TANGGA = [0, 3, 5, 7, 10, 12, 15, 17, 19]
export function bunyiHuruf(urutan: number) {
  const f = 196 * 2 ** (TANGGA[Math.min(urutan, TANGGA.length - 1)] / 12)
  desis('highpass', 3500, 2500, 0.025, 0.5)
  nada('sine', 190, 48, 0.13, 0.9)
  nada('square', f, f * 0.98, 0.09, 0.11)
  desis('bandpass', 1800, 500, 0.1, 0.55)
}
export function bunyiHancur() {
  nada('sine', 130, 28, 0.6, 1.3)
  nada('sawtooth', 95, 32, 0.22, 0.45)
  desis('lowpass', 7000, 160, 0.5, 1.2)
  for (let i = 0; i < 7; i++) desis('bandpass', 900 + Math.random() * 2600, 700, 0.05, 0.4, 0.12 + Math.random() * 0.45)
}
export function bunyiMendarat() {
  nada('sine', 85, 36, 0.18, 0.8)
  desis('lowpass', 700, 120, 0.12, 0.6)
}
export function bunyiSalah() {
  nada('square', 110, 80, 0.12, 0.2)
  desis('lowpass', 500, 200, 0.06, 0.4)
}
export function bunyiHasil(bintang: number) {
  for (let i = 0; i < bintang; i++) {
    nada('square', 392 * 2 ** ([0, 4, 7][i] / 12), 392 * 2 ** ([0, 4, 7][i] / 12), 0.25, 0.16, 0.25 + i * 0.16)
    nada('sine', 160, 50, 0.14, 0.7, 0.25 + i * 0.16)
  }
}
export function bunyiCombo(tingkat: number) {
  const dasar = 262 * 2 ** (tingkat * 2 / 12)
  ;[0, 4, 7, 12].forEach((n, i) => nada('sawtooth', dasar * 2 ** (n / 12), dasar * 2 ** (n / 12), 0.22, 0.13, i * 0.045))
  desis('bandpass', 500, 6000, 0.35, 0.5)
}
export function bunyiSetrum() {
  nada('sawtooth', 2100, 160, 0.09, 0.22)
  nada('square', 1300, 90, 0.12, 0.12, 0.02)
  desis('highpass', 5200, 2400, 0.1, 0.45)
}
export function bunyiGuntur() {
  desis('highpass', 3000, 900, 0.12, 0.9)
  desis('lowpass', 2600, 70, 0.95, 1.5, 0.03)
  nada('sine', 75, 24, 0.95, 1.2, 0.03)
  for (let i = 0; i < 4; i++) desis('lowpass', 420, 90, 0.22, 0.7, 0.25 + i * 0.17 + Math.random() * 0.08)
}
export function bunyiBahaya() { nada('sine', 95, 55, 0.16, 0.9) }
export function bunyiJebol() {
  nada('sawtooth', 220, 30, 0.7, 0.6)
  nada('sine', 90, 24, 0.8, 1.2)
  desis('lowpass', 3000, 90, 0.7, 1.2)
}
export function bunyiPilih() { nada('square', 440, 440, 0.05, 0.08) }

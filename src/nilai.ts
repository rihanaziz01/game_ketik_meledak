import { SYARAT } from './setelan'

// Hitungan skor dan hasil, terpisah dari tampilan.
export const nilaiHuruf = (combo: number) => 10 + combo
export const nilaiKata = (panjang: number, combo: number) => 25 * panjang + 2 * combo

export class Catatan {
  skor = 0
  combo = 0
  comboMaks = 0
  benar = 0
  salah = 0
  mulai = 0
  selesai = 0
  private meleset = new Map<string, number>()

  ketikBenar() {
    this.benar++
    this.combo++
    this.comboMaks = Math.max(this.comboMaks, this.combo)
    const n = nilaiHuruf(this.combo)
    this.skor += n
    return n
  }
  kataSelesai(panjang: number) {
    const n = nilaiKata(panjang, this.combo)
    this.skor += n
    return n
  }
  ketikSalah(seharusnya: string) {
    this.salah++
    this.combo = 0
    this.meleset.set(seharusnya, (this.meleset.get(seharusnya) ?? 0) + 1)
  }
  /** Kata per menit; satu "kata" = 5 huruf, standar umum tes mengetik. */
  get kpm() {
    const menit = (this.selesai - this.mulai) / 60000
    return menit > 0 ? Math.round(this.benar / 5 / menit) : 0
  }
  // Dibulatkan ke bawah supaya 100% hanya untuk yang benar-benar tanpa salah.
  get akurasi() { return Math.floor((this.benar / Math.max(1, this.benar + this.salah)) * 100) }
  get bintang() {
    if (this.akurasi >= SYARAT.tiga.akurasi && this.kpm >= SYARAT.tiga.kpm) return 3
    if (this.akurasi >= SYARAT.dua.akurasi && this.kpm >= SYARAT.dua.kpm) return 2
    return 1
  }
  get hurufLemah() { return [...this.meleset].sort((a, b) => b[1] - a[1]).slice(0, 3).map(a => a[0]) }
}

export interface Rekor { skor: number; bintang: number }
const KUNCI = 'ketik-meledak.level'
export function bacaRekor(): Record<string, Rekor | undefined> {
  try { return JSON.parse(localStorage.getItem(KUNCI) ?? '{}') ?? {} } catch { return {} }
}
/** Skor dan bintang terbaik disimpan terpisah; mengembalikan true kalau skornya rekor baru. */
export function simpanRekor(level: string | number, skor: number, bintang: number) {
  const semua = bacaRekor(), lama = semua[level]
  semua[level] = { skor: Math.max(skor, lama?.skor ?? 0), bintang: Math.max(bintang, lama?.bintang ?? 0) }
  try { localStorage.setItem(KUNCI, JSON.stringify(semua)) } catch { /* penyimpanan diblokir: main tetap jalan */ }
  return skor > (lama?.skor ?? 0)
}

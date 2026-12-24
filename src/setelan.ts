import { SENTUH } from './perangkat'

// Semua angka yang menentukan "rasa" pukulan ada di sini.
export const RASA = {
  waktuPeluru: 0.055,     // detik, huruf terbang dari tombol ke kata
  jedaDampak: 0.075,      // detik, layar oranye membeku saat kata hancur
  gerakLambat: 0.35,      // kecepatan waktu tepat setelah dampak
  lamaLambat: 0.16,       // detik, sampai waktu kembali normal
  guncangHuruf: 0.32,     // 0..1
  guncangKata: 0.95,
  guncangSalah: 0.18,
  gravitasi: -24,
  gravitasiKata: -75,     // kata baru jatuh lebih berat dari pecahan
  comboPuncak: 50,        // combo saat latar mencapai paling gelap
  daurPecahan: 1.5,       // detik sebelum pecahan menyusut hilang
}
// Mode Bertahan: berapa lama satu kata butuh untuk sampai ke keyboard.
export const BERTAHAN = {
  nyawa: 3,
  perHuruf: 0.75, perHurufMin: 0.09, susut: 0.96,   // detik per huruf, menyusut tiap kata
  ruang: 1.3, ruangMin: 0.45, susutRuang: 0.95,     // detik tambahan untuk membaca kata
  dorong: 0.015,                                    // huruf benar mendorong kata mundur sedikit
  tombolRusak: 3,
  bintang: [10, 20, 35],                            // jumlah kata hancur
  // Kata petir: menghancurkannya melambatkan kata-kata berikutnya.
  petirPertama: [4, 5], petirJarak: [5, 7],         // urutan kata, dipilih acak di antaranya
  petirLama: 5,                                     // detik
  petirLaju: 0.5,                                   // 0.5 = setengah kecepatan
}
// Mengetik di layar sentuh lebih pelan, jadi waktunya lebih longgar dan syaratnya lebih ringan.
const LONGGAR = SENTUH ? 1.35 : 1
export const SYARAT = { tiga: { akurasi: 95, kpm: SENTUH ? 30 : 45 }, dua: { akurasi: 88, kpm: SENTUH ? 16 : 25 } }
export function lamaKata(panjang: number, ke: number) {
  const b = BERTAHAN
  return LONGGAR * panjang * Math.max(b.perHurufMin, b.perHuruf * b.susut ** ke) + LONGGAR * Math.max(b.ruangMin, b.ruang * b.susutRuang ** ke)
}
// Combo yang memicu perayaan besar.
export const PUNCAK: [number, string][] = [[10, 'MEMBARA!'], [25, 'MENGGILA!'], [50, 'MELEDAK!'], [100, 'MUSTAHIL!']]
export const WARNA = { oranye: 0xf04e0a, merah: 0xc81e1e, biru: 0x18d2ff, biruTua: 0x06336e, hitam: 0x141212, putih: 0xffffff }

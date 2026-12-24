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
// Combo yang memicu perayaan besar.
export const PUNCAK: [number, string][] = [[10, 'MEMBARA!'], [25, 'MENGGILA!'], [50, 'MELEDAK!'], [100, 'MUSTAHIL!']]
export const WARNA = { oranye: 0xf04e0a, merah: 0xc81e1e, hitam: 0x141212, putih: 0xffffff }

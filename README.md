# Ketik Meledak

Game mengetik 3D berbahasa Indonesia. Ketik kata di layar, dan setiap huruf yang benar meretakkannya sampai seluruh kata meledak.

**Main sekarang: https://ketik-meledak.vercel.app** (laptop dan HP)

![Combo 50 di level Pemanasan](docs/combo.jpg)

## Isi permainan

- **6 level bertema:** Pemanasan, Dapur, Satwa, Nusantara, Angkasa (pecahan melayang), dan Kiamat (kata panjang, gravitasi berat). Satu level berisi 20 kata acak.
- **Mode Bertahan:** kata meluncur ke arah keyboard dan makin lama makin cepat. Kata yang lolos menghabiskan satu dari tiga nyawa dan merusak beberapa tombol.
- **Kata petir:** kata biru di Mode Bertahan. Menghancurkannya melambatkan kata berikutnya selama 5 detik.
- **Combo:** makin panjang, makin besar nilai tiap huruf dan makin gelap latarnya. Salah ketik mengembalikannya ke nol.
- **Hasil:** kata per menit, akurasi, bintang, dan huruf yang sering meleset. Rekor disimpan di browser masing-masing.

![Kata petir di Mode Bertahan](docs/petir.jpg)

Di HP, keyboard 3D-nya disentuh langsung, dengan getaran di perangkat yang mendukung.

![Tampilan di HP](docs/hp.jpg)

## Kontrol

| Tombol | Fungsi |
|---|---|
| Huruf | Mengetik kata |
| 1-7, atau panah lalu Enter | Memilih level di menu |
| Esc | Jeda |
| Backspace | Mengulang, dari layar jeda atau hasil |
| F | Layar penuh, dari menu atau jeda |

## Menjalankan sendiri

Butuh [Node.js](https://nodejs.org) 22 atau lebih baru.

```bash
npm install
npm run dev      # buka http://localhost:5173
npm run hp       # sama, tapi bisa dibuka dari HP di Wi-Fi yang sama
npm run build    # hasil siap unggah di folder dist
```

Setiap push ke branch `main` otomatis memperbarui situsnya lewat Vercel.

## Mengubah permainan

| Yang ingin diubah | Berkas |
|---|---|
| Guncangan, jeda, gravitasi, tingkat sulit, kata petir | `src/setelan.ts` |
| Daftar kata dan level | `src/kata.ts` |
| Rumus skor dan bintang | `src/nilai.ts` |
| Suara | `src/suara.ts` |
| Ledakan, asap, dan petir | `src/efek.ts` |

Kata hanya boleh memakai huruf A-Z, 3 sampai 9 huruf, dan tiap level butuh minimal 20 kata.

## Dibuat dengan

- [Three.js](https://threejs.org), TypeScript, dan [Vite](https://vite.dev)
- Font [Archivo Black](https://fonts.google.com/specimen/Archivo+Black) (SIL Open Font License)
- Semua suara dibuat langsung dengan Web Audio, tanpa berkas audio

Gaya visualnya terinspirasi dari game Hot Keys yang ditampilkan di Rive Realm.

export interface Level { nama: string; ket: string; gravitasi: number; kata: string[] }

const k = (s: string) => s.trim().split(/\s+/)
export const LEVEL: Level[] = [
  { nama: 'PEMANASAN', ket: 'Kata pendek', gravitasi: -24, kata: k(`
    API AIR ABU BATU KOPI ROTI LAUT PALU BESI GULA KAYU TOPI PETI DEBU BAJA SAPU MEJA BUKU PITA RODA GIGI JALA KACA LEM`) },
  { nama: 'DAPUR', ket: 'Bumbu dan masakan', gravitasi: -24, kata: k(`
    SOTO SATE NASI TAHU JAHE BAKSO TEMPE GARAM KECAP CABAI RAWON GUDEG WAJAN PANCI SAMBAL MERICA KUNYIT BAWANG PEMPEK
    SENDOK KOMPOR LUMPIA RENDANG KETUPAT LONTONG KERUPUK`) },
  { nama: 'SATWA', ket: 'Nama binatang', gravitasi: -24, kata: k(`
    HIU RUSA ULAR CUMI PAUS KUDA AYAM MACAN GAJAH BADAK BUAYA KATAK ELANG LEBAH SEMUT TAPIR CICAK KOMODO KUCING NYAMUK
    KANCIL MUSANG LANDAK HARIMAU MERPATI`) },
  { nama: 'NUSANTARA', ket: 'Kota, pulau, gunung', gravitasi: -24, kata: k(`
    BALI ACEH SOLO TOBA MEDAN PAPUA AMBON JAMBI BOGOR BROMO LOMBOK FLORES MANADO PADANG MALANG KUPANG MALUKU TORAJA
    JAKARTA BANDUNG TERNATE RINJANI SURABAYA KRAKATAU SEMARANG`) },
  { nama: 'ANGKASA', ket: 'Pecahan melayang', gravitasi: -4.5, kata: k(`
    BUMI MARS ROKET ORBIT KOMET BULAN VENUS TITAN HAMPA KAWAH ALIEN PLANET METEOR NEBULA KOSMOS LANGIT CAHAYA BINTANG
    SATELIT GALAKSI GERHANA ANGKASA SATURNUS ASTRONOT TELESKOP MATAHARI`) },
  { nama: 'KIAMAT', ket: 'Panjang dan berat', gravitasi: -46, kata: k(`
    GUNTUR AMUKAN LEDAKAN BENCANA LETUSAN TSUNAMI TORNADO PRAHARA LONGSOR PUSARAN PECAHAN HUJAMAN GEMPURAN RUNTUHAN
    DENTUMAN BENTURAN HANTAMAN SERANGAN TABRAKAN SERPIHAN KEBAKARAN GELOMBANG KERUSAKAN GUNCANGAN KEKACAUAN`) },
]
export const JUMLAH_KATA = 20

/** 20 kata acak tanpa ulangan, diurutkan dari yang pendek. */
export function susunLevel(level: Level) {
  const a = [...level.kata]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a.slice(0, JUMLAH_KATA).sort((x, y) => x.length - y.length)
}

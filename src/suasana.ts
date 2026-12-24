import * as THREE from 'three'

// Warna latar menurut panas combo: [tengah, pinggir]
const TAHAP: [number, string, string][] = [
  [0, '#f6f0e6', '#c4b8a9'],
  [0.3, '#f3d6c2', '#b98f7c'],
  [0.65, '#9a6a60', '#2c1c1e'],
  [1, '#946a8c', '#120b18'],
]

/** Latar dan lampu yang ikut memanas seiring combo. */
export class Suasana {
  readonly latar: THREE.CanvasTexture
  private g: CanvasRenderingContext2D
  private panas = 0
  private tergambar = -1

  constructor(private matahari: THREE.DirectionalLight, private langit: THREE.HemisphereLight) {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    this.g = c.getContext('2d')!
    this.latar = new THREE.CanvasTexture(c)
    this.latar.colorSpace = THREE.SRGBColorSpace
    this.perbarui(0, 0)
  }

  perbarui(target: number, dt: number) {
    // Memanas pelan, padam cepat saat combo putus.
    this.panas += (target - this.panas) * (1 - Math.exp(-(target < this.panas ? 7 : 2.5) * dt))
    const p = this.panas
    if (Math.abs(p - this.tergambar) < 0.002) return
    this.tergambar = p
    const i = Math.max(1, TAHAP.findIndex(t => t[0] >= p)), a = TAHAP[i - 1], b = TAHAP[i]
    const k = (p - a[0]) / (b[0] - a[0])
    const campur = (x: string, y: string) => '#' + new THREE.Color(x).lerp(new THREE.Color(y), k).getHexString()
    const r = this.g.createRadialGradient(128, 112, 12, 128, 128, 190)
    r.addColorStop(0, campur(a[1], b[1])); r.addColorStop(1, campur(a[2], b[2]))
    this.g.fillStyle = r
    this.g.fillRect(0, 0, 256, 256)
    this.latar.needsUpdate = true
    this.matahari.intensity = 3.2 - 1.5 * p
    this.langit.intensity = 1.5 - 0.7 * p
    document.body.classList.toggle('gelap', p > 0.5)
  }
}

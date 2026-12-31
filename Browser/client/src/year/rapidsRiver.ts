// Follow the natural grade at the falls. A cross section runs west to east
// from one riverbank to the other. The mill channel fans out along the lip
// before turning west around the lower field and emptying beside the eddy.
type Section = [z: number, west: number, east: number, y: number]
const river: Section[] = [
  [24, -15, -8.4, 1.11],
  [16, -13.6, -7.2, 1.11],
  [12, -13.9, -7.7, 1.11],
  [10, -13.4, -8.4, 1.11],
  [8.3, -14.2, -8.1, 1.11],
  [6.8, -13.7, -7.4, 1.11],
  [6.1, -13.8, -7.5, 0.94],
  [5, -12.8, -7.15, 0.94],
  [3.8, -12, -7.4, 0.94],
  [3.05, -11.6, -6.6, 0.94],
  [2.8, -11.7, -5.4, 0.94],
  [2.6, -11.4, 2.7, 0.94],
  [2, -11.1, 4.2, 0.78],
  [1.3, -10.6, 4.85, 0.53],
  [0.7, -10.2, 4.4, 0.31],
  [0.4, -10.5, 3.3, 0.2],
  [0.24, -10.35, -2.9, 0.19],
  [0.02, -10.45, -5.5, 0.18],
  [-0.6, -10.1, -6.6, 0.18],
  [-1.55, -10.3, -7.15, 0.18],
  [-2.1, -10.0, -7.65, 0.18],
  [-2.6, -10.45, -7.8, 0.057],
  [-3.2, -10.5, -8, 0.05],
  [-4.4, -11, -8.3, 0.04],
  [-5.1, -11.4, -8.2, 0.039],
  [-5.9, -12.6, -7.5, 0.035],
  [-6.4, -13.3, -7.1, -0.024],
  [-7.6, -14.4, -6.7, -0.19],
]

export function rapidsRiver(frozen: boolean) {
  const positions: number[] = [], indices: number[] = [], colors: number[] = []
  const shore = frozen ? 0xe6f1f0 : 0xb4c990
  const shallows = frozen ? 0xcce7eb : 0x68b4a8
  const deep = frozen ? 0x98c9db : 0x237688
  const current = frozen ? 0xb2d9e0 : 0x3698a3
  const white = frozen ? 0xe4f0f5 : 0xaeebe0
  river.forEach(([z, west, east, y], i) => {
    const rapid = z <= 2.6 && z >= 0.24
    const center = rapid ? (i % 2 ? current : white) : deep
    const palette = [shore, shallows, current, center, center, center, current, shallows, shore]
    // Blend into the river plane before the surfaces meet at the mouth.
    if (z <= -6.4) palette.fill(frozen ? 0x9ac6d7 : 0x358c99)
    const band = Math.min(0.28, (east - west) / 10)
    const offsets = [0, band, 2 * band, (east-west) * 0.3, (east-west) * 0.5,
      (east-west) * 0.7, east - west - 2 * band, east - west - band, east - west]
    const stride = offsets.length
    offsets.forEach((x, j) => {
      const tint = palette[j]
      const wave = rapid ? .05 * Math.sin(i * 4.3 + j * 8) : 0
      positions.push(west + x, y, z + wave)
      colors.push((tint >> 16) / 255, ((tint >> 8) & 255) / 255, (tint & 255) / 255, 1)
      if (i > 0 && j > 0) {
        const p = i * stride + j
        indices.push(p - stride - 1, p - stride, p, p - stride - 1, p, p - 1)
      }
    })
  })
  return { positions, indices, colors }
}

// Follow the natural grade at the falls. A cross section runs west to east
// from one riverbank to the other. The gorge stream issues from the eastern
// granite springhead, rushes under the Portage bridge and Mill chute, and
// plunges down the west spillway into the basin beside West eddy.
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
  [3.1, -11.6, -6.5, 0.94],
  [2.75, -11.5, -4.6, 0.93],
  [2.45, -11.4, 1.6, 0.91],
  [2.1, -11.2, 4.9, 0.81],
  [1.65, -10.9, 5.45, 0.66],
  [1.2, -10.6, 5.15, 0.5],
  [0.8, -10.35, 4.35, 0.35],
  [0.48, -10.4, 2.75, 0.23],
  [0.26, -10.35, -2.5, 0.19],
  [0.02, -10.45, -5.3, 0.18],
  [-0.6, -10.1, -6.55, 0.18],
  [-1.55, -10.3, -7.15, 0.18],
  [-2.1, -10.0, -7.65, 0.18],
  [-2.6, -10.45, -7.8, 0.057],
  [-3.2, -10.5, -8, 0.05],
  [-4.4, -11, -8.3, 0.04],
  [-5.1, -11.4, -8.2, 0.039],
  [-5.9, -12.6, -7.5, 0.035],
  [-6.4, -13.3, -7.25, -0.024],
  [-7.6, -13.85, -7, -0.19],
]

export function rapidsRiver(frozen: boolean) {
  const positions: number[] = [], indices: number[] = [], colors: number[] = []
  const basin = frozen ? 0xa2cfe0 : 0x45b3be
  function vertex(x: number, y: number, z: number, tint: number) {
    positions.push(x, y, z)
    colors.push((tint >> 16) / 255, ((tint >> 8) & 255) / 255, (tint & 255) / 255, 1)
  }
  const shore = frozen ? 0xdcebf0 : 0x99b17b
  const shallows = frozen ? 0xc2e2ea : 0x56aba4
  const deep = frozen ? 0x96c7da : 0x227488
  const current = frozen ? 0xadd8e4 : 0x359aa6
  const plunge = frozen ? 0xd0e9f2 : 0x67c5c0
  const white = frozen ? 0xedf6fa : 0xd0f5ee
  river.forEach(([z, west, east, y], i) => {
    const lip = z <= 2.45 && z >= 1.55
    const drop = z < 1.55 && z >= 0.48
    const tail = z < 0.48 && z >= 0.02
    const rapid = lip || drop || tail
    const center = lip ? white : drop ? (i % 2 ? plunge : white) : tail ? current : deep
    const mid = lip ? plunge : drop ? current : deep
    const palette = [shore, shallows, mid, center, center, center, mid, shallows, shore]
    // Blend into the river plane before the surfaces meet at the mouth.
    if (z <= -6.4) palette.fill(basin)
    const band = Math.min(0.28, (east - west) / 10)
    const offsets = [0, band, 2 * band, (east - west) * 0.3, (east - west) * 0.5,
      (east - west) * 0.7, east - west - 2 * band, east - west - band, east - west]
    const stride = offsets.length
    offsets.forEach((x, j) => {
      const wave = rapid ? 0.055 * Math.sin(i * 4.3 + j * 7.1) : 0
      const crest = lip && j >= 3 && j <= 5 ? 0.03 : 0
      vertex(west + x, y + crest, z + wave, palette[j])
      if (i > 0 && j > 0) {
        const p = i * stride + j
        indices.push(p - stride - 1, p - stride, p, p - stride - 1, p, p - 1)
      }
    })
  })
  // Share the shader, tint and normals all the way into the basin. A painted
  // box here produced a dark triangle in bright spring light at the mouth.
  const p = positions.length / 3
  vertex(-48, -0.16, 8, basin)
  vertex(48, -0.16, 8, basin)
  vertex(48, -0.16, -26, basin)
  vertex(-48, -0.16, -26, basin)
  indices.push(p, p + 1, p + 2, p, p + 2, p + 3)
  return { positions, indices, colors }
}

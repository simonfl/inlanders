// Keep each 44px target and its artwork in the same painted box. On iOS
// moving filtered layers with transforms left fragments at old positions.
export function positionPins(pins: HTMLButtonElement[], points: readonly { x: number; y: number }[]) {
  pins.forEach((pin, i) => {
    if (pin.hidden) return
    const left = Math.round(points[i].x - 22) + 'px'
    const top = Math.round(points[i].y - 22) + 'px'
    if (pin.style.left !== left) pin.style.left = left
    if (pin.style.top !== top) pin.style.top = top
  })
}

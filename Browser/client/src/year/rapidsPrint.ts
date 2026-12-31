// Small, self-contained river scenes for the opening and the letter home.
// The same valley frames each print, with a different foreground at the destination.
const fir = (x: number, y: number, h: number) =>
  `<path transform="translate(${x} ${y}) scale(${h / 40})" d="M-1 0v-5h-8l5-11-3 1 5-12h-2l4-13 4 13H2l5 12-3-1L9-5H1v5z"/>`

const trees = (color: string, row: number[][]) =>
  `<g fill="${color}">${row.map(([x, y, h]) => fir(x, y, h)).join('')}</g>`

const mill = `
  <path fill="#1e433b" d="M32 73V54l23-24 26 16 18-2v31z"/>
  <path fill="#f2cb87" d="M34 47l20-21 18 21v19H34z"/>
  <path fill="#b6784c" d="M72 46h37v20H72z"/>
  <path fill="#27463a" d="M86 30V15h7v21zM84 16v-3h11v3z"/>
  <path fill="#a84b2d" d="M54 23h41l19 24H72z"/>
  <path d="M29 49l25-26 19 24h41" fill="none" stroke="#283d32" stroke-width="3"/>
  <path d="M66 27l11 15m-2-15 11 15m-2-15 11 15" stroke="#e1834a" stroke-width="1.6"/>
  <path d="M39 48h8v9h-8zm13 0h11v18H52zm-1-11h6v6h-6zm26 13h6v7h-6z" fill="#2a4235"/>
  <path d="M40 49h5v6h-5zm38 2h4v5h-4z" fill="#fff0b5"/>
  <path fill="#d8f0d9" d="M110 57h37q-11 4-11 13l8 5-43-1z"/>
  <path fill="none" stroke="#76b3a5" stroke-width="2" d="M121 58l-5 12 2 4m11-14-4 9 2 3m7-12-4 9"/>
  <g stroke="#382f20" stroke-width="3" fill="none" transform="translate(101 57)">
    <circle r="19" fill="#ecc584"/><circle r="15"/>
    <path d="M-16 0h32M0-16v32M-11-11l22 22m0-22-22 22"/><circle r="3" fill="#69462c"/>
  </g>
  <path d="M95 76h18l3-3 8 2 3-2 10 4H93z" fill="#ffedc8"/>`

const span = `
  <path fill="#81492e" d="M20 47h128v7H20z"/>
  <path d="M23 47v-9m25 9V36m29 11v-9m30 9V36m30 11v-8M22 40h121M29 51l21 16 25-16 29 16 25-16"
    fill="none" stroke="#433b28" stroke-width="3"/>
  <path fill="#32463c" d="M43 53h14l3 17H40zm55 0h14l3 17H95z"/>
  <path d="M25 47h118M45 56h8m48 0h8M42 72h17m37 0h18" stroke="#efb766" stroke-width="2"/>`

const hearths = `
  <path d="M36 52V37l12-15 12 15v15zm18 4V42l19-21 25 21v14zm41-1V43l12-14 17 14v12z" fill="#cc8c53"/>
  <path fill="#283c32" d="M32 37l15-17h16l11 17zm51-9V13h6v15zm9 16 15-18h15l14 18z"/>
  <path fill="#a84b2d" d="M50 42l21-24h17l16 24z"/>
  <path d="M40 43h6m14 6h7m16 0h7m12 0h6m8 0h5" stroke="#ffea96" stroke-width="6"/>
  <path d="M86 10q2-5 13-6" stroke="#fff2d4" stroke-width="3" fill="none"/>
  <path d="M40 62h9m5 3h14m9 1h16m-14 4h6m19-8h15" stroke="#f8ca7d" stroke-width="2"/>`

const canoe = `
  <path fill="#233e34" d="M0 0q18 7 54 0l-8 7H10zM11 2l1-7 4-1 4 8z"/>
  <circle cx="14" cy="-8" r="2.8" fill="#233e34"/>
  <path stroke="#233e34" stroke-width="2" d="M8-4l16 13"/>
  <path d="M23 2h19" stroke="#a84b2d" stroke-width="3"/>`

const raft = `
  <path fill="#213b32" d="M0 3l9-5h44l-8 9H0zM10 2v-10h5l3 10z"/>
  <circle cx="12" cy="-11" r="2.8" fill="#213b32"/>
  <path fill="#9f542d" d="M20-5h24v7H20z"/>
  <path d="M4 3h41M24-2h16" stroke="#edbb72" stroke-width="2"/>
  <path d="M5 10l15-24" stroke="#213b32" stroke-width="2"/>`

export function riverPrint(scene: 'falls' | 'sendTimberRaft' | 'sendFlourCanoes') {
  const bridge = scene === 'sendTimberRaft'
  const foreground = scene === 'falls' ? mill : bridge ? span : hearths
  return `<svg class="river-print" aria-hidden="true" viewBox="0 0 320 84">
    <path fill="#f6dca1" d="M0 0h320v84H0z"/>
    <circle cx="216" cy="31" r="21" fill="#ed954c"/>
    <path d="M135 15h35l7-3h19M230 22h23l9-3h32" stroke="#fff1c4" stroke-width="3" fill="none"/>
    <path fill="#98ae8c" d="M0 12l51 17 36-9 67 14 39-9 44 12 52-22 31-4v53H0z"/>
    <path fill="#608577" d="M0 13l86 18 25-4 83 16 33-6 42-4 51-13v43H0z"/>
    <path fill="#428884" d="M0 44h320v40H0z"/>
    <path fill="#91c4ac" d="M122 44h164l-62 5 23 9-81 8 21 10 75 8H121l30-11-32-12 85-10z"/>
    <path fill="#365d4a" d="M0 18l80 20 82 8-59 9H0zM320 19l-55 13-38 13 43 7h50z"/>
    ${trees('#365d4a', [[17,48,32],[76,44,15],[116,46,24],[128,46,17],[142,46,12],[248,45,16],[261,45,23],[272,47,19],[283,48,36]])}
    <path d="M197 46h32m-22 5h30m-44 5h27m-44 5h19m-29 6h10m-17 6h43m-23 5h44M57 77h32m160-14h25" stroke="#ffe2a0" stroke-width="1.6"/>
    <path fill="#23473b" d="M0 49l66-2 44 10-21 9L0 73zM320 44l-27 2-27 13 27 8h27z"/>
    ${foreground}
    <g transform="translate(209 66)">${bridge ? raft : canoe}</g>
    <path fill="#183e33" d="M0 57l50 6 17 4 25 7-19 10H0zM320 55l-42 9-10 9-30 11h82z"/>
    ${trees('#183e33', [[0,70,62],[19,72,56],[29,76,35],[281,73,40],[299,70,65],[315,75,55]])}
    <path d="M136 20q3-2 6 1 3-5 7-4m10 8q2-2 5 0 2-4 5-3" stroke="#405540" stroke-width="1.5" fill="none"/>
  </svg>`
}

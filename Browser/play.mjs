// Local touch playthrough. Accept visible controls or screen coordinates.
// No game API calls, save injection or arbitrary input scripts.
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createInterface } from 'node:readline'

function controls() {
  const root = document.querySelector('dialog[open]') || document.body
  const buttons = []
  for (const el of root.querySelectorAll('button, summary')) {
    const r = el.getBoundingClientRect()
    const x = Math.floor(r.left + r.width / 2), y = Math.floor(r.top + r.height / 2)
    if (!r.width || !r.height || !el.contains(document.elementFromPoint(x, y))) continue
    const label = (el.ariaLabel || el.innerText).replace(/\s+/g, ' ').trim()
    buttons.push({ label, x, y, disabled: !!el.disabled })
  }
  return buttons
}

export async function playSession({ url, call, value, folder, sleep }) {
  await call('Emulation.setTouchEmulationEnabled', { enabled: true })
  await call('Page.navigate', { url: url.href })
  const ready = async () => {
    for (let i = 0; i < 150; i++) {
      if (await value('document.readyState==="complete" && !!document.querySelector("button") && !document.querySelector("#loading")')) return
      await sleep(200)
    }
    throw Error('No game controls after 30 seconds')
  }
  const buttons = () => value('(' + controls.toString() + ')()')
  const show = async () => console.log(await value('(document.querySelector("dialog[open]")||document.body).innerText.replace(/\\n+/g," | ")'))
  const touch = (type, point) => call('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] })
  const act = async cmd => {
    if (cmd === 'controls') {
      for (const b of await buttons()) console.log(b.x, b.y, b.disabled ? 'disabled' : '', b.label)
      return
    }
    if (cmd === 'shot') {
      const file = join(folder, 'latest.png')
      const shot = await call('Page.captureScreenshot', { format: 'png' })
      await writeFile(file, Buffer.from(shot.data, 'base64'))
      console.log(file)
      return
    }
    if (/^wait \d+$/.test(cmd)) return sleep(Math.min(30000, Number(cmd.slice(5))))
    if (cmd === 'show') return
    const drag = /^drag (\d+) (\d+) (\d+) (\d+)$/.exec(cmd)
    const tap = /^tap (\d+) (\d+)$/.exec(cmd)
    let x, y
    if (drag || tap) {
      x = Number((drag || tap)[1])
      y = Number((drag || tap)[2])
    } else if (cmd.startsWith('tap ')) {
      const prefix = cmd.slice(4).toLowerCase()
      const options = (await buttons()).filter(b => b.label.toLowerCase().startsWith(prefix))
      if (options.length !== 1 || options[0].disabled) throw Error('Need one available button matching ' + prefix)
      x = options[0].x
      y = options[0].y
    } else throw Error('Use tap LABEL, tap X Y, drag X Y X Y, wait MS, controls, shot, show or quit')
    await touch('touchStart', { x, y })
    try {
      await sleep(65)
      if (drag) for (let i = 1; i <= 12; i++) {
        await touch('touchMove', { x: x + (drag[3] - x) * i / 12, y: y + (drag[4] - y) * i / 12 })
        await sleep(25)
      }
    } finally {
      await touch('touchEnd')
    }
    await sleep(470)
    await ready()
  }
  await ready()
  await show()
  console.log('Touch session ready. Use controls, tap LABEL, shot or quit. Join commands with |.')
  const input = createInterface({ input: process.stdin, terminal: false })
  const stop = () => input.close()
  process.once('SIGINT', stop)
  const idle = setTimeout(stop, 180000)
  try {
    for await (const line of input) {
      idle.refresh()
      try {
        for (const command of line.split('|')) {
          if (command.trim() === 'quit') return
          await act(command.trim())
        }
      } catch (error) { console.log(error.message) }
      await show()
      console.log('Ready')
    }
  } finally {
    clearTimeout(idle)
    process.off('SIGINT', stop)
    input.close()
    process.stdin.unref?.()
  }
}

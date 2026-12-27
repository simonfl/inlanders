import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {replay} from './client/src/year/game.ts'
export async function check({url,call,value,folder,sleep}){
  const wait=async expr=>{
    for(let i=0;i<100;i++){if(await value(expr))return;await sleep(150)}
    throw Error('Timed out on '+expr+' '+await value('document.body.innerText'))
  }
  const click=async selector=>{
    const q=JSON.stringify(selector)
    await wait('document.querySelector('+q+')?.getBoundingClientRect().width>0')
    const pt=await value('(()=>{const r=document.querySelector('+q+').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()')
    for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,...pt,button:'left',clickCount:1})
    await sleep(450)
  }
  const capture=async name=>{
    await sleep(700)
    const shot=await call('Page.captureScreenshot',{format:'png'})
    await writeFile(join(folder,name+'.png'),Buffer.from(shot.data,'base64'))
    console.log(name,await value('document.querySelector("#title").textContent'))
  }
  await call('Page.navigate',{url:url.href})
  await wait('!!window.inlandersYear')
  await click('#sheet button')
  await value('if(document.querySelector("#play").textContent.includes("Pause"))document.querySelector("#play").click()')
  await capture('spring')
  await click('[data-site="1"]')
  await click('[data-action="cut"]')
  await click('[data-site="2"]')
  await click('[data-action="fish"]')
  await value('inlandersYear.advance(32)')
  await capture('work')
  const g=await value('inlandersYear.observe()')
  assert.equal(g.stock.logs,3)
  assert(g.stock.food>=6)
  const run=await value('inlandersYear.trace()')
  assert.deepEqual(replay(run.trace,run.time),g)
  await wait('!!navigator.serviceWorker.controller')
  await call('Network.enable')
  await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
  await call('Page.reload')
  await sleep(1800)
  await wait('!!window.inlandersYear && document.querySelector("#play").textContent.includes("Play")')
  assert.deepEqual(await value('inlandersYear.observe()'),g)
  console.log('PASS offline reload and Node replay')
  for(const name of ['summer','autumn','winter','thaw']){
    await value('inlandersYear.advance(150)')
    await wait('document.querySelector("dialog").open')
    await value('document.querySelector("dialog").close()')
    await capture(name)
  }
  assert.equal(await value('inlandersYear.observe().winters'),1)
}

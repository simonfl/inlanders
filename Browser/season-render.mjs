import {readFile,writeFile,unlink} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {replay} from './client/src/year/game.ts'
export async function check({url,call,value,folder,sleep}){
  if(url.searchParams.get('level')==='seigneury')assert(url.searchParams.has('test'),'Use ?test for La Seigneurie checks')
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
  const menuItem=async label=>{
    const pick=name=>{
      const buttons=[...document.querySelectorAll('dialog[open] #sheet > button')]
      const i=buttons.findIndex(b=>b.innerText.trim().startsWith(name))
      if(i<0)return null
      buttons[i].scrollIntoView({block:'nearest'})
      return '#sheet > button:nth-of-type('+(i+1)+')'
    }
    const selector=await value('('+pick.toString()+')('+JSON.stringify(label)+')')
    assert(selector,'Missing menu action '+label)
    await click(selector)
  }
  const capture=async name=>{
    await sleep(700)
    const shot=await call('Page.captureScreenshot',{format:'png'})
    await writeFile(join(folder,name+'.png'),Buffer.from(shot.data,'base64'))
    console.log(name,await value('document.querySelector("#title").textContent'))
  }
  // Monitor the actual Web Audio master for signal, without recording any device audio.
  await call('Page.addScriptToEvaluateOnNewDocument',{source:`{
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(target,...args){
      if(target===this.context.destination){
        if(!window.meter){
          window.meter=this.context.createAnalyser()
          connect.call(window.meter,target)
          window.level=()=>{
            const s=new Float32Array(window.meter.fftSize)
            window.meter.getFloatTimeDomainData(s)
            return Math.max(...s.map(Math.abs))
          }
        }
        return connect.call(this,window.meter,...args)
      }
      return connect.call(this,target,...args)
    }
  }`})
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:url.searchParams.has('reduced')?'reduce':'no-preference'}]})
  // Use one isolated profile across two builds. Start the second launch
  // offline so it has to reopen the previous installed game first.
  const upgrade=url.searchParams.has('upgrade')
  const network=async offline=>{
    await call('Network.enable')
    await call('Network.emulateNetworkConditions',{offline,latency:0,downloadThroughput:0,uploadThroughput:0})
  }
  if(upgrade)await network(true)
  await call('Page.navigate',{url:url.href})
  if(url.searchParams.get('level')==='map'){
    return (await import('./campaign-render.mjs')).checkJourney({url,call,value,wait,click,menuItem})
  }
  await wait('!!window.inlandersYear')
  if(url.searchParams.get('level')==='seigneury'){
    await click('#sheet button')
    // A wrapping action label changes the space for the map. Resizing its
    // WebGL buffer after animation frames clears the village just before paint.
    const checkResize=async()=>{
      window.inlandersYear.advance(0)
      const canvas=document.querySelector('canvas:not(#arrival)')
      const height=canvas.style.height
      const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(canvas.height)))
      const before=await frame()
      const observed=new Promise(resolve=>{
        const watcher=new ResizeObserver(()=>{watcher.disconnect();resolve(canvas.height)})
        watcher.observe(canvas)
      })
      canvas.style.height=(canvas.clientHeight-18)+'px'
      const atPaint=await observed
      const redrawn=await frame()
      canvas.style.height=height
      return {before,atPaint,redrawn}
    }
    const sizes=await value('('+checkResize.toString()+')()')
    assert.equal(sizes.atPaint,sizes.before,'Resize cleared the village before paint')
    assert.notEqual(sizes.redrawn,sizes.before,'Map did not adapt to the new layout')
    // The opening stores cover winter alone. Show the six portions eaten
    // before the first cold night so the shortage forecast makes sense.
    await click('#ledger')
    const openingPlan=await value('document.querySelector("#sheet").innerText')
    assert.match(openingPlan,/In store · 10 food · 8 logs/)
    assert.match(openingPlan,/Winter target · 8 food · 8 logs/)
    assert.match(openingPlan,/Meals by freeze use 6 food/)
    assert.match(openingPlan,/Short food on Night 3/)
    await click('#sheet button')
    // Replay the same legitimate orders that exposed the winter sleep bug.
    // Keep the two consecutive automatic runs and the cedar departure audible.
    const prepare=()=>{
      const game=window.inlandersYear
      game.advance(0)
      const order=(t,lot,action)=>{
        game.advance(t-game.observe().time)
        document.querySelector('dialog[open]')?.close()
        if(game.observe().time!==t || !game.order({at:lot,action}))return false
        return true
      }
      const start=AudioBufferSourceNode.prototype.start
      window.sledCues=[]
      AudioBufferSourceNode.prototype.start=function(...args){
        // The sleigh bell is the only 1.85s effect in workSound.ts.
        if(Math.abs(this.buffer?.duration-1.85)<0.001)window.sledCues.push(game.observe().time)
        return start.apply(this,args)
      }
      return game.observe().time===0 &&
        order(0,1,'inviteVoyageurs') && order(0,7,'cut') &&
        order(22,10,'pier') && order(22,7,'cut') && order(22,8,'cut') &&
        order(80,2,'inviteMillers') && order(80,8,'yard') &&
        order(110,7,'cut') && order(160,1,'autoSledStone')
    }
    assert.equal(await value('('+prepare.toString()+')()'),true,'Expected a fresh, isolated village')
    await value('inlandersYear.advance(80)')
    assert.match(await value('document.querySelector("dialog[open]").innerText'),/freezes/)
    await click('#sheet button:last-child')
    await click('#speed')
    await click('#speed')
    await wait('inlandersYear.observe().stoneTrips===2')
    await value('inlandersYear.advance(0)')
    const times=await value('window.sledCues')
    assert.equal(times.length,2,'Expected one bell per dispatch, got '+JSON.stringify(times))
    assert.equal(await value('inlandersYear.observe().autoSled'),null)
    assert.equal(await value('inlandersYear.order({at:13,action:"sledLogs"}) && inlandersYear.order({at:11,action:"crossing"})'),true)
    await value('inlandersYear.advance(318-inlandersYear.observe().time)')
    assert.equal(await value('window.sledCues.length'),3,'One manual cedar departure')
    await click('#ledger')
    const plan=await value('document.querySelector("#sheet").innerText')
    assert.match(plan,/Stone Crossing open/i)
    assert.doesNotMatch(plan,/99 sled|thick ice/i)
    assert.match(await value('document.querySelector("#sheet button").innerText'),/Sleep until thaw/i)
    await click('#sheet button')
    const g=await value('inlandersYear.observe()')
    assert.equal(g.time,400,'Thinning ice must not interrupt sleep once the bridge is built')
    assert.equal(g.arrival?.warmWinter,true)
    assert.equal(g.stoneTrips,2)
    assert.equal(g.woodTrips,1)
    console.log('PASS La Seigneurie: one bell per trip, bridge forecast and uninterrupted sleep to warm thaw')
    return
  }
  if(url.searchParams.get('level')==='2'){
    const {buildVillage}=await import('./upriver-route.mjs')
    const {trace,g}=JSON.parse(JSON.stringify(buildVillage(true)))
    await click('#sheet button')
    await click('#play')
    await capture('upriver')
    if(url.searchParams.has('motion')){
      // Compare the actual composited map with the game clock paused.
      // Sample the western woods and the water below the island separately.
      const rect=await value("document.querySelector('canvas').getBoundingClientRect().toJSON()")
      const frame=async (x,y,w,h)=>(await call('Page.captureScreenshot',{format:'png',clip:{
        x:rect.x+x*rect.width,y:rect.y+y*rect.height,width:w*rect.width,height:h*rect.height,scale:1}})).data
      // Chrome can round an unchanged composited channel up or down by one.
      // Compare decoded pixels so that noise cannot pass as wind or water.
      const changedPixels=async frames=>{
        const [a,b]=await Promise.all(frames.map(async png=>{
          const img=new Image()
          img.src='data:image/png;base64,'+png
          await img.decode()
          const {width,height}=img
          const ctx=new OffscreenCanvas(width,height).getContext('2d')
          ctx.drawImage(img,0,0)
          return ctx.getImageData(0,0,width,height).data
        }))
        if(a.length!==b.length)throw Error('Crop dimensions changed')
        let count=0
        for(let i=0;i<a.length;i+=4){
          if(Math.abs(a[i]-b[i])>1||Math.abs(a[i+1]-b[i+1])>1||Math.abs(a[i+2]-b[i+2])>1)count++
        }
        return count
      }
      const compare=async reduced=>{
        await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:reduced?'reduce':'no-preference'}]})
        await sleep(900)
        const photos=async()=>[await frame(.04,.21,.26,.37),await frame(.36,.8,.62,.19)]
        const a=await photos()
        await sleep(1250)
        const b=await photos()
        for(const [i,part] of ['wind in crowns','current along coast'].entries()){
          const pixels=await value('('+changedPixels.toString()+')('+JSON.stringify([a[i],b[i]])+')')
          assert(Number.isInteger(pixels)&&(reduced?pixels===0:pixels>0),part+' (reduced='+reduced+', changed pixels='+pixels+')')
        }
      }
      await compare(true)
      await compare(false)
      console.log('PASS moving canopy and water, still under reduced motion')
    }
    await click('[data-site="19"]')
    assert.match(await value('document.querySelector("#title").textContent'),/Pine yard · 5 → 4 logs/)
    assert.equal(await value('document.querySelector("#pins .linked").dataset.site'),'3')
    await capture('upriver-woods')
    await click('[data-action="clear"]')
    assert(await value("inlandersYear.observe().jobs.some(j=>j.what==='Clearing')"))
    await click('[data-site="19"]')
    await click('[data-action="cancel"]')
    await click('#goal')
    await capture('upriver-goal')
    await value("document.querySelector('dialog').close()")
    const playOrders=orders=>value(`(()=>{
      const api=inlandersYear
      const close=()=>document.querySelector('dialog').close()
      close()
      for(const {time,action,at} of ${JSON.stringify(orders)}){
        while(api.observe().time<time){
          api.advance(Math.min(time-api.observe().time,540))
          close()
        }
        if(!api.order({at,action}))return {action,at,reason:api.preview({action,at})}
      }
      return api.observe()
    })()`)
    await playOrders(trace.orders.filter(o=>o.time<420))
    await value("inlandersYear.advance(420-inlandersYear.observe().time);document.querySelector('dialog').close();inlandersYear.advance(30)")
    const ice=await value('inlandersYear.observe()')
    assert(ice.jobs.some(j=>j.gain.stone)&&ice.jobs.some(j=>j.gain.planks))
    await click('#ledger')
    assert.match(await value("document.querySelector('#sheet button').textContent"),/Sleep until thaw/)
    await capture('upriver-sleep')
    await click('#sheet button')
    assert.equal(await value('inlandersYear.observe().time'),540)
    await value(`(()=>{
      const play=AudioBufferSourceNode.prototype.start
      window.peals=0
      AudioBufferSourceNode.prototype.start=function(...args){
        if(this.buffer?.duration===4.5)window.peals++
        return play.apply(this,args)
      }
    })()`)
    const roof=trace.orders.find(o=>o.action==='roof')
    await playOrders(trace.orders.filter(o=>o.time>=540&&o.time<roof.time))
    await value('inlandersYear.advance('+roof.time+'-inlandersYear.observe().time)')
    assert.match(await value('document.querySelector("#goal").textContent'),/Hang bell · ✓ stone · ✓ planks/)
    await click('[data-site="17"]')
    assert.match(await value('document.querySelector("#title").textContent'),/saving planks/)
    await capture('upriver-ready')
    await click('[data-site="15"]')
    assert.match(await value('document.querySelector("[data-action=roof]").innerText'),/8 hands/)
    await click('[data-action="roof"]')
    const hoisting=await value('inlandersYear.observe()')
    assert.equal(hoisting.jobs.filter(j=>j.at===15).length,8)
    await click('[data-site="15"]')
    await click('#actions button:nth-child(2)')
    const advanceLift=async age=>{
      const target=roof.time+age
      for(let n=0;n<2;n++){
        const t=await value('inlandersYear.observe().time')
        if(t<target)await value('inlandersYear.advance('+Number(target-t)+')')
        if(await value("document.querySelector('dialog').open"))await click('#sheet button:nth-of-type(2)')
      }
      assert.equal(await value('inlandersYear.observe().time'),target)
    }
    await advanceLift(11)
    await capture('upriver-lift')
    await advanceLift(30)
    await capture('upriver-hoist')
    const result=await playOrders(trace.orders.filter(o=>o.time>roof.time))
    assert.deepEqual(result,g)
    assert.equal(await value('window.peals'),1)
    await capture('upriver-bell')
    await value('window.leaving=true')
    await call('Page.reload')
    await wait('!window.leaving&&!!window.inlandersYear')
    assert.deepEqual(await value('inlandersYear.observe()'),g)
    await click('#tend')
    await click('#play')
    await capture('upriver-tended')
    await click('[data-site="5"]')
    assert.match(await value('document.querySelector("#title").textContent'),/Auto resting/)
    const switchLevel=async up=>{
      await click('#menu')
      await value('window.leaving=true')
      await menuItem('St. Lawrence map')
      await wait('!window.leaving&&!!document.querySelector(".map-shell")')
      await click(`[data-map-level="${up ? 2 : 1}"]`)
      await wait('!!window.inlandersYear')
      assert.equal(await value('!!inlandersYear.observe().upriver'),up)
    }
    // Failure can arrive on the write immediately before navigation.
    await value(`(()=>{
      window.originalWrite=Storage.prototype.setItem
      Storage.prototype.setItem=function(k,v){
        if(k.startsWith('inlanders-cap-'))throw new DOMException('Test quota','QuotaExceededError')
        window.originalWrite.call(this,k,v)
      }
    })()`)
    await click('#menu')
    await menuItem('St. Lawrence map')
    assert.match(await value("document.querySelector('#sheet').innerText"),/Leave without saving/)
    await click('#sheet button')
    assert.equal(await value('inlandersYear.observe().celebrated'),g.celebrated)
    await value('Storage.prototype.setItem=window.originalWrite')
    await switchLevel(false)
    await click('#sheet button')
    await click('#play')
    await switchLevel(true)
    assert.equal(await value('inlandersYear.observe().celebrated'),g.celebrated)
    await call('Page.addScriptToEvaluateOnNewDocument',{source:`
      Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Denied','SecurityError')}})`})
    await value('window.leaving=true')
    await call('Page.reload')
    await wait('!window.leaving&&!!window.inlandersYear')
    assert.match(await value("document.querySelector('#sheet').innerText"),/storage unavailable/)
    console.log('PASS tap clearing, cancel, full replay, reload, independent saves, failed switch write and denied storage')
    return
  }
  if(upgrade){
    const paid=await value('JSON.parse(localStorage.getItem("test-paid-order"))')
    const build='document.documentElement.dataset.build'
    const state=()=>value('inlandersYear.observe()')
    assert.equal(await value(build),paid.build)
    assert.deepEqual(await state(),paid.game)
    await network(false)
    await wait('navigator.onLine')
    const next=await value('fetch("/api/health").then(r=>r.json()).then(r=>r.build)')
    assert.notEqual(next,paid.build)
    const reload=async expected=>{
      await value('window.leaving=true')
      await call('Page.reload')
      await wait('!window.leaving&&!!window.inlandersYear')
      assert.equal(await value(build),expected)
      assert.deepEqual(await state(),paid.game)
      assert.deepEqual(await value('inlandersYear.trace().marks'),paid.marks)
    }
    await reload(next)
    await wait(`caches.match('/seasons/index.html').then(r=>r?.text()).then(t=>!!t?.includes('data-build="${next}"'))`)
    await wait('navigator.serviceWorker.ready.then(r=>!r.installing&&!r.waiting&&r.active?.state==="activated")')
    await network(true)
    await reload(next)
    await click('#menu')
    await capture('installed-upgrade')
    assert.match(await value('document.querySelector("#sheet").innerText'),/Ready offline/)
    console.log('PASS old offline → live upgrade → new offline with paid work and mark',paid.build,next)
    return
  }
  const arrival=async()=>{
    await wait('!!document.querySelector("#arrival") && document.querySelector("dialog").open')
    const colors=await value(`(()=>{
      const image=document.querySelector('#arrival')
      const sample=document.createElement('canvas')
      sample.width=48;sample.height=32
      const c=sample.getContext('2d')
      c.drawImage(image,0,0,48,32)
      return new Set(new Uint32Array(c.getImageData(0,0,48,32).data.buffer)).size
    })()`)
    assert(colors>100,'Expected a rendered village behind Make camp, got '+colors+' colors')
    console.log('Opening map colors',colors)
  }
  await arrival()
  if(url.searchParams.has('background')){
    // Real Chrome tab changes. Never synthesize visibility events, and
    // fail if this browser keeps both tabs visible. No reload on return.
    const {targetId}=await call('Target.createTarget',{url:'about:blank',background:true},null)
    const state=()=>value('inlandersYear.observe()')
    const trace=()=>value('inlandersYear.trace()')
    const switches=()=>value('window.visibilityLog')
    await call('Page.bringToFront')
    await wait('!document.hidden')
    await click('#sheet button')
    await click('#play')
    await wait('document.querySelector("#play").textContent.includes("Play")')
    for(const [site,order] of [[1,'cut'],[2,'fish'],[3,'cut']]){
      await click('[data-site="'+site+'"]')
      await click('[data-action="'+order+'"]')
    }
    assert.equal((await state()).jobs.length,3)
    await value(`(()=>{
      window.visibilityLog=[]
      document.addEventListener('visibilitychange',e=>visibilityLog.push({
        trusted:e.isTrusted,hidden:document.hidden,time:inlandersYear.observe().time
      }))
    })()`)
    const switchAway=async()=>{
      const at=(await switches()).length
      await call('Target.activateTarget',{targetId},null)
      await wait('document.hidden&&window.visibilityLog.length>'+at)
      const hidden=await state()
      const flushed=await trace()
      assert.equal(flushed.time,hidden.time)
      assert.deepEqual(await value('JSON.parse(localStorage.getItem("inlanders-year-11"))'),flushed)
      await sleep(4500)
      await call('Page.bringToFront')
      await wait('!document.hidden&&window.visibilityLog.length>'+ (at+1))
      await sleep(700)
      assert.deepEqual(await state(),hidden)
      assert.match(await value('document.querySelector("#play").innerText'),/Play/)
      assert.equal(await value('document.querySelector("#speed").innerText'),'6×')
      const events=(await switches()).slice(at)
      assert.deepEqual(events,[{trusted:true,hidden:true,time:hidden.time},{trusted:true,hidden:false,time:hidden.time}])
      console.log('Chrome returned paused',events,hidden.jobs.map(j=>j.what))
      return hidden
    }
    await click('#speed')
    await click('#speed')
    const first=await switchAway()
    assert.equal(first.jobs.length,3)
    await capture('returned-crew')
    await click('#play')
    await wait('!inlandersYear.observe().jobs.length')
    await click('#play')
    assert.equal((await state()).stock.logs,6)
    await click('[data-site="7"]')
    await click('[data-action=field]')
    await click('[data-confirm-plan=field]')
    await click('#play')
    const paid=await switchAway()
    assert.equal(paid.jobs[0].plan,'field')
    assert.equal(paid.stock.logs,4)
    await click('#play')
    await wait('inlandersYear.observe().plots[7].building==="field"')
    await click('#play')
    const end=await state()
    assert.equal(end.stock.logs,4)
    const run=await trace()
    assert.equal(run.trace.orders.filter(o=>o.action==='field').length,1)
    assert.deepEqual(JSON.parse(JSON.stringify(replay(run.trace,run.time))),end)
    await call('Target.closeTarget',{targetId},null)
    console.log('PASS two real 6× background interruptions, resume, single field charge and replay')
    return
  }
  if(url.searchParams.has('install')){
    await wait('!!navigator.serviceWorker.controller')
    const paid=await value(`(()=>{
      document.querySelector('dialog').close()
      const api=inlandersYear
      api.order({at:1,action:'cut'})
      api.order({at:3,action:'cut'})
      api.advance(21)
      api.order({at:7,action:'field'})
      api.advance(4)
      document.querySelector('#mark').click()
      const paid={game:api.observe(),marks:api.trace().marks,build:document.documentElement.dataset.build}
      localStorage.setItem('test-paid-order',JSON.stringify(paid))
      return paid
    })()`)
    assert.equal(paid.game.stock.logs,4)
    assert.equal(paid.game.jobs[0].plan,'field')
    assert.deepEqual(paid.marks,[25])
    console.log('PASS installed first build with paid field at 25s',paid.build)
    return
  }
  if(url.searchParams.has('outage')){
    // Real service worker and isolated local village. Fail only this page's
    // first two review posts after returning online, then use the real host.
    await wait('!!navigator.serviceWorker.controller')
    await click('#sheet button')
    await value('inlandersYear.advance(0);document.querySelector("#mark").click()')
    const id=await value('inlandersYear.trace().id')
    assert.match(id,/^[0-9a-f-]{36}$/)
    const file=join('artifacts','browser','years',id.replaceAll('-','')+'.json')
    const read=async()=>JSON.parse(await readFile(file,'utf8'))
    for(let i=0;i<100;i++){
      try{if((await read()).marks.length)break}catch(err){if(err.code!=='ENOENT')throw err}
      await sleep(100)
    }
    const early=await read()
    assert.equal(early.marks.length,1)
    await call('Network.enable')
    const connect=offline=>call('Network.emulateNetworkConditions',{offline,latency:0,downloadThroughput:0,uploadThroughput:0})
    await connect(true)
    await wait('!navigator.onLine')
    const before=await value(`(()=>{
      const api=inlandersYear
      if(!api.order({at:1,action:'cut'}))throw Error('cut')
      api.advance(6)
      document.querySelector('#mark').click()
      return {game:api.observe(),marks:api.trace().marks}
    })()`)
    await click('#menu')
    await capture('offline-mark')
    const status=()=>value('document.querySelector("#sheet .fine").innerText')
    const offline=await status()
    assert.doesNotMatch(offline,/Review synced/)
    assert.match(offline,/Saved here · Ready offline/)
    await value('window.oldDocument=true')
    await call('Page.reload')
    await wait('!window.oldDocument && !!window.inlandersYear')
    assert.deepEqual(await value('inlandersYear.observe()'),before.game)
    assert.deepEqual(await value('inlandersYear.trace().marks'),before.marks)
    await value(`(()=>{
      const send=window.fetch
      window.attempts=0
      window.fetch=(url,opts)=>{
        if(String(url).startsWith('/api/year/')&&++attempts<=2)return Promise.resolve(new Response('',{status:503}))
        return send(url,opts)
      }
    })()`)
    await click('#menu')
    await wait('document.querySelector("#sheet .fine")?.innerText.includes("Ready offline")')
    assert.match(await status(),/Review pending/)
    const restored=await value('inlandersYear.trace().revision')
    await connect(false)
    await wait('window.attempts>=2')
    assert.match(await status(),/Review pending/)
    assert.equal((await read()).revision,early.revision)
    await wait('document.querySelector("#sheet .fine")?.innerText.includes("Review synced")')
    await capture('review-recovered')
    const recovered=await read()
    assert.equal(recovered.revision,restored)
    assert.deepEqual(recovered.marks,before.marks)
    assert.deepEqual(JSON.parse(JSON.stringify(replay(recovered.trace,recovered.time))),before.game)
    assert.deepEqual(await value('inlandersYear.observe()'),before.game)
    // A refused stale revision or a different copy of this revision
    // must not look like a successful upload after backup recovery.
    const post=async snapshot=>(await fetch(new URL('/api/year/'+id,url),{
      method:'POST',body:JSON.stringify(snapshot),headers:{'content-type':'application/json'}
    })).status
    assert.equal(await post(recovered),204)
    assert.equal(await post(early),409)
    assert.equal(await post({...recovered,marks:[]}),409)
    assert.deepEqual(await read(),recovered)
    await connect(true)
    await wait('!navigator.onLine')
    await call('Page.navigate',{url:'about:blank'})
    await unlink(file)
    console.log('PASS offline order, marks, offline reload, two 503s, automatic review recovery while paused',restored)
    return
  }
  if(url.searchParams.has('beacon')){
    // Fresh isolated profile only. Leave immediately after a burst of saves.
    if(url.searchParams.has('refused'))await value('navigator.sendBeacon=()=>false')
    await capture('arrival-desktop')
    await click('#sheet button')
    const trace=await value(`(()=>{
      const api=window.inlandersYear
      api.advance(7)
      for(let i=0;i<5;i++)document.querySelector('#mark').click()
      return api.trace()
    })()`)
    assert.match(trace.id,/^[0-9a-f-]{36}$/)
    await call('Page.navigate',{url:'about:blank'})
    const file=join('artifacts','browser','years',trace.id.replaceAll('-','')+'.json')
    let mirrored
    for(let i=0;i<60;i++){
      try{mirrored=JSON.parse(await readFile(file,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
      if(mirrored?.revision>trace.revision)break
      await sleep(100)
    }
    assert.equal(mirrored?.id,trace.id)
    assert(mirrored.revision>trace.revision,'Final pagehide snapshot missing')
    assert.deepEqual(mirrored.marks,trace.marks)
    assert.equal(mirrored.marks.length,5)
    await unlink(file)
    console.log('PASS last beacon on navigation, revision',mirrored.revision)
    return
  }
  if(url.searchParams.has('recovery')&&url.searchParams.has('test')){
    // This browser is disposable. Simulate a torn primary followed by quota
    // failure on the first recovery write, then a fully storage-denied launch.
    await click('#sheet button')
    const recovered=await value(`(()=>{
      const api=inlandersYear
      api.advance(2)
      document.querySelector('#mark').click()
      for(let n=0;n<25&&api.observe().time<2160;n++){
        api.advance(540)
        document.querySelector('dialog').close()
      }
      const run=api.trace()
      api.advance(1)
      localStorage.setItem('inlanders-year-11','{')
      return run
    })()`)
    assert.equal(recovered.trace.base.time,2160)
    assert.equal(recovered.marks.length,1)
    const fail=await call('Page.addScriptToEvaluateOnNewDocument',{source:`
      const set=Storage.prototype.setItem
      Storage.prototype.setItem=function(k,v){
        if(k==='inlanders-year-11')throw new DOMException('Simulated quota','QuotaExceededError')
        set.call(this,k,v)
      }`})
    await call('Page.reload')
    await wait('!!window.inlandersYear && inlandersYear.observe().time===2160 && !document.querySelector("dialog").open')
    assert.deepEqual(await value('JSON.parse(localStorage.getItem("inlanders-year-11-old"))'),recovered)
    assert.deepEqual(await value('inlandersYear.trace().marks'),recovered.marks)
    await call('Page.removeScriptToEvaluateOnNewDocument',fail)
    await call('Page.addScriptToEvaluateOnNewDocument',{source:`
      Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Denied','SecurityError')}})`})
    await call('Page.reload')
    await arrival()
    assert.match(await value('document.querySelector("#sheet").innerText'),/storage unavailable/)
    await click('#sheet button')
    await click('#menu')
    const switches=()=>value(`[...document.querySelectorAll('#sheet [role=switch]')].map(b=>[b.ariaChecked,b.disabled])`)
    await menuItem('Sound')
    assert.deepEqual(await switches(),[['false',false],['false',true]])
    await menuItem('Sound')
    assert.deepEqual(await switches(),[['true',false],['true',false]])
    await menuItem('Music')
    assert.deepEqual(await switches(),[['true',false],['false',false]])
    console.log('PASS mark retention at compaction, corrupt primary, failed recovery write and denied preferences')
    return
  }
  if(url.searchParams.has('fuel')){
    await value(`(()=>{
      const api=inlandersYear,modal=document.querySelector('dialog')
      modal.close()
      // Build two homes, stop the yard and spend the surplus logs on planks.
      const orders=[[1,'cut'],[3,'cut'],[2,'fish'],[1,'yard'],[3,'cut'],[4,'field'],[2,'fish'],[2,'fish'],[5,'oven'],[2,'dock'],[6,'mill'],[6,'saw'],[7,'house'],[6,'saw'],[8,'house'],[6,'saw']]
      for(let t=0;t<420;t++){
        if(t===100)api.order({at:5,action:'hold'})
        if(t===270)api.order({at:1,action:'pause'})
        if(orders.length&&api.order({at:orders[0][0],action:orders[0][1]}))orders.shift()
        api.advance(1)
        if(t<419)modal.close()
      }
    })()`)
    await click('#sheet button:last-of-type')
    assert.equal(await value('inlandersYear.observe().stock.logs'),4)
    await click('[data-site="5"]')
    await click('[data-action="release"]')
    assert.match(await value('document.querySelector("#forecast").innerText'),/heating logs/)
    assert.doesNotMatch(await value('document.querySelector("#actions").innerText'),/To thaw/)
    await click('#ledger')
    await capture('fuel-warning')
    assert.match(await value('document.querySelector("#sheet button").innerText'),/Check the oven/)
    await click('#sheet button')
    await click('[data-action="pause"]')
    await click('#actions button:last-child')
    await capture('fuel-saved')
    assert.match(await value('document.querySelector("#sheet button").innerText'),/Sleep until thaw/)
    await click('#sheet button')
    assert.equal(await value('inlandersYear.observe().time'),540)
    assert.equal(await value('inlandersYear.observe().lastHard'),0)
    assert.equal(await value('inlandersYear.observe().stock.logs'),0)
    console.log('PASS heating fuel warning, recovery and last log spent on warmth')
    return
  }
  if(url.searchParams.has('reserve')){
    await value(`(()=>{
      const api=inlandersYear,modal=document.querySelector('dialog')
      modal.close()
      for(const [at,action] of [[1,'cut'],[3,'cut'],[2,'fish'],[1,'yard'],[3,'cut'],[4,'field'],[2,'fish'],[2,'fish'],[5,'oven'],[2,'dock'],[6,'mill'],[6,'saw'],[7,'house'],[6,'saw'],[8,'house'],[13,'pair'],[14,'pair']]){
        const o={at,action}
        for(let t=0;t<420&&api.preview(o);t++){api.advance(1);modal.close()}
        if(!api.order(o))throw Error(action)
      }
    })()`)
    await click('[data-site="5"]')
    await capture('oven-policy')
    await click('[data-action="pause"]')
    await click('[data-site="5"]')
    await click('[data-action="hold"]')
    assert(await value('inlandersYear.observe().plots[5].hold&&!inlandersYear.observe().plots[5].rest'))
    await value('inlandersYear.advance(420-inlandersYear.observe().time)')
    await click('#sheet button:last-of-type')
    assert.doesNotMatch(await value('document.querySelector("#actions").innerText'),/To thaw/)
    await value('inlandersYear.advance(5)')
    await capture('quiet-winter')
    assert.match(await value('document.querySelector("#actions button:last-child").innerText'),/4 safe nights/)
    await click('#actions button:last-child')
    await capture('sleep-plan')
    assert.match(await value('document.querySelector("#sheet").innerText'),/At thaw · 13 food · 15 logs/)
    assert.doesNotMatch(await value('document.querySelector("#sheet").innerText'),/Fishers need/)
    assert.match(await value('document.querySelector("#sheet button").innerText'),/Sleep until thaw/)
    await click('#sheet button')
    assert.equal(await value('inlandersYear.observe().time'),540)
    assert.equal(await value('inlandersYear.observe().lastHard'),0)
    await click('#sheet button:last-of-type')
    await call('Page.reload')
    await sleep(2000)
    await wait('window.inlandersYear?.observe().time===540')
    assert(await value('inlandersYear.observe().plots[5].hold'))
    await value(`for(let n=0;n<4&&inlandersYear.observe().time<960;n++){
      document.querySelector("dialog").close()
      inlandersYear.advance(960-inlandersYear.observe().time)
    }`)
    await click('#sheet button:last-of-type')
    await click('#ledger')
    assert.match(await value('document.querySelector("#sheet button").innerText'),/Sleep until thaw/)
    await click('#sheet button')
    await click('#sheet button:last-of-type')
    const run=await value('inlandersYear.trace()')
    const g=await value('inlandersYear.observe()')
    assert.equal(g.time,1080)
    assert.equal(g.stock.food,13)
    assert.equal(g.stock.grain,4)
    assert.deepEqual(JSON.parse(JSON.stringify(replay(run.trace,g.time))),g)
    await click('[data-site="5"]')
    await capture('oven-holding')
    await click('[data-action="release"]')
    assert(!await value('inlandersYear.observe().plots[5].hold'))
    console.log('PASS paused oven to hold, 2 winter shortcuts, save/reload, replay, release')
    return
  }
  if(url.searchParams.has('relief')){
    const withdraw=url.searchParams.has('withdraw')
    const start=await value(`(()=>{
      document.querySelector('dialog').close()
      const api=inlandersYear
      if(!api.order({at:14,action:'share'}))throw Error('woodcutters')
      api.advance(135)
      return api.observe()
    })()`)
    assert.equal(start.hunger,2)
    await click('#actions button:nth-child(2)')
    await click('[data-action=fish]')
    if(withdraw){
      await click('#actions button:nth-child(2)')
      await click('[data-action=cancel]')
      await click('#next')
    }else await click('#play') // let the 1× clock reach summer
    await wait('document.querySelector("dialog[open]")?.dataset.sheet==="The summer run"')
    const message=await value('document.querySelector("#sheet").innerText')
    await capture(withdraw?'summer-idle':'summer-return')
    await click('#sheet button:last-child')
    if(withdraw){
      assert.match(message,/Fish the bend while neighbors gather relief/)
      await click('#actions button:nth-child(2)')
      assert(await value('!!document.querySelector("[data-action=fish]:enabled")'))
      console.log('PASS cancelled trip restores fishing advice at summer')
      return
    }
    assert.match(message,/Louis will bring 3 food in 16s/)
    const g=await value('inlandersYear.observe()')
    assert.equal(g.time,140)
    await value('window.leaving=true')
    await call('Page.reload')
    await wait('!window.leaving&&!!window.inlandersYear')
    assert.deepEqual(await value('inlandersYear.observe()'),g)
    await click('#hands')
    await click('#sheet [data-worker="0"]')
    await capture('relief-focus')
    assert.match(await value('document.querySelector("#title").innerText'),/Jeanne · Relief · Finding food · 24s/)
    assert(!await value('!!document.querySelector("[data-action=cancel]")'))
    await click('#actions button:last-child')
    await click('#hands')
    await click('#sheet [data-worker="1"]')
    assert.match(await value('document.querySelector("#title").innerText'),/Fishing · 16s/)
    assert(await value('!!document.querySelector("[data-action=cancel]")'))
    await click('#actions button:last-child')
    await click('#hands')
    await click('#sheet [data-worker="0"]')
    await value('inlandersYear.advance(24)')
    assert.match(await value('document.querySelector("#title").innerText'),/Relief delivered/)
    assert.equal(await value('inlandersYear.observe().stock.food'),3)
    await click('#actions button')
    assert(await value('!!document.querySelector("[data-action=fish]")'))
    console.log('PASS 1× catch forecast, reload, overlapping workers, delivered relief and site orders')
    return
  }
  if(url.searchParams.has('plans')){
    await call('Emulation.setDeviceMetricsOverride',{width:320,height:568,deviceScaleFactor:1,mobile:true})
    const before=await value(`(()=>{
      document.querySelector('dialog').close()
      const api=inlandersYear
      api.order({at:1,action:'cut'})
      api.order({at:3,action:'cut'})
      api.advance(21)
      return api.observe()
    })()`)
    assert.equal(before.stock.logs,6)
    await click('#actions button:nth-child(3)')
    await click('#actions [data-action=house]')
    await capture('house-preview')
    assert.match(await value('document.querySelector("#title").innerText'),/^Stone-hearth house · Shelter two/)
    assert(await value('document.querySelector("[data-confirm-plan=house]").disabled'))
    await click('#actions button:last-child')
    // Simulate two near-simultaneous clicks at the same point, including
    // the case where the confirmation replaces the first button.
    const cues=await value(`(()=>{
      const start=AudioBufferSourceNode.prototype.start
      let sounds=0
      AudioBufferSourceNode.prototype.start=function(...args){sounds++;return start.apply(this,args)}
      const events=[1,2].map(detail=>new MouseEvent('click',{bubbles:true,detail,clientX:111,clientY:470}))
      try{
        for(const e of events)document.querySelector('[data-action=field]').dispatchEvent(e)
      }finally{AudioBufferSourceNode.prototype.start=start}
      return sounds
    })()`)
    assert.equal(cues,1)
    await capture('wheat-preview')
    assert.deepEqual(await value('inlandersYear.observe()'),before)
    assert.match(await value('document.querySelector("#title").innerText'),/^Wheat field · Plant/)
    assert(await value('document.querySelector("#app").scrollWidth<=innerWidth'))
    await click('[data-confirm-plan=field]')
    const after=await value('inlandersYear.observe()')
    assert.equal(after.jobs.filter(j=>j.plan==='field').length,1)
    assert.equal(after.stock.logs,4)
    console.log('PASS 320px preview, back, blocked housing, repeated field tap, audio cue, one charge')
    return
  }
  if(url.searchParams.has('paths')){
    // A returning player's spring wheat opening through a lean island meal.
    const size=(width,height)=>call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true})
    const fits=async name=>{
      for(const [w,h] of [[375,667],[320,568]]){
        await size(w,h)
        await capture(name+'-'+w)
        const {wide,tall}=await value(`(()=>{
          const d=document.querySelector('dialog')
          return {wide:d.scrollWidth-d.clientWidth,tall:d.scrollHeight-d.clientHeight}
        })()`)
        assert(wide<=1&&tall<=1,name+' '+w+' overflow '+JSON.stringify({wide,tall}))
      }
      await size(375,667)
    }
    await size(375,667)
    const hints=await value(`(()=>{
      const api=inlandersYear,modal=document.querySelector('dialog')
      modal.close()
      const until=t=>{while(api.observe().time<t){api.advance(t-api.observe().time);modal.close()}}
      const hints={}
      for(const [t,at,action] of [[1,1,'cut'],[1,3,'cut'],[21,7,'field'],[22,12,'oven'],[29,1,'cut'],
        [30,3,'cut'],[62,12,'hold'],[62,9,'bridge'],[135,10,'cut'],[164,10,'cut'],
        [190,8,'mill'],[190,10,'cut'],[216,8,'saw'],[216,13,'pair'],[237,1,'cut'],
        [237,3,'cut'],[244,4,'house'],[244,8,'saw'],[267,5,'house'],[267,8,'saw'],
        [267,14,'pair'],[270,1,'cut'],[291,6,'house'],[291,2,'fish'],[291,3,'cut'],
        [315,2,'fish'],[336,8,'saw'],[359,2,'fish'],[359,8,'saw'],[420,2,'ice'],
        [450,2,'ice'],[480,2,'ice'],[510,2,'ice'],[540,16,'frame'],[540,2,'fish'],
        [561,2,'fish'],[561,10,'cut'],[590,0,'inviteBread'],[590,16,'roof'],[630,1,'cut']]){
        until(t)
        if(!api.order({at,action}))throw Error(action+' at '+t)
        if(t<140)hints[t]=document.querySelector('#title').textContent
      }
      until(655)
      return hints
    })()`)
    assert.match(hints[21],/Wheat field/)
    assert.match(hints[62],/Timber bridge/)
    assert.match(hints[135],/Needed now · 1 food/) // Relief takes priority over building advice.
    assert.doesNotMatch(Object.values(hints).join(' '),/pier or yard|pier or wood yard/i)
    await capture('lean-goal')
    assert(await value('document.querySelector("#goal:not(.ready)")?.textContent.includes("Risk of shortage")'))
    await click('#goal')
    await click('#sheet [data-supper]')
    assert.match(await value('document.querySelector("#sheet [data-action=loaves].lean").innerText'),/Food short in 0:20/)
    await fits('lean-table')
    await click('#sheet [data-action=loaves]')
    assert.equal(await value('inlandersYear.observe().celebrated'),655)
    await click('#recap')
    assert.match(await value('document.querySelector("#sheet p").innerText'),/On her first evening.*Tonight she broke one/)
    await fits('lean-story')
    console.log('PASS wheat and bridge opening, lean supper, small phone story')
    return
  }
  if(url.searchParams.has('again')){
    const run=await value(`(()=>{
      const api=inlandersYear,modal=document.querySelector('dialog')
      modal.close()
      const until=t=>{while(api.observe().time<t){api.advance(t-api.observe().time);modal.close()}}
      for(const [t,at,action] of [[11,1,'cut'],[23,2,'fish'],[24,3,'cut'],[90,1,'cut'],[145,2,'dock'],
        [188,7,'field'],[192,3,'cut'],[196,10,'cut'],[261,8,'mill'],[340,4,'oven'],
        [344,1,'cut'],[349,10,'cut'],[407,4,'hold'],[462,14,'pair'],[581,1,'cut'],
        [585,3,'cut'],[596,10,'cut'],[679,8,'saw'],[737,9,'bridge'],[741,1,'cut'],
        [745,3,'cut'],[777,5,'house'],[823,8,'saw'],[827,10,'cut'],[831,1,'cut'],
        [899,13,'pair'],[903,8,'saw'],[907,10,'cut'],[1024,6,'house'],[1083,1,'cut'],
        [1087,3,'cut'],[1091,10,'cut'],[1124,8,'saw'],[1128,16,'frame'],[1219,12,'house'],
        [1292,8,'saw'],[1296,1,'cut'],[1300,3,'cut'],[1303,0,'invite'],[1361,16,'roof'],
        [1414,10,'cut']]){
        until(t)
        if(!api.order({at,action}))throw Error(action+' at '+t)
      }
      until(1430)
      return api.trace().id
    })()`)
    await click('[data-site="16"]')
    assert.match(await value('document.querySelector("#sheet").innerText'),/Meals before freeze · 6 food/)
    await capture('supper-incoming')
    assert.match(await value('document.querySelector("#sheet [data-action=loaves]").innerText'),/0 logs left[\s\S]*with deliveries/)
    await click('#sheet button')
    await value('inlandersYear.advance(48)')
    await click('#actions button')
    assert(await value('!!document.querySelector("#goal.ready")'))
    await capture('supper-before-freeze')
    assert.match(await value('document.querySelector("#sheet").innerText'),/Meals before freeze · 3 food/)
    assert.match(await value('document.querySelector("#sheet [data-action=shared]").innerText'),/26 food[\s\S]*Food short in 2:22/)
    await click('#sheet [data-action=loaves]')
    await click('#tend')
    await value('inlandersYear.advance(0)')
    const village=await value('inlandersYear.observe()')
    assert.equal(village.celebrated,1478)
    await click('[data-site="16"]')
    await capture('finished-hall')
    assert(await value('getComputedStyle(document.querySelector("#pins .active")).backgroundImage==="none"'))
    assert.match(await value('document.querySelector("#actions button").textContent'),/Revisit the gathering/)
    await click('#actions button')
    assert.deepEqual(await value('inlandersYear.observe()'),village)
    await click('#recap')
    await click('#sheet button:last-child')
    await capture('new-village-confirm')
    await click('#sheet button')
    assert.match(await value('document.querySelector("#sheet").innerText'),/Fresh bread/)
    assert.deepEqual(await value('inlandersYear.observe()'),village)
    await click('#sheet button:last-child')
    await click('[data-reset=confirm]')
    await wait('!!window.inlandersYear&&inlandersYear.observe().time===0&&!!document.querySelector("#arrival")')
    await arrival()
    await capture('second-camp')
    assert.match(await value('document.querySelector("#sheet").innerText'),/Last gathering · Island hall · Fresh bread/)
    assert.notEqual(await value('inlandersYear.trace().id'),run)
    assert.equal(await value('inlandersYear.observe().celebrated'),0)
    console.log('PASS pre-freeze meals, deliveries, free tending, hall, cancel, fresh opening and memory')
  }
  if(url.searchParams.has('larder')||url.searchParams.has('again')){
    // An actual lean route. There is food for ten now, but not for the
    // next village meal in seven seconds.
    const g=await value(`(()=>{
      const api=inlandersYear,modal=document.querySelector('dialog')
      modal.close()
      const until=t=>{while(api.observe().time<t){api.advance(t-api.observe().time);modal.close()}}
      for(const [t,at,action] of [[35,1,'cut'],[40,2,'fish'],[45,14,'share'],[108,1,'cut'],[109,2,'fish'],
        [233,4,'field'],[250,2,'fish'],[283,2,'fish'],[285,3,'cut'],[287,13,'pair'],
        [389,2,'fish'],[390,1,'cut'],[417,7,'oven'],[430,2,'ice'],[502,2,'ice'],
        [548,1,'cut'],[552,3,'cut'],[621,10,'cut'],[683,1,'cut'],[687,10,'cut'],
        [705,8,'mill'],[732,3,'cut'],[734,1,'cut'],[736,8,'saw'],[762,14,'share'],
        [798,3,'cut'],[802,10,'cut'],[806,8,'saw'],[833,15,'frame'],[834,8,'saw'],
        [880,1,'cut'],[884,8,'saw'],[937,5,'house'],[943,6,'house'],[1138,3,'cut'],
        [1140,1,'cut'],[1142,10,'cut'],[1144,2,'fish'],[1221,8,'saw'],[1223,3,'cut'],
        [1225,10,'cut'],[1245,8,'saw'],[1248,12,'house'],[1341,0,'invite'],[1360,15,'roof'],
        [1441,2,'fish'],[1464,2,'fish'],[1524,2,'ice'],[1564,2,'ice'],[1624,2,'fish'],
        [1734,2,'fish'],[1741,7,'hold'],[1768,2,'fish'],[1790,2,'fish']]){
        until(t)
        if(!api.order({at,action}))throw Error(action+' at '+t)
      }
      until(1838)
      return api.observe()
    })()`)
    assert.deepEqual([g.stock.food,g.stock.logs,g.stock.grain],[13,1,4])
    await call('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false})
    await capture('held-grain-desktop')
    assert(await value('document.querySelector("#stores").scrollWidth<=300&&document.querySelector("#stores").offsetHeight<40'))
    await call('Emulation.setDeviceMetricsOverride',{width:375,height:667,deviceScaleFactor:1,mobile:true})
    await capture('held-grain')
    assert.equal(await value('document.querySelector("#stores").offsetHeight'),44)
    await click('[data-site="15"]')
    await capture('lean-supper')
    const offer=await value('document.querySelector("#sheet [data-action=feast]").innerText')
    assert.match(offer,/1 food and 1 log left/)
    assert.match(offer,/Food short in 0:07/)
    assert(await value('document.querySelector("#sheet [data-action=loaves]").disabled'))
    await value('inlandersYear.advance(30)')
    assert.deepEqual(await value('inlandersYear.observe()'),g)
    await click('#sheet button')
    assert.deepEqual(await value('inlandersYear.observe()'),g)
    await click('#actions button')
    await click('#sheet [data-action=feast]')
    const meal=await value('inlandersYear.observe()')
    assert.equal(meal.supperStores.inSeconds,7)
    await call('Page.reload')
    await sleep(1800)
    await wait('window.inlandersYear?.observe().celebrated===1838')
    await click('#recap')
    await capture('lean-memory')
    assert.match(await value('document.querySelector("#sheet").innerText'),/1 food and 1 log/)
    if(url.searchParams.has('again')){
      await click('#sheet summary')
      await capture('earlier-gatherings')
      assert.match(await value('document.querySelector("#sheet details").innerText'),/Island hall · Fresh bread/)
      assert.equal(await value('JSON.parse(localStorage.getItem("inlanders-veillees-1")).length'),2)
    }
    await click('#sheet button')
    await value('document.querySelector("#tend").click();inlandersYear.advance(7)')
    const hungry=await value('inlandersYear.observe()')
    assert.equal(hungry.hunger,2)
    assert.deepEqual(hungry.supperStores,meal.supperStores)
    assert.deepEqual(JSON.parse(JSON.stringify(replay(await value('inlandersYear.trace().trace'),1845))),hungry)
    console.log('PASS 7-second warning, keep preparing, serve anyway, persistent story, real debt, replay')
    return
  }
  if(url.searchParams.has('rough')){
    // Exercise consecutive hits on the actual controls within one task, even on slow CI.
    const duplicate=async selector=>value(`(()=>{
      const r=document.querySelector('${selector}').getBoundingClientRect()
      const x=r.left+r.width/2,y=r.top+r.height/2
      // Queue both before dispatch. Starting Web Audio can take longer
      // than the entire double tap on a software-rendered machine.
      const taps=[1,2].map(detail=>new MouseEvent('click',{bubbles:true,clientX:x,clientY:y,detail}))
      return taps.map(click=>{
        const target=document.elementFromPoint(x,y),b=target.closest('button')
        target.dispatchEvent(click)
        return b?.dataset.action||b?.id||b?.firstChild.textContent
      })
    })()`)
    console.log('Camp taps',await duplicate('#sheet button'))
    assert.match(await value('document.querySelector("#play").textContent'),/Pause/)
    assert.equal(await value('inlandersYear.observe().time'),0)
    assert.equal(await value('document.querySelector("#speed").textContent'),'1×')
    await duplicate('#play')
    assert.match(await value('document.querySelector("#play").textContent'),/Play/)
    // Replay the island village with a rough thaw through completion of its roof.
    const g=await value(`(()=>{
      const api=inlandersYear,modal=document.querySelector('dialog')
      const until=time=>{while(api.observe().time<time){api.advance(time-api.observe().time);modal.close()}}
      const orders=[[17,1,'cut'],[25,3,'cut'],[26,2,'fish'],[33,10,'cut'],[45,1,'cut'],
        [45,3,'cut'],[49,2,'dock'],[116,8,'mill'],[123,13,'share'],[155,10,'cut'],
        [214,8,'saw'],[272,13,'share'],[289,7,'house'],[294,1,'cut'],[420,8,'saw'],
        [443,6,'house'],[443,14,'pair'],[443,2,'ice'],[471,2,'ice'],[540,8,'saw'],
        [540,3,'cut'],[540,10,'cut'],[583,5,'house'],[583,9,'bridge'],[583,8,'saw'],
        [620,0,'invitePier'],[627,16,'frame'],[627,1,'cut'],[627,3,'cut'],[647,8,'saw'],
        [687,2,'pause'],[695,2,'pause'],[704,16,'roof']]
      for(const [time,at,action] of orders){
        until(time)
        if(time===540&&!document.querySelector('#goal').textContent.includes('1 food needed'))throw Error('Missing shortage')
        if(!api.order({at,action}))throw Error(action+' at '+time)
      }
      until(762)
      return api.observe()
    })()`)
    assert.deepEqual([g.hall,g.stock.food,g.hunger,g.lastHard,g.warmWinter],[2,12,0,1,0])
    assert.deepEqual(await duplicate('#actions button:nth-child(2)'),['Food','pause'])
    assert.deepEqual(await value('inlandersYear.observe()'),g)
    await click('[data-action=pause]')
    assert.match(await value('document.querySelector("#actions").textContent'),/Pier paused/)
    await click('#actions button:nth-child(2)')
    await click('[data-action=pause]')
    assert.deepEqual(await value('inlandersYear.observe()'),g)
    await call('Page.reload')
    await sleep(2000)
    await wait('window.inlandersYear?.observe().time===762')
    assert.deepEqual(await value('inlandersYear.observe()'),g)
    assert.match(await value('document.querySelector("#goal:not(.ready)").innerText'),/Risk of shortage/)
    await click('#goal')
    await capture('rough-ready')
    assert.match(await value('document.querySelector("#sheet").innerText'),/Through a hard winter/)
    assert.match(await value('document.querySelector("#sheet [data-supper]").textContent'),/Host the veillée/)
    await click('#sheet [data-supper]')
    await click('[data-action=feast]')
    const final=await value('inlandersYear.observe()')
    assert.equal(final.celebrated,762)
    assert.equal(final.stock.food,0)
    assert.deepEqual(JSON.parse(JSON.stringify(replay(await value('inlandersYear.trace().trace'),762))),final)
    await click('#recap')
    await capture('rough-story')
    assert.match(await value('document.querySelector("#sheet").innerText'),/After a hard winter/)
    console.log('PASS repeated taps, pier toggle, rough thaw, ready at 762, reload, hosting, replay and story')
    return
  }
  if(url.searchParams.has('delivery')){
    const bridge=url.searchParams.has('bridge')
    const reduced=url.searchParams.has('reduced')
    const toggle=url.searchParams.has('toggle')
    const motion=value=>call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value}]})
    const receive=async(time,load,name)=>{
      await wait('document.querySelector("#app.receiving #parcel")?.dataset.arrived')
      assert.equal(await value('document.querySelector("#parcel").dataset.arrived'),String(reduced&&!(toggle&&time===540)))
      const g=await value('inlandersYear.observe()')
      assert.equal(g.time,time)
      const receipt=await value('document.querySelector("#sheet b").textContent')
      assert.match(receipt,/^Received · /)
      assert.match(receipt,load)
      if(toggle&&time===420){
        await motion('reduce')
        await wait('document.querySelector("#parcel").dataset.arrived==="true"')
        await motion('no-preference')
        await sleep(300)
        assert.equal(await value('document.querySelector("#parcel").dataset.arrived'),'true')
        await click('#sheet button:last-of-type')
      }else if(!reduced&&time===540&&bridge){
        await click('#sheet button:last-of-type')
        assert(await value('!document.querySelector("#app.receiving")'))
      }else{
        await capture(name)
        await wait('document.querySelector("#parcel").dataset.arrived==="true"')
        assert.match(await value('document.querySelector("#parcel").textContent'),/home/)
        if(!reduced)await capture(name+'-home')
        await click('#sheet button:last-of-type')
      }
      assert(await value('document.querySelector("#pins").offsetWidth>0'))
      assert.deepEqual(await value('inlandersYear.observe()'),g)
      const run=await value('inlandersYear.trace()')
      assert.deepEqual(JSON.parse(JSON.stringify(replay(run.trace,time))),g)
    }
    await value(`(()=>{
      const api=inlandersYear,modal=document.querySelector('dialog')
      modal.close()
      for(const [at,action] of [[1,'cut'],[3,'cut'],[2,'fish'],[1,'yard'],[3,'cut'],[4,'field'],[2,'fish'],[2,'fish'],[5,'oven'],[2,'dock'],[6,'mill'],[6,'saw'],[7,'house'],[6,'saw'],[8,'house'],[14,'share'],...${bridge?"[[9,'bridge'],[13,'share']]":"[]"}]){
        const o={at,action}
        for(let t=0;t<420&&api.preview(o);t++){api.advance(1);modal.close()}
        if(!api.order(o))throw Error(action)
      }
      while(api.observe().time<420){modal.close();api.advance(420-api.observe().time)}
    })()`)
    await receive(420,bridge?/Fishers \+2 food · Woodcutters \+3 logs/:/Woodcutters \+3 logs/,reduced?'reduced-delivery':bridge?'bridge-delivery':'ice-delivery')
    assert(await value('inlandersYear.order({at:13,action:"share"})'))
    if(toggle)await motion('no-preference')
    await value('inlandersYear.advance(120)')
    await receive(540,bridge?/Fishers \+3 food/:/Fishers \+2 food/,reduced?'reduced-thaw':'canoe-delivery')
    console.log('PASS island return, immediate accounting, exact replay and dismissal',{bridge,reduced})
    return
  }
  if(url.searchParams.has('partial')){
    await value(`(()=>{
      const api=inlandersYear
      document.querySelector('dialog').close()
      const step=n=>{api.advance(n);document.querySelector('dialog').close()}
      for(const [at,action] of [[1,'cut'],[3,'cut'],[2,'fish'],[1,'yard'],[3,'cut'],[4,'field'],[2,'fish'],[2,'fish'],[5,'oven'],[2,'dock'],[6,'mill'],[6,'saw'],[7,'house'],[6,'saw'],[8,'house'],[13,'pair']]){
        const o={at,action}
        for(let t=0;t<420&&api.preview(o);t++)step(1)
        if(!api.order(o))throw Error(action)
      }
      while(api.observe().time<540)step(540-api.observe().time)
      api.order({at:6,action:'saw'});step(25)
    })()`)
    await click('#goal')
    await capture('guests')
    assert.match(await value('document.querySelector("#sheet").innerText'),/Fishers 2\/2 · Woodcutters 0\/2/)
    await click('#sheet button:first-of-type')
    await click('#actions button:last-child')
    await capture('trade')
    assert.match(await value('document.querySelector("#sheet").innerText'),/Fishers · 2\/2 invited · optional trade/)
    await click('#sheet button:first-of-type')
    await click('#goal')
    await click('#sheet button:nth-last-child(3)')
    assert.match(await value('document.querySelector("#title").innerText'),/Woodcutters · 0\/2 invited/)
    assert.match(await value(`document.querySelector('[data-site="13"]').ariaLabel`),/2\/2 invited/)
    await capture('missing')
    await click('[data-action="pair"]')
    await value('inlandersYear.advance(38)')
    assert.deepEqual(await value('inlandersYear.observe().shore.map(s=>s.homes)'),[2,2])
    console.log('PASS guest list directs a partial thaw to the missing homes')
    return
  }
  if(url.searchParams.has('nets')){
    const lateGuests=url.searchParams.has('lateGuests')
    // Timed ordinary commands from the pier-only island playthrough. The
    // old one-person pier could serve at 888. The hall opens at 672.
    const setup=await value(`(()=>{
      const api=inlandersYear,modal=document.querySelector('dialog')
      modal.close()
      for(const [time,at,action] of [
        [10,1,'cut'],[17,3,'cut'],[18,2,'fish'],[23,10,'cut'],[30,1,'cut'],[39,3,'cut'],
        [50,2,'dock'],[77,8,'mill'],[77,13,'pair'],[115,8,'saw'],[135,10,'cut'],[138,4,'house'],
        [174,8,'saw'],[188,14,'pair'],[211,7,'house'],[248,1,'cut'],[248,3,'cut'],[248,10,'cut'],
        [280,9,'bridge'],[303,1,'cut'],[303,3,'cut'],[317,8,'saw'],[420,2,'ice'],[450,2,'ice'],
        [480,2,'ice'],[510,2,'ice'],[540,5,'house'],[540,1,'cut'],[540,3,'cut'],[564,0,'invitePier'],
        [564,8,'saw'],[564,10,'cut'],[564,1,'cut'],[564,3,'cut'],[564,16,'frame'],[614,16,'roof'],
        [614,10,'cut'],[672,8,'saw']]){
        if(${lateGuests}&&at===14)continue
        while(api.observe().time<time){api.advance(time-api.observe().time);modal.close()}
        if(!api.order({at,action}))return action+' at '+time
      }
      return api.observe().hall
    })()`)
    assert.equal(setup,2)
    if(lateGuests){
      const hint=()=>value('document.querySelector("#title").innerText')
      assert.match(await hint(),/Hall ready · help the woodcutters/)
      await value('inlandersYear.advance(8);document.querySelector("dialog").close();inlandersYear.advance(15)')
      await capture('missing-after-roof')
      await click('#goal')
      await click('#sheet button:nth-last-child(3)')
      await click('[data-action=pair]')
      assert.match(await hint(),/supplies on the way/)
      await value('inlandersYear.advance(28)')
      assert.deepEqual(await value('inlandersYear.observe().shore.map(s=>s.homes)'),[2,2])
      assert.match(await hint(),/Supper/)
      console.log('PASS completed roof, missing woodcutters, in transit and supper')
      return
    }
    await click('#next')
    assert.equal(await value('inlandersYear.observe().time'),675)
    await click('#next')
    assert.equal(await value('inlandersYear.observe().time'),680)
    await click('#sheet button:last-of-type')
    await value('inlandersYear.advance(10)')
    const g=await value('inlandersYear.observe()')
    const crew=g.jobs.filter(j=>j.what==='Fishing')
    assert.equal(crew.length,2)
    assert.equal(g.catchLeft,9)
    const position=()=>value('document.querySelector("[data-site=\\"2\\"]").getBoundingClientRect().toJSON()')
    const start=await position()
    await capture('pier-overview')
    await click('#hands')
    await capture('pier-hands')
    await click('#sheet [data-worker="'+crew[1].id+'"]')
    assert.match(await value('document.querySelector("#title").innerText'),/2 fishers · 8 food in 13s/)
    await capture('pier-nets')
    assert.match(await value('document.querySelector("#hands").innerText'),/ & /)
    assert(await value('inlandersYear.trace().events.at(-1).zoom>1.7'))
    assert.deepEqual(await value('inlandersYear.observe()'),g)
    await click('#actions button:last-child')
    await wait('document.querySelector("[data-site=\\"2\\"]").getBoundingClientRect().x==='+start.x)
    assert.deepEqual(await position(),start)
    await click('#hands')
    const relief=g.jobs.find(j=>j.kind==='rescue')
    await click('#sheet [data-worker="'+relief.id+'"]')
    assert.match(await value('document.querySelector("#title").innerText'),/Relief · Finding food/)
    await click('#actions button:last-child')
    await click('[data-site="2"]')
    assert.match(await value('document.querySelector("#title").innerText'),/2 fishers/)
    for(let i=0;i<5;i++)await click('#zoom button')
    await click('#hands')
    await click('#sheet [data-worker="'+crew[0].id+'"]')
    await capture('pier-close')
    await call('Page.reload')
    await sleep(2000)
    await wait('window.inlandersYear?.observe().time===690')
    assert.deepEqual(await value('inlandersYear.observe()'),g)
    await value('inlandersYear.advance(13)')
    assert(await value('inlandersYear.order({at:8,action:"saw"})'))
    for(let k=0;k<10&&!await value('inlandersYear.observe().stock.food>=12');k++)await click('#next')
    assert.equal(await value('inlandersYear.observe().time'),740)
    assert(await value('document.querySelector("[data-site=\\"16\\"]").classList.contains("quiet")'))
    await capture('pier-supper-ready')
    await click('[data-site="16"]')
    await click('[data-action="feast"]')
    const final=await value('inlandersYear.observe()'),run=await value('inlandersYear.trace()')
    assert.equal(final.celebrated,740)
    assert.equal(final.stock.food,1)
    assert.deepEqual(JSON.parse(JSON.stringify(replay(run.trace,run.time))),final)
    console.log('PASS both baskets, crew tap, save/reload, next events, island supper after 68s and replay')
    return
  }
  if(url.searchParams.has('bakery')){
    await value(`(()=>{
      const api=inlandersYear,modal=document.querySelector('dialog')
      modal.close()
      const step=n=>{api.advance(n);modal.close()}
      const send=(at,action)=>{
        for(let t=0;t<540&&api.preview({at,action});t++)step(1)
        if(!api.order({at,action}))throw Error(action)
      }
      for(const [at,action] of [[1,'cut'],[3,'cut'],[2,'fish'],[1,'yard'],[3,'cut'],[4,'field'],[2,'fish'],[2,'fish'],[5,'oven'],[2,'dock'],[6,'mill'],[6,'saw'],[7,'house'],[6,'saw'],[8,'house'],[13,'pair'],[14,'pair'],[6,'saw'],[12,'house'],[2,'fish'],[2,'fish']]){
        if(action==='dock')continue
        send(at,action)
        if(action==='oven')send(5,'hold')
      }
      step(420-api.observe().time)
      for(let i=0;i<4;i++){send(2,'ice');step(27)}
      step(540-api.observe().time)
    })()`)
    assert.equal(await value('inlandersYear.observe().time'),540)
    await click('#goal')
    await capture('bread-welcome')
    assert(await value('document.querySelector("#welcome [data-action=invite]").disabled'))
    assert(!await value('document.querySelector("#welcome [data-action=invitePier]")'))
    assert.doesNotMatch(await value('document.querySelector("#welcome").innerText'),/extra fish/)
    await click('#welcome [data-action=inviteBread]')
    const g=await value('inlandersYear.observe()')
    assert.deepEqual([g.population,g.stock.food,g.stock.grain,g.stock.logs],[6,4,2,18])
    await call('Page.reload')
    await sleep(2000)
    await wait('window.inlandersYear?.observe().time===540')
    assert.deepEqual(await value('inlandersYear.observe()'),g)
    console.log('PASS lean thaw, bread welcome from held grain, reload')
    return
  }
  if(url.searchParams.has('ending')){
    const crew=url.searchParams.has('crew')
    const prepare=await value(`(()=>{
      const api=window.inlandersYear
      document.querySelector('dialog').close()
      const step=n=>{api.advance(n);document.querySelector('dialog').close()}
      for(const [at,action] of [[1,'cut'],[3,'cut'],[2,'fish'],[1,'yard'],[3,'cut'],[4,'field'],[2,'fish'],[2,'fish'],[5,'oven'],[2,'dock'],[6,'mill'],[6,'saw'],[7,'house'],[6,'saw'],[8,'house'],[13,'pair'],[14,'pair'],[6,'saw'],...${crew?"[[15,'frame'],[6,'saw']]":"[[12,'house']]" }]){
        if(at===6&&action==='saw'&&api.observe().helped===4){
          while(api.observe().time<540)step(540-api.observe().time)
        }
        const o={at,action}
        for(let t=0;t<540&&api.preview(o);t++)step(1)
        if(!api.order(o))throw Error('failed '+action)
      }
      if(${crew}){
        while(api.observe().time<850&&api.preview({at:15,action:'roof'}))step(1)
        for(const at of [3,10])if(!api.order({at,action:'cut'}))throw Error('cut '+at)
        return api.observe().time
      }
      while(api.observe().time<850&&api.preview({at:0,action:'invite'}))step(1)
      return document.querySelector('#goal').innerText
    })()`)
    if(crew){
      assert.equal(prepare,580)
      await click('[data-site="15"]')
      await click('[data-action="roof"]')
      await value('inlandersYear.advance(8)')
      const status='Roof crew · 2/4 ready · Louis back in 28s'
      assert.equal(await value('document.querySelector("#hands").ariaLabel'),status)
      assert.match(await value('document.querySelector("#hands").innerText'),/Roof crew · 2\/4/)
      await click('#hands')
      await capture('waiting')
      assert.equal(await value('document.querySelectorAll("#sheet [data-worker]").length'),4)
      assert.match(await value(`document.querySelector('#sheet [data-worker="2"]').innerText`),/Waiting/)
      await click('#sheet [data-worker="2"]')
      assert((await value('document.querySelector("#title").innerText')).includes(status))
      await call('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false})
      await sleep(500)
      assert.equal(await value('[...document.querySelectorAll("#activity button")].filter(x=>x.innerText.includes("Waiting")).length'),2)
      await capture('waiting-desktop')
      await value('inlandersYear.advance(28)')
      assert(!await value('inlandersYear.observe().roofBooked'))
      assert.equal(await value('inlandersYear.observe().jobs.filter(j=>j.at===15).length'),4)
      assert(!await value('document.querySelector("#activity").innerText.includes("Waiting")'))
      console.log('PASS queued hands, last required return, hall selection and departure')
      return
    }
    console.log(prepare)
    assert.match(prepare,/Invite Anne/)
    await click('#goal')
    const island=url.searchParams.has('island')
    await capture('invite')
    const before=await value('inlandersYear.observe().stock.food')
    const summary=await value('document.querySelector("#welcome").innerText')
    assert(summary.includes('On hand · '+before+' food'))
    assert(summary.includes('Invite before summer for 8 extra fish.'))
    assert.match(await value('document.querySelector("#welcome").innerText'),/save 2 food now or 4 at supper/)
    await click(island?'#welcome [data-action=invitePier]':'#welcome [data-action=invite]')
    assert.equal(await value('inlandersYear.observe().population'),6)
    assert.equal(await value('inlandersYear.observe().stock.food'),before-(island?6:8))
    if(island){
      await call('Emulation.setTouchEmulationEnabled',{enabled:true})
      for(const width of [375,430,402]){
        await call('Emulation.setDeviceMetricsOverride',{width,height:681,deviceScaleFactor:1,mobile:true})
        await sleep(600)
        const ids=[9,10,11,13,14,16]
        const rects=await value(`${JSON.stringify(ids)}.map(i=>document.querySelector('[data-site="'+i+'"]').getBoundingClientRect().toJSON())`)
        for(const [k,r] of rects.entries()){
          assert.equal(r.width,44)
          assert.equal(r.height,44)
          assert(r.right<=width-5,JSON.stringify(r))
          for(const other of rects.slice(k+1)){
            const dx=Math.abs(r.x-other.x),dy=Math.abs(r.y-other.y)
            assert(Math.max(dx,dy)>=45,JSON.stringify({width,k,dx,dy,rects}))
          }
        }
        for(const i of ids){
          const point=await value(`(()=>{
            const r=document.querySelector('[data-site="${i}"]').getBoundingClientRect()
            return {x:r.x+5,y:r.y+6}
          })()`)
          await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
          await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
          await wait(`document.querySelector('[data-site="${i}"]').classList.contains('active')`)
        }
        await click('#actions button:last-child')
        console.log('PASS separated island pins and off-center touch at',width)
      }
      await call('Emulation.setTouchEmulationEnabled',{enabled:false})
      await click('#goal')
      await click('#sheet button:nth-last-child(2)')
      await capture('compare-halls')
      await click('#sheet button:nth-of-type(2)')
      await capture('footings')
      assert.match(await value('document.querySelector("#title").innerText'),/Stone footings/)
      assert(await value('document.querySelector("[data-action=frame]").disabled'))
      await click('#actions button:nth-child(2)')
      await click('[data-action="bridge"]')
      await click('[data-action="bridge"]')
      await value('inlandersYear.advance(30);document.querySelector("dialog").close()')
      await click('[data-site="16"]')
      await click('[data-action="frame"]')
      assert.equal(await value('inlandersYear.observe().hallAt'),16)
    }
    const result=await value(`(()=>{
      const api=window.inlandersYear
      for(const [at,action] of ${island?"[[6,'saw'],[16,'roof']]":"[[6,'saw'],[15,'frame'],[6,'saw'],[15,'roof']]"}){
        const o={at,action}
        for(let t=0;t<180&&api.preview(o);t++){api.advance(1);document.querySelector('dialog').close()}
        if(!api.order(o))return 'failed '+action
      }
      return api.observe().hallAt
    })()`)
    const site=island?16:15,meal=island?'loaves':'shared'
    assert.equal(result,site)
    await value(`for(let t=0;t<90&&inlandersYear.observe().roofBooked;t++){inlandersYear.advance(1);document.querySelector('dialog').close()}`)
    assert.equal(await value(`inlandersYear.observe().jobs.filter(j=>j.at===${site}).length`),4)
    await value('inlandersYear.advance(11);document.querySelector("dialog").close()')
    await capture(island?'island-crew':'hearth-crew')
    await value(`for(let t=0;t<180&&inlandersYear.preview({at:${site},action:'${meal}'});t++){inlandersYear.advance(1);document.querySelector('dialog').close()}`)
    assert.equal(await value('inlandersYear.observe().hall'),2)
    await capture(island?'island-village':'village')
    assert.match(await value('document.querySelector("#actions").innerText'),island?/Build/:/Places/)
    await click('#actions button:nth-child(3)')
    if(island){
      assert.match(await value('document.querySelector("#title").innerText'),/Rich alluvium/)
      await click('#actions button:last-child')
    }else{
      assert.equal(await value('document.querySelector("dialog h1").innerText'),'Along the river')
      await click('#sheet button')
    }
    await click('[data-site="'+site+'"]')
    assert.match(await value('document.querySelector("#actions").innerText'),/Hold 4 grain/)
    await capture(island?'pier-menu':'catch-menu')
    assert.match(await value('document.querySelector("#sheet").innerText'),island?/12 food/:/8 food/)
    assert.match(await value('document.querySelector("#sheet").innerText'),/Fed and warm (through thaw|with deliveries)|short in|Short on/)
    assert(await value('document.querySelector("dialog").scrollHeight<=document.querySelector("dialog").clientHeight+1'))
    await click('[data-action="'+meal+'"]')
    const table=async()=>{
      assert(await value('!document.querySelector("dialog").open && document.querySelector("#supper").offsetWidth>0'))
      assert(await value('["hands","activity","stores","zoom","pins","orders"].every(id=>!document.getElementById(id).offsetWidth)'))
    }
    await table()
    await capture(island?'island-arrival':'guest-arrival')
    await sleep(2700)
    await capture(island?'island-party':'party')
    await click('#recap')
    await capture(island?'island-ending':'ending')
    assert.match(await value('document.querySelector("#sheet").innerText'),island?/Island hall · Year 2[\s\S]*Fresh bread/:/Hearth hall · Year 2[\s\S]*Shared catch/)
    assert.match(await value('document.querySelector("dialog h1").innerText'),/one table/)
    await click('#sheet button')
    await table()
    await wait('window.level?.()>.001')
    console.log('Gathering audio peak',await value('level()'))
    const final=await value('inlandersYear.observe()')
    assert(final.celebrated)
    await call('Page.reload')
    await sleep(2000)
    await wait('!!window.inlandersYear')
    assert.deepEqual(await value('inlandersYear.observe()'),final)
    await table()
    await click('#tend')
    await wait('inlandersYear.observe().time>'+final.time)
    await click('#goal')
    await table()
    await call('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false})
    await capture(island?'island-party-desktop':'party-desktop')
    await table()
    console.log('PASS invite, gathering, reload, free play and revisit at',final.time)
    if(island)return
    const {targetId}=await call('Target.createTarget',{url:'about:blank'},null)
    const {sessionId}=await call('Target.attachToTarget',{targetId,flatten:true},null)
    const second=async expression=>(await call('Runtime.evaluate',{expression,returnByValue:true},sessionId)).result.value
    await sleep(500)
    await call('Page.navigate',{url:url.href},sessionId)
    for(let i=0;i<100&&!await second('!!window.inlandersYear');i++)await sleep(200)
    assert.equal(await second('inlandersYear.observe().celebrated'),final.celebrated)
    const newer=await second('inlandersYear.advance(10);document.querySelector("#mark").click();inlandersYear.trace()')
    await wait('document.querySelector("dialog[open] h1")?.textContent.includes("another tab")')
    await value('window.dispatchEvent(new Event("pagehide"));document.querySelector("#mark").click()')
    assert.deepEqual(await second('JSON.parse(localStorage.getItem("inlanders-year-11"))'),newer)
    await call('Target.closeTarget',{targetId},null)
    await sleep(500)
    await click('#sheet button')
    await wait('!!window.inlandersYear && !document.querySelector("dialog").open')
    assert.equal(await value('inlandersYear.observe().time'),newer.time)
    assert.deepEqual(await value('inlandersYear.trace().marks'),newer.marks)
    assert.equal(await value('inlandersYear.observe().celebrated'),final.celebrated)
    console.log('PASS fresh completion survives stale tab hide, write attempt and reload')
    return
  }
  await capture('arrival')
  await call('Page.reload')
  await sleep(1000)
  await wait('!!window.inlandersYear')
  await arrival()
  await click('#sheet button')
  await wait('window.level?.()>.001')
  console.log('Opening music peak',await value('level()'))
  await value('if(document.querySelector("#play").textContent.includes("Pause"))document.querySelector("#play").click()')
  await capture('spring')
  const build=await value('document.documentElement.dataset.build')
  assert.match(build,/^[A-F0-9]{12}$/)
  assert.match(await value('document.querySelector("#actions").innerText'),/Build/)
  await click('#ledger')
  await capture('plan')
  assert(await value('document.querySelector("dialog").scrollHeight<=document.querySelector("dialog").clientHeight+1'))
  await click('#sheet button')
  const size=await value('({width:innerWidth,height:innerHeight})')
  for(const [width,height] of [[1280,800],[320,612],[402,681],...(size.width===402&&size.height===681?[]:[[size.width,size.height]])]){
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true})
    await sleep(800)
    await wait('document.querySelector("canvas").width===document.querySelector("canvas").clientWidth')
    const layout=await value(`(()=>{
      const rect=q=>document.querySelector(q).getBoundingClientRect()
      const small=[...document.querySelectorAll('#app button')].filter(b=>{
        const r=b.getBoundingClientRect()
        return r.width&&(r.width<44||r.height<44)
      }).map(b=>b.id||b.textContent)
      return {map:rect('main').height,width:rect('main').width,goal:rect('#goal').top,hands:rect('#hands').top,
        small,overflow:document.querySelector('#app').scrollWidth>innerWidth}
    })()`)
    console.log('Viewport',width,height,layout)
    assert.deepEqual(layout.small,[])
    assert(!layout.overflow)
    if(width===402&&height===681){
      assert(layout.map>=370)
      assert.equal(layout.goal,layout.hands)
      assert.match(await value('document.querySelector("#stores").innerText'),/5❄︎16/)
      assert.equal(await value('document.querySelector("#stores .target").ariaLabel'),'Winter target 16')
    }
    if(width===1280)assert.equal(layout.width,980)
    if(width===320)assert(await value('document.querySelector("#actions").offsetHeight<80'))
    const misses=await value(`[...document.querySelectorAll('#pins button')].filter(b=>{
      if(b.hidden)return false
      const r=b.getBoundingClientRect()
      return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)!==b
    }).map(b=>b.title)`)
    assert.deepEqual(misses,[],'All pin centers should be reachable at '+width)
    await capture('resize-'+width)
  }
  await click('[data-site="10"]')
  await click('[data-action="cut"]')
  await value('inlandersYear.advance(6)')
  await click('#play')
  await wait('inlandersYear.observe().time>=7')
  await click('#play')
  await capture('canoe')
  assert.equal(await value('inlandersYear.observe().jobs[0].route'),'canoe')
  await click('[data-site="10"]')
  await click('[data-action="cancel"]')
  await click('[data-site="1"]')
  await click('[data-action="cut"]')
  await click('[data-site="2"]')
  await click('[data-action="fish"]')
  if(size.width<960){
    await click('#hands')
    assert.equal(await value('document.querySelectorAll("#sheet [data-worker]").length'),4)
    await capture('workers')
    await click('#sheet [data-worker="1"]')
    assert.match(await value('document.querySelector("#title").textContent'),/Fishing/)
    await click('#menu')
    await capture('menu')
    assert((await value('document.querySelector("#sheet").innerText')).includes(build))
    assert.match(await value('document.querySelector("#sheet button:last-child").innerText'),/older prototypes/)
    assert(await value('document.querySelector("dialog").scrollHeight<=document.querySelector("dialog").clientHeight+1'))
    await click('#sheet button')
  }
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
  assert.equal(await value('document.documentElement.dataset.build'),build)
  console.log('PASS offline reload and Node replay',build)
  await click('[data-site="13"]')
  await capture('island')
  assert.match(await value('document.querySelector("[data-action=share]").textContent'),/2 food ·|→ 2 food/)
  await click('[data-action="share"]')
  await value('inlandersYear.advance(29)')
  assert.equal(await value('inlandersYear.observe().helped'),1)
  for(const name of ['summer','autumn','winter','thaw']){
    await value('inlandersYear.advance(150)')
    await wait('document.querySelector("dialog").open')
    assert.equal(await value('document.querySelector("#app").classList.contains("receiving")'),name==='winter')
    const then=await value('inlandersYear.observe().time')
    await value('inlandersYear.advance(10)')
    assert.equal(await value('inlandersYear.observe().time'),then)
    await value('document.querySelector("dialog").close()')
    await capture(name)
    if(name==='winter'){
      assert(await value('document.querySelector("#aim").offsetHeight<21'))
      assert.match(await value('document.querySelector("#aim").innerText'),/Night in 0:30/)
    }
  }
  assert.equal(await value('inlandersYear.observe().winters'),1)
  const final=await value('inlandersYear.trace()')
  // CDP and localStorage both omit optional fields whose value is undefined.
  assert.deepEqual(JSON.parse(JSON.stringify(replay(final.trace,540))),await value('inlandersYear.observe()'))
  await click('#menu')
  await menuItem('Start over')
  await click('[data-reset=confirm]')
  await wait('!!window.inlandersYear && inlandersYear.observe().time===0')
  await arrival()
  console.log('PASS cold/reload/reset map, roster, resize, canoe, aid, paused transitions and replay through thaw')
}

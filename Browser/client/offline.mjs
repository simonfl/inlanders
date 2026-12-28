import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const manifest=JSON.parse(await readFile('dist/.vite/manifest.json','utf8'))
const urls=new Set(['/seasons/index.html','/seasons/manifest.webmanifest','/seasons/house.svg'])
function visit(key){
  const entry=manifest[key]
  for(const dep of [...entry.imports??[],...entry.dynamicImports??[]]){
    if(urls.has('/'+manifest[dep].file))continue
    urls.add('/'+manifest[dep].file)
    visit(dep)
  }
  urls.add('/'+entry.file)
  for(const name of [...entry.css??[],...entry.assets??[]])urls.add('/'+name)
}
visit('seasons/index.html')
const hash=createHash('sha256')
for(const url of urls)hash.update(await readFile('dist'+url))
const revision=hash.digest('hex').slice(0,16)
await writeFile('dist/seasons/sw.js',`
const name='inlanders-seasons-${revision}', files=${JSON.stringify([...urls])}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(name)
  await cache.addAll(files.map(url=>new Request(url,{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('inlanders-seasons-')&&key!==name)await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const u=new URL(event.request.url)
  if(event.request.method!=='GET'||u.origin!==self.location.origin)return
  const key=u.pathname==='/seasons/'?'/seasons/index.html':u.pathname
  if(!files.includes(key))return
  if(key==='/seasons/index.html'){
    event.respondWith((async()=>{
      const cache=await caches.open(name)
      try{
        const live=await fetch(event.request,{cache:'no-store'})
        if(live.ok)return live
      }catch{}
      return await cache.match(key)||Response.error()
    })())
    return
  }
  event.respondWith(caches.open(name).then(cache=>cache.match(key)).then(r=>r||fetch(event.request)))
})`)
console.log('Seasonal cache',revision,urls.size,'files')

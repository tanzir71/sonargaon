import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const files = (await readdir('docs', { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile() && f.name !== '.nojekyll' && f.name !== 'sw.js')
  .map((f) => f.parentPath.replaceAll('\\', '/').replace(/^docs/, '') + '/' + f.name)
  .sort()
const hash = createHash('sha256')
for (const f of files) hash.update(f).update(await readFile('docs' + f))
const version = hash.digest('hex').slice(0, 14)
const script = `const prefix='tana-poren-'+self.registration.scope
const name=prefix+'-${version}'
const files=${JSON.stringify(files.map((f) => '.' + f))}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(name)
 for(let i=0;i<files.length;i+=12)await cache.addAll(files.slice(i,i+12).map(path=>new Request(path,{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==name)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
 event.respondWith(caches.open(name).then(async cache=>await cache.match(req.mode==='navigate'?'./index.html':req,{ignoreSearch:true,ignoreVary:true})||fetch(req)))
})`
await writeFile('docs/sw.js', script)

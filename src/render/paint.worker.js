import {setBites,loadTown,hash,noise,step,wet,road,dens,roadClass,roadAt} from '../world/world.js'
const FIELD = ['#8f9c78', '#97a37d', '#869574', '#a3a684', '#8b9d78', '#aca98a'], WETSEASON = ['#7c9472', '#859c79', '#768e71', '#8ea27f', '#809878', '#869b81'];
const ROAD = [['#b7a384', '#b7a384'], ['#b7a384', '#b39f80'], ['#b3957a', '#b59f80'], ['#b7a68a', '#8f8f88', '#6f7474'], ['#b5b1a4', '#80847f', '#62686a'], ['#cfcabb', '#c3c4b6', '#8c9794']];   // lane, main road, highway
const BORDER = { mine: '#D8AE5A', disputed: '#E2502F', sale: '#F1EDDD' };
const rgb = (h) => { return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16)) };
function paint(S, size, ox, oz, era, st) {
  const px = 5, n = size * px, c = new OffscreenCanvas(n,n); c.width = c.height = n; const x2 = c.getContext('2d'), im = x2.createImageData(n, n), D = im.data, F = (S.season === 'wet' ? WETSEASON : FIELD).map(rgb), earth = rgb('#ada58a'), bund = rgb('#a89c74'), mud = rgb('#a3926f'), grass = rgb('#869672'), R = ROAD[era].map(rgb), brick = rgb('#a8705c'), joint = rgb('#c2a48a');
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ox + (i + .5) / px, z = oz + (j + .5) / px, s = -wet(x, z), r = road(x, z), d = dens(x, z) * [.35, .4, .55, .7, 1, .8][era]; let k;
    const a = .35 + Math.floor(noise(x * .006, z * .006) * 4) * .4, u = x * Math.cos(a) + z * Math.sin(a), v = z * Math.cos(a) - x * Math.sin(a), gu = u / 17, gv = v / 11, h = hash(Math.floor(gu), Math.floor(gv), 3), eu = Math.abs(gu - Math.round(gu)) * 17, ev = Math.abs(gv - Math.round(gv)) * 11;
    const yard = d + (noise(x * .09, z * .09) - .5) * .5 > .58;
    k = yard ? earth : Math.min(eu, ev) < .32 ? bund : F[(h * F.length) | 0]; let m = 1 + (hash(i >> 1, j >> 1, 7) - .5) * .07;
    if (!yard && Math.min(eu, ev) > .6) m *= 1 + (Math.floor(v * 1.6) % 2 ? .025 : -.02);
    if (s < 5) { const t = step(5, 1.2, s); k = [0, 1, 2].map((q) => k[q] * (1 - t) + (s < 1.4 ? mud : grass)[q] * t); }
    if (r > -1.3) { let cl = roadClass(x, z, 2); if (!roadAt(era, cl)) cl = 0; if (cl) { const wd = era < 2 && cl > 0 ? 1.1 : era === 2 && cl === 1 ? .6 : 0; if (r > wd) { const lane = era === 2 && Math.hypot(x + 20, z * 1.6) < 190; k = R[Math.min(cl, R.length) - 1]; if (lane) { const by = Math.floor(z * 3), bx = (x * 1.6 + (by % 2) * .5) % 1; k = Math.abs(bx) < .12 || (z * 3 % 1 + 1) % 1 < .16 ? joint : brick; } if (cl === 3 && era < 5 && r > .9 && r < 1.3) k = [205, 203, 192]; } else if (r > wd - .5) { k = [0, 1, 2].map((q) => k[q] * .9); } } }
    const o = (j * n + i) * 4; D[o] = k[0] * m; D[o + 1] = k[1] * m; D[o + 2] = k[2] * m; D[o + 3] = 255;
  }
  x2.putImageData(im, 0, 0);
  for (const t of st.things) if (t.plot) { const kind = t.plot.state === 'mine' ? 'mine' : t.plot.state === 'disputed' ? 'disputed' : S.sale?.includes(t.plot.id) ? 'sale' : null; if (!kind) continue; x2.save(); x2.translate((t.x - ox) * px, (t.z - oz) * px); x2.rotate(-t.ry); x2.fillStyle = BORDER[kind]; const hw = 9.2 * px, u = kind === 'mine' ? 1.5 : 2; // a tersa border: stepped diamonds
    for (let a = -hw; a <= hw; a += u * 6) for (const [X, Z] of [[a, -hw], [a, hw], [-hw, a], [hw, a]]) for (const [dx, dz, w, h] of [[-u * .5, -u * 1.5, u, u * 3], [-u * 1.5, -u * .5, u * 3, u]]) x2.fillRect(X + dx, Z + dz, w, h); x2.restore(); }

return c.transferToImageBitmap()
}
let ready;
self.onmessage=async ({data})=>{
 const {url,id,ox,oz,era,season,bites,sale,things}=data;
 await (ready ||= loadTown(url))
 setBites(bites)
 const bitmap=paint({season,sale},128,ox,oz,era,{things})
 self.postMessage({id,bitmap},[bitmap])
}

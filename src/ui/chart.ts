import {road,wet} from '../world/world.js'
import {places} from '../world/map'
import type {Walker} from '../sim/walk'
export function chart(canvas:HTMLCanvasElement,p:Walker){
 const c=canvas.getContext('2d')!,w=canvas.width,h=canvas.height
 const scale=2,ox=Math.round(p.x/scale)-w/2,oz=Math.round(p.z/scale)-h/2
 for(let i=0;i<w;i++)for(let j=0;j<h;j++){
  const x=(ox+i)*scale,z=(oz+j)*scale
  c.fillStyle=road(x,z)>0?'#eee5cc':wet(x,z)>0?'#5094ae':'#758665'
  c.fillRect(i,j,1,1)
 }
 c.beginPath();for(const a of p.pins)c.lineTo(a.x/scale-ox,a.z/scale-oz)
 c.strokeStyle='#f6c24a';c.lineWidth=2;c.stroke()
 for(const a of places()){c.fillStyle=a.kind==='loom'?'#ffcc55':'#1b2342';c.fillRect(a.x/scale-ox-2,a.z/scale-oz-2,5,5)}
 c.fillStyle='white';c.fillRect(w/2-2,h/2-2,5,5)
}

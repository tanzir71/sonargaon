import {MOVE,THREAD} from '../tuning'
import {dist,type Street} from '../world/map'
import {wet,road} from '../world/world.js'
import type {XY} from '../jobs/types'
export const doorway={x:-3,z:-5}
export const atLoom=(p:XY)=>dist(doorway,p)<8
export type Pin=XY & {m:number}
export const start=()=>({...doorway,prev:{...doorway},ry:.12,speed:0,stride:0,pins:[{...doorway,m:0}] as Pin[],length:0,cut:-1,knot:0,cart:false})
export type Walker=ReturnType<typeof start>
export type Input=XY&{run:boolean,wind:boolean,do:boolean}
export function walk(p:Walker,input:Input,world:Street,limit:number,dt:number){
 const {x,z}=p
 p.prev.x=x;p.prev.z=z
 world.around(x,z)
 const mode=input.run?MOVE.run:MOVE.foot
 const amplitude=Math.min(1,Math.hypot(input.x,input.z))
 const target=amplitude*mode.mps*(road(x,z)>0?1:mode.off)
 p.speed+=Math.max(-dt*60,Math.min(dt*60,target-p.speed))
 if(amplitude>.05)p.ry=Math.atan2(input.x,input.z)
 let dx=Math.sin(p.ry)*p.speed*dt,dz=Math.cos(p.ry)*p.speed*dt
 if(wet(x+dx,z+dz)>-1&&wet(x+dx,z+dz)>wet(x,z)){dx*=.45;dz*=.45}
 if(world.pass(x+dx,z+dz)){p.x+=dx;p.z+=dz}
 else if(world.pass(x+dx,z))p.x+=dx
 else if(world.pass(x,z+dz))p.z+=dz
 const pins=p.pins
 let last=pins[pins.length-1]
 if(pins.length>1&&pins.length-1>p.cut){
   const back=pins[pins.length-2]
   if(dist(back,p)<THREAD.windInM*.62&&dist(back,p)<dist(last,p)&&world.clear(back,p)){
      pins.pop();last=back
   }
 }
 p.length=last.m+dist(p,last)
 if(p.length>limit){p.x=x;p.z=z;p.length=last.m+dist(p,last);p.speed=0}
 else if(dist(p,last)>=THREAD.pointM)pins.push({x:p.x,z:p.z,m:p.length})
 const moved=Math.hypot(p.x-x,p.z-z)
 p.stride+=moved*1.55
 return moved
}

import {act,cartRoom,type Run} from '../jobs/run'
import {DAY,ERAS} from '../tuning'
import {dist,places} from '../world/map'
import {atLoom} from './walk'
import type {Life} from './street'
import {payText} from '../jobs/text.en'
export const here=(life:Life)=>{
 const {run:r,p}=life,s=r.job?.stages[r.stage]
 return !!s&&(s.site===r.loom?atLoom(p):dist(s,p)<=Math.max(12,s.radiusM))
}
export function work(life:Life,dt:number,hold:boolean,save:()=>void){
 const {run:r,p,tell}=life,j=r.job
 if(!j)return
 r.jobClockS+=dt
 const s=j.stages[r.stage]
 if(s.kind==='jump'||s.kind==='buy')return
 const ready=here(life)&&p.speed<.8
 if(!ready||!p.cart||life.drops.length||s.kind==='board'&&!hold){
   r.stageProgress=0;return
 }
 if(s.kind==='load'&&cartRoom(r)<1)return
 const need=s.p.waitS??(s.kind==='board'?s.p.n*2:2)
 if((r.stageProgress+=dt)<need)return
 if(s.kind==='load')life.cargo=1
 if(act.stageDone(r)==='done'){
   const late=j.timeLimitS&&r.jobClockS>j.timeLimitS
   const points=act.complete(places(),r)
   life.cargo=0
   tell('+'+points+' · '+(late?'Late · half pay':payText(j)))
 }
 save()
}

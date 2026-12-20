import {STIR,THREAD,STREET,LOOM,DAY} from '../tuning'
import {road,roadTurn,wet,roadClass,hash,waterKind,isBridge} from '../world/world.js'
import {dist,places,type Street} from '../world/map'
import {act,type Run,type Item} from '../jobs/run'
import type {XY} from '../jobs/types'
import {walk,type Walker,type Input} from './walk'

type Actor=XY & {name:string,ry:number,speed:number,cart:boolean,near:number,age:number}
type Mender=XY & {state:'follow'|'warn'|'cut'|'away',ry:number,time:number,freeze:number,target:number}
const people=[['farmer','weaver_woman','boatman','porter'],['farmer','weaver_woman','merchant','boatman'],['cloth_agent','surveyor','merchant','weaver_woman'],['student','shop_woman','boatman'],['student','shop_woman','engineer'],['future_man','future_woman']]
export const crowdNames=(era:number)=>people[era]
export const vehicles=['bullock_cart','bullock_cart','horse_cart','rickshaw','easy_bike','glide_pod']
const delta=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
export const readyToKnot=(p:Walker)=>p.cut>=0&&dist(p,p.pins[p.cut])<THREAD.driveOffM+THREAD.gapM
import {freshBid} from './auction'
export class Life{
 bid=freshBid()
 actors:Actor[]=[]
 menders:Mender[]=[]
 drops:(XY&{item?:Item})[]=[]
 passengers=0
 cargo=0
 age=0;seq=0;cool=0
 constructor(public run:Run,public p:Walker,public world:Street,public tell:(s:string)=>void){
   this.spawn(true)
 }
 spawn(initial=false){
   const {p,run:r,actors}=this,era=r.era
   const names=crowdNames(era)
   for(let t=0;t<(initial?420:20)&&actors.length<STREET.walkers+STREET.traffic;t++){
    const n=this.seq++,a=hash(n,era)*Math.PI*2,cart=actors.length%5===0
    const radius=initial&&!cart?6+hash(n,era,3)*40:STREET.spawn+hash(n,era,3)*25
    const x=p.x+Math.sin(a)*radius,z=p.z+Math.cos(a)*radius
    if(road(x,z)<(cart?.4:-1)||wet(x,z)>-.6||actors.some(v=>(x-v.x)**2+(z-v.z)**2<9))continue
    actors.push({x,z,ry:roadTurn(x,z)+(n%2?Math.PI:0),speed:cart?5:1+hash(n,era,4),name:cart?vehicles[era]:names[n%names.length],cart,age:0,near:99})
   }
 }
 knock(all=false){
  const {run:r,p}=this
  if(this.cool>0||!p.cart)return
  this.cool=2;p.speed=0
  if(r.job?.twists.includes('fragile')){r.job.pay=Math.round(r.job.pay*.75);this.tell('Fragile cargo · pay reduced by a quarter');return}
  do{
   if(!this.cargo&&!r.cart.length)return
   const item=r.cart.pop()
   if(!item)this.cargo--
   this.drops.push({x:p.x,z:p.z,item})
   this.tell('Load slipped · E to pick it up')
  }while(all)
 }
 traffic(dt:number){
   const {p,run:r}=this
   for(let i=this.actors.length-1;i>=0;i--){
    const a=this.actors[i]
    a.age+=dt
    if(dist(a,p)>STREET.omit){this.actors.splice(i,1);continue}
    let turn=0,score=-Infinity
    for(let j=-2;j<=2;j++){
     const ang=a.ry+j*.42,tx=a.x+Math.sin(ang)*3,tz=a.z+Math.cos(ang)*3
     const v=road(tx,tz)-Math.abs(j)*.35+(a.cart?.3:0)*j
     if(v>score&&wet(tx,tz)<-.3){score=v;turn=j*.42}
    }
    a.ry+=turn*dt*4
    const x=a.x+Math.sin(a.ry)*dt*a.speed,z=a.z+Math.cos(a.ry)*dt*a.speed
    if(wet(x,z)<-.4&&road(x,z)>-1.3){a.x=x;a.z=z}else a.ry+=Math.PI
    const d=dist(a,p)
    if(!a.cart){if(d<2.2&&p.cart)p.speed=Math.min(p.speed,4);continue}
    if(a.age<3)continue
    const gap=d-2
    if(gap<0){if(p.speed>STREET.knock)this.knock();p.speed*=.7;a.near=-1}
    else if(gap<STREET.close&&p.speed>1)a.near=Math.min(a.near,gap)
    else if(gap>3&&a.near<99){
     if(a.near>=0)this.tell('+'+act.near(r,1-a.near/STREET.close)+' Needle’s eye')
     a.near=99
    }
   }
   if(Math.floor(this.age*3)!==Math.floor((this.age-dt)*3))this.spawn()
 }
 safe(point:XY){
  if(places().some(s=>s.kind==='haat'&&dist(s,point)<STREET.market))return true
  let count=0
  for(const a of this.actors)if(!a.cart&&dist(a,point)<8)count++
  return count>=6
 }
 mend(input:Input,dt:number,enabled:boolean){
  const {run:r,p}=this
  if(p.cut>=0){
    p.knot=readyToKnot(p)&&input.do?p.knot+dt:0
    if(p.knot>=THREAD.knotS){p.cut=-1;p.knot=0;this.tell('Thread mended')}
  }
  const n=enabled?Math.min(4,(STIR.menders(r.stir)+(r.job?.twists.includes('watched')?1:0))*(r.dayS>DAY.seconds?2:1)):0
  if(this.menders.length>n)this.menders.length=n
  if(this.menders.length<n&&p.cut<0){
   const a=hash(this.seq++,r.era)*Math.PI*2,x=p.x+STREET.follow*Math.sin(a),z=p.z+STREET.follow*Math.cos(a)
   if(wet(x,z)<-1)this.menders.push({x,z,ry:a+Math.PI,state:'follow',time:0,target:0,freeze:0})
  }
  for(const m of this.menders){
    if(m.freeze>0){m.freeze-=dt;continue}
    if(m.state==='away'){
      m.time-=dt;if(m.time<=0)m.state='follow';continue
    }
    const drive=()=>{m.state='away';m.time=THREAD.awayS;m.x-=Math.sin(m.ry)*THREAD.awayM;m.z-=Math.cos(m.ry)*THREAD.awayM}
    const count=p.pins.length
    if(m.state!=='follow'&&(p.cut>=0||m.target>=count||dist(p,m)<THREAD.driveOffM||dist(p.pins[m.target],m)>3||this.safe(m))){drive();this.tell('The thread is safe');continue}
    if(p.cut>=0)continue
    if(m.state==='follow'){
      let best=Infinity
      for(let i=0;i<count-1;i++){const d=dist(m,p.pins[i]);if(d<best){m.target=i;best=d}}
      const t=p.pins[m.target]
      if(!t||best===Infinity)continue
      m.ry=Math.atan2(t.x-m.x,t.z-m.z)
      if(best<1){
       if(dist(p,m)<THREAD.driveOffM||this.safe(m)){drive();continue}
       m.state='warn';m.time=STIR.warnS;this.tell('Walk back along the thread to drive the mender off')
      }else{
       const x=m.x+Math.sin(m.ry)*STIR.walk*dt,z=m.z+Math.cos(m.ry)*STIR.walk*dt
       if(wet(x,z)<0&&!isBridge(x,z)){m.x=x;m.z=z}else drive()
      }
    }else if((m.time-=dt)<=0){
      if(m.state==='warn'){m.state='cut';m.time=LOOM.wax.steps[r.parts.wax]}
      else {p.cut=m.target;r.stats.cuts++;drive();this.tell('Cut thread · Hold E at the gap for two seconds')}
    }
  }
 }
 update(input:Input,dt:number,enabled=true){
  const {p,run:r}=this
  this.age+=dt;this.cool-=dt;r.dayS+=dt;r.food=Math.max(0,r.food-DAY.foodPerS*dt*(p.cart?1.5:input.run?3:1))
  p.load=this.cargo+r.cart.length+r.aboard.people+r.aboard.witnesses
  const moved=walk(p,input,this.world,r.spoolM,dt,r.food)
  r.stats.metres+=moved
  if(p.impact>STREET.knock)this.knock()
  this.traffic(dt);this.mend(input,dt,enabled)
 }
 pickup(){
   const i=this.drops.findIndex(o=>dist(this.p,o)<4)
   if(i<0)return false
   const [drop]=this.drops.splice(i,1)
   if(drop.item)this.run.cart.push(drop.item);else this.cargo++
   this.tell('Load recovered');return true
 }
}

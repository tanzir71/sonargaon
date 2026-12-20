import './ui/menu.css'
import {titleScreen,newScreen,button,card} from './ui/screens'
import {act,newRun} from './jobs/run'
import {newSeed} from './jobs/rng'
import {makeSaves,autosave} from './jobs/save'
import {DAY,THREAD,STREET} from './tuning'
import {Life,readyToKnot} from './sim/street'
import {places,dist} from './world/map'
import * as T from 'three'
import './ui/play.css'
import {ERAS,START,HOME} from './tuning'
import {loadTown} from './world/world.js'
import {Street} from './world/map'
import {catalog} from './render/models'
import {View} from './render/view'
import {start,walk,atLoom} from './sim/walk'
import {panelCss,icon} from './ui/pixel.js'
import {place,score,helm,band} from './ui/parts.js'
import {chart} from './ui/chart'
import {direction,listen} from './ui/input'
const el=(id:string)=>document.getElementById(id)!
const menu=el('menu'),hud=el('hud')
let view:View,world:Street,mode='loading',selected=2
let run=newRun({seed:newSeed()})
let p=start(),life:Life,seed='',who='f',playing=false,warning=0
const saves=makeSaves()
let canSave=saves.persistent
function snapshot(){
 if(!playing||run.over)return null
 run.thread=p
 if(!life.menders.some(m=>m.state==='cut'))run.safePose=structuredClone(p)
 Object.assign(run,{street:{drops:life.drops,cargo:life.cargo,menders:life.menders,actors:life.actors,seq:life.seq}})
 return run
}
const auto=autosave(saves,snapshot)
function save(){const data=snapshot();if(data&&!saves.saveRun(data)){canSave=false;tell('Storage full · cannot save')}}
function tell(line:string){
 clearTimeout(warning);const o=el('notice');o.textContent=line;o.className='p-ink'
 warning=window.setTimeout(()=>{o.textContent='';o.className=''},2600)
}
function title(){playing=false;show('title',titleScreen(saves.loadRun(),canSave))}
function pause(){
 save();show('pause',card('Paused · '+ERAS[run.era].year,`<p>${canSave?'Run saved here.':'This browser cannot save.'}</p>
 <p>WASD or arrows to walk. Shift to run. Space to take or park your cart. Hold Q to wind in slack. Hold E near a cut to tie a knot.</p>
 ${button('play','Continue','mustard')}${button('title','Title screen')}`))
}
async function begin(resume=false){
 run=resume?saves.loadRun()!:newRun({seed:(el('seed') as HTMLInputElement).value.trim()||seed,who})
 run.open=[2,4]
 p=run.thread||start()
 await enter()
 playing=true;selected=2;save()
 if(resume)show('play');else loom()
}
function show(screen:string,content=''){
 mode=screen;document.body.className=screen
 menu.className=screen;menu.innerHTML=content
 hud.innerHTML=''
 if(mode==='play')update()
}
function loom(){
 show('loom',place(ERAS[run.era].year,'At the loom','Panam Lane, Sonargaon')+`<footer>${band(innerWidth,{open:run.open,at:run.era,to:selected})}
 <div class="years">${ERAS.map((e,i)=>{
 const lock=!run.open.includes(i)
 return `<button data-act="era${i}" class="col p-${lock?'slot':selected===i?'pick':'ink'}" ${lock?'disabled':''}>
 <img src="./img/e${i}.jpg" alt=""><span class="row sp t-head">${e.year}${lock?icon('lock'):run.era===i?' •':''}</span>
 <span class="t-body">${e.title}</span><span class="t-body">${lock?'Locked':run.purse[i]+' '+e.coin}</span></button>`
 }).join('')}</div>
 <div class="row actions g16">${button('throw',icon('loom')+' '+(selected===run.era?'Stay the night':'Throw to '+ERAS[selected].year),'mustard')}${button('play','Step outside')}<span class="mut desktop">Choose a year and press Enter. Walk back to the loom to change years.</span></div></footer>`)
}
async function enter(){
 show('loading','<span class="t-head">Weaving '+ERAS[run.era].year+'…</span>')
 world=new Street(run)
 life=new Life(run,p,world,tell)
 if(run.thread&&'street' in run)Object.assign(life,run.street)
 await view.enter(run,p,run.who)
 view.street.draw(life)
 view.draw(p,1,0)
}
async function jump(){
 run.era=selected;run.thread=null;run.dayS=0;run.throws++;run.clocks[selected]++
 p=start();p.park={...p};
 await enter();save();show('play')
}
function action(key:string){
 if(mode==='loading')return
 if(key==='title')return title()
 if(key==='new'||mode==='title'&&key==='enter'&&!saves.loadRun()){seed=newSeed();who='f';return show('new',newScreen(seed,who))}
 if(key.startsWith('who')){who=key.slice(3);return show('new',newScreen((el('seed') as HTMLInputElement).value,who))}
 if(key==='resume'||mode==='title'&&key==='enter')return void begin(true)
 if(key==='start'||mode==='new'&&key==='enter')return void begin()
 if(key==='play')return show('play')
 if(mode==='pause'&&key==='escape')return show('play')
 if(mode==='play'){
   if(key==='escape')return pause()
   if(key===' '){
    if(p.cart){p.park={x:p.x,z:p.z};p.cart=false;tell('Cart parked')}
    else if(dist(p,p.park)<STREET.cartReach){
     p.cart=true
     if(!life.cargo){life.cargo=3;run.stir=2;tell('Practice load · two knots of stir')}
    }else tell('Cart · '+Math.round(dist(p,p.park))+' m away')
    return
   }
   if(key==='e'&&(readyToKnot(p)||life.pickup()))return
   if(key==='e'&&p.cut>=0&&atLoom(p))return tell('Mend the thread first')
 }

 if(mode==='loom'){
   if(key.startsWith('era')){selected=+key.slice(3);loom()}
   if(key==='throw'||key==='enter')void jump()
   if(key==='play'||key==='escape')show('play')
 }else if(mode==='play'&&key==='e'&&atLoom(p)){selected=run.era===2?HOME:2;loom()}
}
const time=(s:number)=>Math.floor(Math.max(0,s)/60)+':'+String(Math.floor(Math.max(0,s)%60)).padStart(2,'0')
function update(){
 const e=ERAS[run.era],here=atLoom(p)
 hud.innerHTML=place(e.year,'Panam Lane',time(DAY.seconds-run.dayS)+' daylight')+score(run.score,run.streak.toFixed(1),[run.purse[run.era],e.coin])+helm({meters:[1-p.length/run.spoolM,1-run.dayS/DAY.seconds,run.food],v:Math.floor(run.spoolM-p.length),stir:Math.floor(run.stir),note:here?'At the loom':'Loom '+Math.round(p.length)+' m back'})+
 `<canvas id="map" class="px p-ink" width="96" height="96"></canvas><div class="row g8 p-ink" id="prompt">${here?button('e','E  ·  Loom','mustard'):''}<span>Space · ${p.cart?"Park":"Cart"} &nbsp; Q · Wind in</span></div>`
 hud.querySelector<HTMLElement>('[data-name="Place sign"]')!.dataset.act='escape'
 document.querySelector<HTMLElement>('[data-hold="do"]')!.textContent=readyToKnot(p)?'Knot':here?'Loom':'Use'
 const m=life.menders.find(m=>m.state==='cut'||m.state==='warn')
 const danger=p.cut>=0?(readyToKnot(p)?'Hold E to knot · '+time(THREAD.knotS-p.knot):'Cut thread · '+Math.ceil(dist(p,p.pins[p.cut]))+' m to gap'):m?'Mender · '+m.state+' · '+Math.ceil(m.time)+' s':run.dayS>DAY.seconds?'Dark · '+time(DAY.seconds+THREAD.graceS-run.dayS)+' to get home':''
 if(danger)hud.insertAdjacentHTML('beforeend',`<div id="warning" class="p-red">${danger}</div>`)
 chart(el('map') as HTMLCanvasElement,p)
}
function tick(dt:number){
 if(mode!=='play')return
 life.update(direction(),dt)
 if(run.dayS>=DAY.seconds+THREAD.graceS){
   if(atLoom(p)&&p.cut<0){loom();return}
   run.streak=1;run.stats.stranded++;run.cart=[]
   selected=run.era;void jump().then(()=>tell('Stranded · You wake at the loom without your load'))
 }

}
async function boot(){
 const css=document.createElement('style');css.textContent=panelCss();document.head.append(css)
 await Promise.all([loadTown('./world/'),catalog(),document.fonts.load('700 20px "Anek Bangla"')])
 view=new View()
 title();listen(action)
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')pause()})
 const clock=new T.Timer();clock.connect(document);let lag=0,next=0
 function frame(t:number){
  clock.update(t);const dt=Math.min(.15,clock.getDelta())
  if(mode==='play'){
   lag+=dt
   while(lag>=1/60){tick(1/60);lag-=1/60}
   if(mode!=='play'){requestAnimationFrame(frame);return}
   view.street.draw(life)
   view.mood(run.dayS>DAY.seconds?'night':run.dayS>300?'dawn':'day')
   view.draw(p,lag*60,dt)
   if(t>next){update();next=t+200}
  }
  requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
}
boot().catch(error=>{console.error(error);menu.textContent='The town could not load. Check WebGL 2 and reload the page.'})

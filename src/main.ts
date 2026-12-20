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
let run={era:HOME,seed:'maku-1412',clocks:ERAS.map(()=>0),deeds:[],causes:[],purse:START.purse,open:[2,4],spoolM:1100}
let p=start()
const button=(a:string,label:string,k='ink')=>`<button class="btn p-${k}" data-act="${a}">${label}</button>`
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
 await view.enter(run,p)
 view.draw(p,1,0)
}
async function jump(){
 run.era=selected;p=start()
 await enter();show('play')
}
function action(key:string){
 if(mode==='loom'){
   if(key.startsWith('era')){selected=+key.slice(3);loom()}
   if(key==='throw'||key==='enter')void jump()
   if(key==='play'||key==='escape')show('play')
 }else if(mode==='play'&&key==='e'&&atLoom(p)){selected=run.era===2?HOME:2;loom()}
}
function update(){
 const e=ERAS[run.era],here=atLoom(p)
 hud.innerHTML=place(e.year,'Panam Lane','Sonargaon')+score(0,'1.0',[run.purse[run.era],e.coin])+helm({meters:[1-p.length/run.spoolM,1,1],v:Math.floor(run.spoolM-p.length),stir:0,note:here?'At the loom':'Loom '+Math.round(p.length)+' m back'})+
 `<canvas id="map" class="px p-ink" width="96" height="96"></canvas><div class="row g8 p-ink" id="prompt">${here?button('e','E  ·  Loom','mustard'):''}<span>WASD to walk · Shift to run</span></div>`
 chart(el('map') as HTMLCanvasElement,p)
}
function tick(dt:number){
 walk(p,direction(),world,run.spoolM,dt)
}
async function boot(){
 const css=document.createElement('style');css.textContent=panelCss();document.head.append(css)
 await Promise.all([loadTown('./world/'),catalog(),document.fonts.load('700 20px "Anek Bangla"')])
 view=new View()
 await enter();loom();listen(action)
 const clock=new T.Timer();clock.connect(document);let lag=0,next=0
 function frame(t:number){
  clock.update(t);const dt=Math.min(.15,clock.getDelta())
  if(mode==='play'){
   lag+=dt
   while(lag>=1/60){tick(1/60);lag-=1/60}
   view.draw(p,lag*60,dt)
   if(t>next){update();next=t+200}
  }
  requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
}
boot().catch(error=>{console.error(error);menu.textContent='The town could not load. Check WebGL 2 and reload the page.'})

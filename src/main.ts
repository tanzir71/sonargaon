import './ui/menu.css'
import {titleScreen,newScreen,button,card} from './ui/screens'
import {board,strip,account,past,share,result,download} from './ui/board'
import {jobText,stageText} from './jobs/text.en'
import {short} from './jobs/money'
import {work} from './sim/work'
import {summary,offersFor,act,newRun,type Job,type News} from './jobs/run'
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
let offers:Job[]=[],row:ReturnType<typeof summary>
function nearby(){
 let best=13,id=-1
 for(const s of places())if(s.kind!=='mosque'&&dist(s,p)<best){best=dist(s,p);id=s.id}
 return atLoom(p)?run.loom:id
}
function jobs(){
 if(run.job)return details()
 const id=nearby()
 if(id<0)return tell('Find work at the loom or a marked place')
 run.siteId=id
 offers=offersFor(places(),run).filter(j=>['carry','rounds','guide','paper'].includes(j.type))
 for(let i=1;offers.length<3&&i<8;i++)offers.push(offersFor(places(),{...run,reroll:run.reroll+i})[0])
 show('board',board(offers,run))
}
function details(){
 const j=run.job;if(!j)return
 show('job',card(jobText(j).title,`<p>${stageText(j,run.stage)} · Step ${run.stage+1} of ${j.stages.length}</p><p>Take the cart with Space. Stop at each marked place. Hold E to board passengers.</p>${button('play','Back','mustard')}${button('quit','Leave job','red')}`))
}
function finish(){
 row=summary(run,Date.now());saves.addRun(row);saves.clearRun();playing=false;show('over',result(row))
}
function importFile(){
 const f=document.createElement('input');f.type='file';f.accept='.txt'
 f.onchange=async()=>{
  const file=f.files?.[0];if(!file||file.size>2e6)return tell('Choose a Tana Poren save file')
  try{
   const s=await file.text()
   const res=saves.importAll(s,!saves.loadRun())
   if(!res.ok)throw Error()
   title();tell('Added '+res.added+' past runs. Existing runs kept.')
  }catch{tell('Could not read this save')}
 }
 f.click()
}
function openChart(){
 const target=run.job?.stages[run.stage]
 show('chart',card('Sonargaon · North up',`<canvas class="px" id="bigmap" width="608" height="476"></canvas>
 <p>White · You &nbsp; Gold · Loom, thread and destination &nbsp; Indigo · Stops</p>${button('play','Back')}`))
 chart(el('bigmap') as HTMLCanvasElement,p,target,true)
}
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
 run.open=run.open.filter(i=>i===2||i===4)
 p=run.thread||start()
 if(resume&&run.safePose&&'street' in run&&(run.street as Life).menders.some(m=>m.state==='cut')){
  p=run.safePose;(run.street as Life).menders=[]
 }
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
 show('loom',place(ERAS[run.era].year,'At the loom','House dues in '+run.dues.inThrows+' throws')+`<footer>${band(innerWidth,{open:run.open,at:run.era,to:selected})}
 <div class="years">${ERAS.map((e,i)=>{
 const lock=!run.open.includes(i)
 return `<button data-act="era${i}" class="col p-${lock?'slot':selected===i?'pick':'ink'}" ${lock?'disabled':''}>
 <img src="./img/e${i}.jpg" alt=""><span class="row sp t-head">${e.year}${lock?icon('lock'):run.era===i?' •':''}</span>
 <span class="t-body">${e.title}</span><span class="t-body">${lock?'Locked':short(run.purse[i])+' '+e.coin}</span></button>`
 }).join('')}</div>
 <div class="row actions g16">${button('throw',icon('loom')+' '+(selected===run.era?'Stay the night':'Throw to '+ERAS[selected].year),'mustard')}${button('play','Step outside')}${button('j','Work')}${button('account','Account')}${button('tea','Tea')}</div></footer>`)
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
async function jump(stranded=false){
 if(run.job&&!stranded)return tell('Finish the job or leave it before a throw')
 const news=(stranded?act.strand(places(),run):act.jump(places(),run,selected))!
 run.open=run.open.filter(i=>i===2||i===4)
 if(run.over)return finish()
 p=start();p.park={...p}
 await enter();save()
 if(news.dues||news.rent)show('account',account(run,news));else show('play')
 if(stranded)tell('Stranded · You wake at the loom without your load')
}
function action(key:string){
 if(mode==='loading')return
 if(key==='title')return title()
 if(key==='past')return show('past',past(saves.runs()))
 if(key==='export')return download(new Blob([saves.exportAll()],{type:'text/plain'}),'tana-poren.txt')
 if(key==='import')return importFile()
 if(key.startsWith('row')){row=saves.runs()[+key.slice(3)];return show('over',result(row))}
 if(key==='share')return share(row)
 if(key==='again'){seed=row.seed;return show('new',newScreen(seed,who))}
 if(key==='account')return show('account',account(run))
 if(key==='job')return details()
 if(key==='quit'){act.fail(run);life.cargo=0;save();return show('play')}
 if(key==='j'&&(mode==='play'||mode==='loom'))return jobs()
 if(key==='m'&&(mode==='play'||mode==='chart'))return mode==='play'?openChart():show('play')
 if(key==='tea'){
  const price=Math.round(ERAS[run.era].day*.1)
  if(run.food>=.99||run.purse[run.era]<price)return tell('Tea costs '+price+' · '+(run.food>=.99?'Already full':'Not enough coins'))
  run.food=1;run.purse[run.era]-=price;save();show('play');return tell('Tea and rice · '+price+' '+ERAS[run.era].coin)
 }
 if(mode==='board'){
  if(key==='reroll'){act.reroll(run);return jobs()}
  const i=key.startsWith('take')?+key.slice(4):+key-1
  if(offers[i]){
   act.accept(run,offers[i]);if(dist(p,p.park)<STREET.cartReach)p.cart=true
   save();return show('play')
  }
 }
 if(key==='escape'&&!['play','loom','title'].includes(mode))return ['past','new','over'].includes(mode)?title():show('play')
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
     tell('Hand cart · J for work')
    }else tell('Cart · '+Math.round(dist(p,p.park))+' m away')
    return
   }
   if(key==='e'&&(readyToKnot(p)||life.pickup()))return
   if(key==='e'&&run.job)return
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
 hud.innerHTML=place(e.year,'Panam Lane',time(DAY.seconds-run.dayS)+' daylight')+score(run.score,run.streak.toFixed(1),[short(run.purse[run.era]),e.coin])+helm({meters:[1-p.length/run.spoolM,1-run.dayS/DAY.seconds,run.food],v:Math.floor(run.spoolM-p.length),stir:Math.floor(run.stir),note:here?'At the loom':'Loom '+Math.round(p.length)+' m back'})+
 `${strip(life)}<canvas data-act="m" id="map" class="px p-ink" width="96" height="96"></canvas><div class="row g8 p-ink" id="prompt">${here?button('e','E  ·  Loom','mustard'):''}${nearby()>=0?button("j","J · Work"):""}<span>Space · ${p.cart?"Park":"Cart"} &nbsp; Q · Wind in</span></div>`
 hud.querySelector<HTMLElement>('[data-name="Place sign"]')!.dataset.act='escape'
 document.querySelector<HTMLElement>('[data-hold="do"]')!.textContent=readyToKnot(p)?'Knot':here?'Loom':'Use'
 const m=life.menders.find(m=>m.state==='cut'||m.state==='warn')
 const danger=p.cut>=0?(readyToKnot(p)?'Hold E to knot · '+time(THREAD.knotS-p.knot):'Cut thread · '+Math.ceil(dist(p,p.pins[p.cut]))+' m to gap'):m?'Mender · '+m.state+' · '+Math.ceil(m.time)+' s':run.dayS>DAY.seconds?'Dark · '+time(DAY.seconds+THREAD.graceS-run.dayS)+' to get home':''
 if(danger)hud.insertAdjacentHTML('beforeend',`<div id="warning" class="p-red">${danger}</div>`)
 hud.querySelector<HTMLElement>('[data-name="Purse"]')!.dataset.act='account'
 chart(el('map') as HTMLCanvasElement,p,run.job?.stages[run.stage])
}
function tick(dt:number){
 if(mode!=='play')return
 const input=direction();life.update(input,dt)
 work(life,dt,input.do,save)
 if(run.dayS>=DAY.seconds+THREAD.graceS){
   if(atLoom(p)&&p.cut<0){loom();return}
   selected=run.era;void jump(true)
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

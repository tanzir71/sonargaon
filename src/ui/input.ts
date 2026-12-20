const held=new Set<string>()
let ax=0,az=0,drag=-1
const step=(a:string,b:string)=>Number(held.has(a)||held.has(b))
export function direction(){
 const x=ax+step('d','arrowright')-step('a','arrowleft'),z=az+step('s','arrowdown')-step('w','arrowup')
 return {x:(z+x)*.707,z:(z-x)*.707,do:held.has('e'),run:held.has('shift'),wind:held.has('q')}
}
export function listen(action:(key:string)=>void){
 const clear=()=>{held.clear();ax=az=0;drag=-1}
 addEventListener('keydown',e=>{
 if(e.target instanceof HTMLInputElement)return
 if(e.ctrlKey||e.metaKey||e.altKey)return
 const key=e.key.toLowerCase()
 if([' ','arrowdown','arrowup','arrowleft','arrowright','enter'].includes(key))e.preventDefault()
 if(key==='tab'&&document.body.matches('.play,.compare'))e.preventDefault()
 held.add(key);if(!e.repeat||key==='a'||key==='d')action(key)
 })
 addEventListener('keyup',e=>{held.delete(e.key.toLowerCase());if(e.key==='Tab')action('release')})
 addEventListener('blur',clear)
 document.addEventListener('click',e=>{const a=(e.target as Element).closest<HTMLElement>('[data-act]');if(a?.dataset.act)action(a.dataset.act)})
 document.addEventListener('pointerdown',e=>{
  const el=(e.target as Element).closest<HTMLElement>('[data-hold]')
  if(!el)return
  const key=({run:'shift',do:'e',wind:'q'} as Record<string,string>)[el.dataset.hold!]||el.dataset.hold!
  el.setPointerCapture(e.pointerId)
  held.add(key);action(key);el.onlostpointercapture=()=>held.delete(key)
 })
 const stick=document.querySelector<HTMLElement>('#stick')!,knob=stick.firstElementChild as HTMLElement
 const move=(e:PointerEvent)=>{
  if(e.pointerId!==drag)return
  const r=stick.getBoundingClientRect()
  ax=(e.clientX-r.left-r.width/2)/32;az=(e.clientY-r.top-r.height/2)/32
  const l=Math.max(1,Math.hypot(ax,az));ax/=l;az/=l
  knob.style.translate=`${ax*26}px ${az*26}px`
 }
 stick.onpointerdown=e=>{drag=e.pointerId;stick.setPointerCapture(drag);move(e)}
 stick.onpointermove=move;stick.onlostpointercapture=()=>{ax=az=0;knob.style.translate='';drag=-1}
}

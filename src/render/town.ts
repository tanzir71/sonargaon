import * as T from 'three'
import {ground,waterKind,wet} from '../world/world.js'
import {standing} from '../world/town.js'
import {bitesAt,type State} from '../world/map'
import {MOOD,U,C,propMat,grade,waterMaterial} from './look.js'
import {props} from './props.js'
import {put,shape} from './models'
const painter=new Worker(new URL('./paint.worker.js',import.meta.url),{type:'module'})
const callbacks=new Map<number,(v:ImageBitmap)=>void>()
let serial=0
painter.onmessage=({data:{id,bitmap}})=>{callbacks.get(id)?.(bitmap);callbacks.delete(id)}
const url=new URL('./world/',location.href).href
function paint(data:object){
 return new Promise<ImageBitmap>(resolve=>{const id=++serial;callbacks.set(id,resolve);painter.postMessage({...data,url,id})})
}
const waterC=['#6a8d84','#6f8f78','#6a8d84','#5f8a8c'].map(C)
const size=128
type Batch={near:T.InstancedMesh,far?:T.InstancedMesh,items:number[][]}
const simplified=new Map<string,T.BufferGeometry>()
function distant(name:string,source:T.BufferGeometry){
 if(!simplified.has(name)){
  source.computeBoundingBox()
  const box=source.boundingBox!,dim=box.getSize(new T.Vector3()),mid=box.getCenter(new T.Vector3())
  const shape=new T.BoxGeometry(dim.x,dim.y,dim.z).translate(mid.x,mid.y,mid.z)
  const rgb=source.getAttribute('color'),mean=new T.Color(0,0,0)
  if(rgb)for(let i=0;i<rgb.count;i++){mean.r+=rgb.getX(i);mean.g+=rgb.getY(i);mean.b+=rgb.getZ(i)}
  mean.multiplyScalar(1/(rgb?.count||1))
  const colors=new Float32Array(72)
  for(let i=0;i<24;i++)mean.toArray(colors,i*3)
  shape.setAttribute('color',new T.BufferAttribute(colors,3))
  simplified.set(name,shape)
 }
 return simplified.get(name)!
}
type Tile={batches:Batch[],root:T.Group,ready:Promise<void>,free:()=>void,x:number,z:number}
export class Town extends T.Group{
 cache=new Map<string,Tile>()
 focus=''
 hide?:{x:number,z:number}
 cull(x:number,z:number,view:number,k:number){
   const radius=innerWidth<=900?36:64
   for(const tile of this.cache.values())if(tile.root.visible){
    for(const {near,far,items} of tile.batches){
     near.count=0
     if(far)far.count=0
     for(let i=0;i<items.length;i++){
      const it=items[i],dx=it[0]-x,dz=it[2]-z
      if(Math.abs(dx-dz)*.707>view*k*.5+9||(dx+dz)*.408>view*.5+18||(dx+dz)*.408<-view*.5-8)continue
      if(this.hide&&(it[0]-this.hide.x)**2+(it[2]-this.hide.z)**2<49)continue
      const m=far&&dx*dx+dz*dz>radius*radius?far:near
      put(m,m.count++,it[0],it[1],it[2],it[3],it[4])
     }
     near.visible=near.count>0;near.instanceMatrix.needsUpdate=true
     if(far){far.visible=far.count>0;far.instanceMatrix.needsUpdate=true}
    }
   }
 }
 constructor(public run:State,public season='cool',public sale:number[]=[]){super()}
 async stream(x:number,z:number,view:number,ratio:number){
  const cx=Math.round(x/size),cz=Math.round(z/size)
  const radius=Math.min(190,Math.ceil(view/10)*10*(ratio+1.74)*.354+4)
  const key=[Math.round(x/6),Math.round(z/6),radius].join(',')
  if(key===this.focus)return
  this.focus=key
  const visible:Promise<void>[]=[]
  const near=(i:number,j:number,extra=0)=>Math.max(Math.abs(x-i),Math.abs(z-j))<=64+radius+extra
  for(const tile of this.cache.values())tile.root.visible=near(tile.x,tile.z)
  for(const extra of [0,26]){
    for(let i=cx-2;i<=cx+2;i++)for(let j=cz-2;j<=cz+2;j++){
      const X=i*size,Z=j*size,k=i+','+j
      if(!near(X,Z,extra))continue
      let tile=this.cache.get(k)
      if(tile)this.cache.delete(k)
      else tile=this.tile(X,Z)
      this.cache.set(k,tile)
      tile.root.visible=near(X,Z)
      if(!extra)visible.push(tile.ready)
    }
  }
  while(this.cache.size>24){const [k,t]=this.cache.entries().next().value!;this.cache.delete(k);t.free()}
  await Promise.all(visible)
 }
 clearTiles(){for(const tile of this.cache.values())tile.free();this.cache.clear();this.focus=''}
 tile(x:number,z:number):Tile{
  const root=new T.Group(),ox=x-64,oz=z-64,era=this.run.era
  const st=standing(this.run,era,x,z,64)
  st.things=st.things.filter(o=>wet(o.x,o.z)<-2||o.name==='ghat_steps')
  const list=props(st,ox,oz,era,{sale:this.sale}) as Record<string,number[][]>
  let live=true
  const batches:Batch[]=[]
  const resources:{dispose():void}[]=[]
  const assets=Object.entries(list).map(async ([name,items])=>{
   const geometry=await shape(name)
   if(!live)return
   const batch=new T.InstancedMesh(geometry,propMat,items.length)
   batch.receiveShadow=batch.castShadow=true;batch.frustumCulled=false
   const far=/house|panam|flats|block|tower|shed|market|school/.test(name)?new T.InstancedMesh(distant(name,geometry),propMat,items.length):undefined
   if(far){far.frustumCulled=false;root.add(far);resources.push(far)}
   batches.push({near:batch,far,items})
   root.add(batch);resources.push(batch)
  })
  const surface=paint({ox,oz,era,season:this.season,bites:bitesAt(this.run),sale:this.sale,things:st.things.filter(t=>t.plot)}).then(bitmap=>{
    if(!live){bitmap.close();return}
    const map=new T.CanvasTexture(bitmap);map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    const g=new T.PlaneGeometry(size,size,64,64).rotateX(-Math.PI/2).translate(x,0,z)
    const p=g.attributes.position,uv=g.attributes.uv
    const n=65,sd=new Float32Array(n*n),tint=new Float32Array(n*n*4)
    let river=false
    for(let i=0;i<p.count;i++){
     const X=p.getX(i),Z=p.getZ(i)
     p.setY(i,ground(X,Z));uv.setY(i,1-uv.getY(i))
     sd[i]=wet(X,Z);if(sd[i]>=0)river=true
     waterC[waterKind(X,Z)].toArray(tint,i*4)
    }
    g.computeVertexNormals()
    const mat=grade(new T.MeshLambertMaterial({map})),land=new T.Mesh(g,mat)
    land.receiveShadow=true;root.add(land);resources.push(g,mat,map,{dispose:()=>bitmap.close()})
    if(river){
     const tex=(d:Float32Array,f:T.PixelFormat)=>{const a=new T.DataTexture(d,n,n,f,T.FloatType);a.needsUpdate=true;resources.push(a);return a}
     const M=MOOD.day,water=waterMaterial({sdf:tex(sd,T.RedFormat),tint:tex(tint,T.RGBAFormat),origin:new T.Vector2(ox,oz),size,amp:.05,sun:new T.Vector3(...M.dir).normalize(),sunC:C(M.sun).multiplyScalar(M.sunI/2.7),hemi:C(M.sky).multiplyScalar(M.hemiI/1.75)})
     const plane=new T.PlaneGeometry(size,size,32,32).rotateX(-Math.PI/2).translate(x,0,z)
     root.add(new T.Mesh(plane,water));resources.push(plane,water)
    }
  })
  const ready=Promise.all([...assets,surface]).then(()=>{if(live)this.add(root)})
  return {x,z,root,batches,ready,free:()=>{live=false;root.removeFromParent();for(const r of resources)r.dispose()}}
 }
}

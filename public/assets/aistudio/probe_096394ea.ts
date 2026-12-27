import * as T from 'three';
import {buildV22MechanicalRobot} from './src/scene/buildV22Mechanical'
import {PhysicalBallSystem,evaluateSerpentineBallPath as path,PURE_U_LENGTH_MM,PURE_U_8_SLOTS} from './src/domain/ballSystemR2'
import fs from 'node:fs'
;(globalThis as any).document={createElement:()=>({getContext:()=>null})}
const view=buildV22MechanicalRobot(), bot=view.root.children[0]
function pose(angle=82,beltS=0,rear=true,front=true){
view.applyKinematics({playing:true,beltS,driveSpeed:0,turnRate:0,casterYawRad:0,chuteAngleDeg:angle,flagArmDeg:0,mastExtMm:0,dischargePhase:0,explode:0,wheelAngleL:0,wheelAngleR:0,s3RearClosed:rear,s3FrontClosed:front})
view.root.updateMatrixWorld(true)}
pose()
console.log('length',PURE_U_LENGTH_MM,PURE_U_8_SLOTS.map(p=>[p.x,p.y,p.z]))
const groups=['khung','bánh','điện','thu','kho','xả','cờ','leo','vỏ']
const q=new T.Vector3(),z=new T.Vector3(),tri=new T.Triangle()
const meshes:any[]=[]
function get(o:any,key:string){
 if(o.isMesh){
  if(o.geometry.type==='TorusGeometry'||o.geometry.type==='ConeGeometry'||o.geometry.type==='SphereGeometry') return
  if(/^thu\.(1[3-9]|20)\./.test(key))return
  meshes.push({o,key})
 }
 o.children.forEach((ch:any,i:number)=>get(ch,key+'.'+i))
}
groups.forEach((name,i)=>get(bot.children[i],name))
function calc(angle:number){
 pose(angle)
 for(const m of meshes){
  const {o}=m,g=o.geometry
  m.box=new T.Box3().setFromObject(o,true)
  m.pos=g.attributes.position.clone().applyMatrix4(o.matrixWorld);m.idx=g.index
 }
}
function distance(m:any,p:T.Vector3){
 if(m.box.distanceToPoint(p)>21)return Infinity
 const {pos,idx}=m;let d=Infinity
 for(let j=0;j<(idx?.count??pos.count);j+=3){
  tri.a.fromBufferAttribute(pos,idx?idx.getX(j):j)
  tri.b.fromBufferAttribute(pos,idx?idx.getX(j+1):j+1)
  tri.c.fromBufferAttribute(pos,idx?idx.getX(j+2):j+2)
  tri.closestPointToPoint(p,z);d=Math.min(d,z.distanceToSquared(p))
 }
 return Math.sqrt(d)
}
function sweep(angle:number){
 calc(angle);let hits:any={}
 for(let n=0;n<=2000;n++){
 const u=n/2000,p=path(u)
 q.set(p.x,p.y,p.z)
 for(const m of meshes){
  const d=distance(m,q)
  if(d>=19.8)continue
  const k=m.key
  const t=hits[k]??={u0:u,d:30}
  t.u1=u
  if(d<t.d)Object.assign(t,{d:+d.toFixed(4),u,xyz:q.toArray().map(e=>+e.toFixed(2))})
 }
 }
 console.log(angle,hits);return hits
}
let hits=sweep(82),open=sweep(-19)
const d=(a:any,b:any)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
function run(n:number,angle:number,hz:number,early=false){
 const sys=new PhysicalBallSystem()
 sys.requireChuteSettled=true;sys.chuteAngleDeg=angle
 let next=0,added=0,shots=0,first=-1,full=-1,jump=0,when=0,min=Infinity,peak=null,prev:any={},changes=[],phase='',clip:any[]=[]
 for(let tick=0;tick<25*hz;tick++){
  let time=tick/hz
  if(added<n&&time+1e-7>=next){sys.spawnBall('orange');added++;next=time+.72}
  if((early||full>=0)&&shots<n&&sys.triggerDischargeOne())shots++
  sys.step(1/hz)
  const live=sys.balls.filter(b=>!b.countedExited)
  if(live.some(b=>b.state==='STORED')&&first<0)first=time
  if(live.filter(b=>b.state==='STORED').length===n&&full<0)full=time
  for(const [i,b] of live.entries()){
   if(prev[b.id]&&d(prev[b.id],b)>jump){jump=d(prev[b.id],b);when=time;peak=[prev[b.id],b].map(b=>[b.state,...[b.x,b.y,b.z].map(c=>+c.toFixed(1))])}
   for(let j=0;j<i;j++)min=Math.min(min,d(b,live[j]))
   prev[b.id]={...b}
  }
  if(sys.balls[0]?.state!==phase){phase=sys.balls[0]?.state;changes.push([time,phase])}
  if(sys.s3.dischargedTotal===n)return {n,hz,angle,early,first,full,time,jump,when,peak,min,shots,changes:changes.slice(0,5)}
 }
 return {n,hz,angle,early,first,full,jump,min,shots,count:sys.s3.dischargedTotal}
}
for(const args of [[1,-19,50],[1,-19,50,true],[8,-19,50],[8,-6,60],[8,-48,60],[8,-57.61,60]])console.log(JSON.stringify(run(...args as [number,number,number])))
fs.writeFileSync('hits.json',JSON.stringify({hits,open}))
// Record a second independent run; query triangle distances at the actual tick, including rotating paddles.
const SYS=new PhysicalBallSystem(); SYS.requireChuteSettled=true
const frames:any[]=[], samples:any[]=[]
for(let t=0;t<700;t++){
 if(t<288 && t%36===0)SYS.spawnBall('green')
 if(t>=355&&SYS.s3.step==='SAFE_IDLE')SYS.triggerDischargeOne()
 SYS.step(.02)
 const b=SYS.balls[0]
 frames.push({t:t*.02,balls:SYS.balls.map(b=>[b.id,b.x,b.y,b.z,b.pathU,b.state,b.countedExited]),s:SYS.internalBeltS,count:SYS.s3.dischargedTotal,gate:[SYS.s3.rearClosed,SYS.s3.frontClosed]})
 if(!b||t>130)continue
 pose(-19,SYS.internalBeltS)
 q.set(b.x,b.y,b.z)
 const cl=meshes.filter(m=>!m.key.startsWith('thu.28.')).map(m=>[m.key,distance(m,q)]).filter(([k,d])=>d<19.9)
 let blades=Infinity
 for(const ch of bot.children[3].children.slice(13,21)){
  for(const o of ch.children as T.Mesh[]){
   const g=o.geometry
   blades=Math.min(blades,distance({box:new T.Box3().setFromObject(o,true),pos:g.attributes.position.clone().applyMatrix4(o.matrixWorld),idx:g.index},q))
  }
 }
 samples.push({t:t*.02,u:b.pathU,x:b.x,y:b.y,z:b.z,blades,cl,index:b.carriedPaddleIndex})
}
console.log('minBlade',samples.filter(s=>s.blades<19.9).sort((a,b)=>a.blades-b.blades)[0])
for(const k of ['khung.2','kho.0','thu.2','thu.4','leo.21','kho.22','xả.0.1']){
const arr=samples.map(p=>[p.t,p.cl.find(([key])=>key===k)?.[1]??100,p.index,p.blades]).sort((a,b)=>a[1]-b[1]);console.log(k,arr[0])
}
console.log('crest',samples.filter(s=>s.u>=.51&&s.u<.59).map(s=>[s.t,s.u.toFixed(3),s.index,s.blades.toFixed(2)]))
calc(-19)
const geo:any={}
for(const m of meshes){
 if(m.key.match(/^(thu\.[1234]$|thu\.0\.[246]$|khung\.2$|thu\.3[4568]$|kho\.(0|22)$|xả\.0\.[012]$|leo\.21$)/)){
 const pos=m.pos,idx=m.idx;let a=[]
 for(let i=0;i<(idx?.count??pos.count);i++)a.push(q.fromBufferAttribute(pos,idx?idx.getX(i):i).toArray().map(e=>+e.toFixed(3)))
 geo[m.key]=a
 }
}
fs.writeFileSync('replay.json',JSON.stringify({frames,samples,geo,path:Array.from({length:1001},(_,i)=>Object.values(path(i/1000)).slice(0,3))}))

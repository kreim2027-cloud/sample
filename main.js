import * as THREE from 'three';
import {buildStreet} from './street.js';
import {buildDrone} from './drone.js';
import {cvs,texFrom,rng} from './tex.js';
import {worldUV} from './photo.js';
import {loadProps} from './models.js';
import {createPost} from './post.js';

const params=new URLSearchParams(location.search);
const shotName=params.get('shot')||'wide';

const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
renderer.setSize(window.innerWidth,window.innerHeight);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.NoToneMapping;
document.getElementById('app').appendChild(renderer.domElement);
const post=createPost(renderer);
post.setSize(window.innerWidth,window.innerHeight,Math.min(window.devicePixelRatio||1,2));

const scene=new THREE.Scene();
scene.fog=new THREE.Fog(new THREE.Color(0xcdb394),35,260);

// sun position matched to the real HDRI (freight_station, peak at azimuth +0.627 rad, elevation 9.4 deg)
const SUN_A=-2.1665, SUN_E=0.1641;
const sunDir=new THREE.Vector3(Math.cos(SUN_E)*Math.cos(SUN_A),Math.sin(SUN_E),Math.cos(SUN_E)*Math.sin(SUN_A)).normalize();
const SKY_YAW=SUN_A-0.6274;

const skyTex=new THREE.TextureLoader().load('./assets/sky/sky.jpg',()=>{ genEnv(); dirty=true; });
skyTex.colorSpace=THREE.SRGBColorSpace; skyTex.wrapS=THREE.RepeatWrapping; skyTex.anisotropy=4;
const skyMat=new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{tSky:{value:skyTex},yaw:{value:SKY_YAW},gain:{value:0.62}},
  vertexShader:`
    varying vec3 vDir;
    void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader:`
    varying vec3 vDir;
    uniform sampler2D tSky; uniform float yaw; uniform float gain;
    void main(){
      vec3 d=normalize(vDir);
      float az=atan(d.z,d.x)-yaw;
      vec2 uv=vec2(az/6.2831853+0.5, asin(clamp(d.y,-1.0,1.0))/3.1415927+0.5);
      vec3 c=texture2D(tSky,uv).rgb*gain;
      gl_FragColor=vec4(c,1.0);
    }`
});
const skyMesh=new THREE.Mesh(new THREE.SphereGeometry(420,48,32),skyMat);
scene.add(skyMesh);

let envRT=null;
function genEnv(){
  const pmrem=new THREE.PMREMGenerator(renderer);
  const envScene=new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100,32,20),skyMat.clone()));
  if(envRT) envRT.dispose();
  envRT=pmrem.fromScene(envScene,0.02);
  scene.environment=envRT.texture;
  pmrem.dispose();
}
genEnv();

const sun=new THREE.DirectionalLight(0xffcf9a,4.0);
sun.position.copy(sunDir).multiplyScalar(90);
sun.target.position.set(2,0,5);
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
const SD=24;
sun.shadow.camera.left=-SD;sun.shadow.camera.right=SD;
sun.shadow.camera.top=SD;sun.shadow.camera.bottom=-SD;
sun.shadow.camera.near=20;sun.shadow.camera.far=200;
sun.shadow.bias=-0.00035;
sun.shadow.normalBias=0.03;
scene.add(sun);scene.add(sun.target);

scene.add(new THREE.HemisphereLight(0x9dbde0,0x6b5138,0.40));
const fill=new THREE.DirectionalLight(0xa8c4e0,0.12);
fill.position.set(16,8,14);
scene.add(fill);

// clouds
{
  const s=512,c=cvs(s,s/2),x=c.getContext('2d');
  x.filter='blur(14px)';
  const R=rng(5);
  for(let i=0;i<26;i++){
    const cx=s*0.15+R()*s*0.7, cy=s*0.25+R()*s*0.35, rad=20+R()*70;
    const g=x.createRadialGradient(cx,cy,0,cx,cy,rad);
    g.addColorStop(0,'rgba(255,246,232,0.55)');
    g.addColorStop(1,'rgba(255,246,232,0)');
    x.fillStyle=g;x.beginPath();x.arc(cx,cy,rad,0,7);x.fill();
  }
  const t=texFrom(c,{repeat:[1,1]});
  const m=new THREE.SpriteMaterial({map:t,transparent:true,opacity:0.55,depthWrite:false,fog:false});
  const spots=[[-120,70,240,150],[60,95,260,190],[150,60,210,120],[-40,120,300,220]];
  for(const [px,py,pz,sc] of spots){
    const sp=new THREE.Sprite(m.clone());
    sp.position.set(px,py,pz); sp.scale.set(sc,sc*0.5,1); scene.add(sp);
  }
}

const street=buildStreet(scene);
worldUV(scene);
loadProps(scene,()=>{dirty=true;});

const drone=buildDrone();
const D=new THREE.Vector3(-1.40,4.20,3.00);
drone.position.copy(D);
drone.rotation.set(0.07,0.62,0.04);
scene.add(drone);

// dust
{
  const N=160,R=rng(9);
  const pos=new Float32Array(N*3);
  for(let i=0;i<N;i++){
    pos[i*3]=-7+R()*16;
    pos[i*3+1]=0.3+R()*4.2;
    pos[i*3+2]=-6+R()*12;
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const s=64,c=cvs(s,s),x=c.getContext('2d');
  const rg=x.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);
  rg.addColorStop(0,'rgba(255,240,215,0.9)');
  rg.addColorStop(0.45,'rgba(255,232,196,0.25)');
  rg.addColorStop(1,'rgba(255,220,180,0)');
  x.fillStyle=rg;x.fillRect(0,0,s,s);
  const mat=new THREE.PointsMaterial({map:texFrom(c,{repeat:[1,1]}),size:0.035,transparent:true,opacity:0.28,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true});
  scene.add(new THREE.Points(g,mat));
}

const shots={
  wide:{p:[-3.2,1.95,-2.2],t:[1.2,3.20,7.3],fov:60},
  close:{p:[D.x-0.86,D.y-0.44,D.z-0.80],t:[D.x,D.y+0.02,D.z],fov:44},
  low:{p:[D.x+0.55,0.34,D.z-2.30],t:[D.x,D.y-0.05,D.z],fov:74},
  chase:{p:[-1.89,2.00,0.55],t:[9.00,1.05,2.90],fov:58},
  rear:{p:[-1.40,1.95,2.15],t:[9.00,1.05,2.15],fov:58},
  car3q:{p:[6.55,1.80,5.75],t:[2.70,0.72,2.05],fov:36},
  carrear:{p:[-1.60,1.35,4.90],t:[2.70,0.70,2.05],fov:40},
  debug:{p:[1.2,3.2,-4.0],t:[1.2,3.2,7.4],fov:52}
};
const camera=new THREE.PerspectiveCamera(60,window.innerWidth/window.innerHeight,0.02,800);

// ---------------- interactive orbit camera ----------------
const orbit={az:0,el:0,dist:6,target:new THREE.Vector3()};
let dirty=true;
let assetsLoaded=false;
THREE.DefaultLoadingManager.onLoad=()=>{assetsLoaded=true;dirty=true;};

function setFromShot(name){
  const s=shots[name]||shots.wide;
  const p=new THREE.Vector3(s.p[0],s.p[1],s.p[2]);
  const t=new THREE.Vector3(s.t[0],s.t[1],s.t[2]);
  const d=p.clone().sub(t);
  orbit.dist=d.length();
  orbit.az=Math.atan2(d.x,d.z);
  orbit.el=Math.asin(Math.max(-1,Math.min(1,d.y/orbit.dist)));
  orbit.target.copy(t);
  camera.fov=s.fov;
  camera.aspect=window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
  dirty=true;
}
function applyOrbit(){
  const ce=Math.cos(orbit.el),se=Math.sin(orbit.el);
  camera.position.set(
    orbit.target.x+orbit.dist*ce*Math.sin(orbit.az),
    orbit.target.y+orbit.dist*se,
    orbit.target.z+orbit.dist*ce*Math.cos(orbit.az));
  camera.lookAt(orbit.target);
}

const el=renderer.domElement;
el.style.touchAction='none';
const pointers=new Map();
let pinchStart=0,pinchDist=0;
el.addEventListener('pointerdown',e=>{
  try{el.setPointerCapture(e.pointerId);}catch(_){}
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2){
    const v=[...pointers.values()];
    pinchStart=Math.hypot(v[0].x-v[1].x,v[0].y-v[1].y);
    pinchDist=orbit.dist;
  }
});
el.addEventListener('pointermove',e=>{
  const p=pointers.get(e.pointerId);
  if(!p) return;
  const dx=e.clientX-p.x, dy=e.clientY-p.y;
  p.x=e.clientX; p.y=e.clientY;
  if(pointers.size===1){
    orbit.az-=dx*0.006;
    orbit.el=Math.max(-1.35,Math.min(1.35,orbit.el+dy*0.005));
    dirty=true;
  }else if(pointers.size===2){
    const v=[...pointers.values()];
    const d=Math.hypot(v[0].x-v[1].x,v[0].y-v[1].y);
    if(d>1&&pinchStart>1){
      orbit.dist=Math.max(0.55,Math.min(40,pinchDist*pinchStart/d));
      dirty=true;
    }
  }
});
const drop=e=>{pointers.delete(e.pointerId); if(pointers.size<2) pinchStart=0;};
el.addEventListener('pointerup',drop);
el.addEventListener('pointercancel',drop);
el.addEventListener('pointerleave',drop);
el.addEventListener('wheel',e=>{
  e.preventDefault();
  orbit.dist=Math.max(0.55,Math.min(40,orbit.dist*Math.exp(e.deltaY*0.0015)));
  dirty=true;
},{passive:false});

function tick(){
  if(dirty){
    applyOrbit();
    post.render(scene,camera);
    dirty=false;
    if(assetsLoaded) window.__ready=true;
  }
  requestAnimationFrame(tick);
}

window.addEventListener('resize',()=>{
  renderer.setSize(window.innerWidth,window.innerHeight);
  post.setSize(window.innerWidth,window.innerHeight,Math.min(window.devicePixelRatio||1,2));
  camera.aspect=window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
  dirty=true;
});

window.setShot=(n)=>{setFromShot(n);document.querySelectorAll('[data-shot]').forEach(b=>b.classList.toggle('on',b.dataset.shot===n));};
document.querySelectorAll('[data-shot]').forEach(b=>b.addEventListener('click',()=>window.setShot(b.dataset.shot)));

try{
  setFromShot(shotName);
  document.querySelectorAll('[data-shot]').forEach(b=>b.classList.toggle('on',b.dataset.shot===shotName));
  tick();
}catch(e){ window.__err=String(e&&e.stack||e); console.error(e); }
window.__scene={scene,camera,renderer,orbit,setFromShot,shots};

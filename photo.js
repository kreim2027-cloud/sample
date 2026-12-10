// Photo-scanned PBR materials (Poly Haven, CC0) + world-space UV projection.
import * as THREE from 'three';

const DIR='./assets/tex/';
const loader=new THREE.TextureLoader();
const cache={};
function load(name,srgb){
  const k=name+srgb;
  if(cache[k]) return cache[k];
  const t=loader.load(DIR+name+'.jpg');
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.anisotropy=8;
  if(srgb) t.colorSpace=THREE.SRGBColorSpace;
  cache[k]=t; return t;
}
// name -> {tile metres, tint, normal strength, roughness scale}
export const PHOTO={
  asphalt:     {tile:3.2, tint:0xc9c3bb, ns:1.0, rough:1.0},
  paver:       {tile:1.6, tint:0xd8d2c8, ns:1.0, rough:1.0},
  sand:        {tile:3.0, tint:0xe0d2b4, ns:0.8, rough:1.0},
  plasterOchre:{tile:3.4, tint:0xf2d6a8, ns:1.0, rough:1.0},
  plasterWhite:{tile:3.4, tint:0xe8e2d4, ns:1.0, rough:1.0},
  plasterPale: {tile:3.4, tint:0xdcdcd2, ns:1.0, rough:1.0},
  awning:      {tile:0.42, tint:0xc9522f, ns:0.6, rough:1.0},
  brick:       {tile:1.8, tint:0xffffff, ns:1.0, rough:1.0},
  concrete:    {tile:2.4, tint:0xd9d4c6, ns:1.0, rough:1.0},
  teal:        {tile:2.4, tint:0xffffff, ns:0.8, rough:1.0}
};
const SRC={asphalt:'asphalt',paver:'paver',sand:'sand',plasterOchre:'plasterOchre',plasterWhite:'plasterWhite',
  plasterPale:'plasterPale',awning:'awning',brick:'brick',concrete:'concrete',teal:'teal'};

export function photoify(M){
  for(const key in PHOTO){
    const p=PHOTO[key], s=SRC[key];
    let m=M[key];
    if(!m){ m=M[key]=new THREE.MeshStandardMaterial(); }
    m.map=load(s+'_diff',true);
    m.normalMap=load(s+'_nor',false);
    m.normalScale=new THREE.Vector2(p.ns,p.ns);
    m.roughnessMap=load(s+'_arm',false);
    m.roughness=p.rough; m.metalness=0;
    m.color=new THREE.Color(p.tint);
    m.emissive=new THREE.Color(0x000000);
    m.userData.photo=key;
    if(key==='awning'){ m.envMapIntensity=0.85; m.side=THREE.DoubleSide; m.roughness=0.95; }
    m.needsUpdate=true;
  }
  return M;
}

// Rewrite UVs so one texture tile = PHOTO[key].tile metres in world space.
export function worldUV(root){
  root.updateMatrixWorld(true);
  const done=new Set();
  const v=new THREE.Vector3(), n=new THREE.Vector3(), nm=new THREE.Matrix3();
  root.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh) return;
    const mat=Array.isArray(o.material)?o.material[0]:o.material;
    const key=mat&&mat.userData&&mat.userData.photo; if(!key) return;
    for(const t of [mat.map,mat.normalMap,mat.roughnessMap]) if(t){t.repeat.set(1,1);t.offset.set(0,0);}
    const g=o.geometry; const pos=g.attributes.position, nor=g.attributes.normal; if(!pos||!nor) return;
    let geo=g;
    if(done.has(g)){ geo=g.clone(); o.geometry=geo; }
    done.add(geo);
    const tile=PHOTO[key].tile;
    const uv=new Float32Array(pos.count*2);
    nm.getNormalMatrix(o.matrixWorld);
    const P=geo.attributes.position,N=geo.attributes.normal;
    for(let i=0;i<P.count;i++){
      v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);
      n.fromBufferAttribute(N,i).applyMatrix3(nm).normalize();
      const ax=Math.abs(n.x),ay=Math.abs(n.y),az=Math.abs(n.z);
      let a,b;
      if(ay>=ax&&ay>=az){a=v.x;b=v.z;} else if(ax>=az){a=v.z;b=v.y;} else {a=v.x;b=v.y;}
      uv[i*2]=a/tile; uv[i*2+1]=b/tile;
    }
    geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  });
}

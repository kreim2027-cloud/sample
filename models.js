// Real CC0 photoscanned props (Poly Haven). Loaded at run time, placed in the street.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const DIR='./assets/models/';
// name, x, z, target height in metres (0 = keep original scale), rotY, sink
const PROPS=[
  ['street_lamp_01',      -5.20, 5.55, 0, 0, 0],
  ['barrel_03',           -3.55, 6.85, 0.90, 0.4, 0],
  ['old_tyre',            -4.35, 6.25, 0.62, 1.1, 0],
  ['old_tyre',            -4.60, 6.30, 0.62, 2.3, 0],
  ['trashbag',            -6.85, 6.45, 0.80, 0.7, 0],
  ['trashbag',            -6.55, 6.15, 0.72, 2.0, 0],
  ['wooden_crate_01',      4.05, 6.55, 0.62, 0.15, 0],
  ['wooden_crate_01',      4.05, 6.55, 0.60, 0.55, 0.62],
  ['plastic_crate_01',     4.70, 6.75, 0.52, -0.3, 0],
  ['plastic_crate_01',     4.72, 6.72, 0.50, 0.9, 0.52],
  ['cement_bag',           5.35, 6.95, 0.55, 0.6, 0],
  ['wicker_basket_01',    -1.65, 6.95, 0.55, 0.2, 0],
  ['utility_box_01',       6.45, 6.95, 1.25, -0.08, 0],
  ['water_manhole_cover', -1.20, 2.20, 0, 0.3, 0.02]
];

export function loadProps(scene,onReady){
  const loader=new GLTFLoader();
  const cache={};
  let pending=0, done=0;
  const group=new THREE.Group(); scene.add(group);
  for(const [name,x,z,h,ry,sink] of PROPS){
    pending++;
    const use=(gltf)=>{
      const src=cache[name]||gltf.scene;
      const o=src.clone(true);
      const bb=new THREE.Box3().setFromObject(o);
      const size=bb.getSize(new THREE.Vector3());
      const s=h>0? h/Math.max(size.y,1e-4) : 1;
      o.scale.setScalar(s);
      o.rotation.y=ry;
      const bb2=new THREE.Box3().setFromObject(o);
      o.position.set(x, 0.16-bb2.min.y-sink, z);
      o.traverse(m=>{ if(m.isMesh){ m.castShadow=true; m.receiveShadow=true;
        const mats=Array.isArray(m.material)?m.material:[m.material];
        for(const mt of mats){ if(mt.map) mt.map.anisotropy=4; mt.envMapIntensity=0.9; } } });
      group.add(o);
      if(++done===pending && onReady) onReady(group);
    };
    if(cache[name]) use(null);
    else if(cache[name+'_p']) cache[name+'_p'].push(use);
    else { cache[name+'_p']=[use];
      loader.load(DIR+name+'/'+name+'.gltf',g=>{cache[name]=g.scene; for(const f of cache[name+'_p']) f(g);},
        undefined, e=>{ console.log('PROPFAIL',name,e.message); });
    }
  }
  return group;
}

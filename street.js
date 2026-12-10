import * as THREE from 'three';
import {build as buildMats,signTexture} from './materials.js';
import {rng,cvs,texFrom} from './tex.js';

const V=(x,y,z)=>new THREE.Vector3(x,y,z);

function box(w,h,d,mat,x,y,z){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; return m;
}
function cyl(rt,rb,h,mat,seg=16){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg),mat);
  m.castShadow=true; m.receiveShadow=true; return m;
}

export function buildStreet(scene){
  const M=buildMats();
  const G=new THREE.Group(); scene.add(G);
  const R=rng(2024);

  const FRONT=7.4;      // building front plane
  const WALK_TOP=0.16;  // sidewalk height

  // =========================================================
  // GROUND
  // =========================================================
  const road=new THREE.Mesh(new THREE.PlaneGeometry(90,9),M.asphalt);
  road.rotation.x=-Math.PI/2; road.receiveShadow=true; G.add(road);

  const alleyFloor=new THREE.Mesh(new THREE.PlaneGeometry(4.6,20),M.asphalt.clone());
  
  alleyFloor.rotation.x=-Math.PI/2; alleyFloor.position.set(8.3,0.005,16.6); alleyFloor.receiveShadow=true; G.add(alleyFloor);

  // sidewalk: top plane with correct uv scale, plus front face
  {
    const pv=M.paver;
    const top=new THREE.Mesh(new THREE.PlaneGeometry(90,2.8),pv);
    top.rotation.x=-Math.PI/2; top.position.set(0,WALK_TOP,6.0); top.receiveShadow=true; G.add(top);
    G.add(box(90,WALK_TOP,0.05,M.concrete,0,WALK_TOP/2,4.63));
  }
  // kerb
  for(let x=-45;x<45;x+=1.26){
    G.add(box(1.2,0.20,0.26,M.concrete,x+0.63,0.10,4.50));
  }
  G.add(box(90,0.03,0.42,M.concrete,0,0.012,4.26));

  // road paint
  const paint=new THREE.MeshStandardMaterial({color:0xcfc8b4,roughness:0.9,metalness:0});
  for(let x=-44;x<44;x+=6){
    const d=new THREE.Mesh(new THREE.PlaneGeometry(3.2,0.15),paint);
    d.rotation.x=-Math.PI/2; d.position.set(x,0.013,0.1); d.receiveShadow=true; G.add(d);
  }
  const edge=new THREE.Mesh(new THREE.PlaneGeometry(90,0.11),paint);
  edge.rotation.x=-Math.PI/2; edge.position.set(0,0.013,3.85); edge.receiveShadow=true; G.add(edge);

  // speed bump
  {
    const c=cvs(64,64),x=c.getContext('2d');
    x.fillStyle='#c8a72c';x.fillRect(0,0,32,64);x.fillStyle='#26262a';x.fillRect(32,0,32,64);
    const bm=new THREE.MeshStandardMaterial({map:texFrom(c,{repeat:[6,1]}),roughness:0.9});
    const bump=new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.1,9,18,1,false,0,Math.PI),bm);
    bump.rotation.z=Math.PI/2; bump.rotation.y=Math.PI/2;
    bump.castShadow=true; bump.receiveShadow=true; G.add(bump);
  }

  // potholes
  const holeMat=new THREE.MeshStandardMaterial({color:0x161618,roughness:1});
  [[-2.6,2.2,0.5],[7.2,-1.8,0.38]].forEach(([x,z,r])=>{
    const h=new THREE.Mesh(new THREE.CircleGeometry(r,14),holeMat);
    h.rotation.x=-Math.PI/2; h.position.set(x,0.012,z); h.receiveShadow=true; G.add(h);
    const rim=new THREE.Mesh(new THREE.RingGeometry(r,r*1.2,16),new THREE.MeshStandardMaterial({color:0x3c3a37,roughness:1}));
    rim.rotation.x=-Math.PI/2; rim.position.set(x,0.011,z); G.add(rim);
  });

  // sand drifts
  const sandPatch=(w,d,x,z,rot)=>{
    const g=new THREE.PlaneGeometry(w,d,24,12);
    const p=g.attributes.position;
    const n=rng(Math.floor(x*7+z*13)+50);
    for(let i=0;i<p.count;i++){
      const px=p.getX(i),py=p.getY(i);
      const edge=Math.min(1,1-Math.abs(px)/(w/2))*(1-Math.abs(py)/(d/2));
      p.setZ(i,Math.max(0,edge)*0.05*(0.5+0.9*n()));
    }
    g.computeVertexNormals();
    const m=new THREE.Mesh(g,M.sand);
    m.rotation.x=-Math.PI/2; m.rotation.z=rot||0; m.position.set(x,0.018,z);
    m.receiveShadow=true; m.castShadow=true; G.add(m);
  };
  sandPatch(3.4,1.1,1.6,3.5,0.04);
  sandPatch(2.4,0.9,-6.2,3.6,-0.08);
  sandPatch(2.6,1.0,8.6,3.7,0.10);
  sandPatch(2.2,1.4,8.4,7.0,0.25);
  sandPatch(2.6,0.8,-13.0,3.55,0.02);

  // debris
  {
    const g=new THREE.DodecahedronGeometry(0.042,0);
    const inst=new THREE.InstancedMesh(g,M.concrete,110);
    const d=new THREE.Object3D();
    for(let i=0;i<110;i++){
      d.position.set(-24+R()*48,0.028+R()*0.02,3.0+R()*1.6);
      d.rotation.set(R()*3,R()*3,R()*3);
      const s=0.35+R()*1.0; d.scale.set(s,s*0.6,s);
      d.updateMatrix(); inst.setMatrixAt(i,d.matrix);
    }
    inst.castShadow=true; inst.receiveShadow=true; G.add(inst);
  }

  // =========================================================
  // SHARED BUILDING PARTS
  // =========================================================
  function facade(w,h,holes,mat,thick=0.30){
    const s=new THREE.Shape();
    s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w/2,h);s.lineTo(-w/2,h);s.closePath();
    for(const ho of holes){
      const p=new THREE.Path();
      const x0=ho.x-ho.w/2,x1=ho.x+ho.w/2,y0=ho.y,y1=ho.y+ho.h;
      p.moveTo(x0,y0);p.lineTo(x0,y1);p.lineTo(x1,y1);p.lineTo(x1,y0);p.closePath();
      s.holes.push(p);
    }
    const g=new THREE.ExtrudeGeometry(s,{depth:thick,bevelEnabled:false,curveSegments:2});
    const m=new THREE.Mesh(g,mat); m.castShadow=true; m.receiveShadow=true; return m;
  }

  // window at absolute world position (wx, wy = centre of the hole, z=front)
  function windowUnit(wx,wy,w,h,opt={}){
    const z=FRONT;
    const g=new THREE.Group();
    const inner=new THREE.Mesh(new THREE.PlaneGeometry(w,h),M.interiorDark);
    inner.position.set(wx,wy,z-0.285); g.add(inner);
    const glass=new THREE.Mesh(new THREE.PlaneGeometry(w-0.07,h-0.07),opt.dark?M.glassDark:M.glassWindow);
    glass.position.set(wx,wy,z-0.19); g.add(glass);
    const fw=0.09,fd=0.10,fmat=M.windowFrame;
    g.add(box(w+0.16,fw,fd,fmat,wx,wy+h/2,z-fd/2));
    g.add(box(w+0.16,fw,fd,fmat,wx,wy-h/2,z-fd/2));
    g.add(box(fw,h,fd,fmat,wx-w/2,wy,z-fd/2));
    g.add(box(fw,h,fd,fmat,wx+w/2,wy,z-fd/2));
    g.add(box(0.055,h,0.075,fmat,wx,wy,z-fd/2));
    g.add(box(w,0.05,0.075,fmat,wx,wy+h*0.12,z-fd/2));
    // sill
    g.add(box(w+0.3,0.07,0.18,M.concrete,wx,wy-h/2-0.03,z-0.36));
    // grille
    if(opt.grille){
      const n=Math.max(3,Math.round(w/0.15));
      for(let i=1;i<n;i++){
        const bx=wx-w/2+(w*i/n);
        g.add(cyl(0.01,0.01,h,M.darkMetal,6).translateX(bx).translateY(wy).translateZ(z-0.06));
      }
      g.add(box(w,0.028,0.028,M.darkMetal,wx,wy+h*0.3,z-0.06));
      g.add(box(w,0.028,0.028,M.darkMetal,wx,wy-h*0.3,z-0.06));
    }
    // open shutters
    if(opt.shutters){
      const sw=w/2+0.02;
      const l=new THREE.Mesh(new THREE.BoxGeometry(sw,h+0.1,0.035),M.shutter);
      l.position.set(wx-w/2-0.40,wy,z-0.34); l.rotation.y=-1.32; g.add(l);
      const r2=new THREE.Mesh(new THREE.BoxGeometry(sw,h+0.1,0.035),M.shutter);
      r2.position.set(wx+w/2+0.40,wy,z-0.34); r2.rotation.y=1.32; g.add(r2);
    }
    // closed shutter
    if(opt.closed){
      const sh=new THREE.Mesh(new THREE.BoxGeometry(w-0.02,h-0.02,0.05),M.shutter);
      sh.position.set(wx,wy,z-0.14); g.add(sh);
    }
    // curtain
    if(opt.curtain){
      const c=new THREE.Mesh(new THREE.PlaneGeometry(w*0.94,h*0.92),opt.curtain);
      c.position.set(wx,wy,z-0.23); g.add(c);
    }
    if(opt.ac){
      const ax=wx+w*0.72,ay=wy-h/2-0.45;
      g.add(box(0.8,0.54,0.34,M.paintedMetal,ax,ay,z-0.50));
      const gr=new THREE.Mesh(new THREE.PlaneGeometry(0.68,0.44),M.darkMetal);
      gr.position.set(ax,ay,z-0.68); g.add(gr);
      g.add(box(0.05,0.05,0.36,M.darkMetal,ax-0.3,ay-0.31,z-0.48));
      g.add(box(0.05,0.05,0.36,M.darkMetal,ax+0.3,ay-0.31,z-0.48));
      g.add(cyl(0.014,0.014,0.5,M.rubber,6).translateX(ax-0.2).translateY(ay-0.5).translateZ(z-0.60));
    }
    g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
    G.add(g);
    return g;
  }

  function balcony(wx,y,w){
    const z=FRONT;
    const g=new THREE.Group();
    g.add(box(w,0.14,1.0,M.concrete,wx,y,z-0.62));
    const railH=0.95,bars=Math.max(6,Math.round(w/0.16));
    for(let i=0;i<=bars;i++){
      const bx=wx-w/2+(w*i/bars);
      g.add(cyl(0.014,0.014,railH,M.darkMetal,6).translateX(bx).translateY(y+railH/2).translateZ(z-0.9));
    }
    g.add(box(w,0.05,0.05,M.darkMetal,wx,y+railH,z-0.9));
    for(const sx of [wx-w/2,wx+w/2]){
      for(let i=0;i<5;i++) g.add(cyl(0.013,0.013,railH,M.darkMetal,6).translateX(sx).translateY(y+railH/2).translateZ(z-0.16-i*0.19));
      g.add(box(0.05,0.05,0.86,M.darkMetal,sx,y+railH,z-0.56));
    }
    if(R()>0.25){
      const cl=new THREE.Mesh(new THREE.PlaneGeometry(w*0.85,0.62,6,4),R()>0.5?M.cloth1:M.cloth3);
      const p=cl.geometry.attributes.position;
      for(let i=0;i<p.count;i++) p.setZ(i,Math.sin(p.getX(i)*4)*0.045);
      cl.geometry.computeVertexNormals();
      cl.position.set(wx,y+railH-0.34,z-0.92); cl.castShadow=true; g.add(cl);
    }
    g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
    G.add(g);
  }

  function dish(wx,wy,wz,r,rotY){
    const pts=[];
    for(let i=0;i<=10;i++){const t=i/10;const rr=r*t;pts.push(new THREE.Vector2(rr,(rr*rr)/(r*3.0)));}
    const g=new THREE.Group();
    const d=new THREE.Mesh(new THREE.LatheGeometry(pts,26),M.paintedMetal);
    g.add(d);
    const arm=cyl(0.014,0.014,r*0.9,M.darkMetal,6);
    arm.rotation.z=Math.PI/2; arm.position.set(r*0.45,r*0.5,0); g.add(arm);
    const lnb=cyl(0.028,0.028,0.085,M.darkMetal,10);
    lnb.rotation.z=Math.PI/2; lnb.position.set(r*0.85,r*0.55,0); g.add(lnb);
    g.position.set(wx,wy,wz); g.rotation.set(-0.95,rotY||0,0.2);
    g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
    G.add(g);
  }

  function waterTank(wx,wy,wz){
    const g=new THREE.Group();
    g.add(cyl(0.5,0.5,1.05,M.paintedMetal,18).translateY(0.52));
    g.add(cyl(0.54,0.54,0.08,M.darkMetal,18).translateY(1.05));
    g.add(cyl(0.48,0.48,0.06,M.darkMetal,18).translateY(0.02));
    g.position.set(wx,wy,wz); G.add(g);
  }

  function drainPipe(wx,h){
    const p=cyl(0.05,0.05,h,M.paintedMetal,8);
    p.position.set(wx,h/2,FRONT-0.42); G.add(p);
    for(let y=1.2;y<h;y+=2.2){
      const c=new THREE.Mesh(new THREE.TorusGeometry(0.055,0.008,6,10,Math.PI),M.darkMetal);
      c.position.set(wx,y,FRONT-0.42); c.rotation.y=Math.PI/2; G.add(c);
    }
  }

  // =========================================================
  // BUILDING A  (ochre residential, left)
  // =========================================================
  {
    const x0=-21,x1=-3.0,w=x1-x0,cx=(x0+x1)/2,h=11.2,depth=11;
    const holes=[],wins=[];
    const floors=[3.6,7.1];
    for(const fy of floors){
      for(let i=0;i<5;i++){
        const wx=x0+1.9+i*3.4, ww=1.2, wh=1.6, wy=fy+0.95;
        holes.push({x:wx-cx,y:wy,w:ww,h:wh});
        wins.push({wx,wy:wy+wh/2,ww,wh,floor:fy,i});
      }
    }
    const doors=[x0+2.4,x0+9.4];
    for(const dx of doors) holes.push({x:dx-cx,y:0,w:1.2,h:2.4});
    for(const dx of [x0+5.4,x0+12.6,x0+16.0]) holes.push({x:dx-cx,y:1.5,w:1.05,h:1.2});

    G.add(box(w,h,depth,M.plasterOchre,cx,h/2,FRONT+depth/2));
    const f=facade(w,h,holes,M.plasterOchre); f.position.set(cx,0,FRONT-0.30); G.add(f);

    for(const wn of wins){
      windowUnit(wn.wx,wn.wy,wn.ww,wn.wh,{
        shutters:(wn.i+wn.floor)%3===0,
        closed:(wn.i===2&&wn.floor===7.1),
        ac:(wn.i===1||wn.i===4),
        grille:wn.floor<4,
        curtain:wn.i===3?M.cloth2:null
      });
    }
    for(const dx of doors){
      const dm=new THREE.Mesh(new THREE.BoxGeometry(1.16,2.36,0.08),M.woodDoor);
      dm.position.set(dx,1.18,FRONT-0.10); dm.castShadow=true; G.add(dm);
      G.add(box(1.36,0.1,0.14,M.concrete,dx,2.44,FRONT-0.35));
      G.add(box(1.36,0.08,0.34,M.concrete,dx,0.04,FRONT-0.46));
      G.add(box(0.06,2.4,0.12,M.concrete,dx-0.66,1.2,FRONT-0.34));
      G.add(box(0.06,2.4,0.12,M.concrete,dx+0.66,1.2,FRONT-0.34));
    }
    for(const dx of [x0+5.4,x0+12.6,x0+16.0]) windowUnit(dx,2.1,1.05,1.2,{grille:true,dark:true});

    balcony(x0+4.2,3.6,2.5);
    balcony(x0+11.2,3.6,2.5);
    balcony(x0+15.8,7.1,2.7);
    drainPipe(x0+0.6,h);
    drainPipe(x1-0.5,h);
    // floor bands + parapet
    for(const y of [3.6,7.1]) G.add(box(w,0.12,0.14,M.concrete,cx,y,FRONT-0.37));
    G.add(box(w,0.45,0.22,M.plasterOchre,cx,h+0.22,FRONT-0.36));
    waterTank(x0+6.0,h+0.2,FRONT+3.0);
    waterTank(x0+13.5,h+0.2,FRONT+4.2);
    dish(x0+3.0,h+0.8,FRONT+1.8,0.62,0.4);
    dish(x0+9.5,h+0.65,FRONT+2.4,0.5,-0.5);
    for(let i=0;i<8;i++){
      const b=cyl(0.011,0.011,0.5,M.rust,5);
      b.position.set(x0+17.2+i*0.26,h+0.45,FRONT-0.38); G.add(b);
    }
  }

  // =========================================================
  // BUILDING B (corner shop)
  // =========================================================
  {
    const x0=-3.0,x1=6.0,w=x1-x0,cx=(x0+x1)/2,h=8.0,depth=11;
    const shopX=1.2, shopW=3.7, shopH=2.65;
    const holes=[];
    holes.push({x:shopX-cx,y:WALK_TOP,w:shopW,h:shopH});
    holes.push({x:-1.4-cx,y:0,w:1.05,h:2.25});
    const winY=[4.8], winW=1.2, winH=1.55;
    for(let i=0;i<3;i++) holes.push({x:(x0+1.8+i*3.1)-cx,y:winY[0],w:winW,h:winH});

    G.add(box(w,h,depth,M.plasterWhite,cx,h/2,FRONT+depth/2));
    const f=facade(w,h,holes,M.plasterWhite); f.position.set(cx,0,FRONT-0.30); G.add(f);
    G.add(box(w,1.15,0.05,M.brick,cx,0.57,FRONT-0.33));

    for(let i=0;i<3;i++){
      const wx=x0+1.8+i*3.1;
      windowUnit(wx,winY[0]+winH/2,winW,winH,{shutters:i!==1,ac:i===2});
    }
    G.add(box(w,0.12,0.14,M.concrete,cx,4.45,FRONT-0.37));
    G.add(box(w,0.42,0.22,M.plasterWhite,cx,h+0.21,FRONT-0.36));

    // ---- shop interior ----
    {
      const d=3.0;
      const g=new THREE.Group();
      g.add(box(shopW,shopH,d,M.plasterWhite,shopX,WALK_TOP+shopH/2,FRONT-d/2+0.02));
      // carve the front: rebuild as an open box instead
      g.clear();
      g.add(box(0.08,shopH,d,M.plasterWhite,shopX-shopW/2,WALK_TOP+shopH/2,FRONT-d/2));
      g.add(box(0.08,shopH,d,M.plasterWhite,shopX+shopW/2,WALK_TOP+shopH/2,FRONT-d/2));
      g.add(box(shopW,0.08,d,M.plasterWhite,shopX,WALK_TOP+shopH,FRONT-d/2));
      const back=new THREE.Mesh(new THREE.PlaneGeometry(shopW,shopH),M.shopGlow);
      back.position.set(shopX,WALK_TOP+shopH/2,FRONT-d); g.add(back);
      g.add(box(shopW,0.05,d,M.concrete,shopX,WALK_TOP+0.02,FRONT-d/2));
      // shelves
      for(let s=0;s<3;s++){
        const y=WALK_TOP+0.85+s*0.6;
        g.add(box(shopW-0.7,0.05,0.34,M.woodDoor,shopX,y,FRONT-d+0.35));
        for(let i=0;i<10;i++){
          const col=new THREE.Color([0x8d6b45,0x6f7d4a,0x8a4b3a,0xb08a52,0x4a5a63,0x9a8f6d,0x6b4a3a,0xa8913f][Math.floor(R()*8)]);
          const it=box(0.13+R()*0.08,0.2+R()*0.1,0.16,new THREE.MeshStandardMaterial({color:new THREE.Color(col).multiplyScalar(0.42),roughness:0.82}),shopX-shopW/2+0.5+i*0.3,y+0.15,FRONT-d+0.35);
          g.add(it);
        }
      }
      g.add(box(shopW-0.5,0.92,0.55,M.woodDoor,shopX,WALK_TOP+0.46,FRONT-1.5));
      g.add(box(shopW-0.5,0.06,0.6,M.concrete,shopX,WALK_TOP+0.95,FRONT-1.5));
      // hanging bulbs
      for(let i=0;i<3;i++){
        const bx=shopX-1.1+i*1.1;
        const b=new THREE.Mesh(new THREE.SphereGeometry(0.05,10,8),M.bulb);
        b.position.set(bx,WALK_TOP+2.25,FRONT-1.2); g.add(b);
        g.add(cyl(0.005,0.005,0.34,M.darkMetal,4).translateX(bx).translateY(WALK_TOP+2.45).translateZ(FRONT-1.2));
      }
      const pl=new THREE.PointLight(0xffb060,3.4,6,2);
      pl.position.set(shopX,WALK_TOP+1.9,FRONT-1.3); g.add(pl);
      g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
      G.add(g);
    }

    // ---- painted shop frontage ----
    {
      const teal=M.teal;
      const zf=FRONT-0.325;
      const xL=shopX-shopW/2, xR=shopX+shopW/2;
      const wL=(xL-0.06)-(x0+0.05), wR=(x1-0.05)-(xR+0.06);
      G.add(box(wL,3.15,0.05,teal,(x0+0.05+xL-0.06)/2,WALK_TOP+1.57,zf));
      G.add(box(Math.min(wR,0.9),3.15,0.05,teal,(xR+0.06+Math.min(wR,0.9))/2,WALK_TOP+1.57,zf));
      G.add(box(shopW+0.12,0.34,0.05,teal,shopX,WALK_TOP+shopH+0.17,zf));
      // painted name band under the awning line
      const c=cvs(512,128),x=c.getContext('2d');
      x.fillStyle='#0f4a46';x.fillRect(0,0,512,128);
      x.fillStyle='#e9dcc0';x.textAlign='center';x.textBaseline='middle';
      x.font='bold 58px "Noto Sans Arabic",system-ui,sans-serif';
      x.fillText('بقالة الحاج سيد',256,52);
      x.font='bold 26px "Noto Sans Arabic",system-ui,sans-serif';
      x.fillStyle='#c8b894';
      x.fillText('جملة و قطاعي',256,98);
      const bt=texFrom(c,{repeat:[1,1]});
      const bm=new THREE.MeshStandardMaterial({map:bt,roughness:0.85});
      const band=new THREE.Mesh(new THREE.PlaneGeometry(1.35,0.34),bm);
      band.position.set((x0+0.05+xL-0.06)/2,WALK_TOP+2.55,zf-0.05);
      band.rotation.y=Math.PI;
      G.add(band);
    }

    // ---- awning: slopes out and down from the wall, valance hangs off the front edge ----
    {
      const aw=shopW+0.55, ad=1.35, tilt=-1.68;
      const wallY=WALK_TOP+shopH+0.18, wallZ=FRONT-0.16;
      const cy=Math.cos(tilt), sy=Math.sin(tilt);
      const ctrY=wallY+(ad/2)*cy, ctrZ=wallZ+(ad/2)*sy;
      const shape=new THREE.PlaneGeometry(aw,ad,20,8);
      const a=new THREE.Mesh(shape,M.awning);
      const p=a.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        const px=p.getX(i),py=p.getY(i);
        const t=(py+ad/2)/ad;
        p.setZ(i, -Math.sin(px*3.1)*0.03*t - t*t*0.05);
      }
      a.geometry.computeVertexNormals();
      a.rotation.x=tilt;
      a.position.set(shopX,ctrY,ctrZ);
      a.castShadow=true; a.receiveShadow=true; G.add(a);
      const val=new THREE.Mesh(new THREE.PlaneGeometry(aw,0.34,20,1),M.awning);
      const vp=val.geometry.attributes.position;
      for(let i=0;i<vp.count;i++){
        const px=vp.getX(i);
        vp.setZ(i,-Math.sin(px*3.1)*0.05 - Math.cos(px*7.0)*0.02);
      }
      val.geometry.computeVertexNormals();
      const fy=wallY+ad*cy, fz=wallZ+ad*sy;
      val.position.set(shopX,fy-0.17,fz+0.01); val.castShadow=true; val.receiveShadow=true; G.add(val);
      for(const sx of [-1,1]){
        const rod=cyl(0.017,0.017,Math.hypot(ad,0.34),M.darkMetal,6);
        rod.rotation.x=tilt+Math.PI/2;
        rod.position.set(shopX+sx*aw/2,(wallY+fy)/2-0.08,(wallZ+fz)/2);
        G.add(rod);
      }
    }

    // ---- sign ----
    {
      const st=signTexture('بقالة الحاج سيد','تمور و عطارة ٠١٠٠٢٢٣٣٤٤٥',{seed:9,bg:'#0c5b57'});
      const sm=new THREE.MeshStandardMaterial({map:st,roughness:0.72,metalness:0.05});
      G.add(box(4.3,0.95,0.12,sm,shopX,WALK_TOP+shopH+1.55,FRONT-0.44));
      G.add(box(4.45,0.07,0.2,M.darkMetal,shopX,WALK_TOP+shopH+2.06,FRONT-0.45));
      G.add(box(4.45,0.07,0.2,M.darkMetal,shopX,WALK_TOP+shopH+1.04,FRONT-0.45));
    }

    // ---- roller shutter + side door ----
    {
      const rsx=-1.4;
      G.add(box(2.1,2.3,0.08,M.paintedMetal,rsx,1.31,FRONT-0.06));
      for(let i=0;i<15;i++) G.add(box(2.1,0.014,0.02,M.darkMetal,rsx,0.22+i*0.155,FRONT-0.11));
      G.add(box(2.3,0.16,0.2,M.darkMetal,rsx,2.56,FRONT-0.02));
      const dm=new THREE.Mesh(new THREE.BoxGeometry(1.02,2.22,0.08),M.woodDoor);
      dm.position.set(-1.4,1.11,FRONT-0.1); dm.castShadow=true; G.add(dm);
    }
    // shop clutter outside
    for(let i=0;i<3;i++){
      const c=box(0.55,0.36,0.42,M.woodDoor,shopX-2.4+i*0.07,WALK_TOP+0.18+i*0.37,FRONT-0.55);
      c.rotation.y=i*0.1; G.add(c);
    }
    const sack=new THREE.Mesh(new THREE.SphereGeometry(0.32,14,10),M.cloth3);
    sack.scale.set(1,0.85,0.9); sack.position.set(shopX+2.3,WALK_TOP+0.28,FRONT-0.6); sack.castShadow=true; G.add(sack);
    const sack2=sack.clone(); sack2.position.set(shopX+2.65,WALK_TOP+0.24,FRONT-0.85); sack2.scale.set(0.9,0.75,0.85); G.add(sack2);
    // perpendicular hanging sign + produce stand
    {
      const st=signTexture('عطارة','٠١٠٠٢٢٣٣٤٤٥',{seed:21,bg:'#8a2f24'});
      const sm2=new THREE.MeshStandardMaterial({map:st,roughness:0.75,metalness:0.05,side:THREE.DoubleSide});
      const pn=new THREE.Mesh(new THREE.PlaneGeometry(1.35,0.5),sm2);
      pn.position.set(shopX+2.15,WALK_TOP+3.15,FRONT-1.25); pn.rotation.y=Math.PI/2;
      pn.castShadow=true; G.add(pn);
      G.add(box(0.05,0.05,1.1,M.darkMetal,shopX+2.15,WALK_TOP+3.42,FRONT-0.75));
    }
    {
      const stand=box(1.6,0.06,0.7,M.woodDoor,shopX-2.3,WALK_TOP+0.72,FRONT-0.75); G.add(stand);
      for(const [dx,dz] of [[-0.7,-0.28],[0.7,-0.28],[-0.7,0.28],[0.7,0.28]]){
        G.add(cyl(0.025,0.025,0.72,M.darkMetal,6).translateX(shopX-2.3+dx).translateY(WALK_TOP+0.36).translateZ(FRONT-0.75+dz));
      }
      for(let i=0;i<9;i++){
        const col=new THREE.Color([0xb5602a,0x9a7c2e,0x7a8a3a,0xa83a2a][i%4]);
        const f=new THREE.Mesh(new THREE.SphereGeometry(0.085,10,8),new THREE.MeshStandardMaterial({color:col,roughness:0.7}));
        f.position.set(shopX-2.85+(i%3)*0.22,WALK_TOP+0.83,FRONT-0.92+Math.floor(i/3)*0.2);
        f.castShadow=true; G.add(f);
      }
    }
    drainPipe(x0+0.5,h);
    waterTank(shopX-2.2,h+0.2,FRONT+2.4);
    dish(shopX+2.6,h+0.7,FRONT+1.6,0.55,-0.3);
  }

  // =========================================================
  // ALLEY (x 6.0 .. 10.6)
  // =========================================================
  {
    const zA=FRONT-0.2,zB=26;
    // right wall (building C side) and far block
    G.add(box(0.4,13.5,zB-zA,M.plasterPale,10.8,6.75,(zA+zB)/2));
    G.add(box(4.4,9.0,0.5,M.plasterOchre,8.3,4.5,zB));
    const glow=new THREE.Mesh(new THREE.PlaneGeometry(4.0,8.2),new THREE.MeshStandardMaterial({color:0x2b2318,emissive:0xffa95c,emissiveIntensity:0.7,roughness:1}));
    glow.position.set(8.3,4.2,zB-0.26); glow.rotation.y=Math.PI; G.add(glow);
    // alley wall windows + door
    for(let i=0;i<3;i++){
      const wz=10.5+i*5.0;
      const wl=new THREE.Mesh(new THREE.PlaneGeometry(0.85,1.05),M.glassDark);
      wl.position.set(6.2,4.4,wz); wl.rotation.y=Math.PI/2; G.add(wl);
      const fr=new THREE.Mesh(new THREE.BoxGeometry(0.05,1.15,0.95),M.windowFrame);
      fr.position.set(6.19,4.4,wz); G.add(fr);
      const wr=new THREE.Mesh(new THREE.PlaneGeometry(0.85,1.05),M.glassDark);
      wr.position.set(10.58,5.2,wz+1.5); wr.rotation.y=-Math.PI/2; G.add(wr);
    }
    const ad=new THREE.Mesh(new THREE.BoxGeometry(0.06,2.1,1.0),M.woodDoor);
    ad.position.set(6.22,1.05,9.2); G.add(ad);
    // laundry strung across the alley
    for(let i=0;i<3;i++){
      const z=11.5+i*3.4;
      const line=cyl(0.006,0.006,4.3,M.darkMetal,4);
      line.rotation.z=Math.PI/2; line.position.set(8.3,4.6-i*0.4,z); G.add(line);
      const cl=new THREE.Mesh(new THREE.PlaneGeometry(0.7,0.9,4,4),[M.cloth1,M.cloth2,M.cloth3][i]);
      const p=cl.geometry.attributes.position;
      for(let k=0;k<p.count;k++) p.setZ(k,Math.sin(p.getX(k)*7)*0.05);
      cl.geometry.computeVertexNormals();
      cl.position.set(7.6+i*0.6,4.15-i*0.4,z); cl.castShadow=true; G.add(cl);
    }
    // clutter
    G.add(box(0.6,0.5,0.5,M.woodDoor,7.0,0.25,10.4));
    const cr2=box(0.5,0.45,0.45,M.woodDoor,7.2,0.72,10.3); cr2.rotation.y=0.3; G.add(cr2);
    const bin=cyl(0.29,0.25,0.85,M.darkMetal,12); bin.position.set(9.8,0.43,9.6); G.add(bin);
    const lampArm=cyl(0.02,0.02,0.7,M.darkMetal,6);
    lampArm.rotation.z=Math.PI/2; lampArm.position.set(6.55,4.2,12.0); G.add(lampArm);
    const lamp=new THREE.Mesh(new THREE.SphereGeometry(0.09,10,8),M.bulb);
    lamp.position.set(6.95,4.1,12.0); G.add(lamp);
    const al=new THREE.PointLight(0xffb672,14,16,2);
    al.position.set(8.3,3.4,17.5); G.add(al);
    const al2=new THREE.PointLight(0xffc48a,6,10,2);
    al2.position.set(7.0,4.0,12.0); G.add(al2);
  }

  // =========================================================
  // BUILDING C (tall, right)
  // =========================================================
  {
    const x0=10.6,x1=27,w=x1-x0,cx=(x0+x1)/2,h=13.5,depth=12;
    const holes=[];
    for(let fl=0;fl<3;fl++){
      const fy=3.7+fl*3.1;
      for(let i=0;i<4;i++) holes.push({x:(x0+2.0+i*3.7)-cx,y:fy,w:1.15,h:1.5});
    }
    holes.push({x:(x0+2.0)-cx,y:0,w:1.2,h:2.3});
    holes.push({x:(x0+12.0)-cx,y:0,w:1.2,h:2.3});
    G.add(box(w,h,depth,M.plasterPale,cx,h/2,FRONT+depth/2));
    const f=facade(w,h,holes,M.plasterPale); f.position.set(cx,0,FRONT-0.30); G.add(f);
    for(let fl=0;fl<3;fl++){
      const fy=3.7+fl*3.1;
      for(let i=0;i<4;i++){
        windowUnit(x0+2.0+i*3.7,fy+0.75,1.15,1.5,{shutters:(i+fl)%2===0,ac:fl===1&&i===1,closed:(i===2&&fl===2)});
      }
    }
    for(const dx of [x0+2.0,x0+12.0]){
      const dm=new THREE.Mesh(new THREE.BoxGeometry(1.16,2.26,0.08),M.woodDoor);
      dm.position.set(dx,1.13,FRONT-0.1); dm.castShadow=true; G.add(dm);
      G.add(box(1.36,0.1,0.14,M.concrete,dx,2.34,FRONT-0.35));
    }
    for(const y of [3.7,6.8,9.9]) G.add(box(w,0.12,0.14,M.concrete,cx,y,FRONT-0.37));
    G.add(box(w,0.45,0.22,M.plasterPale,cx,h+0.22,FRONT-0.36));
    waterTank(x0+3.0,h+0.2,FRONT+3.2);
    dish(x0+6.0,h+0.8,FRONT+2.0,0.7,0.5);
    dish(x0+11.0,h+0.7,FRONT+2.8,0.55,-0.4);
    drainPipe(x1-0.6,h);
  }

  // =========================================================
  // SOUTH SIDE: wall, palms, low houses
  // =========================================================
  {
    const wz=-5.8;
    G.add(box(56,2.3,0.3,M.plasterWhite,-2,1.15,wz));
    G.add(box(56,0.12,0.42,M.concrete,-2,2.36,wz));
    const gate=box(2.6,2.0,0.1,M.rust,15.5,1.0,wz-0.06); G.add(gate);
    G.add(box(0.22,2.4,0.36,M.concrete,16.9,1.2,wz));
    G.add(box(0.22,2.4,0.36,M.concrete,14.1,1.2,wz));
    G.add(box(18,3.6,8,M.plasterOchre,-8,1.8,-10));
    G.add(box(18.4,0.3,8.4,M.concrete,-8,3.7,-10));
    const palm=(x,z,s)=>{
      const g=new THREE.Group();
      const trunk=cyl(0.12*s,0.23*s,4.8*s,M.bark,12);
      trunk.position.y=2.4*s; g.add(trunk);
      for(let i=0;i<12;i++){
        const fr=new THREE.Mesh(new THREE.PlaneGeometry(3.0*s,0.82*s,14,1),M.frond);
        const p=fr.geometry.attributes.position;
        for(let k=0;k<p.count;k++){
          const t=(p.getX(k)+1.5*s)/(3.0*s);
          p.setY(k,p.getY(k)*(1-0.85*t));
          p.setZ(k,-1.5*s*t*t+0.2*Math.sin(t*3));
        }
        fr.geometry.computeVertexNormals();
        fr.position.y=4.75*s;
        fr.rotation.y=i/12*Math.PI*2;
        fr.rotation.z=0.12+((i%3)*0.12);
        g.add(fr);
      }
      g.position.set(x,0,z);
      g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
      G.add(g);
    };
    palm(-2.0,-6.6,1.12);
    palm(20.0,-7.0,0.95);
    palm(6.5,-9.5,0.85);
  }

  // =========================================================
  // STREET FURNITURE
  // =========================================================
  // utility pole + wires
  {
    const x=6.9,z=5.4;
    const g=new THREE.Group();
    g.add(cyl(0.1,0.14,8.4,M.concrete,12).translateY(4.2));
    g.add(box(1.7,0.08,0.08,M.darkMetal,0,7.6,0));
    g.add(box(1.2,0.07,0.07,M.darkMetal,0,7.0,0));
    for(const dx of [-0.8,-0.3,0.3,0.8]) g.add(cyl(0.035,0.045,0.12,M.paintedMetal,8).translateX(dx).translateY(7.7));
    g.add(box(0.42,0.7,0.34,M.darkMetal,0.3,6.1,0.1));
    g.position.set(x,0,z);
    g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
    G.add(g);
    const wire=(a,b,sag,rad)=>{
      const mid=a.clone().add(b).multiplyScalar(0.5); mid.y-=sag;
      const cur=new THREE.CatmullRomCurve3([a,mid,b]);
      const m=new THREE.Mesh(new THREE.TubeGeometry(cur,18,rad,5,false),M.darkMetal);
      m.castShadow=true; G.add(m);
    };
    wire(V(x-0.8,7.7,z),V(-2.9,7.5,FRONT+0.2),0.5,0.013);
    wire(V(x-0.3,7.7,z),V(-2.9,7.0,FRONT+0.2),0.7,0.012);
    wire(V(x+0.8,7.7,z),V(11.0,9.6,FRONT+0.2),0.9,0.012);
    wire(V(x,7.1,z),V(-20,7.7,FRONT+0.2),1.5,0.011);
    wire(V(x-0.8,7.6,z),V(-6,6.5,z-0.4),1.2,0.011);
  }
  // tyres, bin, chair, gas cylinder
  {
    const bin=cyl(0.29,0.25,0.85,M.darkMetal,12); bin.position.set(9.8,0.43,9.6); G.add(bin);
    const lampArm=cyl(0.02,0.02,0.7,M.darkMetal,6);
    lampArm.rotation.z=Math.PI/2; lampArm.position.set(6.55,4.2,12.0); G.add(lampArm);
    const lamp=new THREE.Mesh(new THREE.SphereGeometry(0.09,10,8),M.bulb);
    lamp.position.set(6.95,4.1,12.0); G.add(lamp);
    const al=new THREE.PointLight(0xffb672,14,16,2);
    al.position.set(8.3,3.4,17.5); G.add(al);
    const al2=new THREE.PointLight(0xffc48a,6,10,2);
    al2.position.set(7.0,4.0,12.0); G.add(al2);
  }

  // =========================================================
  // BUILDING C (tall, right)
  // =========================================================
  {
    const x0=10.6,x1=27,w=x1-x0,cx=(x0+x1)/2,h=13.5,depth=12;
    const holes=[];
    for(let fl=0;fl<3;fl++){
      const fy=3.7+fl*3.1;
      for(let i=0;i<4;i++) holes.push({x:(x0+2.0+i*3.7)-cx,y:fy,w:1.15,h:1.5});
    }
    holes.push({x:(x0+2.0)-cx,y:0,w:1.2,h:2.3});
    holes.push({x:(x0+12.0)-cx,y:0,w:1.2,h:2.3});
    G.add(box(w,h,depth,M.plasterPale,cx,h/2,FRONT+depth/2));
    const f=facade(w,h,holes,M.plasterPale); f.position.set(cx,0,FRONT-0.30); G.add(f);
    for(let fl=0;fl<3;fl++){
      const fy=3.7+fl*3.1;
      for(let i=0;i<4;i++){
        windowUnit(x0+2.0+i*3.7,fy+0.75,1.15,1.5,{shutters:(i+fl)%2===0,ac:fl===1&&i===1,closed:(i===2&&fl===2)});
      }
    }
    for(const dx of [x0+2.0,x0+12.0]){
      const dm=new THREE.Mesh(new THREE.BoxGeometry(1.16,2.26,0.08),M.woodDoor);
      dm.position.set(dx,1.13,FRONT-0.1); dm.castShadow=true; G.add(dm);
      G.add(box(1.36,0.1,0.14,M.concrete,dx,2.34,FRONT-0.35));
    }
    for(const y of [3.7,6.8,9.9]) G.add(box(w,0.12,0.14,M.concrete,cx,y,FRONT-0.37));
    G.add(box(w,0.45,0.22,M.plasterPale,cx,h+0.22,FRONT-0.36));
    waterTank(x0+3.0,h+0.2,FRONT+3.2);
    dish(x0+6.0,h+0.8,FRONT+2.0,0.7,0.5);
    dish(x0+11.0,h+0.7,FRONT+2.8,0.55,-0.4);
    drainPipe(x1-0.6,h);
  }

  // =========================================================
  // SOUTH SIDE: wall, palms, low houses
  // =========================================================
  {
    const wz=-5.8;
    G.add(box(56,2.3,0.3,M.plasterWhite,-2,1.15,wz));
    G.add(box(56,0.12,0.42,M.concrete,-2,2.36,wz));
    const gate=box(2.6,2.0,0.1,M.rust,15.5,1.0,wz-0.06); G.add(gate);
    G.add(box(0.22,2.4,0.36,M.concrete,16.9,1.2,wz));
    G.add(box(0.22,2.4,0.36,M.concrete,14.1,1.2,wz));
    G.add(box(18,3.6,8,M.plasterOchre,-8,1.8,-10));
    G.add(box(18.4,0.3,8.4,M.concrete,-8,3.7,-10));
    const palm=(x,z,s)=>{
      const g=new THREE.Group();
      const trunk=cyl(0.12*s,0.23*s,4.8*s,M.bark,12);
      trunk.position.y=2.4*s; g.add(trunk);
      for(let i=0;i<12;i++){
        const fr=new THREE.Mesh(new THREE.PlaneGeometry(3.0*s,0.82*s,14,1),M.frond);
        const p=fr.geometry.attributes.position;
        for(let k=0;k<p.count;k++){
          const t=(p.getX(k)+1.5*s)/(3.0*s);
          p.setY(k,p.getY(k)*(1-0.85*t));
          p.setZ(k,-1.5*s*t*t+0.2*Math.sin(t*3));
        }
        fr.geometry.computeVertexNormals();
        fr.position.y=4.75*s;
        fr.rotation.y=i/12*Math.PI*2;
        fr.rotation.z=0.12+((i%3)*0.12);
        g.add(fr);
      }
      g.position.set(x,0,z);
      g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
      G.add(g);
    };
    palm(-2.0,-6.6,1.12);
    palm(20.0,-7.0,0.95);
    palm(6.5,-9.5,0.85);
  }

  // =========================================================
  // STREET FURNITURE
  // =========================================================
  // utility pole + wires
  {
    const x=6.9,z=5.4;
    const g=new THREE.Group();
    g.add(cyl(0.1,0.14,8.4,M.concrete,12).translateY(4.2));
    g.add(box(1.7,0.08,0.08,M.darkMetal,0,7.6,0));
    g.add(box(1.2,0.07,0.07,M.darkMetal,0,7.0,0));
    for(const dx of [-0.8,-0.3,0.3,0.8]) g.add(cyl(0.035,0.045,0.12,M.paintedMetal,8).translateX(dx).translateY(7.7));
    g.add(box(0.42,0.7,0.34,M.darkMetal,0.3,6.1,0.1));
    g.position.set(x,0,z);
    g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
    G.add(g);
    const wire=(a,b,sag,rad)=>{
      const mid=a.clone().add(b).multiplyScalar(0.5); mid.y-=sag;
      const cur=new THREE.CatmullRomCurve3([a,mid,b]);
      const m=new THREE.Mesh(new THREE.TubeGeometry(cur,18,rad,5,false),M.darkMetal);
      m.castShadow=true; G.add(m);
    };
    wire(V(x-0.8,7.7,z),V(-2.9,7.5,FRONT+0.2),0.5,0.013);
    wire(V(x-0.3,7.7,z),V(-2.9,7.0,FRONT+0.2),0.7,0.012);
    wire(V(x+0.8,7.7,z),V(11.0,9.6,FRONT+0.2),0.9,0.012);
    wire(V(x,7.1,z),V(-20,7.7,FRONT+0.2),1.5,0.011);
    wire(V(x-0.8,7.6,z),V(-6,6.5,z-0.4),1.2,0.011);
  }
  // tyres, bin, chair, gas cylinder
  {
    const t1=new THREE.Mesh(new THREE.TorusGeometry(0.31,0.105,8,18),M.rubber);
    t1.rotation.x=Math.PI/2; t1.position.set(-4.2,WALK_TOP+0.11,6.2); t1.castShadow=true; G.add(t1);
    const t2=t1.clone(); t2.position.set(-4.45,WALK_TOP+0.33,6.25); t2.rotation.z=0.3; G.add(t2);
    const bin=cyl(0.33,0.29,0.9,M.darkMetal,14); bin.position.set(-7.4,WALK_TOP+0.45,6.4); G.add(bin);
    const gas=cyl(0.18,0.18,0.6,M.paintedMetal,14); gas.position.set(-2.6,WALK_TOP+0.3,6.4); G.add(gas);
    G.add(cyl(0.055,0.055,0.12,M.darkMetal,8).translateX(-2.6).translateY(WALK_TOP+0.66).translateZ(6.4));
  }
  // drain grate + manhole
  {
    const g=new THREE.Group();
    g.add(box(0.7,0.02,0.42,M.darkMetal,0,0.012,0));
    for(let i=0;i<6;i++) g.add(box(0.06,0.03,0.38,M.concrete,-0.28+i*0.11,0.024,0));
    g.position.set(2.2,0.014,4.5); G.add(g);
    const man=new THREE.Mesh(new THREE.CylinderGeometry(0.4,0.4,0.03,20),new THREE.MeshStandardMaterial({color:0x30302f,roughness:0.85,metalness:0.4}));
    man.position.set(4.6,0.014,1.2); man.receiveShadow=true; G.add(man);
  }

  // =========================================================
  // DISTANT SKYLINE + MINARET
  // =========================================================
  {
    const hazeA=new THREE.MeshBasicMaterial({color:0xd3bda1,transparent:true,opacity:0.75,fog:true});
    const hazeB=new THREE.MeshBasicMaterial({color:0xdfcab0,transparent:true,opacity:0.55,fog:true});
    for(let i=0;i<10;i++){
      const w=7+R()*11,h=5+R()*13;
      const b=new THREE.Mesh(new THREE.PlaneGeometry(w,h),i%2?hazeA:hazeB);
      b.position.set(-34+i*9+R()*3,h/2,64+R()*16); G.add(b);
    }
    const mt=new THREE.Group();
    mt.add(cyl(0.85,1.05,17,new THREE.MeshBasicMaterial({color:0xc3ae92,transparent:true,opacity:0.8}),12).translateY(8.5));
    mt.add(cyl(1.45,1.45,0.8,new THREE.MeshBasicMaterial({color:0xc3ae92,transparent:true,opacity:0.8}),12).translateY(14.2));
    const dome=new THREE.Mesh(new THREE.SphereGeometry(1.0,14,10,0,Math.PI*2,0,Math.PI/2),new THREE.MeshBasicMaterial({color:0xc3ae92,transparent:true,opacity:0.8}));
    dome.position.y=17; mt.add(dome);
    mt.position.set(24,0,72); G.add(mt);
  }

  // contact shadow along the building base
  {
    const c=cvs(64,64),x=c.getContext('2d');
    const g=x.createLinearGradient(0,0,0,64);
    g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,0.55)');
    x.fillStyle=g;x.fillRect(0,0,64,64);
    const m=new THREE.MeshBasicMaterial({map:texFrom(c,{repeat:[1,1]}),transparent:true,depthWrite:false,opacity:0.85});
    const plane=new THREE.Mesh(new THREE.PlaneGeometry(52,0.9),m);
    plane.rotation.x=-Math.PI/2; plane.position.set(4,WALK_TOP+0.004,6.95); G.add(plane);
  }

  return {mats:M,group:G};
}

import * as THREE from 'three';
import {build as buildMats} from './materials.js';
import {cvs,texFrom} from './tex.js';

function roundedRect(w,d,r){
  const s=new THREE.Shape();
  s.moveTo(-w/2+r,-d/2);
  s.lineTo(w/2-r,-d/2); s.quadraticCurveTo(w/2,-d/2,w/2,-d/2+r);
  s.lineTo(w/2,d/2-r); s.quadraticCurveTo(w/2,d/2,w/2-r,d/2);
  s.lineTo(-w/2+r,d/2); s.quadraticCurveTo(-w/2,d/2,-w/2,d/2-r);
  s.lineTo(-w/2,-d/2+r); s.quadraticCurveTo(-w/2,-d/2,-w/2+r,-d/2);
  return s;
}

function shell(w,d,h,r,bevel=0.006){
  const g=new THREE.ExtrudeGeometry(roundedRect(w,d,r),{depth:h,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:10});
  g.rotateX(-Math.PI/2); g.center();
  return g;
}

function taperBox(len,h,w,taper){
  const g=new THREE.BoxGeometry(len,h,w,6,1,1);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i);
    const t=(x+len/2)/len;
    const k=1-taper*t;
    p.setY(i,p.getY(i)*k);
    p.setZ(i,p.getZ(i)*k);
  }
  g.computeVertexNormals();
  return g;
}

function bladeGeometry(len,chord){
  const g=new THREE.PlaneGeometry(len,chord,10,2);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i);
    const t=(x+len/2)/len;
    const twist=-0.34*t;
    const yy=y*Math.cos(twist);
    const zz=y*Math.sin(twist)+0.012*Math.sin(t*Math.PI)*0.5;
    p.setY(i,yy);
    p.setZ(i,zz);
  }
  g.computeVertexNormals();
  return g;
}

function blurTexture(){
  const s=128,c=cvs(s,s),x=c.getContext('2d');
  const g=x.createRadialGradient(s/2,s/2,s*0.08,s/2,s/2,s/2);
  g.addColorStop(0,'rgba(210,220,235,0.0)');
  g.addColorStop(0.55,'rgba(215,225,240,0.22)');
  g.addColorStop(0.92,'rgba(225,235,250,0.34)');
  g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=g;x.beginPath();x.arc(s/2,s/2,s/2,0,7);x.fill();
  return texFrom(c,{repeat:[1,1]});
}

export function buildDrone(){
  const M=buildMats();
  const G=new THREE.Group();

  // ---------- central body ----------
  const body=new THREE.Mesh(shell(0.135,0.235,0.052,0.038),M.droneShell); G.add(body);
  const canopy=new THREE.Mesh(shell(0.115,0.175,0.026,0.032),M.droneShell);
  canopy.position.y=0.036; G.add(canopy);
  for(let i=0;i<4;i++){
    const v=new THREE.Mesh(new THREE.BoxGeometry(0.072,0.006,0.012),M.rubber);
    v.position.set(0,0.049,-0.045+i*0.03); G.add(v);
  }
  const bat=new THREE.Mesh(shell(0.105,0.175,0.032,0.018),M.droneShell);
  bat.position.y=-0.042; G.add(bat);
  for(let i=0;i<5;i++){
    const rib=new THREE.Mesh(new THREE.BoxGeometry(0.108,0.008,0.006),M.rubber);
    rib.position.set(0,-0.055,-0.06+i*0.03); G.add(rib);
  }
  const latch=new THREE.Mesh(new THREE.BoxGeometry(0.03,0.012,0.02),M.alu);
  latch.position.set(0,-0.03,-0.1); G.add(latch);

  // ---------- arms ----------
  const motorPos=[[0.135,0.135],[-0.135,0.135],[0.135,-0.135],[-0.135,-0.135]];
  for(const [mx,mz] of motorPos){
    const len=Math.hypot(mx,mz)-0.02;
    const arm=new THREE.Mesh(taperBox(len,0.016,0.030,0.35),M.carbon);
    arm.position.set(mx*0.5,0.006,mz*0.5);
    arm.rotation.y=Math.atan2(-mz,mx);
    G.add(arm);
    const clamp=new THREE.Mesh(new THREE.CylinderGeometry(0.021,0.021,0.02,14),M.motorMetal);
    clamp.position.set(mx*0.86,0.008,mz*0.86); G.add(clamp);
  }

  // ---------- motors + props ----------
  const blurTex=blurTexture();
  const propMat=new THREE.MeshStandardMaterial({map:M.prop.map,normalMap:M.prop.normalMap,roughness:0.42,metalness:0.3,side:THREE.DoubleSide,color:0x20242a});
  const blurMat=new THREE.MeshBasicMaterial({map:blurTex,transparent:true,opacity:0.07,depthWrite:false,side:THREE.DoubleSide});
  let k=0;
  for(const [mx,mz] of motorPos){
    const mp=new THREE.Group();
    mp.position.set(mx,0.018,mz);
    const base=new THREE.Mesh(new THREE.CylinderGeometry(0.0225,0.024,0.018,18),M.motorMetal); mp.add(base);
    const ring=new THREE.Mesh(new THREE.CylinderGeometry(0.0235,0.0235,0.005,18),M.redAnodized);
    ring.position.y=0.011; mp.add(ring);
    const bell=new THREE.Mesh(new THREE.CylinderGeometry(0.019,0.021,0.016,18),M.motorMetal);
    bell.position.y=0.021; mp.add(bell);
    for(let i=0;i<8;i++){
      const fin=new THREE.Mesh(new THREE.BoxGeometry(0.004,0.014,0.004),M.motorMetal);
      const a=i/8*Math.PI*2;
      fin.position.set(Math.cos(a)*0.0195,0.021,Math.sin(a)*0.0195);
      mp.add(fin);
    }
    const shaft=new THREE.Mesh(new THREE.CylinderGeometry(0.004,0.004,0.014,8),M.alu);
    shaft.position.y=0.034; mp.add(shaft);
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(0.013,0.014,0.008,14),M.motorMetal);
    hub.position.y=0.038; mp.add(hub);
    const dir=(k%2===0)?1:-1;
    for(let b=0;b<2;b++){
      const bl=new THREE.Mesh(bladeGeometry(0.098,0.021),propMat);
      bl.position.set(0,0.039,0);
      bl.rotation.y=b*Math.PI+0.25*dir;
      mp.add(bl);
    }
    const disc=new THREE.Mesh(new THREE.CircleGeometry(0.099,28),blurMat);
    disc.rotation.x=-Math.PI/2; disc.position.y=0.038; mp.add(disc);
    for(let i=0;i<3;i++){
      const a=i/3*Math.PI*2;
      const sc=new THREE.Mesh(new THREE.CylinderGeometry(0.0022,0.0022,0.003,6),M.alu);
      sc.position.set(Math.cos(a)*0.017,0.013,Math.sin(a)*0.017); mp.add(sc);
    }
    G.add(mp); k++;
  }

  // ---------- landing gear ----------
  for(const [sx,sz] of [[0.055,0.075],[-0.055,0.075],[0.055,-0.075],[-0.055,-0.075]]){
    const leg=new THREE.Mesh(new THREE.CylinderGeometry(0.005,0.0045,0.075,8),M.carbon);
    leg.position.set(sx,-0.055,sz);
    leg.rotation.z=sx>0?-0.16:0.16;
    leg.rotation.x=sz>0?-0.12:0.12;
    G.add(leg);
  }
  for(const sx of [0.072,-0.072]){
    const skid=new THREE.Mesh(new THREE.CylinderGeometry(0.0055,0.0055,0.19,10),M.rubber);
    skid.rotation.x=Math.PI/2;
    skid.position.set(sx,-0.092,0);
    G.add(skid);
    for(const sz of [0.07,-0.07]){
      const foot=new THREE.Mesh(new THREE.CylinderGeometry(0.008,0.008,0.014,8),M.rubber);
      foot.position.set(sx,-0.1,sz); G.add(foot);
    }
  }

  // ---------- gimbal camera ----------
  {
    const g=new THREE.Group();
    g.position.set(0,-0.026,0.115);
    for(const sx of [-0.026,0.026]){
      const armY=new THREE.Mesh(new THREE.BoxGeometry(0.008,0.05,0.012),M.motorMetal);
      armY.position.set(sx,0.0,0); g.add(armY);
    }
    const bar=new THREE.Mesh(new THREE.CylinderGeometry(0.005,0.005,0.052,8),M.motorMetal);
    bar.rotation.z=Math.PI/2; bar.position.y=0.025; g.add(bar);
    const ball=new THREE.Mesh(new THREE.SphereGeometry(0.0235,22,16),M.droneShell);
    g.add(ball);
    const barrel=new THREE.Mesh(new THREE.CylinderGeometry(0.0135,0.0145,0.018,20),M.lensHood);
    barrel.rotation.x=Math.PI/2; barrel.position.z=0.021; g.add(barrel);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(0.0142,0.0018,8,20),M.alu);
    ring.position.z=0.03; g.add(ring);
    const glass=new THREE.Mesh(new THREE.CircleGeometry(0.0125,22),M.lensGlass);
    glass.position.z=0.0305; g.add(glass);
    const inner=new THREE.Mesh(new THREE.CircleGeometry(0.0075,18),new THREE.MeshStandardMaterial({color:0x050a14,roughness:0.02,metalness:0.9,envMapIntensity:2.6}));
    inner.position.z=0.0307; g.add(inner);
    const hood=new THREE.Mesh(new THREE.CylinderGeometry(0.017,0.016,0.012,20,1,true),M.lensHood);
    hood.rotation.x=Math.PI/2; hood.position.z=0.036; g.add(hood);
    G.add(g);
    const mount=new THREE.Mesh(new THREE.BoxGeometry(0.04,0.012,0.03),M.motorMetal);
    mount.position.set(0,-0.03,0.09); G.add(mount);
  }

  // ---------- GPS puck + antennas ----------
  {
    const puck=new THREE.Mesh(new THREE.CylinderGeometry(0.017,0.017,0.008,18),M.droneShell);
    puck.position.set(0,0.055,-0.055); G.add(puck);
    const puckTop=new THREE.Mesh(new THREE.CylinderGeometry(0.013,0.015,0.004,18),M.rubber);
    puckTop.position.set(0,0.06,-0.055); G.add(puckTop);
    for(const sx of [-0.03,0.03]){
      const ant=new THREE.Mesh(new THREE.CylinderGeometry(0.0022,0.0032,0.085,6),M.rubber);
      ant.position.set(sx,0.03,-0.1);
      ant.rotation.x=0.7; ant.rotation.z=sx>0?0.25:-0.25;
      G.add(ant);
    }
  }

  // ---------- LEDs ----------
  {
    const ledF=new THREE.Mesh(new THREE.SphereGeometry(0.0055,10,8),M.ledGreen);
    ledF.position.set(0.0,0.002,0.108); G.add(ledF);
    for(const sx of [0.135,-0.135]){
      const l=new THREE.Mesh(new THREE.SphereGeometry(0.005,10,8),M.ledRed);
      l.position.set(sx,0.0,-0.135); G.add(l);
    }
    const glow=new THREE.PointLight(0x39ff88,0.12,0.3,2);
    glow.position.set(0,0,0.1); G.add(glow);
  }

  // ---------- decal ----------
  {
    const c=cvs(256,64),x=c.getContext('2d');
    x.fillStyle='#c9ced6';x.font='bold 34px system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';
    x.fillText('SX-4  RECON',128,34);
    const t=texFrom(c,{repeat:[1,1]});
    const dm=new THREE.MeshBasicMaterial({map:t,transparent:true,opacity:0.7});
    const d=new THREE.Mesh(new THREE.PlaneGeometry(0.06,0.015),dm);
    d.position.set(0,0.012,-0.118); d.rotation.y=Math.PI; G.add(d);
  }

  G.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  return G;
}

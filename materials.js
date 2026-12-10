import * as THREE from 'three';
import {surface,texFrom,cvs,rng,stdMat} from './tex.js';
import {photoify} from './photo.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;

export function build(){
  const M={};

  // ---------------- ground ----------------
  M.asphalt=stdMat(surface({
    seed:11,size:512,repeat:[14,2.6],normalStrength:1.4,
    color:(u,v,n)=>{const g=n(u*9,v*9,5);const agg=n(u*70,v*70,2);
      let base=88+34*g;
      if(agg>0.74) base+=38*(agg-0.74)*3;
      const patch=n(u*2.2,v*2.2,3);
      if(patch>0.62) base*=1.10;
      const crack=Math.abs(n(u*5,v*5,4)-0.5);
      if(crack<0.006) base*=0.82;
      return [base*1.0,base*0.99,base*0.97];
    },
    height:(u,v,n)=>{const a=n(u*70,v*70,2);const g=n(u*9,v*9,5);return 0.35+0.5*a+0.15*g;},
    rough:(u,v,n)=>0.82+0.15*n(u*20,v*20,3),
    decorate:(cx,hx,rx,size,n)=>{
      const r=rng(31);
      // oil stains
      for(let i=0;i<7;i++){const x=r()*size,y=r()*size,rad=12+r()*40;
        const g=cx.createRadialGradient(x,y,0,x,y,rad);
        g.addColorStop(0,'rgba(20,20,22,0.28)');g.addColorStop(1,'rgba(20,20,22,0)');
        cx.fillStyle=g;cx.beginPath();cx.arc(x,y,rad,0,7);cx.fill();}
      // tar seams
      cx.strokeStyle='rgba(20,20,22,0.55)';hx.strokeStyle='rgba(0,0,0,0.8)';
      for(let i=0;i<3;i++){cx.lineWidth=2+r()*3;hx.lineWidth=cx.lineWidth;
        cx.beginPath();hx.beginPath();let x=r()*size,y=0;
        cx.moveTo(x,y);hx.moveTo(x,y);
        for(let k=0;k<20;k++){x+=(r()-0.5)*30;y+=size/20;cx.lineTo(x,y);hx.lineTo(x,y);}
        cx.stroke();hx.stroke();}
    }
  }),{color:0xffffff,roughness:0.94,metalness:0.0});

  M.paver=stdMat(surface({
    seed:5,size:512,repeat:[8,3],normalStrength:2.2,
    color:(u,v,n)=>{
      const gx=u*8%1, gy=v*8%1;
      const grout=(gx<0.05||gy<0.05)?0.55:1.0;
      const id=Math.floor(u*8)*13+Math.floor(v*8)*7;
      const tint=0.88+((id*37)%11)/40;
      const base=(150+18*n(u*6,v*6,4))*tint*grout;
      return [base*1.02,base*0.99,base*0.93];
    },
    height:(u,v,n)=>{const gx=u*8%1,gy=v*8%1;const grout=(gx<0.05||gy<0.05)?0.1:0.85;return grout*(0.8+0.3*n(u*30,v*30,3));},
    rough:(u,v,n)=>0.85+0.1*n(u*10,v*10,2)
  }),{roughness:0.9,metalness:0});

  M.sand=stdMat(surface({
    seed:19,size:512,repeat:[6,6],normalStrength:1.6,
    color:(u,v,n)=>{const g=n(u*14,v*14,4),s=n(u*90,v*90,2);
      const base=176+26*g+16*(s-0.5);
      return [base*1.05,base*0.93,base*0.74];},
    height:(u,v,n)=>0.5+0.25*n(u*90,v*90,2)+0.25*n(u*14,v*14,4),
    rough:()=>0.97
  }),{roughness:0.98,metalness:0});

  // ---------------- walls ----------------
  const plaster=(seed,base,rep)=>stdMat(surface({
    seed,size:512,repeat:rep,normalStrength:3.8,
    color:(u,v,n)=>{
      const big=n(u*3.5,v*3.5,5);
      const fine=n(u*40,v*40,3);
      let k=0.60+0.52*big+0.09*(fine-0.5);
      // vertical grime streaks
      const streak=n(u*22,v*1.6,4);
      if(streak>0.58) k*=1-0.45*(streak-0.58);
      // dirt rising from the ground
      const dirt=clamp(1-v*4.0,0,1);
      k*=1-0.42*dirt*dirt;
      // patch repairs
      const patch=n(u*1.6,v*1.6,3);
      if(patch>0.66) k*=0.88;
      return [clamp(base[0]*k,0,255),clamp(base[1]*k,0,255),clamp(base[2]*k,0,255)];
    },
    height:(u,v,n)=>{const fine=n(u*40,v*40,3);const big=n(u*3.5,v*3.5,5);return 0.45+0.35*fine+0.2*big;},
    rough:(u,v,n)=>0.9+0.08*n(u*8,v*8,2),
    decorate:(cx,hx,rx,size,n)=>{
      const r=rng(seed+3);
      // cracks
      cx.strokeStyle='rgba(40,36,32,0.28)';hx.strokeStyle='rgba(0,0,0,0.85)';
      for(let i=0;i<3;i++){
        let x=r()*size,y=r()*size;cx.lineWidth=hx.lineWidth=1+r()*1.4;
        cx.beginPath();hx.beginPath();cx.moveTo(x,y);hx.moveTo(x,y);
        for(let k=0;k<26;k++){x+=(r()-0.5)*22;y+=(r()-0.35)*22;cx.lineTo(x,y);hx.lineTo(x,y);}
        cx.stroke();hx.stroke();
      }
      // damp patches
      for(let i=0;i<3;i++){const x=r()*size,y=r()*size,rad=14+r()*34;
        const g=cx.createRadialGradient(x,y,0,x,y,rad);
        g.addColorStop(0,'rgba(60,52,44,0.07)');g.addColorStop(1,'rgba(60,52,44,0)');
        cx.fillStyle=g;cx.beginPath();cx.arc(x,y,rad,0,7);cx.fill();}
    }
  }),{roughness:0.94,metalness:0});
  M.plasterOchre=plaster(3,[176,140,98],[0.5,0.5]);
  M.plasterPale=plaster(8,[150,152,148],[0.5,0.5]);
  M.plasterWhite=plaster(21,[188,178,160],[0.5,0.5]);

  M.brick=stdMat(surface({
    seed:44,size:512,repeat:[2,2],normalStrength:3,
    color:(u,v,n)=>{
      const rows=16, cols=8;
      const fy=v*rows, row=Math.floor(fy);
      const off=(row%2)*0.5;
      const fx=(u*cols+off); const col=Math.floor(fx);
      const my=fy-row, mx=fx-col;
      const mortar=(mx<0.06||my<0.16);
      const id=(row*31+col*17)%23;
      if(mortar){const g=150+20*n(u*40,v*40,3);return [g*1.0,g*0.96,g*0.9];}
      const base=110+id*2.2+18*n(u*20,v*20,4);
      return [base*1.25,base*0.78,base*0.62];
    },
    height:(u,v,n)=>{const rows=16,cols=8;const fy=v*rows,row=Math.floor(fy);const off=(row%2)*0.5;
      const fx=(u*cols+off);const my=fy-row,mx=fx-Math.floor(fx);
      return (mx<0.06||my<0.16)?0.15:0.8+0.15*n(u*30,v*30,3);},
    rough:()=>0.95
  }),{roughness:0.95,metalness:0});

  M.concrete=stdMat(surface({
    seed:63,size:256,repeat:[2,2],normalStrength:1.6,
    color:(u,v,n)=>{const g=n(u*8,v*8,4);const base=150+22*g;return [base*1.01,base,base*0.96];},
    height:(u,v,n)=>0.5+0.3*n(u*40,v*40,3),
    rough:()=>0.92
  }),{roughness:0.92,metalness:0});

  // ---------------- wood / metal / glass ----------------
  M.woodDoor=stdMat(surface({
    seed:77,size:256,repeat:[1,1],normalStrength:2.4,
    color:(u,v,n)=>{const grain=n(u*3,v*40,4);const base=96+40*grain;
      const plank=Math.abs(((u*5)%1)-0.5);
      return [base*1.15,base*0.82,base*0.6];},
    height:(u,v,n)=>0.5+0.4*n(u*3,v*50,3),
    rough:()=>0.7
  }),{roughness:0.72,metalness:0.05});

  M.rust=stdMat(surface({
    seed:88,size:256,repeat:[2,2],normalStrength:2,
    color:(u,v,n)=>{const g=n(u*7,v*7,4);const s=n(u*30,v*30,3);
      const rust=clamp((g-0.4)*2.2,0,1);
      const base=mix(96,150,rust);
      return [base*(1.0+0.1*s),base*(0.52+0.2*s),base*(0.38+0.15*s)];},
    height:(u,v,n)=>0.4+0.4*n(u*30,v*30,3),
    rough:(u,v,n)=>0.7+0.25*n(u*12,v*12,2)
  }),{roughness:0.85,metalness:0.55});

  M.darkMetal=new THREE.MeshStandardMaterial({color:0x3a3d40,roughness:0.55,metalness:0.75});
  M.paintedMetal=stdMat(surface({
    seed:91,size:256,repeat:[1,1],normalStrength:1.2,
    color:(u,v,n)=>{const g=n(u*5,v*5,4);const s=n(u*50,v*50,2);
      const chip=s>0.86?1:0;const base=118+18*g;
      return chip?[104,86,70]:[base*0.72,base*0.86,base*0.84];},
    rough:()=>0.6
  }),{roughness:0.62,metalness:0.35});

  {
    const s=256,c=cvs(s,s),x=c.getContext('2d');
    const g=x.createLinearGradient(0,0,s*0.3,s);
    g.addColorStop(0,'#93a8bd');g.addColorStop(0.3,'#5c7488');g.addColorStop(0.52,'#22303c');g.addColorStop(1,'#111a22');
    x.fillStyle=g;x.fillRect(0,0,s,s);
    x.globalAlpha=0.4;x.fillStyle='#d3dde6';
    x.beginPath();x.moveTo(0,s*0.1);x.lineTo(s,s*0.5);x.lineTo(s,s*0.68);x.lineTo(0,s*0.28);x.closePath();x.fill();
    x.globalAlpha=1;
    const t=texFrom(c,{repeat:[1,1]});
    M.glassWindow=new THREE.MeshStandardMaterial({map:t,roughness:0.09,metalness:0.45,envMapIntensity:1.5});
  }
  M.windowFrame=new THREE.MeshStandardMaterial({color:0x8b9196,roughness:0.45,metalness:0.8,envMapIntensity:1.0});
  M.glassDark=new THREE.MeshStandardMaterial({color:0x10161c,roughness:0.15,metalness:0.2,envMapIntensity:1.0});
  M.interiorDark=new THREE.MeshStandardMaterial({color:0x14100c,roughness:1,metalness:0});

  M.shutter=stdMat(surface({
    seed:99,size:256,repeat:[1,1],normalStrength:3,
    color:(u,v,n)=>{
      const slat=Math.abs(((v*18)%1)-0.5);
      const shade=0.55+0.55*slat;
      const base=(120+16*n(u*8,v*8,3))*shade;
      return [base*0.78,base*0.9,base*0.86];},
    height:(u,v)=>{const slat=Math.abs(((v*18)%1)-0.5);return 0.2+slat*0.8;},
    rough:()=>0.55
  }),{roughness:0.6,metalness:0.25});

  // ---------------- fabric ----------------
  function fabric(seed,cols,rep){
    return stdMat(surface({
      seed,size:256,repeat:rep,normalStrength:1.6,
      color:(u,v,n)=>{
        const stripe=Math.floor(u*8)%2;
        const c=stripe?cols[0]:cols[1];
        const fold=0.8+0.35*Math.sin(u*Math.PI*14)*0.5+0.15*n(u*3,v*20,3);
        const grime=1-0.25*clamp((v-0.75)*4,0,1);
        return [clamp(c[0]*fold*grime,0,255),clamp(c[1]*fold*grime,0,255),clamp(c[2]*fold*grime,0,255)];
      },
      height:(u,v,n)=>0.5+0.35*Math.sin(u*Math.PI*14)+0.15*n(u*8,v*8,3),
      rough:()=>0.9
    }),{roughness:0.92,metalness:0,side:THREE.DoubleSide});
  }
  M.awning=fabric(101,[186,58,44],[226,214,188],[1,1]);
  M.awning.side=THREE.DoubleSide; M.awning.envMapIntensity=0.35;
  M.awning.emissive=new THREE.Color(0x9a5a3a); M.awning.emissiveIntensity=0.55;
  M.cloth1=fabric(102,[214,206,192],[198,110,96],[1,1]);
  M.cloth2=fabric(103,[64,96,132],[226,222,210],[1,1]);
  M.cloth3=fabric(104,[186,168,120],[210,204,188],[1,1]);

  // ---------------- palm ----------------
  M.bark=stdMat(surface({
    seed:111,size:256,repeat:[1,4],normalStrength:2.6,
    color:(u,v,n)=>{const ring=Math.abs(((v*14)%1)-0.5);const base=86+34*ring+16*n(u*10,v*10,3);
      return [base*1.05,base*0.88,base*0.68];},
    height:(u,v)=>{const ring=Math.abs(((v*14)%1)-0.5);return 0.25+ring*0.75;},
    rough:()=>0.95
  }),{roughness:0.95,metalness:0});

  // palm frond alpha texture
  {
    const s=256,c=cvs(s,s),x=c.getContext('2d');
    x.clearRect(0,0,s,s);
    x.strokeStyle='#2f4a22';x.lineWidth=3;
    x.beginPath();x.moveTo(4,s*0.5);x.lineTo(s-4,s*0.5);x.stroke();
    const r=rng(7);
    for(let i=0;i<70;i++){
      const t=i/70; const px=6+t*(s-14);
      const len=(1-Math.abs(t-0.35)*1.3)*s*0.42*(0.7+r()*0.5);
      const dir=i%2?1:-1;
      const g=x.createLinearGradient(px,s*0.5,px+len*0.25,s*0.5+dir*len);
      g.addColorStop(0,'#3a5a26');g.addColorStop(1,'#6d8c3a');
      x.strokeStyle=g;x.lineWidth=2.2;
      x.beginPath();x.moveTo(px,s*0.5);
      x.quadraticCurveTo(px+len*0.1,s*0.5+dir*len*0.6,px+len*0.22,s*0.5+dir*len);
      x.stroke();
    }
    const t=texFrom(c,{repeat:[1,1]});
    M.frond=new THREE.MeshStandardMaterial({map:t,transparent:true,alphaTest:0.35,side:THREE.DoubleSide,roughness:0.85,metalness:0,color:0x9aa86a});
  }

  // ---------------- drone materials ----------------
  M.droneShell=stdMat(surface({
    seed:201,size:512,repeat:[1,1],normalStrength:1.1,
    color:(u,v,n)=>{
      const g=n(u*6,v*6,4);
      const scratch=n(u*60,v*60,2);
      let base=42+6*g;
      // panel lines
      const px=Math.abs(((u*3)%1)-0.5), py=Math.abs(((v*4)%1)-0.5);
      if(px>0.487||py>0.487) base*=0.55;
      // rivets
      const rx=(u*12)%1-0.5, ry=(v*16)%1-0.5;
      if(Math.hypot(rx,ry)<0.045) base*=1.5;
      if(scratch>0.93) base*=1.35;
      return [base*0.95,base*0.98,base*1.05];
    },
    height:(u,v,n)=>{
      const px=Math.abs(((u*3)%1)-0.5), py=Math.abs(((v*4)%1)-0.5);
      let h=0.55+0.15*n(u*30,v*30,3);
      if(px>0.487||py>0.487) h=0.15;
      const rx=(u*12)%1-0.5, ry=(v*16)%1-0.5;
      if(Math.hypot(rx,ry)<0.045) h=0.95;
      return h;
    },
    rough:(u,v,n)=>0.42+0.12*n(u*20,v*20,2)
  }),{roughness:0.45,metalness:0.35,envMapIntensity:1.1});

  M.carbon=stdMat(surface({
    seed:301,size:256,repeat:[2,2],normalStrength:1.4,
    color:(u,v,n)=>{
      const cx=Math.floor(u*16),cy=Math.floor(v*16);
      const tw=(cx+cy)%2;
      const dir=((cx%2)+(cy%2))%2;
      const base=dir?34:26;
      const sheen=dir?1.35:0.85;
      return [base*0.9*sheen,base*0.95*sheen,base*1.1*sheen];
    },
    height:(u,v)=>{const cx=Math.floor(u*16),cy=Math.floor(v*16);return ((cx%2)+(cy%2))%2?0.75:0.35;},
    rough:(u,v,n)=>0.3+0.1*n(u*40,v*40,2)
  }),{roughness:0.34,metalness:0.45,envMapIntensity:1.3});

  M.alu=new THREE.MeshStandardMaterial({color:0x8f969c,roughness:0.3,metalness:1.0,envMapIntensity:1.4});
  M.motorMetal=new THREE.MeshStandardMaterial({color:0x2b2e33,roughness:0.38,metalness:0.95,envMapIntensity:1.3});
  M.redAnodized=new THREE.MeshStandardMaterial({color:0x8d2a22,roughness:0.32,metalness:0.9,envMapIntensity:1.2});
  M.rubber=new THREE.MeshStandardMaterial({color:0x14161a,roughness:0.92,metalness:0});
  M.prop=new THREE.MeshStandardMaterial({color:0x1d2126,roughness:0.42,metalness:0.25,side:THREE.DoubleSide,envMapIntensity:1.2});
  M.lensGlass=new THREE.MeshStandardMaterial({color:0x0a1220,roughness:0.03,metalness:0.6,envMapIntensity:2.2});
  M.ledGreen=new THREE.MeshStandardMaterial({color:0x39ff88,emissive:0x2bff77,emissiveIntensity:3.0,roughness:0.4});
  M.ledRed=new THREE.MeshStandardMaterial({color:0xff3a2e,emissive:0xff2a1e,emissiveIntensity:2.6,roughness:0.4});
  M.lensHood=new THREE.MeshStandardMaterial({color:0x17191d,roughness:0.5,metalness:0.4});

  // sign board
  for(const k of ['asphalt','paver','sand','plasterOchre','plasterPale','plasterWhite','brick','concrete','woodDoor','rust','paintedMetal','shutter','awning','cloth1','cloth2','cloth3','bark']) if(M[k]) M[k].envMapIntensity=0.35;
  M.sign=null; // built in street with text
  M.bulb=new THREE.MeshStandardMaterial({color:0xfff0c0,emissive:0xffd98a,emissiveIntensity:2.2,roughness:0.4});
  M.shopGlow=new THREE.MeshStandardMaterial({color:0x241a10,emissive:0xd98f45,emissiveIntensity:0.62,roughness:0.95});

  photoify(M);
  return M;
}

export function signTexture(text,sub,opts={}){
  const w=1024,h=256,c=cvs(w,h),x=c.getContext('2d');
  const bg=opts.bg||'#0d6b64';
  x.fillStyle=bg;x.fillRect(0,0,w,h);
  // painted border
  x.strokeStyle='#e8dfc8';x.lineWidth=10;x.strokeRect(16,16,w-32,h-32);
  x.fillStyle='#f2ead4';
  x.textAlign='center';x.textBaseline='middle';
  x.font='bold 108px "Noto Sans Arabic","Noto Naskh Arabic",system-ui,sans-serif';
  x.fillText(text,w/2,h*0.44);
  x.font='bold 46px "Noto Sans Arabic",system-ui,sans-serif';
  x.fillStyle='#d8cbaa';
  x.fillText(sub,w/2,h*0.79);
  // weathering
  const r=rng(opts.seed||5);
  x.globalCompositeOperation='destination-out';
  for(let i=0;i<260;i++){
    const px=r()*w,py=r()*h,rad=1+r()*7;
    x.globalAlpha=0.10+r()*0.35;
    x.beginPath();x.arc(px,py,rad,0,7);x.fill();
  }
  x.globalAlpha=1;x.globalCompositeOperation='source-over';
  const g=x.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'rgba(255,240,200,0.10)');g.addColorStop(1,'rgba(0,0,0,0.22)');
  x.fillStyle=g;x.fillRect(0,0,w,h);
  return texFrom(c,{repeat:[1,1]});
}

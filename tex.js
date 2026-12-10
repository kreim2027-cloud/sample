import * as THREE from 'three';

export function rng(seed){let s=(seed>>>0)||1;return()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296;};}
export function cvs(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}

export function makeNoise(seed){
  const r=rng(seed),N=256,g=new Float32Array(N*N);
  for(let i=0;i<N*N;i++)g[i]=r();
  const sm=t=>t*t*(3-2*t);
  const at=(x,y)=>g[((y&255)<<8)|(x&255)];
  function vn(x,y){
    const xi=Math.floor(x),yi=Math.floor(y),xf=sm(x-xi),yf=sm(y-yi);
    const a=at(xi,yi),b=at(xi+1,yi),c=at(xi,yi+1),d=at(xi+1,yi+1);
    return (a*(1-xf)+b*xf)*(1-yf)+(c*(1-xf)+d*xf)*yf;
  }
  return function(x,y,oct=4,gain=0.5,lac=2){let s=0,a=1,f=1,t=0;for(let i=0;i<oct;i++){s+=vn(x*f,y*f)*a;t+=a;a*=gain;f*=lac;}return s/t;};
}

export function normalFromHeight(hc,strength=2){
  const w=hc.width,h=hc.height;
  const src=hc.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
  const out=cvs(w,h),octx=out.getContext('2d'),img=octx.createImageData(w,h);
  const A=(x,y)=>src[(((y+h)%h)*w+((x+w)%w))*4]/255;
  for(let y=0;y<h;y++){for(let x=0;x<w;x++){
    const dx=(A(x+1,y)-A(x-1,y))*strength,dy=(A(x,y+1)-A(x,y-1))*strength;
    let nx=-dx,ny=-dy,nz=1;const l=Math.hypot(nx,ny,nz);const i=(y*w+x)*4;
    img.data[i]=(nx/l*0.5+0.5)*255;img.data[i+1]=(ny/l*0.5+0.5)*255;img.data[i+2]=(nz/l*0.5+0.5)*255;img.data[i+3]=255;
  }}
  octx.putImageData(img,0,0);return out;
}

export function texFrom(canvas,opt={}){
  const t=new THREE.CanvasTexture(canvas);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  const rep=opt.repeat||[1,1];
  t.repeat.set(rep[0],rep[1]);
  if(opt.srgb!==false) t.colorSpace=THREE.SRGBColorSpace;
  t.anisotropy=opt.aniso===undefined?8:opt.aniso;
  t.needsUpdate=true;
  return t;
}

// generic procedural surface -> {map, normalMap, roughnessMap}
export function surface(o){
  const size=o.size||512;
  const cc=cvs(size,size),hc=cvs(size,size),rc=cvs(size,size);
  const cx=cc.getContext('2d',{willReadFrequently:true});
  const hx=hc.getContext('2d',{willReadFrequently:true});
  const rx=rc.getContext('2d',{willReadFrequently:true});
  const ci=cx.createImageData(size,size),hi=hx.createImageData(size,size),ri=rx.createImageData(size,size);
  const n=makeNoise(o.seed||1);
  for(let y=0;y<size;y++){
    for(let x=0;x<size;x++){
      const u=x/size,v=y/size;
      const i=(y*size+x)*4;
      const col=o.color(u,v,n,x,y);
      ci.data[i]=col[0];ci.data[i+1]=col[1];ci.data[i+2]=col[2];ci.data[i+3]=255;
      const hh=o.height?o.height(u,v,n,x,y):0.5;
      const hv=Math.max(0,Math.min(1,hh))*255;
      hi.data[i]=hv;hi.data[i+1]=hv;hi.data[i+2]=hv;hi.data[i+3]=255;
      const rr=o.rough?o.rough(u,v,n,x,y):0.9;
      const rv=Math.max(0,Math.min(1,rr))*255;
      ri.data[i]=rv;ri.data[i+1]=rv;ri.data[i+2]=rv;ri.data[i+3]=255;
    }
  }
  cx.putImageData(ci,0,0);hx.putImageData(hi,0,0);rx.putImageData(ri,0,0);
  if(o.decorate){o.decorate(cx,hx,rx,size,n);}
  const rep=o.repeat||[1,1];
  const res={map:texFrom(cc,{repeat:rep})};
  if(o.height) res.normalMap=texFrom(normalFromHeight(hc,o.normalStrength===undefined?2:o.normalStrength),{repeat:rep,srgb:false});
  if(o.rough) res.roughnessMap=texFrom(rc,{repeat:rep,srgb:false});
  return res;
}

export function stdMat(surf,opt={}){
  const m=new THREE.MeshStandardMaterial(Object.assign({},surf,opt));
  return m;
}

// Small post chain: HDR scene -> bright pass -> separable blur -> filmic grade.
// No addons, four fullscreen passes, quarter-res bloom. Cheap enough for a phone.
import * as THREE from 'three';

const VERT=`varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`;

export function createPost(renderer,opts={}){
  const o=Object.assign({bloom:0.55,threshold:0.85,knee:0.45,exposure:1.0,saturation:1.06,contrast:1.07,vignette:0.42,grain:0.018,tint:new THREE.Color(1.02,1.0,0.97)},opts);
  const size=new THREE.Vector2(1,1);
  const rtOpts={type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false};
  const rtScene=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,samples:2});
  const rtA=new THREE.WebGLRenderTarget(1,1,rtOpts);
  const rtB=new THREE.WebGLRenderTarget(1,1,rtOpts);

  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));
  const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const bs=new THREE.Scene(); bs.add(quad);

  const brightMat=new THREE.ShaderMaterial({
    uniforms:{tDiffuse:{value:null},threshold:{value:o.threshold},knee:{value:o.knee}},
    vertexShader:VERT,
    fragmentShader:`
      varying vec2 vUv; uniform sampler2D tDiffuse; uniform float threshold,knee;
      void main(){
        vec3 c=texture2D(tDiffuse,vUv).rgb;
        float l=dot(c,vec3(0.2126,0.7152,0.0722));
        float s=clamp((l-threshold+knee)/(2.0*knee),0.0,1.0);
        s=s*s*max(l-0.0,0.0);
        gl_FragColor=vec4(c*max(s,0.0),1.0);
      }`
  });
  const blurMat=new THREE.ShaderMaterial({
    uniforms:{tDiffuse:{value:null},dir:{value:new THREE.Vector2(1,0)},res:{value:new THREE.Vector2(1,1)}},
    vertexShader:VERT,
    fragmentShader:`
      varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 dir,res;
      void main(){
        vec2 d=dir/res;
        vec3 c=texture2D(tDiffuse,vUv).rgb*0.227027;
        c+=texture2D(tDiffuse,vUv+d*1.3846).rgb*0.316216;
        c+=texture2D(tDiffuse,vUv-d*1.3846).rgb*0.316216;
        c+=texture2D(tDiffuse,vUv+d*3.2308).rgb*0.070270;
        c+=texture2D(tDiffuse,vUv-d*3.2308).rgb*0.070270;
        gl_FragColor=vec4(c,1.0);
      }`
  });
  const compMat=new THREE.ShaderMaterial({
    uniforms:{
      tScene:{value:null},tBloom:{value:null},
      bloom:{value:o.bloom},exposure:{value:o.exposure},
      saturation:{value:o.saturation},contrast:{value:o.contrast},
      vignette:{value:o.vignette},grain:{value:o.grain},time:{value:0},
      tint:{value:o.tint.clone()},aspect:{value:1.0}
    },
    vertexShader:VERT,
    fragmentShader:`
      varying vec2 vUv;
      uniform sampler2D tScene,tBloom;
      uniform float bloom,exposure,saturation,contrast,vignette,grain,time,aspect;
      uniform vec3 tint;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      void main(){
        vec3 c=texture2D(tScene,vUv).rgb;
        vec3 b=texture2D(tBloom,vUv).rgb;
        c+=b*bloom;
        c*=exposure*tint;
        c=aces(c);
        c=pow(c,vec3(1.0/2.2));
        float l=dot(c,vec3(0.2126,0.7152,0.0722));
        c=mix(vec3(l),c,saturation);
        c=(c-0.5)*contrast+0.5;
        c+=vec3(-0.012,0.004,0.020)*(1.0-l)*(1.0-l);
        c+=vec3(0.020,0.008,-0.014)*l*l;
        vec2 p=(vUv-0.5)*vec2(aspect,1.0);
        float v=1.0-vignette*dot(p,p)*1.6;
        c*=clamp(v,0.0,1.0);
        c+=(hash(vUv*vec2(1920.0,1080.0)+time)-0.5)*grain;
        gl_FragColor=vec4(clamp(c,0.0,1.0),1.0);
      }`
  });

  function setSize(w,h,dpr){
    size.set(Math.max(1,Math.round(w*dpr)),Math.max(1,Math.round(h*dpr)));
    rtScene.setSize(size.x,size.y);
    const bw=Math.max(1,Math.round(size.x/4)), bh=Math.max(1,Math.round(size.y/4));
    rtA.setSize(bw,bh); rtB.setSize(bw,bh);
    compMat.uniforms.aspect.value=size.x/size.y;
    blurMat.uniforms.res.value.set(bw,bh);
  }
  function pass(mat,target){
    quad.material=mat;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(bs,cam);
  }
  const t0=performance.now();
  function render(scene,camera){
    renderer.setRenderTarget(rtScene);
    renderer.clear();
    renderer.render(scene,camera);
    brightMat.uniforms.tDiffuse.value=rtScene.texture;
    pass(brightMat,rtA);
    blurMat.uniforms.tDiffuse.value=rtA.texture; blurMat.uniforms.dir.value.set(1,0); pass(blurMat,rtB);
    blurMat.uniforms.tDiffuse.value=rtB.texture; blurMat.uniforms.dir.value.set(0,1); pass(blurMat,rtA);
    compMat.uniforms.tScene.value=rtScene.texture;
    compMat.uniforms.tBloom.value=rtA.texture;
    compMat.uniforms.time.value=(performance.now()-t0)/1000.0%10.0;
    pass(compMat,null);
  }
  return {setSize,render,uniforms:compMat.uniforms};
}

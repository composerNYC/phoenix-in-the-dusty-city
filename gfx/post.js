// gfx/post.js — what the depth of the picture gives (High and Ultra); nothing in the world is drawn twice:
//   - soft contact shade where things meet and a thin darker line of air behind every outline, so a crowd of tents reads as single tents
//   - dust lit by the low sun, over the hills and tents beyond (only while the sun is low and in front of the camera)
//   - the mirror: puddles, Oasis Lake, the floor of a club (only while one of them can be seen)
//   install(ctx)  -> { quality(q) }. Puts one pass between the scene and the bloom (it draws the small pictures for the three), and lets the first full-screen pass
//                    (the one that catches broken numbers) lay them over the picture; the shade in the shade colour of the hour, never black.
// If a graphics card cannot hand the depth over, the pass turns itself off and the game looks as it does on Medium.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { OLD, AIR, E, MIRROR, U as LK } from './look.js?v=7';
import * as VFX from './vfx.js?v=7';

export const TUNE = { rays: .4, mirror: 1 };   // how strong: the sun's rays, the mirror
const fade = (v, a, b) => Math.min(1, Math.max(0, (b - v) / (b - a)));   // 1 up to a, 0 from b on
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const Z = 'uniform sampler2D tDepth;uniform vec4 uCam;/* near, far, tan of half the view, aspect */float zAt(vec2 u){float d=texture2D(tDepth,u).x;return uCam.x*uCam.y/(uCam.y-d*(uCam.y-uCam.x));}';
const U = { tDepth: { value: null }, uCam: { value: new THREE.Vector4(.3, 9000, .577, 1.6) }, uPx: { value: new THREE.Vector2(1, 1) } };
const aoMat = n => new THREE.ShaderMaterial({
  uniforms: U, vertexShader: VS, depthTest: false, depthWrite: false, fog: false, toneMapped: false,
  fragmentShader: `varying vec2 vUv;uniform vec2 uPx;${Z}
vec2 mid(vec2 u){return(floor(u/uPx+.01)+.5)*uPx;}   // the middle of a point of the depth picture: read between two of them and flat ground turns to stripes
vec3 at(vec2 u){u=mid(u);float z=zAt(u);return vec3((u*2.-1.)*vec2(uCam.z*uCam.w,uCam.z)*z,-z);}
void main(){
  vec2 vU=mid(vUv);float z=zAt(vU);if(z>260.){gl_FragColor=vec4(1.,1.,0.,step(7000.,z));return;}   // the last number: open sky, where the sun's rays come from
  vec3 P=vec3((vU*2.-1.)*vec2(uCam.z*uCam.w,uCam.z)*z,-z),l=at(vU-vec2(uPx.x,0.)),r=at(vU+vec2(uPx.x,0.)),d=at(vU-vec2(0.,uPx.y)),t=at(vU+vec2(0.,uPx.y));
  vec3 dx=abs(l.z-P.z)<abs(r.z-P.z)?P-l:r-P,dy=abs(d.z-P.z)<abs(t.z-P.z)?P-d:t-P,N=normalize(cross(dx,dy));
  float R=min(.75+z*.022,3.),rad=min(R/(z*uCam.z*2.),.11),a0=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2832,o=0.;
  for(int i=0;i<${n};i++){float f=(float(i)+.5)/${n}.,a=a0+float(i)*2.39996;vec3 v=at(vU+vec2(cos(a)/uCam.w,sin(a))*rad*f)-P;float vv=dot(v,v),w=max(1.-vv/(R*R),0.);o+=w*w*max(dot(v,N)-.015-z*.0022,0.)/(sqrt(vv)+.05);}
  float ao=clamp(1.-o*${(2.3 / n).toFixed(4)},0.,1.);ao=mix(ao,1.,smoothstep(70.,190.,z));
  // 1/depth runs straight over any flat surface, however slanted: where it bends upward, something nearer stands next to this point
  vec2 s=uPx*2.;float w0=1./z,bend=max(1./zAt(vU-vec2(s.x,0.))+1./zAt(vU+vec2(s.x,0.)),1./zAt(vU-vec2(0.,s.y))+1./zAt(vU+vec2(0.,s.y)))-2.*w0;
  float edge=smoothstep(.05,.5,bend/w0)*(1.-smoothstep(60.,240.,z));
  gl_FragColor=vec4(ao,min(z/260.,1.),edge,0.);}` });
// dust lit by the low sun: open sky near the sun streams past whatever stands in front of it and falls on the hills, tents and ground beyond.
// Two passes of 8 reads at a quarter of the size make 64 smooth steps (no noise, so nothing shimmers); the source fades out toward the edge
// of the picture, so nothing pops when the camera turns
const RAY = { tSrc: { value: null }, uSun: { value: new THREE.Vector2() }, uAsp: { value: 1.6 } };
const rayMat = fine => new THREE.ShaderMaterial({ uniforms: RAY, vertexShader: VS, depthTest: false, depthWrite: false, fog: false, toneMapped: false,
  fragmentShader: `varying vec2 vUv;uniform sampler2D tSrc;uniform vec2 uSun;uniform float uAsp;
float src(vec2 u){vec2 e=min(u,1.-u);float edge=smoothstep(0.,${fine ? '.07' : '.02'},min(e.x,e.y));vec4 q=texture2D(tSrc,clamp(u,0.,1.));
  ${fine ? 'vec2 d=(u-uSun)*vec2(uAsp,1.);return q.a*edge*exp(-dot(d,d)*7.);' : 'return q.r*edge;'}}
void main(){vec2 to=(uSun-vUv)*vec2(uAsp,1.);float far=length(to);vec2 dir=to/max(far,1e-4)/vec2(uAsp,1.);float a=0.,s=0.;
  for(int i=0;i<8;i++){float t=${fine ? '(float(i)+.5)*.015625' : 'float(i)*.125'},w=${fine ? '1.' : 'exp(-float(i)*.25)'};a+=src(vUv+dir*min(t,far))*w;s+=w;}
  gl_FragColor=vec4(a/s);}` });
// the mirror: puddles, the lake and polished floors (LOOKS.MIRROR) show what stands behind them. From each wet point the line of sight is
// bounced off the ground and followed through the depth of the picture until it meets something; if it meets nothing it shows what is far
// away in that direction: the hills, the lights of the shore, the writing in the sky. What is not in the picture cannot be seen in it: the
// mirror fades out there, and the painted reflections of each surface stay
const MIR = { ...U, tSrc: { value: null }, uM: { value: new THREE.Matrix4() }, uT: LK.lkTime, uLake: { value: new THREE.Vector4(0, 0, -100, 0) }, uRoom: { value: 0 } };
const mirMat = n => new THREE.ShaderMaterial({ uniforms: MIR, vertexShader: VS, depthTest: false, depthWrite: false, fog: false, toneMapped: false, defines: { N: n },
  fragmentShader: `varying vec2 vUv;uniform vec2 uPx;uniform sampler2D tSrc;uniform mat4 uM;uniform float uT,uRoom;uniform vec4 uLake;/* centre, middle radius, how much (0 from far or high) */${Z}
vec2 mid(vec2 u){return(floor(u/uPx+.01)+.5)*uPx;}
vec2 on(vec3 q){return vec2(q.x/(uCam.z*uCam.w),q.y/uCam.z)/-q.z*.5+.5;}
void main(){gl_FragColor=vec4(0.);
  // this point covers four of the picture: follow the one that mirrors most, or the edge of whoever stands in front would leak into the water
  vec2 vU=vUv;float m=1.;for(int i=0;i<4;i++){vec2 o=mid(vUv+uPx*vec2(i==0||i==2?-.5:.5,i<2?-.5:.5));float a=texture2D(tSrc,o).a;if(a<m){m=a;vU=o;}}if(m>.97)return;
  float z=zAt(vU);if(z>1500.)return;
  vec3 P=vec3((vU*2.-1.)*vec2(uCam.z*uCam.w,uCam.z)*z,-z),W=(uM*vec4(P,1.)).xyz,V=normalize(mat3(uM)*P);
  vec2 ld=W.xz-uLake.xy;float la=length(ld)<1.?0.:atan(ld.y,ld.x),lake=1.-step(uLake.z*(1.+.09*sin(2.*la+.7)+.06*sin(3.*la+2.1)+.03*sin(5.*la+.4))+3.5,length(ld)),   // the shore, as in lake.js
    up=clamp(-V.y,0.,1.);
  vec2 r=vec2(sin(W.x*2.1+uT*1.6)+sin(W.z*3.3-uT*1.9+W.x),sin(W.z*2.4-uT*1.3)+sin(W.x*3.7+W.z*1.1+uT*2.1))*mix(.0025*(1.-uRoom),.04,lake)/(1.+z*.05);   // a dance floor lies still
  vec3 R=reflect(V,normalize(vec3(r.x,1.,r.y)));R.y=max(R.y,.012);R=normalize(R)*mat3(uM);
  float a=0.,b=.12+z*.004,hit=0.;vec2 u=vec2(0.);
  for(int i=0;i<N;i++){vec3 q=P+R*b;if(q.z>-.3)break;u=on(q);if(min(min(u.x,u.y),min(1.-u.x,1.-u.y))<0.)break;
    float d=-q.z-zAt(mid(u));if(d>0.&&d<.5+(b-a)*1.3){float lo=a,hi=b;for(int j=0;j<5;j++){float c=(lo+hi)*.5;vec3 h=P+R*c;if(-h.z-zAt(mid(on(h)))>0.)hi=c;else lo=c;}
      vec3 h=P+R*hi;if(-h.z-zAt(mid(on(h)))<.12+z*.012+(b-a)*.1){hit=1.;b=hi;u=on(h);break;}}   // farther behind it than that: the line of sight passes behind a thin thing, a ring or a rope, and goes on
    a=b;b=b*1.36+.1;}
  if(hit<.5){vec3 q=P+R*4000.;if(q.z>-1.)return;u=on(q);if(min(min(u.x,u.y),min(1.-u.x,1.-u.y))<0.||zAt(mid(u))<max(60.,z*1.2))return;}
  // what is close to the ground mirrors sharp, what is higher runs out up and down, as on real water and polish
  float sp=mix(.003,.012,lake)+min(hit>.5?b*.0022:.022,mix(.005,.022,lake));vec4 s=vec4(0.);for(int i=0;i<9;i++){float o=(float(i)-4.)*.25;vec4 t=texture2D(tSrc,clamp(u+vec2(0.,o*sp),.001,.999));if(!(any(isnan(t))||any(isinf(t))))s+=vec4(min(t.rgb,vec3(6.)),t.a)*(1.-abs(o)*.6);}s/=6.;
  vec2 e=min(u,1.-u);float g=1.-up,k=smoothstep(0.,.08,e.x)*smoothstep(0.,.10,e.y)*clamp(s.a,0.,1.)*mix(.20+.62*g*g*g,.05+.72*g*g*g*g,lake)*mix(1.,uLake.w,lake);
  gl_FragColor=vec4(s.rgb*k,k);}` });
const coverMat = () => new THREE.ShaderMaterial({
  uniforms: { tDiffuse: { value: null }, tAO: { value: null }, uAmt: { value: 0 }, uTint: { value: new THREE.Color() }, uHalf: { value: new THREE.Vector2(1, 1) }, tRays: { value: null }, uRay: { value: new THREE.Color(0, 0, 0) }, tMir: { value: null }, uMir: { value: 0 }, ...U },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse,tAO,tRays,tMir;uniform vec3 uRay;uniform float uMir;uniform float uAmt;uniform vec3 uTint;uniform vec2 uHalf;varying vec2 vUv;${Z}
void main(){vec4 c=texture2D(tDiffuse,vUv);if(any(isnan(c.rgb))||any(isinf(c.rgb)))c.rgb=vec3(0.);
  if(uMir>0.&&c.a<.98){vec4 q=texture2D(tMir,vUv)*(uMir*clamp(1.-c.a,0.,1.)*(1.-smoothstep(.8,1.3,max(c.r,max(c.g,c.b)))));   // foam and glowing water are not a mirror
    c.rgb=c.rgb*(1.-q.a)+q.rgb;}
  if(uAmt>0.){float z=min(zAt(vUv)/260.,1.);if(z<1.){float a=0.,e=0.,s=1e-4;for(int i=0;i<4;i++){vec2 o=vec2(i==0||i==2?-1.:1.,i<2?-1.:1.);vec4 q=texture2D(tAO,vUv+o*uHalf);float w=1./(1e-3+abs(q.g-z)/(z+.004));a+=q.r*w;e+=q.b*w;s+=w;}
    float lum=max(c.r,max(c.g,c.b)),k=uAmt*(1.-smoothstep(.9,1.8,lum));c.rgb*=mix(vec3(1.),uTint,clamp((1.-a/s)*k,0.,.85));c.rgb*=mix(vec3(1.),uTint,e/s*.25*k);}}
  if(uRay.r+uRay.g+uRay.b>0.){float z=zAt(vUv);if(z<7000.){float v=texture2D(tRays,vUv).r,n=min(z/90.,1.);c.rgb+=uRay*v*v*2.2*(.12+.88*n*n*(3.-2.*n));}}   // lit dust over what is far; Phoenix stays clear, and the sky keeps its colours (its own glow comes from fx.js)
  gl_FragColor=vec4(clamp(c.rgb,0.,40.),1.);}` });
export const _shaders = () => [['ao', aoMat(8)], ['cover', coverMat()], ['rayFine', rayMat(true)], ['rayCoarse', rayMat(false)], ['mirror', mirMat(16)]];

export function install(ctx) {
  if (OLD) return null; const { renderer, camera, composer, sceneRT, grade } = ctx, guard = composer.passes[1], cover = coverMat(); guard.material = cover; guard.uniforms = cover.uniforms; if (guard.fsQuad) guard.fsQuad.material = cover; if (guard._fsQuad) guard._fsQuad.material = cover;
  const half = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); half.texture.name = 'contact shade';
  const small = n => { const t = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); t.texture.name = n; return t; }, ra = small('sun rays, fine'), rb = small('sun rays'), rayFine = rayMat(true), rayCoarse = rayMat(false), mirror = mirMat(16), rm = small('mirror'); let warm = false;
  // light that is added to the picture leaves the alpha alone: it says how much a surface mirrors, and a laser in front of a puddle must not wipe the mirror away
  { const gl = renderer.getContext(), blend = gl.blendFunc; gl.blendFunc = function (s, d) { if (s === gl.SRC_ALPHA && d === gl.ONE) gl.blendFuncSeparate(s, d, gl.ZERO, gl.ONE); else blend.call(gl, s, d); }; }
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null), mats = {}; quad.frustumCulled = false; let samples = 0, tried = 0, broken = false;
  const pass = { enabled: false, needsSwap: false, clear: false, renderToScreen: false, dispose() { }, setSize(w, h) { half.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); rm.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); for (const t of [ra, rb]) t.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2)); },
    render(_r, _w, read) {
      if (tried === 1) for (let i = 0; i < 5 && renderer.getContext().getError(); i++);   // the question below is about this pass only: an older mistake must not switch it off
      const w = sceneRT.width, h = sceneRT.height, t = Math.tan(camera.fov * Math.PI / 360) / (camera.zoom || 1); if (half.width !== w >> 1 || half.height !== h >> 1) this.setSize(w, h);
      U.tDepth.value = sceneRT.depthTexture; U.uCam.value.set(camera.near, camera.far, t, camera.aspect); U.uPx.value.set(1 / w, 1 / h); cover.uniforms.uHalf.value.set(1 / half.width, 1 / half.height);
      const old = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false; quad.material = mats[samples] || (mats[samples] = aoMat(samples)); renderer.setRenderTarget(half); renderer.render(quad, cam);
      if (!warm) { warm = true; RAY.tSrc.value = half.texture; MIR.tSrc.value = read.texture; for (const m of [rayFine, rayCoarse, mirror]) { quad.material = m; renderer.setRenderTarget(m === mirror ? rm : m === rayFine ? ra : rb); renderer.render(quad, cam); } }   // once while the game loads, so the first rain or sunset does not stutter
      const g = grade.uniforms, k0 = g.uRays.value, d = Math.min(1, Math.max(0, (E.dust - .55) / .4)), kd = 1 - d * d * (3 - 2 * d);   // more dust, stronger rays; inside the storm there is no sun
      if (TUNE.rays > 0 && k0 > .002 && kd > 0) { RAY.uSun.value.copy(g.uSunUV.value); RAY.uAsp.value = camera.aspect;
        RAY.tSrc.value = half.texture; quad.material = rayFine; renderer.setRenderTarget(ra); renderer.render(quad, cam);
        RAY.tSrc.value = ra.texture; quad.material = rayCoarse; renderer.setRenderTarget(rb); renderer.render(quad, cam);
        cover.uniforms.tRays.value = rb.texture; cover.uniforms.uRay.value.copy(E.key).lerp(E.horizon, .5).multiplyScalar(k0 * TUNE.rays * (1 + 2 * E.dust) * kd);
      } else cover.uniforms.uRay.value.setRGB(0, 0, 0);
      const L = MIRROR.lake, p = camera.position, by = L ? fade(Math.hypot(p.x - L.cx, p.z - L.cz), L.out + 200, L.out + 260) * fade(p.y, 120, 160) : 0;
      if (TUNE.mirror > 0 && (LK.lkWet.value > .003 || MIRROR.room || by > 0)) { MIR.tSrc.value = read.texture; MIR.uM.value.copy(camera.matrixWorld); if (L) MIR.uLake.value.set(L.cx, L.cz, L.r, by); MIR.uRoom.value = MIRROR.still; quad.material = mirror; renderer.setRenderTarget(rm); renderer.render(quad, cam); cover.uniforms.tMir.value = rm.texture; cover.uniforms.uMir.value = TUNE.mirror; } else cover.uniforms.uMir.value = 0;
      renderer.setRenderTarget(old); renderer.autoClear = ac;
      cover.uniforms.tAO.value = half.texture; cover.uniforms.uAmt.value = 1 - E.dust * .7; const s = AIR.fxShade.value, m = Math.max(s.r, s.g, s.b, 1e-4); cover.uniforms.uTint.value.setRGB(.16 + .22 * s.r / m, .14 + .2 * s.g / m, .2 + .26 * s.b / m);
      VFX.depth(sceneRT.samples > 0 ? sceneRT.depthTexture : null, w, h, camera.near, camera.far);
      // (without smoothed edges the picture is drawn straight into that depth, and a sprite may not read what is being written: hard edges then)
      if (tried < 3 && ++tried === 2) { const gl = renderer.getContext(); let e = gl.getError(); if (e && e !== gl.CONTEXT_LOST_WEBGL) { console.warn('post: no depth on this graphics card, contact shade, sun dust and mirror off', e); broken = true; quality({ ao: 0 }); } }
    } };
  composer.passes.splice(1, 0, pass);
  function quality(q) {
    samples = broken ? 0 : q.ao; const on = samples > 0; pass.enabled = on; if (!on) { cover.uniforms.uAmt.value = 0; cover.uniforms.uRay.value.setRGB(0, 0, 0); cover.uniforms.uMir.value = 0; VFX.depth(null); }
    if (on !== !!sceneRT.depthTexture) { if (sceneRT.depthTexture) { sceneRT.depthTexture.dispose(); sceneRT.depthTexture = null; } else { const d = new THREE.DepthTexture(sceneRT.width, sceneRT.height, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; sceneRT.depthTexture = d; } sceneRT.dispose(); }
  }
  return { quality };
}

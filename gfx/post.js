// gfx/post.js — the depth pass (High and Ultra): soft contact shade where things meet and a thin darker line of air behind every
// outline, so a crowd of tents reads as single tents. It uses the depth the picture leaves behind; nothing is drawn twice.
//   install(ctx)  -> { quality(q) }. Puts one half-size pass between the scene and the bloom, and lets the first full-screen pass
//                    (the one that catches broken numbers) lay it over the picture, in the shade colour of the hour, never black.
// If a graphics card cannot hand the depth over, the pass turns itself off and the game looks as it does on Medium.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { OLD, AIR, E } from './look.js?v=5';
import * as VFX from './vfx.js?v=5';

const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const Z = 'uniform sampler2D tDepth;uniform vec4 uCam;/* near, far, tan of half the view, aspect */float zAt(vec2 u){float d=texture2D(tDepth,u).x;return uCam.x*uCam.y/(uCam.y-d*(uCam.y-uCam.x));}';
const U = { tDepth: { value: null }, uCam: { value: new THREE.Vector4(.3, 9000, .577, 1.6) }, uPx: { value: new THREE.Vector2(1, 1) } };
const aoMat = n => new THREE.ShaderMaterial({
  uniforms: U, vertexShader: VS, depthTest: false, depthWrite: false, fog: false, toneMapped: false,
  fragmentShader: `varying vec2 vUv;uniform vec2 uPx;${Z}
vec2 mid(vec2 u){return(floor(u/uPx+.01)+.5)*uPx;}   // the middle of a point of the depth picture: read between two of them and flat ground turns to stripes
vec3 at(vec2 u){u=mid(u);float z=zAt(u);return vec3((u*2.-1.)*vec2(uCam.z*uCam.w,uCam.z)*z,-z);}
void main(){
  vec2 vU=mid(vUv);float z=zAt(vU);if(z>260.){gl_FragColor=vec4(1.,1.,0.,1.);return;}
  vec3 P=vec3((vU*2.-1.)*vec2(uCam.z*uCam.w,uCam.z)*z,-z),l=at(vU-vec2(uPx.x,0.)),r=at(vU+vec2(uPx.x,0.)),d=at(vU-vec2(0.,uPx.y)),t=at(vU+vec2(0.,uPx.y));
  vec3 dx=abs(l.z-P.z)<abs(r.z-P.z)?P-l:r-P,dy=abs(d.z-P.z)<abs(t.z-P.z)?P-d:t-P,N=normalize(cross(dx,dy));
  float R=min(.75+z*.022,3.),rad=min(R/(z*uCam.z*2.),.11),a0=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2832,o=0.;
  for(int i=0;i<${n};i++){float f=(float(i)+.5)/${n}.,a=a0+float(i)*2.39996;vec3 v=at(vU+vec2(cos(a)/uCam.w,sin(a))*rad*f)-P;float vv=dot(v,v),w=max(1.-vv/(R*R),0.);o+=w*w*max(dot(v,N)-.015-z*.0022,0.)/(sqrt(vv)+.05);}
  float ao=clamp(1.-o*${(2.3 / n).toFixed(4)},0.,1.);ao=mix(ao,1.,smoothstep(70.,190.,z));
  // 1/depth runs straight over any flat surface, however slanted: where it bends upward, something nearer stands next to this point
  vec2 s=uPx*2.;float w0=1./z,bend=max(1./zAt(vU-vec2(s.x,0.))+1./zAt(vU+vec2(s.x,0.)),1./zAt(vU-vec2(0.,s.y))+1./zAt(vU+vec2(0.,s.y)))-2.*w0;
  float edge=smoothstep(.05,.5,bend/w0)*(1.-smoothstep(60.,240.,z));
  gl_FragColor=vec4(ao,min(z/260.,1.),edge,1.);}` });
const coverMat = () => new THREE.ShaderMaterial({
  uniforms: { tDiffuse: { value: null }, tAO: { value: null }, uAmt: { value: 0 }, uTint: { value: new THREE.Color() }, uHalf: { value: new THREE.Vector2(1, 1) }, ...U },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse,tAO;uniform float uAmt;uniform vec3 uTint;uniform vec2 uHalf;varying vec2 vUv;${Z}
void main(){vec4 c=texture2D(tDiffuse,vUv);if(any(isnan(c.rgb))||any(isinf(c.rgb)))c.rgb=vec3(0.);
  if(uAmt>0.){float z=min(zAt(vUv)/260.,1.);if(z<1.){float a=0.,e=0.,s=1e-4;for(int i=0;i<4;i++){vec2 o=vec2(i==0||i==2?-1.:1.,i<2?-1.:1.);vec4 q=texture2D(tAO,vUv+o*uHalf);float w=1./(1e-3+abs(q.g-z)/(z+.004));a+=q.r*w;e+=q.b*w;s+=w;}
    float lum=max(c.r,max(c.g,c.b)),k=uAmt*(1.-smoothstep(.9,1.8,lum));c.rgb*=mix(vec3(1.),uTint,clamp((1.-a/s)*k,0.,.85));c.rgb*=mix(vec3(1.),uTint,e/s*.25*k);}}
  gl_FragColor=vec4(clamp(c.rgb,0.,40.),1.);}` });
export const _shaders = () => [['ao', aoMat(8)], ['cover', coverMat()]];

export function install(ctx) {
  if (OLD) return null; const { renderer, camera, composer, sceneRT } = ctx, guard = composer.passes[1], cover = coverMat(); guard.material = cover; guard.uniforms = cover.uniforms; if (guard.fsQuad) guard.fsQuad.material = cover; if (guard._fsQuad) guard._fsQuad.material = cover;
  const half = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); half.texture.name = 'contact shade';
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null), mats = {}; quad.frustumCulled = false; let samples = 0, tried = 0, broken = false;
  const pass = { enabled: false, needsSwap: false, clear: false, renderToScreen: false, dispose() { }, setSize(w, h) { half.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); },
    render() {
      if (tried === 1) for (let i = 0; i < 5 && renderer.getContext().getError(); i++);   // the question below is about this pass only: an older mistake must not switch it off
      const w = sceneRT.width, h = sceneRT.height, t = Math.tan(camera.fov * Math.PI / 360) / (camera.zoom || 1); if (half.width !== w >> 1 || half.height !== h >> 1) this.setSize(w, h);
      U.tDepth.value = sceneRT.depthTexture; U.uCam.value.set(camera.near, camera.far, t, camera.aspect); U.uPx.value.set(1 / w, 1 / h); cover.uniforms.uHalf.value.set(1 / half.width, 1 / half.height);
      const old = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false; quad.material = mats[samples] || (mats[samples] = aoMat(samples)); renderer.setRenderTarget(half); renderer.render(quad, cam); renderer.setRenderTarget(old); renderer.autoClear = ac;
      cover.uniforms.tAO.value = half.texture; cover.uniforms.uAmt.value = 1 - E.dust * .7; const s = AIR.fxShade.value, m = Math.max(s.r, s.g, s.b, 1e-4); cover.uniforms.uTint.value.setRGB(.16 + .22 * s.r / m, .14 + .2 * s.g / m, .2 + .26 * s.b / m);
      VFX.depth(sceneRT.samples > 0 ? sceneRT.depthTexture : null, w, h, camera.near, camera.far);
      // (without smoothed edges the picture is drawn straight into that depth, and a sprite may not read what is being written: hard edges then)
      if (tried < 3 && ++tried === 2) { const gl = renderer.getContext(); let e = gl.getError(); if (e && e !== gl.CONTEXT_LOST_WEBGL) { console.warn('post: no depth on this graphics card, contact shade off', e); broken = true; quality({ ao: 0 }); } }
    } };
  composer.passes.splice(1, 0, pass);
  function quality(q) {
    samples = broken ? 0 : q.ao; const on = samples > 0; pass.enabled = on; if (!on) { cover.uniforms.uAmt.value = 0; VFX.depth(null); }
    if (on !== !!sceneRT.depthTexture) { if (sceneRT.depthTexture) { sceneRT.depthTexture.dispose(); sceneRT.depthTexture = null; } else { const d = new THREE.DepthTexture(sceneRT.width, sceneRT.height, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; sceneRT.depthTexture = d; } sceneRT.dispose(); }
  }
  return { quality };
}

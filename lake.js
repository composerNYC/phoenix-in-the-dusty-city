// Phoenix in the Dusty City — Oasis Lake (REVIEW items 79–84): a huge lake on the deep playa at 11:40, about 870 m out.
// Big rolling swells (Gerstner waves, the same function on the GPU and here on the CPU, so boats ride exactly what you see),
// a whirlpool in the middle that pulls boats in and spins them, a sandy beach with palms, reeds, cabanas and a tiki bar,
// string lights and torches that glow at night, and a speedboat dock: eight boats Phoenix can take (E), three rival
// captains who cruise the lake and race the Oasis Cup (a buoy course, three laps, from the dock).
// Full Throttle (Chase's pontoon art car) is amphibious: on the lake it floats and rides the swells, on the playa it rolls on.
// On its own it cruises a few laps of the lake, ties up at the dock for a while, then takes a tour of the deep playa and back.
// game.js hands this module a context (initLake) and calls update(dt), afterMove(dt), artCar(v, dt), floatCar(v, dt),
// ground(x, z), prompt()/interact() (the E list), key(code), engine(), camFloor(x, z), wade(), places(), address(x, z),
// carWall(v, dt) for every other vehicle; flycar.js gets deepWater(p).
// The ride protocol is the same as fort.js: P.ride = { big:true, update(dt,inp), prompt(), exit() }. Math.random only.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm';
import { SAFE, AIR, OLD, MIRROR } from './gfx/look.js?v=7';
import * as LF from './gfx/lightfield.js?v=6';
import * as VFX from './gfx/vfx.js?v=7';
import { bump } from './gfx/bumps.js?v=3';
import { tube, turn, puff, merge, lantern, rng, BALL } from './gfx/placekit.js?v=4';
import { mergeGeometries } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js/+esm';

const TAU = Math.PI * 2, PI = Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrapA = a => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
const R = (a, b) => a + Math.random() * (b - a);
const pickOf = a => a[Math.floor(Math.random() * a.length)];

// ================= the lake: where, what shape, how deep =================
export const LAKE = { cx: -150, cz: -850, R0: 170, WL: -.2 };     // centre (clock 11:40, 863 m from the Man), mean radius, water level
const CX = LAKE.cx, CZ = LAKE.cz, R0 = LAKE.R0, WL = LAKE.WL, BOX = R0 * 1.25 + 40;
const RW = 42, WD = 5.0, SPA = .45;                               // whirlpool: radius, funnel depth, spiral ridge height
const PULL = 78;                                                  // the whirlpool's grip reaches this far
export function shoreR(a) { return R0 * (1 + .09 * Math.sin(2 * a + .7) + .06 * Math.sin(3 * a + 2.1) + .03 * Math.sin(5 * a + .4)); }
// signed distance in from the waterline (positive = on the lake), -999 far away
export function edge(x, z) {
  const dx = x - CX, dz = z - CZ; if (dx > BOX || dx < -BOX || dz > BOX || dz < -BOX) return -999;
  return shoreR(Math.atan2(dz, dx)) - Math.sqrt(dx * dx + dz * dz);
}
// the lake bed: the beach slopes down to the water, a long wading shelf, then deep
function bedOf(e) { if (e <= -3) return 0; if (e <= 0) return -.35 * (e + 3) / 3; return Math.max(-7.5, -.35 - Math.min(1.25, e * .05) - Math.max(0, e - 25) * .07); }
const GLSL_SHAPE = `
float lakeR(vec2 d){float a=atan(d.y,d.x);return ${R0.toFixed(1)}*(1.+.09*sin(2.*a+.7)+.06*sin(3.*a+2.1)+.03*sin(5.*a+.4));}`;
// game.js puts this into the playa's ground shader: the playa is not drawn where the lake and its beach are
export const GROUND_GLSL = { pars: `uniform vec2 uLakeC;${GLSL_SHAPE}`, main: `{vec2 ld=vGW-uLakeC;if(abs(ld.x)<${BOX.toFixed(0)}.&&abs(ld.y)<${BOX.toFixed(0)}.&&length(ld)<lakeR(ld)+25.)discard;}`, uniforms: { uLakeC: { value: new THREE.Vector2(CX, CZ) } } };

// ================= the waves (shared by the shader and the boats) =================
// [direction, wavelength, height]; the sideways (Gerstner) push is 1.5x the height, which sharpens the crests
const WAVES = [[.6, 64, .95, 0], [2.05, 41, .55, 1.3], [-.45, 27, .32, 2.9], [3.5, 17, .15, 4.4]];
const NW = WAVES.length, WK = [], WDX = [], WDZ = [], WOM = [], WA = [], WH = [], WPH = [];
let SUMA = 0;
for (const [a, L, A, ph] of WAVES) { const k = TAU / L; WK.push(k); WDX.push(Math.cos(a)); WDZ.push(Math.sin(a)); WOM.push(Math.sqrt(9.8 * k) * .85); WA.push(A); WH.push(A * 1.5); WPH.push(ph); SUMA += A; }
let T = 0;   // the lake's own clock (game time), the same number in the shader
function envAt(e, rc) { return sstep(3, 60, e) * sstep(RW * .5, RW * 1.9, rc); }
function whirlY(x, z, rc) {
  const f = -WD * Math.exp(-((rc / (RW * .6)) ** 2));
  if (rc > RW * 1.8 || rc < 4) return f;
  const a = Math.atan2(z - CZ, x - CX);
  return f + SPA * Math.sin(3 * a + rc * .22 - 2.6 * T) * sstep(4, 14, rc) * (1 - sstep(RW * .9, RW * 1.8, rc));
}
// the water's height at (x, z) (WL away from the lake)
export function surfY(x, z) {
  const e = edge(x, z); if (e < -6) return WL;
  const rc = Math.hypot(x - CX, z - CZ), env = envAt(e, rc);
  let y = WL + whirlY(x, z, rc);
  if (env <= 0) return y;
  let px = x, pz = z;
  for (let it = 0; it < 2; it++) {   // find the grid point whose wave lands here
    let dx = 0, dz = 0;
    for (let i = 0; i < NW; i++) { const th = WK[i] * (WDX[i] * px + WDZ[i] * pz) - WOM[i] * T + WPH[i], s = Math.sin(th) * WH[i] * env; dx -= WDX[i] * s; dz -= WDZ[i] * s; }
    px = x - dx; pz = z - dz;
  }
  let h = 0; for (let i = 0; i < NW; i++) h += WA[i] * Math.cos(WK[i] * (WDX[i] * px + WDZ[i] * pz) - WOM[i] * T + WPH[i]);
  return y + h * env;
}
const GLSL_WAVES = `
uniform float uT;uniform vec4 uW[${NW}];uniform vec3 uA[${NW}];
${GLSL_SHAPE}
const vec2 LC=vec2(${CX.toFixed(1)},${CZ.toFixed(1)});
float envAt(vec2 p,float e){return smoothstep(3.,60.,e)*smoothstep(${(RW * .5).toFixed(1)},${(RW * 1.9).toFixed(1)},length(p-LC));}
float whirlY(vec2 q){vec2 d=q-LC;float rc=length(d);float f=-${WD.toFixed(1)}*exp(-pow(rc/${(RW * .6).toFixed(2)},2.));
  float a=atan(d.y,d.x);return f+${SPA.toFixed(2)}*sin(3.*a+rc*.22-2.6*uT)*smoothstep(4.,14.,rc)*(1.-smoothstep(${(RW * .9).toFixed(1)},${(RW * 1.8).toFixed(1)},rc));}
vec3 gw(vec2 p,float env){vec3 d=vec3(0.);for(int i=0;i<${NW};i++){float th=uW[i].z*dot(uW[i].xy,p)-uW[i].w*uT+uA[i].z;d.xz-=uA[i].y*uW[i].xy*sin(th);d.y+=uA[i].x*cos(th);}return d*env;}
vec3 surfP(vec2 p,float e){vec3 d=gw(p,envAt(p,e));vec2 q=p+d.xz;return vec3(q.x,(${WL.toFixed(2)})+d.y+whirlY(q),q.y);}
float bedOf(float e){if(e<=-3.)return 0.;if(e<=0.)return -.35*(e+3.)/3.;return max(-7.5,-.35-min(1.25,e*.05)-max(0.,e-25.)*.07);}`;

let X = null, Wmat = null, foamMat = null, lowGfx = false;
const U = {};   // the water's uniforms

// ================= the dock =================
// local frame at the shoreline point facing the Man: +u in toward the lake's centre, +w to the side
const DOCK = { a: 0, sx: 0, sz: 0, ux: 0, uz: 0, wx: 0, wz: 0, Y: .55 };
function dockInit() {
  DOCK.a = Math.atan2(-CZ, -CX); const r = shoreR(DOCK.a);
  DOCK.ux = -Math.cos(DOCK.a); DOCK.uz = -Math.sin(DOCK.a); DOCK.wx = -DOCK.uz; DOCK.wz = DOCK.ux;
  DOCK.sx = CX + Math.cos(DOCK.a) * r; DOCK.sz = CZ + Math.sin(DOCK.a) * r;
}
dockInit();
const dW = (u, w, out) => { out.x = DOCK.sx + DOCK.ux * u + DOCK.wx * w; out.z = DOCK.sz + DOCK.uz * u + DOCK.wz * w; return out; };
const dL = (x, z, out) => { const dx = x - DOCK.sx, dz = z - DOCK.sz; out.u = dx * DOCK.ux + dz * DOCK.uz; out.w = dx * DOCK.wx + dz * DOCK.wz; return out; };
// walkable deck rectangles [u0, u1, w0, w1]: the main pier, the T-head, four finger piers
const DECKS = [[-8, 58, -2, 2], [50, 58, -15, 15], [13, 15, -9, 9], [25, 27, -9, 9], [37, 39, -9, 9]];
const _dl = { u: 0, w: 0 };
function onDeck(x, z, m) { dL(x, z, _dl); m = m || 0; for (const d of DECKS) if (_dl.u > d[0] - m && _dl.u < d[1] + m && _dl.w > d[2] - m && _dl.w < d[3] + m) return true; return false; }
// push a boat (circle r) out of the decks
function deckPush(p, r) {
  dL(p.x, p.z, _dl); if (_dl.u < -12 || _dl.u > 64 || Math.abs(_dl.w) > 20) return false;
  let hit = false;
  for (const d of DECKS) {
    const u = _dl.u, w = _dl.w; if (u < d[0] - r || u > d[1] + r || w < d[2] - r || w > d[3] + r) continue;
    const pu0 = u - (d[0] - r), pu1 = d[1] + r - u, pw0 = w - (d[2] - r), pw1 = d[3] + r - w, m = Math.min(pu0, pu1, pw0, pw1);
    if (m === pu0) _dl.u -= pu0; else if (m === pu1) _dl.u += pu1; else if (m === pw0) _dl.w -= pw0; else _dl.w += pw1;
    hit = true;
  }
  if (hit) { p.x = DOCK.sx + DOCK.ux * _dl.u + DOCK.wx * _dl.w; p.z = DOCK.sz + DOCK.uz * _dl.u + DOCK.wz * _dl.w; }
  return hit;
}
// where the boats tie up: [u, w, heading along +u (0) or along the T (1/-1)]
const SLOTS = [[8, 6.5, 0], [20, 6.5, 0], [32, 6.5, 0], [8, -6.5, 0], [20, -6.5, 0], [32, -6.5, 0], [61, 10.5, 1], [61, -10.5, -1]];
const FT_BERTH = [62, 0, 1];
function slotPose(s, out) { dW(s[0], s[1], out); const hu = Math.atan2(DOCK.ux, DOCK.uz), hw = Math.atan2(DOCK.wx, DOCK.wz); out.h = s[2] === 0 ? hu : s[2] > 0 ? hw : hw + PI; return out; }

// ================= what goes on the ground: groundHeight() asks this =================
export function ground(x, z) {
  const e = edge(x, z); if (e <= -3) return 0;
  if (e > -4 && e < 70 && onDeck(x, z)) return DOCK.Y;
  return bedOf(e);
}
export function onWater(p, m) { return edge(p.x, p.z) > (m || 0); }
export function address(x, z) {
  const e = edge(x, z); if (e < -40) return null;
  if (e > -4 && onDeck(x, z, 1)) return 'Oasis Lake · the speedboat dock';
  if (e < 0) return 'Oasis Lake · the beach';
  const rc = Math.hypot(x - CX, z - CZ); if (rc < RW * 1.3) return 'Oasis Lake · the whirlpool!';
  return P().vehicle || P().ride ? 'Oasis Lake' : (surfY(x, z) - bedOf(e) > 1.25 ? 'Oasis Lake · swimming' : 'Oasis Lake · wading');
}
const P = () => X.P;

// ================= building the lake =================
function polarGrid(NR, NS, rOf, yOf, extra) {
  const n = (NR + 1) * NS, pos = new Float32Array(n * 3), ea = new Float32Array(n), idx = [];
  for (let i = 0; i <= NR; i++) for (let j = 0; j < NS; j++) {
    const a = j / NS * TAU, r = rOf(i / NR, a), x = CX + Math.cos(a) * r, z = CZ + Math.sin(a) * r, k = i * NS + j, e = shoreR(a) - r;
    pos[k * 3] = x; pos[k * 3 + 1] = yOf ? yOf(e, x, z) : 0; pos[k * 3 + 2] = z; ea[k] = e;
    if (extra) extra(k, e, x, z, i / NR);
  }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NS; j++) {
    const a = i * NS + j, b = i * NS + (j + 1) % NS, c = (i + 1) * NS + j, d = (i + 1) * NS + (j + 1) % NS;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
  g.userData.e = ea; return g;
}

function buildWater() {
  const q = X.settings.gfx; lowGfx = q === 'low';
  const NR = lowGfx ? 56 : q === 'medium' ? 88 : 120, NS = lowGfx ? 128 : q === 'medium' ? 192 : 256;
  const g = polarGrid(NR, NS, (u, a) => Math.max(.4, Math.pow(u, 1.35) * (shoreR(a) + 3.5)));
  g.setAttribute('aE', new THREE.BufferAttribute(g.userData.e, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(CX, 0, CZ), R0 * 1.25);
  const S = X.SKY;
  Object.assign(U, THREE.UniformsUtils.clone(THREE.UniformsLib.fog), {
    uT: { value: 0 }, uW: { value: WK.map((k, i) => new THREE.Vector4(WDX[i], WDZ[i], k, WOM[i])) }, uA: { value: WA.map((a, i) => new THREE.Vector3(a, WH[i], WPH[i])) },
    top: S.top, horizon: S.horizon, sunDir: S.sunDir, sunCol: S.sunCol, sunVis: S.sunVis, moonDir: S.moonDir, moonVis: S.moonVis, uNight: S.uNight,
    fxLFn: AIR.fxLFn, fxLFf: AIR.fxLFf, fxLFw: AIR.fxLFw, fxLFk: AIR.fxLFk,
    uL: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, -1e4, 0)) }, uLC: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) }, uLn: { value: 0 },
  });
  MIRROR.lake = { cx: CX, cz: CZ, r: R0, out: R0 * 1.25 + 20 };
  const NL = lowGfx || q === 'medium' ? 4 : 8;
  Wmat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, fog: true, depthWrite: true, side: THREE.FrontSide, ...(OLD ? {} : { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }),   // the usual blending, and in the alpha: this is a mirror (LOOKS.MIRROR)
    defines: { NL, LOW: lowGfx ? 1 : 0 },
    vertexShader: `${GLSL_WAVES}
attribute float aE;varying vec3 vW,vN;varying float vFoam,vDepth,vE;
#include <fog_pars_vertex>
void main(){vec2 p=position.xz;vec3 Pp=surfP(p,aE);vec3 Px=surfP(p+vec2(.9,0.),aE);vec3 Pz=surfP(p+vec2(0.,.9),aE);
  vN=normalize(cross(Pz-Pp,Px-Pp));vW=Pp;vE=aE;vDepth=Pp.y-bedOf(aE);
  float env=envAt(p,aE);vFoam=env>.01?smoothstep(.42,.95,(Pp.y-(${WL.toFixed(2)})-whirlY(Pp.xz))/(${SUMA.toFixed(2)}*env)):0.;vFoam*=env;
  vec4 mvPosition=viewMatrix*vec4(Pp,1.);gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: `uniform float uT,sunVis,moonVis,uNight;uniform vec3 top,horizon,sunDir,sunCol,moonDir;uniform vec3 uL[8];uniform vec3 uLC[8];uniform int uLn;
varying vec3 vW,vN;varying float vFoam,vDepth,vE;uniform sampler2D fxLFn,fxLFf;uniform vec4 fxLFw;uniform vec3 fxLFk;
#include <fog_pars_fragment>
const vec2 LC=vec2(${CX.toFixed(1)},${CZ.toFixed(1)});
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec3 V=normalize(cameraPosition-vW);float dist=length(cameraPosition-vW);vec3 N=normalize(vN);
  float df=1.-smoothstep(25.,180.,dist);
#if LOW==0
  {vec2 g=vec2(0.);vec2 p=vW.xz;
   g+=.06*vec2(.8,.6)*cos(dot(vec2(.8,.6),p)*2.1-uT*3.2);g+=.05*vec2(-.5,.86)*cos(dot(vec2(-.5,.86),p)*2.9-uT*3.9);
   g+=.04*vec2(.95,-.3)*cos(dot(vec2(.95,-.3),p)*4.3-uT*4.6);g+=.035*vec2(-.9,-.43)*cos(dot(vec2(-.9,-.43),p)*6.1-uT*5.3);
   g+=.03*vec2(.2,.98)*cos(dot(vec2(.2,.98),p)*8.7-uT*6.1);
   N=normalize(N+vec3(-g.x,0.,-g.y)*df*1.0);}
#endif
  float ndv=max(dot(N,V),0.);float fres=.02+.98*pow(1.-ndv,5.);
  vec3 Rf=reflect(-V,N);Rf.y=abs(Rf.y);
  // the sky in the water: its own two sides (fxFogFar: the side away from the sun)
  vec3 hz=${OLD ? 'horizon' : 'mix(fxFogFar,horizon,smoothstep(-.8,.7,dot(normalize(Rf.xz+1e-5),fxAzim)))'};vec3 sky=mix(hz,top,pow(clamp(Rf.y,0.,1.),.55));
  float day=1.-uNight,low=smoothstep(.25,.9,sunCol.r/max(sunCol.b,.02)*.33);
  // painted water: pale jade over the sand, turquoise, teal, and a deep blue-green in the middle
  vec3 body=mix(mix(vec3(.30,.78,.66),vec3(.030,.56,.54),smoothstep(.05,.9,vDepth)),mix(vec3(.008,.27,.36),vec3(.005,.085,.20),smoothstep(3.2,7.,vDepth)),smoothstep(.8,3.8,vDepth));
  vec3 amb=mix(vec3(.085,.115,.22),vec3(.72,.82,.95),day);
  float ndl=max(dot(N,sunDir),0.);
  vec3 col=body*(amb*.62+sunCol*sunVis*(.12+ndl*.42));
  col+=uNight*body*vec3(.10,.24,.30);
  // nets of light on the sand under the shallows
#if LOW==0
  if(vDepth<2.8&&df>.01){float ca=0.;vec2 p=vW.xz*.8;for(int i=0;i<3;i++){float a=float(i)*2.1;p+=.45*vec2(sin(p.y*1.7+uT*.7+a),cos(p.x*1.5-uT*.6+a));ca+=1.-abs(sin(dot(p,vec2(cos(a),sin(a)))*1.5+uT*.8));}
   ca=pow(ca/3.,6.)*(1.-smoothstep(.5,2.8,vDepth))*df;col+=body*ca*(sunCol*sunVis*1.9+uNight*vec3(.25,.55,.7)*.5);}
#endif
  // light through the thin top of a swell
  col+=vec3(.03,.50,.44)*sunCol*sunVis*pow(max(dot(V,-sunDir),0.),3.)*vFoam*.9;
  col=mix(col,sky,clamp(fres,0.,1.)*.75);
  col+=sunCol*sunVis*(pow(max(dot(Rf,sunDir),0.),700.)*40.+pow(max(dot(Rf,sunDir),0.),60.)*.35);
  // the moon lays a road of glitter on the water, on her side of it, however high she stands
  {vec2 mh=normalize(moonDir.xz+1e-5);float az=max(dot(normalize(-V.xz+1e-5),mh),0.),gl=0.;if(moonVis>.01&&az>.78)gl=vn(vW.xz*vec2(1.6,1.6)+uT*vec2(.7,-.5))*vn(vW.xz*3.7-uT*vec2(.9,.6));
   float road=pow(az,26.)*(1.-smoothstep(.05,.55,V.y));col+=vec3(.62,.78,1.)*moonVis*(road*(.05+2.*smoothstep(.36,.66,gl))+pow(max(dot(Rf,moonDir),0.),250.)*5.);}
  // lamps, bulbs and neon stand on the water as long shaking streaks
  // (uLn: how many of them are lit; they come sorted. A lamp only has a streak within about 12 degrees of the line of sight)
  if(uLn>0){vec2 sh2=normalize(normalize(-V.xz+1e-5)+N.xz*.55);vec3 lm=vec3(0.);
   for(int i=0;i<NL;i++){if(i>=uLn)break;vec3 L=uL[i]-vW;float dd=dot(L,L),s=0.;vec2 lh=L.xz*inversesqrt(max(dot(L.xz,L.xz),1e-6));float al=dot(sh2,lh);
    if(al>.972){float d=sqrt(dd);s=pow(al,220.)*smoothstep(-.02,.10,d*.5-abs(L.y)*.2)*clamp((d-1.)*.12,0.,1.);
     if(s>.004)s*=(.55+.9*smoothstep(.35,.7,vn(vec2(dot(vW.xz,lh)*1.1-uT*1.2,dot(vW.xz,vec2(-lh.y,lh.x))*.5))))*(70./(60.+dd*.012));}
    lm+=uLC[i]*(s+.05/(1.+dd*.02));}
   col+=lm/(1.+.55*max(lm.r,max(lm.g,lm.b)));}   // one lamp close by glitters, it does not burn a white patch
  // the light field: every pool on the shore spills onto the water beside it
  if(fxLFk.x>0.){vec2 q=vW.xz+N.xz*2.5,nu=(q-fxLFw.xy)*fxLFw.z,e=abs(nu);float fr=smoothstep(.42,.5,max(e.x,e.y));vec3 L=texture2D(fxLFf,q*fxLFw.w+.5).rgb*fr;if(fr<1.)L+=texture2D(fxLFn,nu+.5).rgb*(1.-fr);col+=(L/(1.+.75*max(L.r,max(L.g,L.b))))*fxLFk.x*(.035+.62*body+.10*fres);}
  // foam: on the crests, along the shore, and the whirlpool's spiral arms
  vec2 d=vW.xz-LC;float rc=length(d);
  float nz=vn(vW.xz*.45+vec2(uT*.3,0.))*.6+vn(vW.xz*1.3-uT*.2)*.4;
  float foam=vFoam*smoothstep(.5,.85,nz)*.8;
  // three soft lines that roll in one behind the other and thin out into lace, and a bright lip where the water ends
  float sh=0.;if(vE<14.){float lace=vn(vW.xz*2.6+uT*.25)*.55+vn(vW.xz*6.1-uT*.3)*.45;for(int i=0;i<3;i++){float f=fract(uT*.075+float(i)/3.),at=mix(11.,-.6,f)+(nz-.5)*2.6;float w=mix(.35,1.15,f);sh=max(sh,(1.-smoothstep(w*.25,w,abs(vE-at)))*smoothstep(0.,.25,f)*(1.-smoothstep(.86,1.,f))*smoothstep(.75-.55*f,.95-.35*f,lace+.32));}}
  float lip=1.-smoothstep(.15,1.1+nz*.9,vE);foam=max(foam,max(sh*.95,lip*.9)*step(-1.6,vE));
  float wm=1.-smoothstep(${(RW * .7).toFixed(1)},${(RW * 1.9).toFixed(1)},rc);
  float arm=0.;if(wm>0.)arm=smoothstep(.62,.97,sin(3.*atan(d.y,d.x)+rc*.22-2.6*uT+nz*1.4))*smoothstep(3.,10.,rc)*(.55+.45*nz);
  float sf=arm*wm;foam=max(foam,sf*.75);
  foam=clamp(foam,0.,1.);
  vec3 fc=vec3(.95,.98,1.)*(amb*.85+sunCol*sunVis*.45);
  col=mix(col,fc,foam*.88);
  col*=1.-.6*exp(-pow(rc/16.,2.));
  // night: the whirlpool, the crests and the edge of the water glow (bioluminescence)
  col+=uNight*(sf*vec3(.15,1.,.85)*1.8+vec3(.2,.6,1.)*vFoam*smoothstep(.75,.95,nz)*.6+vec3(.10,.95,.85)*(sh*.55+lip*.35+exp(-max(vE,0.)*.35)*.05));
  float a=mix(.42,.97,smoothstep(.10,2.6,vDepth));a=max(a,clamp(fres,0.,1.));a=max(a,foam);
  gl_FragColor=vec4(col,a);
  #include <fog_fragment>
}`,
  });
  const m = new THREE.Mesh(g, Wmat); m.renderOrder = 2; X.scene.add(m);
  return m;
}

function basinMesh() {
  const NR = lowGfx ? 48 : 84, NS = lowGfx ? 112 : 180, col = new Float32Array((NR + 1) * NS * 3);
  const sand = new THREE.Color(0xffdf9e), dune = new THREE.Color(0xf3c983), wet = new THREE.Color(0xc2925a), mid = new THREE.Color(0x9fb487), deep = new THREE.Color(0x2a4a4c), c = new THREE.Color();
  const g = polarGrid(NR, NS, (u, a) => Math.max(.4, Math.pow(u, 1.12) * (shoreR(a) + 26)), e => bedOf(e), (k, e, x, z) => {
    if (e < -.6) { c.copy(sand); const n = .5 + .25 * Math.sin(x * .21 + z * .13) * Math.sin(z * .17 - x * .07) + .25 * Math.sin(x * .9 + z * 1.3) * Math.sin(z * .7 - x * 1.1); c.multiplyScalar(.9 + .14 * n); c.lerp(dune, sstep(-6, -25, e)); } else if (e < 2.5) c.copy(wet).lerp(sand, sstep(2.5, -.6, e));
    else { const d = -bedOf(e); c.copy(mid).lerp(wet, sstep(3, .4, d)); c.lerp(deep, sstep(2.5, 7, d)); }
    col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
  });
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const bm0 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
  bm0.onBeforeCompile = sh => {   // fine sand grain and wind ripples, drawn per pixel (the mesh is coarse)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSW=(modelMatrix*vec4(transformed,1.)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSW;float sh21(vec2 p){p=fract(p*vec2(233.34,851.73));p+=dot(p,p+23.45);return fract(p.x*p.y);}float sn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sh21(i),sh21(i+vec2(1,0)),f.x),mix(sh21(i+vec2(0,1)),sh21(i+vec2(1,1)),f.x),f.y);}')
      .replace('#include <common>', '#include <common>\nuniform float uT,uNight;' + GLSL_SHAPE)
      .replace('#include <color_fragment>', `#include <color_fragment>
  float wetK=0.;{vec2 lc=vSW-vec2(${CX.toFixed(1)},${CZ.toFixed(1)});float e=lakeR(lc)-length(lc),far=length(vFogRay),close=1.-smoothstep(16.,60.,far);if(e>34.)wetK=1.;else{   // the bed under deep water is not seen: no fine work there
    float n=sn(vSW*.08)*.5+sn(vSW*.31)*.3+sn(vSW*1.7)*.2,wob=sn(vSW*.15)*6.+sn(vSW*.5)*1.6;
    // dunes of the wind: one side of each ripple in the light, the other in warm shade
    float r=vSW.x*2.3+vSW.y*.9+wob,sl=cos(r)*smoothstep(-.2,.6,sin(r*.5+n*3.)+.5);
    diffuseColor.rgb*=.80+n*.34;diffuseColor.rgb*=1.+sl*.13*close;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.06,.90,.86),smoothstep(.45,.75,sn(vSW*.045+4.)));
    float g=sh21(floor(mod(vSW*34.,211.)));diffuseColor.rgb*=1.+(g-.5)*.16*(1.-smoothstep(4.,16.,far));
    // bits of shell
    {vec2 q=vSW*1.35,i=floor(q);float k=sh21(i+3.);vec2 o=vec2(sh21(i+11.),sh21(i+23.))*.7+.15;float b=length((fract(q)-o)*vec2(1.,1.5));diffuseColor.rgb=mix(diffuseColor.rgb,k>.95?vec3(1.,.50,.42):vec3(1.,.93,.84),step(.86,k)*(1.-smoothstep(.055,.085,b))*close*step(e,-1.5));}
    // the wet band breathes with the waves; a last thread of foam stays on it
    float tide=2.6+.9*sin(uT*.47+sn(vSW*.12)*4.)+n*1.4;wetK=smoothstep(-tide,-tide+1.1,e);diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.56,.52),wetK*(1.-smoothstep(1.,5.,e)));
    float th=(1.-smoothstep(.10,.34,abs(e+tide-.55+(sn(vSW*1.9)-.5)*.6)))*smoothstep(.35,.6,sn(vSW*4.2));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.98,.94),th*.75*step(e,.6));diffuseColor.rgb*=mix(vec3(1.),vec3(1.12,.80,1.04),uNight);}}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.24,wetK);');
    sh.uniforms.uT = U.uT; sh.uniforms.uNight = U.uNight;
  };
  bm0.customProgramCacheKey = () => 'lake-sand';
  const m = new THREE.Mesh(g, bm0); m.receiveShadow = true; X.scene.add(m);
  // the dry beach beyond: sand fading into the playa
  const NS2 = lowGfx ? 128 : 220, NR2 = 9, pos = new Float32Array((NR2 + 1) * NS2 * 3), cc = new Float32Array((NR2 + 1) * NS2 * 4), idx = [];
  const s2 = new THREE.Color(0xf3c983);
  for (let i = 0; i <= NR2; i++) for (let j = 0; j < NS2; j++) {
    const a = j / NS2 * TAU, u = i / NR2, wob = 4 * Math.sin(a * 9 + 1.3) + 3 * Math.sin(a * 23 + .4), r = shoreR(a) + 23 + u * (26 + wob), k = i * NS2 + j;
    pos[k * 3] = CX + Math.cos(a) * r; pos[k * 3 + 1] = .05; pos[k * 3 + 2] = CZ + Math.sin(a) * r;
    cc[k * 4] = s2.r * (1 - u * .08); cc[k * 4 + 1] = s2.g * (1 - u * .1); cc[k * 4 + 2] = s2.b * (1 - u * .12); cc[k * 4 + 3] = i === 0 ? 1 : (1 - sstep(.4, 1, u)) * (.9 + .1 * Math.sin(a * 41 + u * 7));
  }
  for (let i = 0; i < NR2; i++) for (let j = 0; j < NS2; j++) { const a = i * NS2 + j, b = i * NS2 + (j + 1) % NS2, c2 = (i + 1) * NS2 + j, d = (i + 1) * NS2 + (j + 1) % NS2; idx.push(a, b, c2, b, d, c2); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); bg.setAttribute('color', new THREE.BufferAttribute(cc, 4)); bg.setIndex(idx);
  bg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((NR2 + 1) * NS2 * 3).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  const bm = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  bm.receiveShadow = true; bm.renderOrder = 1; X.scene.add(bm);
}

// ================= a tiny merge kit: parts with a vertex color, merged per material =================
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _eu = new THREE.Euler(), _sv = new THREE.Vector3(), _pv = new THREE.Vector3(), _cc = new THREE.Color();
class Kit {
  constructor() { this.b = {}; }
  add(bucket, geo, o) {
    o = o || {}; const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count;
    if (!g.attributes.color) { _cc.set(o.col == null ? 0xffffff : o.col); const c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = _cc.r; c[i * 3 + 1] = _cc.g; c[i * 3 + 2] = _cc.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    _eu.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ');
    _m4.compose(_pv.set(o.x || 0, o.y || 0, o.z || 0), _q.setFromEuler(_eu), _sv.set(o.sx || 1, o.sy || 1, o.sz || 1)); g.applyMatrix4(_m4);
    (this.b[bucket] || (this.b[bucket] = [])).push(g); return g;
  }
  mesh(bucket, mat) { const l = this.b[bucket]; if (!l || !l.length) return null; const m = new THREE.Mesh(mergeGeometries(l, false), mat); m.name = bucket; return m; }
}
const GB = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 12), cyl6: new THREE.CylinderGeometry(1, 1, 1, 6), sph: new THREE.SphereGeometry(1, 12, 8), cone: new THREE.ConeGeometry(1, 1, 8), cone4: new THREE.ConeGeometry(1, 1, 4) };
// a cushion: the unit box with fat round edges, for seats, engines and everything else on a toy boat that was a brick
const CUSHION = OLD ? GB.box : (() => { const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3(), k = .27; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const a of ['x', 'y', 'z']) if (Math.abs(v[a]) < .4) v[a] = Math.sign(v[a]) * (.5 - k); c.set(clampU(v.x, .5 - k), clampU(v.y, .5 - k), clampU(v.z, .5 - k)); v.sub(c).normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(k).add(c); p.setXYZ(i, v.x, v.y, v.z); } return g; })();
function clampU(x, m) { return Math.max(-m, Math.min(m, x)); }

// a V hull, stern at -L/2, bow at +L/2, deck edge at y = 0; flat-shaded, three color bands (stripe, side, bottom)
function hullGeo(L, B, D, cTop, cSide, cBot, cDeck) {
  const n = 16, secs = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, z = -L / 2 + t * L;
    const w = B / 2 * (t < .55 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - .55) / .45) ** 2))) + (t >= 1 ? 0 : 0);
    const d = D * (t < .6 ? 1 : 1 - (t - .6) / .4 * .7), yt = t > .72 ? (t - .72) * .5 : 0;
    secs.push([[-w, yt, z], [-w * .97, yt - .26, z], [-w * .84, -d * .45, z], [0, -d, z], [w * .84, -d * .45, z], [w * .97, yt - .26, z], [w, yt, z]]);
  }
  const pos = [], col = [], cA = new THREE.Color(cTop), cB = new THREE.Color(cSide), cC = new THREE.Color(cBot), cD = new THREE.Color(cDeck);
  const tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) col.push(k.r, k.g, k.b); };
  const band = [cA, cB, cB, cC, cC, cB, cA];
  for (let i = 0; i < n; i++) {
    const s0 = secs[i], s1 = secs[i + 1];
    for (let k = 0; k < 6; k++) { const k2 = k < 3 ? band[k] : band[k + 1]; tri(s0[k], s1[k], s1[k + 1], k2); tri(s0[k], s1[k + 1], s0[k + 1], k2); }
    tri(s0[0], s0[6], s1[6], cD); tri(s0[0], s1[6], s1[0], cD);
  }
  const s = secs[0]; for (let k = 1; k < 6; k++) tri(s[0], s[k + 1], s[k], cB);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}

let paintMat = null, glassMat = null, chromeMat = null;
const STYLES = {
  racer: { L: 6.4, B: 2.2, D: .75, max: 26, boost: 1.45, acc: 13, turn: 1.75, r: 2.2, free: .32, seat: [0, .02, -.6], cam: 9.5 },
  cig: { L: 8.8, B: 2.3, D: .8, max: 30, boost: 1.38, acc: 12, turn: 1.35, r: 2.8, free: .34, seat: [0, .02, -1.2], cam: 11.5 },
  runabout: { L: 5.8, B: 2.3, D: .7, max: 22, boost: 1.45, acc: 12, turn: 1.8, r: 2.1, free: .32, seat: [-.45, .02, -.3], cam: 9 },
  jetski: { L: 3.1, B: 1.15, D: .5, max: 21, boost: 1.5, acc: 15, turn: 2.6, r: 1.3, free: .25, seat: [0, .28, -.35], cam: 7, ski: true },
  party: { L: 8.5, B: 3.6, D: .5, max: 11, boost: 1.35, acc: 6, turn: 1.0, r: 3.6, free: .55, seat: [0, .2, -2.6], cam: 14, stand: true },
};
function buildBoatModel(st, c1, c2, glow, name) {
  const S = STYLES[st], K = new Kit(), g = new THREE.Group();
  const add = (geo, o, b) => K.add(b || 'paint', geo, o);
  if (st === 'party') {
    for (const s of [-1, 1]) { add(GB.cyl, { x: s * 1.3, y: -.2, z: 0, sx: .42, sy: S.L * .95, sz: .42, rx: PI / 2, col: 0xd9dde2 }); add(GB.sph, { x: s * 1.3, y: -.2, z: S.L * .475, sx: .42, sy: .42, sz: .8, col: 0xd9dde2 }); }
    add(GB.box, { y: .15, sx: S.B, sy: .2, sz: S.L, col: 0x7a5a3a });
    add(CUSHION, { y: .7, z: -2.9, sx: 2.2, sy: 1, sz: 1.2, col: OLD ? c1 : c2 });       // the DJ booth
    add(GB.box, { y: 1.23, z: -2.9, sx: 2.3, sy: .06, sz: 1.3, col: 0x222222 });
    for (const [x, z] of [[-1.6, -3.8], [1.6, -3.8], [-1.6, 3.6], [1.6, 3.6], [-1.6, 0], [1.6, 0]]) add(GB.cyl, { x, y: 1.55, z, sx: .06, sy: 2.8, sz: .06, col: 0xe0e0e0 });
    add(CUSHION, { y: 3.0, sx: S.B + .2, sy: OLD ? .12 : .22, sz: S.L - .6, col: c2 });
    for (const s of [-1, 1]) add(GB.box, { x: s * 1.75, y: .62, sx: .05, sy: .05, sz: S.L - .8, col: 0xe0e0e0 }, 'chrome');
    for (const s of [-1, 1]) add(CUSHION, { x: s * 1.0, y: .55, z: 1.6, sx: .9, sy: .6, sz: 3.2, col: 0xf2e6d0 });
    add(GB.sph, { y: 2.6, z: .5, sx: .35, sy: .35, sz: .35, col: 0xffffff }, 'chrome');   // a mirror ball
    for (const s of [-1, 1]) add(GB.box, { x: s * (S.B / 2 + .06), y: 3.0, sx: .06, sy: .08, sz: S.L - .6, col: glow }, 'neon');
    for (const s of [-1, 1]) add(GB.box, { x: s * 1.3, y: -.05, sx: .05, sy: .05, sz: S.L * .9, col: c2 }, 'neon');
  } else {
    add(hullGeo(S.L, S.B, S.D, c2, c1, st === 'cig' ? 0x1a1a22 : 0xf2efe8, st === 'cig' ? 0xe9e1cf : 0xc79a68));
    if (st === 'jetski') {
      add(CUSHION, { y: .2, z: -.3, sx: OLD ? .5 : .6, sy: OLD ? .28 : .36, sz: 1.3, col: OLD ? 0x222222 : 0xfff2e0 });
      add(CUSHION, { y: .25, z: .55, sx: .8, sy: .35, sz: .8, rx: -.3, col: c1 });
      add(GB.box, { y: .62, z: .6, sx: .85, sy: .06, sz: .08, col: 0x333333 }, 'chrome');
      for (const s of [-1, 1]) add(GB.box, { x: s * .5, y: .02, z: -.6, sx: .08, sy: .06, sz: 1.6, col: glow }, 'neon');
    } else {
      // windscreen, console, seats, engine
      const wz = st === 'cig' ? 1.0 : .6, wy = st === 'cig' ? .28 : .42;
      add(GB.box, { y: .28, z: wz, sx: S.B * .78, sy: wy, sz: .06, rx: -.55 }, 'glass');
      add(CUSHION, { x: st === 'runabout' ? -.45 : 0, y: .25, z: wz - .45, sx: .7, sy: .45, sz: .4, col: OLD ? 0x222428 : c1 });
      const seatC = st === 'cig' ? 0xf2efe8 : 0xf4e3c3;
      for (const x of st === 'runabout' ? [-.45, .45] : [-.42, .42]) { add(CUSHION, { x, y: .15, z: S.seat[2] - .1, sx: .66, sy: .34, sz: .66, col: seatC }); add(CUSHION, { x, y: .5, z: S.seat[2] - .45, sx: .66, sy: .6, sz: OLD ? .14 : .24, col: OLD ? seatC : 0xff8a6a }); }
      if (st !== 'runabout') add(CUSHION, { y: .2, z: -S.L / 2 + .9, sx: S.B * .7, sy: .35, sz: 1.2, col: c2 });
      const eng = st === 'cig' ? [-.5, .5] : [0];
      for (const x of eng) { add(CUSHION, { x, y: .05, z: -S.L / 2 - .12, sx: OLD ? .36 : .46, sy: .62, sz: OLD ? .36 : .46, col: OLD ? 0x1b1b1f : 0xfff2e0 }); add(CUSHION, { x, y: .4, z: -S.L / 2 - .1, sx: OLD ? .4 : .5, sy: OLD ? .14 : .26, sz: OLD ? .42 : .52, col: OLD ? c2 : c1 }, OLD ? 'chrome' : 'paint'); }
      if (st === 'racer') add(CUSHION, { y: .72, z: -S.L / 2 + .5, sx: S.B * .9, sy: OLD ? .06 : .12, sz: .55, col: c1 });   // a little spoiler
      for (const s of [-1, 1]) add(GB.box, { x: s * S.B / 2 * .86, y: -.33, z: -.3, sx: .07, sy: .06, sz: S.L * .7, col: glow }, 'neon');
      for (const s of [-1, 1]) add(GB.box, { x: s * S.B / 2 * .99, y: .04, z: -.2, sx: .04, sy: .05, sz: S.L * .6, col: 0xdddddd }, 'chrome');
    }
  }
  const paint = K.mesh('paint', paintMat); paint.castShadow = true; g.add(paint);
  const ch = K.mesh('chrome', chromeMat); if (ch) g.add(ch);
  const gl = K.mesh('glass', glassMat); if (gl) g.add(gl);
  const ne = K.mesh('neon', X.neon(glow, 1.3)); if (ne) { ne.material = neonVC(); g.add(ne); }
  // the name on both sides
  if (name && st !== 'jetski') {
    const t = nameTex(name, glow); const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .25, roughness: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(3.2, S.L * .45), .4), m); p.position.set(s * (S.B / 2 + .02), st === 'party' ? .3 : -.15, st === 'party' ? 1 : .2); p.rotation.y = s * PI / 2; g.add(p); }
  }
  g.rotation.order = 'YXZ';
  return g;
}
let _neonVC = null;
function neonVC() {   // one glow material for every boat's neon, the color rides per vertex; brighter at night
  if (_neonVC) return _neonVC;
  _neonVC = new THREE.MeshStandardMaterial({ color: 0x222222, vertexColors: true, emissive: 0xffffff, emissiveIntensity: 1.2, roughness: .4 });
  _neonVC.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance*=vColor.rgb;'); };
  _neonVC.customProgramCacheKey = () => 'lake-neon-vc';
  return _neonVC;
}
function nameTex(name, col) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d');
  g.font = 'italic 800 46px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = 'rgba(10,10,20,.85)'; g.strokeText(name.toUpperCase(), 256, 34);
  g.fillStyle = '#' + new THREE.Color(col).getHexString(); g.fillText(name.toUpperCase(), 256, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ================= the boats =================
const DOCK_BOATS = [
  ['Neon Viper', 'racer', 0xff2f8f, 0x15151c, 0xff4fa8], ['Sunset Cigarette', 'cig', 0xff7a1f, 0xfff2e0, 0xffb020], ['Blue Lagoon', 'runabout', 0x1fb8c4, 0xf2efe8, 0x46f1ff],
  ['Thunder Duck', 'racer', 0x7a3cff, 0xffd23f, 0xb48cff], ['Silver Bullet', 'cig', 0xc9ced6, 0x1d4fa8, 0x46a0ff], ['Disco Barge', 'party', 0x2a1a4a, 0xff4fa8, 0xff4fa8],
  ['Zippy', 'jetski', 0xffd23f, 0x222222, 0xffe23f], ['Mojito', 'jetski', 0x8bff3a, 0x1a3a1a, 0xb4ff39],
];
const RIVALS = [
  ['Coral Comet', 'racer', 0xe8303a, 0xffffff, 0xff5a3c, 'Captain Coral', { body: 0xe8303a, cape: 0xffffff, hat: 0xffd23f }],
  ['Sky Rocket', 'racer', 0x2a6bff, 0xe8f4ff, 0x46c8ff, 'Skipper Sky', { body: 0x2a6bff, cape: 0xffffff, hat: 0x46f1ff }],
  ['Aloha Arrow', 'cig', 0x23b36b, 0xfff2c0, 0x6bff9a, 'Admiral Aloha', { body: 0x23b36b, cape: 0xff8fcf, hat: 0xfff2c0 }],
];
const boats = [];
let cur = null;   // the boat Phoenix drives
function makeBoat(def, i, rival) {
  const [name, st, c1, c2, glow] = def, S = STYLES[st];
  const g = buildBoatModel(st, c1, c2, glow, name); X.scene.add(g);
  const b = { name, st, S, g, pos: g.position, heading: 0, speed: 0, side: 0, vy: 0, air: false, airT: 0, sPrev: null, pitch: 0, roll: 0, spinT: 0, flip: 0, trickN: 0, hopCd: 0,
    slot: rival ? null : SLOTS[i], rival: !!rival, mode: rival ? 'cruise' : 'dock', away: 0, wp: null, glow: new THREE.Color(glow), race: null, ride: null, wakeT: 0, inp: { thr: 0, steer: 0, boost: false }, skill: 1, captain: null, lane: 0 };
  if (rival) {
    b.captain = X.makeCharacter(Object.assign({}, def[6])); b.captain.g.position.set(S.seat[0], S.seat[1], S.seat[2]); g.add(b.captain.g); b.capName = def[5];
    const a = DOCK.a + PI + i * 2.1, r = shoreR(a) * .6; b.pos.set(CX + Math.cos(a) * r, WL, CZ + Math.sin(a) * r); b.heading = R(0, TAU);
  } else { const p = slotPose(b.slot, { x: 0, z: 0, h: 0 }); b.pos.set(p.x, WL, p.z); b.heading = p.h; }
  boats.push(b); return b;
}

// ================= decor: palms, reeds, cabanas, the tiki bar, lights =================
const LIGHTS = [];   // reflection lights on the water: {x,y,z, col:Color, k}
let bulbs = null, torches = null, palmMat = null;
function shorePoint(a, off, out) { const r = shoreR(a) + off; out.x = CX + Math.cos(a) * r; out.z = CZ + Math.sin(a) * r; return out; }
const nearDock = (x, z, m) => { dL(x, z, _dl); return _dl.u > -20 - m && _dl.u < 70 && Math.abs(_dl.w) < 24 + m; };
function palmGeo() {   // a thick ringed trunk that leans, and nine big spoon-shaped fronds
  const H = 8.2, g0 = tube([[0, -.1, 0], [.1, H * .33, 0], [.55, H * .7, 0], [1.4, H, 0]], .42, 22, 8, .62), L = [], pos = [], col = [];
  { const g = g0.clone(), p = g.attributes.position, c = new Float32Array(p.count * 3), a = new THREE.Color(0xc8935c), b = new THREE.Color(0x8a5a38);
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = .5 + .5 * Math.sin(y * 6.4), cx = 1.4 * Math.pow(clamp(y / H, 0, 1), 1.9); p.setX(i, cx + (p.getX(i) - cx) * (1 + k * .16)); p.setZ(i, p.getZ(i) * (1 + k * .16)); _cc.copy(b).lerp(a, k); c.set([_cc.r, _cc.g, _cc.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); L.push([g]); }
  const n = 9, seg = 8, cA = new THREE.Color(0x159a52), cB = new THREE.Color(0x8fe04e), cR = new THREE.Color(0xe2d072), tri = (A, B, C, k0, k1, k2) => { for (const [v, k] of [[A, k0], [B, k1], [C, k2]]) { pos.push(...v); _cc.copy(cA).lerp(cB, clamp(k, 0, 1)); if (k < 0) _cc.copy(cR); col.push(_cc.r, _cc.g, _cc.b); } }, G = rng(77);
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + G() * .25, len = 3.7 + G() * 1.2, up = i % 2 ? 1.05 : .55, ca = Math.cos(a), sa = Math.sin(a), at = (t, w, dy) => { const y = up * 1.5 * t - 3.1 * t * t + dy, z = t * len * (1 - .12 * t); return [1.4 + sa * z + ca * w, H + .1 + y, ca * z - sa * w]; };
    // one smooth, spoon-shaped leaf with a folded rib: two rows of quads
    const wd = t => 1.02 * Math.pow(Math.sin(PI * Math.min(1, .1 + t * .9)), .8);
    for (let j = 0; j < seg; j++) { const t0 = j / seg, t1 = (j + 1) / seg, m0 = at(t0, 0, .06), m1 = at(t1, 0, .06), k0 = .15 + t0 * .6, k1 = .15 + t1 * .6;
      for (const sd of [-1, 1]) { const w0 = wd(t0), w1 = wd(t1), o = at(t0, sd * w0, -w0 * .34), q = at(t1, sd * w1, -w1 * .34); if (sd > 0) { tri(m0, q, o, k0 + .35, k1, k0); tri(m0, m1, q, k0 + .35, k1 + .35, k1); } else { tri(m0, o, q, k0 + .35, k0, k1); tri(m0, q, m1, k0 + .35, k1, k1 + .35); } } }
  }
  const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); f.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); f.computeVertexNormals(); L.push([f]);
  const nut = new THREE.IcosahedronGeometry(.27, 1); for (let i = 0; i < 4; i++) L.push([nut, 1.4 + Math.cos(i * 1.6) * .34, H - .3, Math.sin(i * 1.6) * .34, 1, 1.1, 1, 0, 0, 0, i % 2 ? 0x8a5a34 : 0x6a4426]);
  return merge(L);
}
function reedGeo() {
  const K = new Kit();
  for (let i = 0; i < 9; i++) { const a = R(0, TAU), d = R(0, .7), h = R(1.2, 2.3); K.add('r', GB.cone, { x: Math.cos(a) * d, y: h / 2, z: Math.sin(a) * d, sx: .035, sy: h, sz: .035, rx: R(-.15, .15), rz: R(-.15, .15), col: pickOf([0x6f8f3a, 0x88a04a, 0x5d7a32]) }); if (i % 3 === 0) K.add('r', GB.cyl, { x: Math.cos(a) * d, y: h + .1, z: Math.sin(a) * d, sx: .06, sy: .35, sz: .06, col: 0x6a4428 }); }
  return mergeGeometries(K.b.r, false);
}
function swayMat(k) {   // palms and reeds lean with the breeze (a few lines in the vertex shader; the height does the bending)
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.uSway = U.uT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSway;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  {float ph=instanceMatrix[3].x*.13+instanceMatrix[3].z*.07;float h=max(0.,transformed.y);transformed.x+=sin(uSway*1.1+ph)*${k.toFixed(3)}*h*h;transformed.z+=cos(uSway*.8+ph*1.3)*${(k * .6).toFixed(3)}*h*h;}
#endif`);
  };
  m.customProgramCacheKey = () => 'lake-sway' + k;
  return m;
}
function buildDecor() {
  const big = new THREE.Group(), small = new THREE.Group(); big.userData.lod = 'big'; small.userData.lod = 'small';
  const mat = X.mat, neon = X.neon, M = (geo, m, sx, sy, sz, x, y, z, parent) => { const o = new THREE.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); (parent || big).add(o); return o; };
  const wood = mat(0x8a6038, { roughness: .85 }), dark = mat(0x4a3020, { roughness: .9 }), thatch = mat(0xc8a05a, { roughness: 1 }), white = mat(0xf2efe8, { roughness: .7 });
  const pt = { x: 0, z: 0 }, obs = X.obstacles;
  // ---- palms (instanced), in groves around the beach
  const pg = palmGeo(); palmMat = swayMat(.0012);
  const nP = lowGfx ? 50 : 96, palms = new THREE.InstancedMesh(pg, palmMat, nP); palms.castShadow = true; palms.receiveShadow = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let np = 0;
  for (let t = 0; t < 2000 && np < nP; t++) {
    const grove = Math.floor(Math.random() * 14), a = grove / 14 * TAU + R(-.12, .12) + .2, off = R(-24, -5);
    shorePoint(a, -off, pt); if (nearDock(pt.x, pt.z, 6)) continue;
    let ok = true; for (let i = 0; i < np; i++) { palms.getMatrixAt(i, m4); ps.setFromMatrixPosition(m4); if (Math.hypot(ps.x - pt.x, ps.z - pt.z) < 4.5) { ok = false; break; } } if (!ok) continue;
    const s = R(.8, 1.3); q.setFromAxisAngle(up, R(0, TAU)); m4.compose(ps.set(pt.x, 0, pt.z), q, sc.set(s, s * R(.85, 1.2), s)); palms.setColorAt(np, _cc.setHSL(.24 + R(-.06, .06), .25, R(.86, .98))); palms.setMatrixAt(np++, m4); obs.push({ x: pt.x, z: pt.z, r: .4 });
  }
  palms.count = np; palms.instanceMatrix.needsUpdate = true; palms.computeBoundingSphere(); X.scene.add(palms);
  // ---- reeds along the waterline
  const nR = lowGfx ? 90 : 220, reeds = new THREE.InstancedMesh(reedGeo(), swayMat(.02), nR); let nr = 0;
  for (let t = 0; t < 3000 && nr < nR; t++) {
    const clump = Math.floor(Math.random() * 26), a = clump / 26 * TAU + R(-.05, .05) + 1.1, off = R(-1.5, 4);
    shorePoint(a, -off, pt); if (nearDock(pt.x, pt.z, 10)) continue;
    const s = R(.7, 1.2); q.setFromAxisAngle(up, R(0, TAU)); m4.compose(ps.set(pt.x, bedOf(off) , pt.z), q, sc.set(s, s, s)); reeds.setMatrixAt(nr++, m4);
  }
  reeds.count = nr; reeds.instanceMatrix.needsUpdate = true; reeds.computeBoundingSphere(); X.scene.add(reeds);
  // ---- cabanas with loungers and umbrellas, in a row on the beach either side of the dock
  const CAB = [-.55, -.4, -.27, .27, .4, .55, PI - .3, PI, PI + .3], sail = [0xff4fa8, 0x46f1ff, 0xffd23f, 0xf2efe8, 0x2ee59d];
  for (const da of CAB) {
    const a = DOCK.a + da; shorePoint(a, 14, pt); const rot = Math.atan2(CX - pt.x, CZ - pt.z);
    const g = new THREE.Group(); g.position.set(pt.x, 0, pt.z); g.rotation.y = rot;
    for (const [x, z] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) M(GB.cyl, wood, .08, 2.6, .08, x, 1.3, z, g);
    M(GB.cone4, thatch, 2.6, 1.3, 2.6, 0, 3.2, 0, g).rotation.y = PI / 4;
    const cur = mat(pickOf(sail), { roughness: .9, side: THREE.DoubleSide });
    for (const s of [-1, 1]) M(GB.box, cur, .04, 2.2, .9, s * 1.42, 1.4, -1.0, g);
    M(GB.box, white, 2.4, .35, 2.2, 0, .18, -.2, g); M(GB.box, mat(0xf4e3c3), 2.3, .12, 2.1, 0, .41, -.2, g); for (const [x, c] of [[-.7, 0xff8fb8], [0, 0xffd23f], [.7, 0x46d6e0]]) M(BALL, mat(c, { roughness: .95 }), .42, .3, .2, x, .72, -1.05, g); M(BALL, X.neon(0xffb35a, .9), .2, .26, .2, 0, 2.35, -.2, g); LF.add(pt.x, pt.z, 0xffb35a, 7, .34);
    for (const s of [-1, 1]) { const l = new THREE.Group(); l.position.set(s * 2.6 + R(-.3, .3), 0, 2.6); l.rotation.y = R(-.3, .3); g.add(l); M(GB.box, white, .7, .22, 1.9, 0, .28, 0, l); M(GB.box, white, .7, .1, .8, 0, .62, -.85, l).rotation.x = -.6; M(GB.box, mat(pickOf(sail)), .6, .05, 1.0, 0, .42, .35, l); }
    const um = new THREE.Group(); um.position.set(0, 0, 4.6); g.add(um); M(GB.cyl, white, .04, 2.6, .04, 0, 1.3, 0, um); parasol(M, um, 0, 2.6, 0, 1.75, pickOf(sail.slice(0, 3)), 0xfff6e4, mat);
    (Math.abs(da) > 1 ? small : big).add(g); obs.push({ x: pt.x, z: pt.z, r: 1.9 });
  }
  // ---- the tiki bar, by the dock
  { dW(-14, -18, pt); const g = new THREE.Group(); g.position.set(pt.x, 0, pt.z); g.rotation.y = Math.atan2(DOCK.ux, DOCK.uz) + PI / 2;
    for (const [x, z] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) M(GB.cyl, dark, .14, 3.4, .14, x, 1.7, z, g);
    M(GB.cone4, thatch, 5.4, 1.8, 4.4, 0, 4.2, 0, g).rotation.y = PI / 4;
    M(GB.box, wood, 6, 1.1, .8, 0, .55, 1.6, g); M(GB.box, mat(0x2a1a10), 6.3, .1, 1.1, 0, 1.15, 1.6, g);
    for (let i = 0; i < 5; i++) { M(GB.cyl, dark, .05, .8, .05, -2.4 + i * 1.2, .4, 2.6, g); M(GB.cyl, mat(pickOf(sail)), .28, .1, .28, -2.4 + i * 1.2, .82, 2.6, g); }
    M(GB.box, wood, 5.6, 1.6, .3, 0, 1.6, -1.6, g);
    for (let i = 0; i < 9; i++) M(GB.cyl, mat(pickOf([0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39])), .07, .3, .07, -2.4 + i * .6, 2.6, -1.5, g);
    const sign = signMesh('TIKI BAR', '#ffd23f', 3.6, .8); sign.position.set(0, 3.25, 2.05); g.add(sign);
    big.add(g); obs.push({ x: pt.x, z: pt.z, r: 3.3 }); LIGHTS.push({ x: pt.x, y: 3, z: pt.z, col: new THREE.Color(0xffb35a), k: 1.4 });
  }
  // ---- the dock: planks, pilings, the T-head, finger piers, bollards, a starter tower
  const plank = mat(OLD ? 0x9a7048 : 0xc08a58, { roughness: .9 }), board = mat(0xd9a873, { roughness: .9 }), pile = mat(OLD ? 0x5a3f28 : 0x9a5a3e, { roughness: .9 }), CAP = [0xff6f5a, 0xfff0d6, 0x35c0c8], pr = OLD ? .16 : .24; let nPile = 0;
  const H = DOCK.Y, rotD = Math.atan2(DOCK.ux, DOCK.uz);
  for (const d of DECKS) {
    const u = (d[0] + d[1]) / 2, w = (d[2] + d[3]) / 2, lu = d[1] - d[0], lw = d[3] - d[2]; dW(u, w, pt);
    const o = M(GB.box, plank, lw, .22, lu, pt.x, H - .11, pt.z); o.rotation.y = rotD; o.receiveShadow = true;
    const np2 = Math.max(1, Math.floor(lu / 4)); for (let s = 0; s <= np2; s++) for (const side of [d[2], d[3]]) { dW(d[0] + s * lu / np2, side, pt); M(GB.cyl, pile, pr, 2.6, pr, pt.x, H - 1.1, pt.z); if (!OLD) M(BALL, mat(CAP[nPile++ % 3], { roughness: .5 }), .3, .2, .3, pt.x, H + .24, pt.z); }
    if (!OLD) { const along = lu > lw, n = Math.floor((along ? lu : lw) / 1.7); for (let i = 0; i < n; i++) { const t = (i + .5) / n - .5; dW(u + (along ? t * lu : 0), w + (along ? 0 : t * lw), pt); const b = M(GB.box, board, along ? lw - .5 : .8, .06, along ? .8 : lu - .5, pt.x, H + .002, pt.z); b.rotation.y = rotD; b.receiveShadow = true; } }   // every other board is a lighter one
    for (const side of [d[2] + .1, d[3] - .1]) { dW(u, side, pt); const n2 = M(GB.box, neon(0x46f1ff, .8), .06, .06, lu, pt.x, H + .02, pt.z); n2.rotation.y = rotD; }
  }
  for (const s of SLOTS) { dW(s[0], s[1] > 0 ? (s[2] ? 15.3 : 2.4) : (s[2] ? -15.3 : -2.4), pt); if (s[2]) dW(58.3, s[1], pt); M(GB.cyl, mat(0x222222), .14, .4, .14, pt.x, H + .2, pt.z); }
  // lamp posts along the pier
  for (let u = 0; u <= 56; u += 14) for (const w of [-2.1, 2.1]) { dW(u, w, pt); if (OLD) M(GB.cyl, mat(0x333333), .06, 3.4, .06, pt.x, H + 1.7, pt.z); else { for (let i = 0; i < 6; i++) M(GB.cyl, mat(i % 2 ? 0xfff0d6 : 0x35c0c8, { roughness: .5 }), .11, .57, .11, pt.x, H + .28 + i * .57, pt.z); M(BALL, mat(0xffc23c, { roughness: .4 }), .3, .14, .3, pt.x, H + 3.34, pt.z); } M(OLD ? GB.sph : BALL, neon(0xffe2a8, OLD ? 1.3 : 1), OLD ? .22 : .32, OLD ? .22 : .32, OLD ? .22 : .32, pt.x, H + (OLD ? 3.5 : 3.62), pt.z); if (w > 0) LIGHTS.push({ x: pt.x, y: H + 3.5, z: pt.z, col: new THREE.Color(0xffd9a0), k: 1 }); }
  // the starter tower at the end of the T, checkered flag
  { dW(55, 13.5, pt); const g = new THREE.Group(); g.position.set(pt.x, H, pt.z); g.rotation.y = rotD;
    for (const [x, z] of [[-.9, -.9], [.9, -.9], [-.9, .9], [.9, .9]]) OLD ? M(GB.box, white, .12, 4.4, .12, x, 2.2, z, g) : M(GB.cyl, white, .15, 4.4, .15, x, 2.2, z, g);
    M(GB.box, mat(0x1a1a22), 2.3, .2, 2.3, 0, 4.4, 0, g); M(GB.box, mat(0xd7263d), 2.4, .9, 2.4, 0, 5.0, 0, g);
    const sign = signMesh('OASIS CUP', '#ff4fa8', 2.4, .55); sign.position.set(0, 5.0, 1.22); g.add(sign);
    const back = signMesh('OASIS CUP', '#ff4fa8', 2.4, .55); back.position.set(0, 5.0, -1.22); back.rotation.y = PI; g.add(back);
    M(GB.cyl, white, .04, 2.4, .04, .9, 6.6, .9, g); const fl = M(GB.box, mat(0xffffff), .02, .7, 1.1, .9, 7.4, 1.45, g); fl.material = checkerMat();
    big.add(g); }
  // the big neon arch over the head of the pier
  { dW(-6, 0, pt); const g = new THREE.Group(); g.position.set(pt.x, 0, pt.z); g.rotation.y = rotD + PI;
    for (const s of [-1, 1]) { M(GB.cyl, wood, .22, 6, .22, s * 3.2, 3, 0, g); }
    M(GB.box, mat(0x1b1430), 7.2, 1.3, .25, 0, 6.2, 0, g);
    const t1 = signMesh('OASIS LAKE · SPEEDBOATS', '#46f1ff', 6.8, 1.1); t1.position.set(0, 6.2, .14); g.add(t1);
    const t2 = signMesh('OASIS LAKE · SPEEDBOATS', '#46f1ff', 6.8, 1.1); t2.position.set(0, 6.2, -.14); t2.rotation.y = PI; g.add(t2);
    big.add(g); LIGHTS.push({ x: pt.x, y: 6, z: pt.z, col: new THREE.Color(0x46f1ff), k: 1.6 }); }
  // ---- string lights on posts round the dock side of the beach, tiki torches in between
  const bp = [], bc = [], pal = [0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39, 0xff9a1f, 0xffffff].map(c => new THREE.Color(c)), posts = [];
  for (let a = DOCK.a - 1.25; a <= DOCK.a + 1.25; a += .085) { shorePoint(a, 7, pt); if (nearDock(pt.x, pt.z, 1)) continue; posts.push({ x: pt.x, z: pt.z }); M(GB.cyl, wood, .07, 4.2, .07, pt.x, 2.1, pt.z); }
  for (let i = 0; i + 1 < posts.length; i++) {
    const A = posts[i], B = posts[i + 1]; if (Math.hypot(A.x - B.x, A.z - B.z) > 25) continue;
    for (let k = 0; k <= 10; k++) { const t = k / 10; bp.push(lerp(A.x, B.x, t), 4.1 - Math.sin(t * PI) * .9, lerp(A.z, B.z, t)); const c = pal[(i * 11 + k) % pal.length]; bc.push(c.r * 1.8, c.g * 1.8, c.b * 1.8); }
    if (i % 3 === 0) LIGHTS.push({ x: (A.x + B.x) / 2, y: 3.4, z: (A.z + B.z) / 2, col: pal[i % pal.length].clone(), k: .9 });
  }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
    bulbs = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.1, map: X.glowMap, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); X.scene.add(bulbs); }
  const tp = [];
  for (let a = DOCK.a + PI - 1.6; a <= DOCK.a + PI + 1.6; a += .16) { shorePoint(a, 9, pt); M(GB.cyl, dark, .07, 2.2, .07, pt.x, 1.1, pt.z, small); M(GB.cyl, mat(0x222222), .14, .3, .14, pt.x, 2.25, pt.z, small); tp.push(pt.x, 2.7, pt.z); if (tp.length % 9 === 0) LIGHTS.push({ x: pt.x, y: 2.7, z: pt.z, col: new THREE.Color(0xff8a2a), k: 1.1 }); }
  for (let a = DOCK.a - 1.6; a <= DOCK.a + 1.6; a += .3) { shorePoint(a, 16, pt); if (nearDock(pt.x, pt.z, 4)) continue; M(GB.cyl, dark, .07, 2.2, .07, pt.x, 1.1, pt.z, small); tp.push(pt.x, 2.7, pt.z); }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3));
    torches = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.3, map: X.glowMap, color: 0xff9a3a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); X.scene.add(torches); }
  beachLife(M, mat, neon, big, small);
  X.scene.add(big, small); const root = new THREE.Group(); root.add(big, small); X.bakeStatic(root);
}
// everything that makes it a beach: rocks, shells, towels, a sand castle, a flamingo float, fires, and lotus lanterns on the water at night
let lotus = null, flamingo = null; const LOTUS = [], FIRES = [], FLAM = { x: 0, z: 0, h: 0 };
function beachLife(M, mat, neon, big, small) {
  const G = rng(4711), pt = { x: 0, z: 0 }, at = (a, off) => { shorePoint(a, off, pt); return pt; }, grp = (a, off, ry, lod) => { at(a, off); const g = new THREE.Group(); g.position.set(pt.x, 0, pt.z); g.rotation.y = ry == null ? Math.atan2(CX - pt.x, CZ - pt.z) : ry; (lod || small).add(g); return g; };
  // sun-warmed boulders, half in the water
  const rock = [puff(1, 2, 3, .16), puff(1, 2, 8, .2), puff(1, 1, 5, .16)], tones = [0xd8a27a, 0xc48a6c, 0xe3b98c, 0xb98290];
  for (let i = 0; i < 26; i++) { const a = G() * TAU; for (let k = 0; k < 3; k++) { at(a + (G() - .5) * .035, G() * 7 - 3); if (nearDock(pt.x, pt.z, 6)) continue; const r = (k ? .45 : .95) * (.7 + G() * .6), o = M(rock[(i + k) % 3], mat(tones[(i + k) % 4], { roughness: .92 }), r * 1.25, r * .8, r, pt.x, bedOf(edge(pt.x, pt.z)) + r * .22, pt.z, small); o.rotation.y = G() * 6; if (r > .4) bump(pt.x, pt.z, r * 1.05, r + .6); } }
  // shells and starfish as big as cushions
  const star = new THREE.CylinderGeometry(1, 1, .3, 10); { const p = star.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), q = Math.round(Math.atan2(x, z) / (TAU / 10)); if (Math.hypot(x, z) > .5 && ((q % 2) + 2) % 2) { p.setX(i, x * .42); p.setZ(i, z * .42); } } star.computeVertexNormals(); }
  for (let i = 0; i < 40; i++) { at(DOCK.a + (G() - .5) * 3, 3 + G() * 9); if (nearDock(pt.x, pt.z, 1)) continue; const k = i % 3, r = .28 + G() * .22; if (k < 2) M(star, mat([0xff7a5c, 0xff9ec2, 0xffc14d][i % 3], { roughness: .8 }), r, r * .5, r, pt.x, .06, pt.z, small).rotation.y = G() * 6; else { const g = new THREE.Group(); g.position.set(pt.x, .02, pt.z); g.rotation.y = G() * 6; small.add(g); for (let j = -2; j <= 2; j++) M(BALL, mat(j % 2 ? 0xffe3cf : 0xffb9a0, { roughness: .6 }), .09, .12, .3, j * .1, .08, -Math.abs(j) * .04, g).rotation.y = j * .24; } }
  // towels, a ball, a surfboard fence
  const cloth = [0xff4fa8, 0x46d6e0, 0xffd23f, 0x9b6bff, 0x2ee59d, 0xff7a3a];
  for (let i = 0; i < 9; i++) { const g = grp(DOCK.a + (i < 5 ? .13 : -.66) + i * .075, 7.8 + G() * 3, null); if (nearDock(g.position.x, g.position.z, 1)) continue; g.rotation.y += (G() - .5) * .8; for (let j = 0; j < 5; j++) M(GB.box, mat(j % 2 ? 0xfff6e4 : cloth[i % 6], { roughness: .95 }), 1.25, .05, .46, 0, .05, -.92 + j * .46, g); M(BALL, mat(cloth[(i + 2) % 6]), .42, .13, .2, 0, .16, -.85, g); }
  for (const da of [.2, -.2]) { const g = grp(DOCK.a + da, 20, null, big); M(GB.box, mat(0xa87446), 5.4, .16, .16, 0, 1.5, 0, g); for (const x of [-2.6, 2.6]) M(GB.cyl, mat(0x8a5a34), .12, 1.8, .12, x, .9, 0, g); for (let j = 0; j < 5; j++) { const b = M(BALL, mat(cloth[(j + (da > 0 ? 0 : 3)) % 6], { roughness: .3 }), .36, 1.55, .09, -2 + j, 1.5, .2, g); b.rotation.x = -.14; const t = M(BALL, mat(0xfff6e4, { roughness: .3 }), .09, 1.35, .1, -2 + j, 1.5, .215, g); t.rotation.x = -.14; } }
  // the sand castle, as tall as Phoenix; a peach light round it at night, or the blue moon turns the sand olive
  { const g = grp(DOCK.a + .34, 11, null, big); LF.add(g.position.x, g.position.z, 0xffb48c, 7, .9); const sand = mat(OLD ? 0xf2c980 : 0xf8bd8e, { roughness: 1 }), dk = mat(OLD ? 0xd9a866 : 0xe09f78, { roughness: 1 }), tower = (x, z, r, h, c) => { M(turn([[r * 1.25, 0], [r, .2], [r * .92, h - .25], [r * 1.2, h - .1], [r * 1.2, h + .2], [r * .8, h + .22], [0, h + .24]], 14), sand, 1, 1, 1, x, 0, z, g); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; M(GB.box, sand, .24, .28, .24, x + Math.sin(q) * r, h + .32, z + Math.cos(q) * r, g).rotation.y = q; } M(turn([[r * .85, 0], [r * .5, .7], [0, 1.4]], 12), mat(c), 1, 1, 1, x, h + .2, z, g); M(GB.cyl, dk, .03, .7, .03, x, h + 1.8, z, g); M(GB.box, mat(0xffd23f), .5, .28, .03, x + .26, h + 1.98, z, g); };
    M(turn([[3.3, 0], [2.9, .35], [2.6, .5], [0, .55]], 22), dk, 1, 1, 1, 0, 0, 0, g); tower(-1.7, 1.2, .5, 1.5, 0xff7a5c); tower(1.7, 1.2, .5, 1.5, 0x46d6e0); tower(-1.5, -1.3, .55, 1.9, 0x9b6bff); tower(1.5, -1.3, .55, 1.9, 0xff4fa8); tower(0, -.3, .8, 3, 0xffb02e); for (const z of [1.2, -1.3]) M(GB.box, sand, 3, 1.4, .4, 0, .8, z, g); for (const x of [-1.6, 1.6]) M(GB.box, sand, .4, 1.4, 2.4, x, .8, 0, g); M(BALL, mat(0x5a3a26), .36, .6, .14, 0, .75, 1.38, g); g.scale.setScalar(.5); bump(g.position.x, g.position.z, 1.35, 2.6); }
  // two fires on the sand, with driftwood to sit on
  for (const da of [-.33, .47]) { const g = grp(DOCK.a + da, 8.5, null); for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; M(rock[i % 3], mat(0x9c7f86, { roughness: .95 }), .26, .2, .24, Math.sin(q) * .8, .1, Math.cos(q) * .8, g); } for (let i = 0; i < 4; i++) { const l = M(GB.cyl, mat(0x7a4e30), .1, 1.1, .1, 0, .3, 0, g); l.rotation.set(.9, i * PI / 2, 0, 'YXZ'); } M(BALL, neon(0xff7a2a, .8), .34, .2, .34, 0, .18, 0, g); for (const q of [.6, 2.4, 4.4]) { const l = M(GB.cyl, mat(0xb08a64), .24, 1.8, .24, Math.sin(q) * 2.4, .24, Math.cos(q) * 2.4, g); l.rotation.set(0, q, PI / 2, 'YXZ'); } FIRES.push({ x: g.position.x, z: g.position.z }); LF.add(g.position.x, g.position.z, 0xff8a3a, 15, .55); LIGHTS.push({ x: g.position.x, y: 1.2, z: g.position.z, col: new THREE.Color(0xff8a2a), k: 1.3 }); }
  // the flamingo: a float as big as a car, moored off the beach. It lights up from inside at night
  { const [pink, dkp] = FLAM.m = [[0xff6fae, .75], [0xff4a94, .9]].map(([c, k]) => { const m = lantern(c, k).clone(); m.emissive.setHex(c); m.emissiveIntensity = 0; m.userData.k = k; return m; }), g = flamingo = new THREE.Group(), add = (geo, m, ...r) => { const o = M(geo, m, ...r, g); o.castShadow = true; return o; };
    add(new THREE.TorusGeometry(1.75, .72, 10, 26).rotateX(PI / 2), pink, 1, 1, 1.12, 0, .3, 0); add(tube([[0, .5, 1.7], [0, 1.6, 2.6], [0, 3, 2.35], [0, 4, 1.7], [0, 4.7, 2.1], [0, 4.7, 2.9]], .42, 20, 9, .95), pink, 1, 1, 1, 0, 0, 0); add(BALL, pink, .62, .58, .74, 0, 4.72, 2.75); add(tube([[0, 0, 0], [0, .02, .5], [0, -.32, .85]], .27, 8, 8, .5), mat(0xfff2e0), 1, 1, 1, 0, 4.62, 3.2); add(BALL, mat(0x1a1026, { roughness: .2 }), .2, .2, .26, 0, 4.24, 4.1); for (const s of [-1, 1]) { add(BALL, mat(0x1a1026, { roughness: .2 }), .1, .14, .1, s * .54, 4.85, 2.95); add(BALL, neon(0xffffff, .5), .04, .05, .04, s * .6, 4.9, 3.02); add(BALL, dkp, .5, .75, 1.25, s * 2.2, 1.1, -.4).rotation.set(-.5, s * .25, s * -.3); } add(tube([[0, .6, -1.9], [0, 1.3, -2.7], [0, 2.1, -2.7]], .5, 8, 8, .3), dkp, 1, 1, 1, 0, 0, 0);
    at(DOCK.a - .3, -9); FLAM.x = pt.x; FLAM.z = pt.z; FLAM.h = Math.atan2(pt.x - CX, pt.z - CZ) + .7; g.position.set(pt.x, 0, pt.z); g.rotation.set(0, FLAM.h, 0, 'YXZ'); X.scene.add(g); bump(pt.x, pt.z, 2.4, 3); LIGHTS.push({ x: pt.x, y: 2.4, z: pt.z, col: new THREE.Color(0xff5fa2), k: 1.2 }); }
  // paper lotuses with a light in them
  { const L = []; for (const [n, r, y, t, c] of [[8, .62, .05, 1.15, 0xffb7d8], [7, .5, .16, .75, 0xffe0ee]]) for (let i = 0; i < n; i++) L.push([BALL, 0, 0, 0, .17, .05, .36, 0, 0, 0, c, i / n * TAU + r, r, y, t]);
    const petals = L.map(l => { const g = new THREE.SphereGeometry(1, 6, 4); g.scale(l[4], l[5], l[6]); g.translate(0, 0, .3); g.rotateX(-(1.35 - l[14]) * .9); g.rotateY(l[11]); g.translate(0, l[13], 0); return [g, 0, 0, 0, 1, 1, 1, 0, 0, 0, l[10]]; }); petals.push([new THREE.IcosahedronGeometry(.19, 1), 0, .3, 0, 1, 1.2, 1, 0, 0, 0, 0xffe9a0]);
    const n = lowGfx ? 40 : 110, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, emissive: 0xffffff, emissiveIntensity: 0 }); m.userData.fam = 5; m.defines = { FX_NO_DUST: '' }; m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance*=vColor.rgb*vColor.rgb;'); }; m.customProgramCacheKey = () => 'lake-lotus';
    lotus = new THREE.InstancedMesh(merge(petals), m, n); lotus.frustumCulled = false; lotus.receiveShadow = false; const tint = [0xff8ac0, 0xffc46a, 0x7ff0e0, 0xc79bff, 0xffffff].map(c => new THREE.Color(c));
    for (let i = 0; i < n; i++) { const a = DOCK.a + (G() - .5) * 2.7, off = 2.4 + Math.pow(G(), 1.6) * 20; at(a, -off); if (nearDock(pt.x, pt.z, -4)) { pt.x = CX + Math.cos(DOCK.a + PI + G() * 2 - 1) * (R0 * .85); pt.z = CZ + Math.sin(DOCK.a + PI + G() * 2 - 1) * (R0 * .85); } const c = tint[i % 5]; LOTUS.push({ x: pt.x, z: pt.z, s: .8 + G() * .7, ph: G() * 6, c }); lotus.setColorAt(i, c); if (i % 3 === 0) LF.add(pt.x, pt.z, c, 5, .3); }
    X.scene.add(lotus); }
  if (!OLD) { for (let i = 0; i + 2 < bulbs.geometry.attributes.position.count; i += 4) { const p = bulbs.geometry.attributes.position, c = bulbs.geometry.attributes.color; LF.add(p.getX(i), p.getZ(i), _cc.setRGB(c.getX(i), c.getY(i), c.getZ(i)).clone(), 7.5, .30); } const q = torches.geometry.attributes.position; for (let i = 0; i < q.count; i++) LF.add(q.getX(i), q.getZ(i), 0xff9a4a, 11, .42);
    for (let u = 0; u <= 56; u += 14) { dW(u, 0, pt); LF.add(pt.x, pt.z, 0xffcf92, 12, .45); } }
}
const _lm = new THREE.Matrix4(), _lq = new THREE.Quaternion(), _le = new THREE.Euler(), _ls = new THREE.Vector3(), _lp = new THREE.Vector3();
function floatThings(night) {
  if (flamingo) { for (const m of FLAM.m) m.emissiveIntensity = m.userData.k * night; const y = surfY(FLAM.x, FLAM.z); flamingo.position.y = y; flamingo.rotation.set(Math.sin(T * .9) * .06, FLAM.h + Math.sin(T * .17) * .35, Math.cos(T * .7) * .07); }
  if (!lotus) return; const c = X.camera.position; lotus.visible = Math.hypot(c.x - CX, c.z - CZ) < R0 + 260; if (!lotus.visible) return; lotus.material.emissiveIntensity = .12 + 1.5 * sstep(.25, .7, night);
  for (let i = 0; i < LOTUS.length; i++) { const l = LOTUS[i], x = l.x + Math.sin(T * .13 + l.ph) * 1.1, z = l.z + Math.cos(T * .11 + l.ph) * 1.1; _lm.compose(_lp.set(x, surfY(x, z) + .03, z), _lq.setFromEuler(_le.set(Math.sin(T + l.ph) * .08, l.ph + T * .05, Math.cos(T * .8 + l.ph) * .08)), _ls.setScalar(l.s)); lotus.setMatrixAt(i, _lm); } lotus.instanceMatrix.needsUpdate = true;
}
// a small fire: a few soft flames that breathe (SAFE.flame) and a glow
VFX.each(() => {
  if (!X || !lakeNear || !FIRES.length) return; const n = sstep(.1, .6, X.night), c = X.camera.position;
  for (const f of FIRES) { if (Math.hypot(f.x - c.x, f.z - c.z) > 160) continue; for (let i = 0; i < 6; i++) { const q = (T * .9 + i / 6) % 1, w = SAFE.flame(T, .2, i); VFX.glow(f.x + Math.sin(i * 2.4 + T) * .16, .3 + q * 1.35, f.z + Math.cos(i * 2.4 + T * .8) * .16, (1 - q * .72) * 1.05 * w, FCOL[q < .35 ? 0 : q < .7 ? 1 : 2], (1 - q) * 1.1); } VFX.glow(f.x, .9, f.z, 4.6, FCOL[1], .10 + .22 * n); }
});
const FCOL = [0xffd060, 0xff8a2a, 0xe03a1c].map(c => new THREE.Color(c));
let _checker = null;
function checkerMat() { if (_checker) return _checker; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * 64 / 6, y * 16, 64 / 6 + 1, 16); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (_checker = new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: .8 })); }
function signMesh(text, col, w, h) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const g = c.getContext('2d');
  g.fillStyle = '#140f22'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = col; g.lineWidth = 10; g.strokeRect(8, 8, c.width - 16, c.height - 16);
  g.font = `800 ${Math.round(c.height * .55)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = col; g.shadowBlur = 24; g.fillStyle = col;
  let fs = Math.round(c.height * .55); while (g.measureText(text).width > c.width * .9 && fs > 10) { fs -= 4; g.font = `800 ${fs}px system-ui, sans-serif`; }
  g.fillText(text, c.width / 2, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .6, roughness: .6 }); m.userData.lakeSign = true; signMats.push(m);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}
const signMats = [];
// a parasol in eight wedges, two colours, with a frill
function parasol(M, g, x, y, z, r, c1, c2, mat) { for (let i = 0; i < 8; i++) { const w = new THREE.CylinderGeometry(.06, 1, .52, 3, 1, true, i / 8 * TAU, TAU / 8), f = new THREE.CylinderGeometry(1, 1.03, .13, 3, 1, true, i / 8 * TAU, TAU / 8).translate(0, -.32, 0), m = mat(i % 2 ? c1 : c2, { roughness: .9, side: THREE.DoubleSide }); M(w, m, r, r * .7, r, x, y, z, g); M(f, m, r, r * .7, r, x, y, z, g); } M(BALL, mat(c1), .12, .14, .12, x, y + r * .2, z, g); }

// road signs pointing to the lake (from the Temple's side of the deep playa and from the Man's road)
function roadSigns() {
  const dock = dW(-10, 0, { x: 0, z: 0 });
  const spots = [[11.75, 300], [11.3, 520]].map(([h, r]) => ({ x: Math.sin(h / 12 * TAU) * r, z: -Math.cos(h / 12 * TAU) * r }));
  for (const at of spots) {
    const grp = new THREE.Group(); grp.position.set(at.x, 0, at.z);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.16, .2, 5.6, 8), X.mat(0x8a5a32, { roughness: .85 })); post.position.y = 2.8; post.castShadow = true; grp.add(post);
    const top = new THREE.Mesh(new THREE.SphereGeometry(.34, 12, 8), X.neon(0x46f1ff, 1)); top.position.y = 5.7; grp.add(top);
    const dx = dock.x - at.x, dz = dock.z - at.z, dist = Math.hypot(dx, dz);
    const mk = back => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#0f2a33'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#46f1ff'; g.lineWidth = 7; g.strokeRect(5, 5, 502, 118);
      g.fillStyle = '#46f1ff'; g.font = '800 40px system-ui, sans-serif'; g.textBaseline = 'middle'; const d = Math.round(dist / 10) * 10 + ' m';
      if (back) { g.textAlign = 'left'; g.fillText('◀ OASIS LAKE 🌴', 18, 44); g.fillStyle = '#fff'; g.font = '600 26px system-ui, sans-serif'; g.fillText('speedboats · races · ' + d, 22, 96); }
      else { g.textAlign = 'right'; g.fillText('🌴 OASIS LAKE ▶', 494, 44); g.fillStyle = '#fff'; g.font = '600 26px system-ui, sans-serif'; g.fillText(d + ' · speedboats · races', 490, 96); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .35, roughness: .8 }); };
    const edgeM = X.mat(0x0f2a33, { roughness: .7 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.15, .12), [edgeM, edgeM, edgeM, edgeM, mk(false), mk(true)]);
    const piv = new THREE.Group(); piv.position.y = 4.5; piv.rotation.y = Math.atan2(-dz, dx); b.position.x = 2.4; b.castShadow = true; piv.add(b); grp.add(piv);
    X.scene.add(grp); X.obstacles.push({ x: at.x, z: at.z, r: .35 });
  }
}

// ================= the race course: eight neon buoy gates =================
const GATES = [], NG = 8, LAPS = 3, GATE_W = 13;
let gateMesh = null, buoyMesh = null, arrow = null;
function courseR(a) { return clamp(shoreR(a) - 72, 100, 220); }
function buildCourse() {
  const bG = new THREE.CylinderGeometry(.9, 1.2, 1.8, 10), poleG = new THREE.CylinderGeometry(.12, .12, 6, 6);
  const geo = mergeGeometries([bG, poleG.clone().translate(0, 3.5, 0), new THREE.SphereGeometry(.45, 10, 8).translate(0, 6.6, 0)], false);
  buoyMesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }), NG * 2);
  gateMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .35, .35), new THREE.MeshBasicMaterial({ color: 0xffffff }), NG);
  for (let i = 0; i < NG; i++) {
    const a = DOCK.a + i / NG * TAU, r = courseR(a), x = CX + Math.cos(a) * r, z = CZ + Math.sin(a) * r;
    const nx = Math.cos(a), nz = Math.sin(a), tx = -Math.sin(a), tz = Math.cos(a);   // n: out from the centre (across the gate), t: the way the race goes
    GATES.push({ i, a, x, z, nx, nz, tx, tz, b: [{ x: x + nx * GATE_W, z: z + nz * GATE_W }, { x: x - nx * GATE_W, z: z - nz * GATE_W }], col: new THREE.Color(i === 0 ? 0xffffff : [0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39][i % 4]) });
  }
  for (const m of [buoyMesh, gateMesh]) { m.frustumCulled = false; X.scene.add(m); }
  // the big arrow over the next gate
  const sh = new THREE.Shape(); sh.moveTo(0, -2.2); sh.lineTo(2.2, 0); sh.lineTo(.9, 0); sh.lineTo(.9, 2.2); sh.lineTo(-.9, 2.2); sh.lineTo(-.9, 0); sh.lineTo(-2.2, 0); sh.closePath();
  arrow = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .4, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffd23f, emissiveIntensity: 2.2 }));
  arrow.visible = false; X.scene.add(arrow);
  for (const G of GATES) for (const b of G.b) LIGHTS.push({ x: b.x, y: 6.6, z: b.z, col: G.col, k: .6, gate: G });
}
const _gm = new THREE.Matrix4(), _gq = new THREE.Quaternion(), _gs = new THREE.Vector3(), _gp = new THREE.Vector3(), _gc = new THREE.Color(), _ax = new THREE.Vector3(0, 1, 0);
function updateCourse(t) {
  const race = RACE.on ? RACE : null, nxt = race ? (race.me.gate) % NG : -1, night = X.night;
  for (const G of GATES) {
    const hot = G.i === nxt, k = race ? (hot ? 2.2 + Math.sin(t * 8) * .8 : .45) : .7 + night * .9;
    for (let s = 0; s < 2; s++) {
      const b = G.b[s], y = surfY(b.x, b.z); _gq.setFromAxisAngle(_ax, 0);
      _gm.compose(_gp.set(b.x, y - .3, b.z), _gq, _gs.set(1, 1, 1)); buoyMesh.setMatrixAt(G.i * 2 + s, _gm); buoyMesh.setColorAt(G.i * 2 + s, _gc.copy(G.col).multiplyScalar(k));
    }
    const yb = Math.max(surfY(G.b[0].x, G.b[0].z), surfY(G.b[1].x, G.b[1].z)) + 6.3;
    _gq.setFromAxisAngle(_ax, Math.atan2(G.nx, G.nz) + PI / 2); _gm.compose(_gp.set(G.x, yb, G.z), _gq, _gs.set(GATE_W * 2, 1, 1)); gateMesh.setMatrixAt(G.i, _gm); gateMesh.setColorAt(G.i, _gc.copy(G.col).multiplyScalar(race ? (hot ? 1.5 + 2 * SAFE.wave(t, 1.2) : .3) : .5 + night * 1.2));
  }
  buoyMesh.instanceMatrix.needsUpdate = gateMesh.instanceMatrix.needsUpdate = true; buoyMesh.instanceColor.needsUpdate = gateMesh.instanceColor.needsUpdate = true;
  if (race && race.st === 'go') { const G = GATES[nxt]; arrow.visible = true; arrow.position.set(G.x, surfY(G.x, G.z) + 11 + Math.sin(t * 4) * .6, G.z); arrow.rotation.y = t * 1.5; }
  else arrow.visible = false;
}

// ================= spray and foam particles =================
const SP_N = 900, FO_N = 1400;
let spGeo, spPos, spVel, spLife, spCur = 0, spMesh, foMesh, foGeo, foPos, foLife, foSize, foE, foCur = 0;
function buildParticles() {
  spGeo = new THREE.BufferGeometry(); spPos = new Float32Array(SP_N * 3).fill(-1e4); spVel = new Float32Array(SP_N * 3); spLife = new Float32Array(SP_N);
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  spMesh = new THREE.Points(spGeo, new THREE.PointsMaterial({ size: .5, map: X.glowMap, color: 0xeaf6ff, transparent: true, opacity: .85, depthWrite: false })); spMesh.frustumCulled = false; X.scene.add(spMesh);
  // foam: flat patches lying on the water (instanced quads), the waves lift them in the shader exactly like the water
  foGeo = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2); foGeo.index = q.index; foGeo.setAttribute('position', q.attributes.position); foGeo.setAttribute('uv', q.attributes.uv);
  foPos = new Float32Array(FO_N * 3).fill(-1e4); foLife = new Float32Array(FO_N); foSize = new Float32Array(FO_N); foE = new Float32Array(FO_N);
  foGeo.setAttribute('aP', new THREE.InstancedBufferAttribute(foPos, 3)); foGeo.setAttribute('aLife', new THREE.InstancedBufferAttribute(foLife, 1)); foGeo.setAttribute('aSize', new THREE.InstancedBufferAttribute(foSize, 1)); foGeo.setAttribute('aE', new THREE.InstancedBufferAttribute(foE, 1));
  foGeo.instanceCount = FO_N;
  foamMat = new THREE.ShaderMaterial({
    uniforms: Object.assign({ uScale: { value: 400 }, uMap: { value: X.glowMap }, uDay: { value: 1 } }, { uT: U.uT, uW: U.uW, uA: U.uA }), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: `${GLSL_WAVES}
attribute vec3 aP;attribute float aLife,aSize,aE;varying float vA;varying vec2 vUv;
void main(){vUv=uv;vA=aLife;if(aLife<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  float age=1.-aLife,s=aSize*(.7+age*2.2),r=aP.y;vec2 o=mat2(cos(r),-sin(r),sin(r),cos(r))*position.xz*s;
  vec3 p=surfP(aP.xz+o,aE);p.y+=.06;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform sampler2D uMap;uniform float uDay;varying float vA;varying vec2 vUv;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 d=vUv-.5;float r=length(d)*2.;float a=(1.-smoothstep(.35,1.,r))*vA;float n=h(floor(vUv*9.));a*=.55+.45*n;a*=smoothstep(.0,.25,r+.1);if(a<.02)discard;gl_FragColor=vec4(vec3(.95,.98,1.)*uDay,a*.8);}`,
  });
  const fm = foMesh = new THREE.Mesh(foGeo, foamMat); fm.frustumCulled = false; fm.renderOrder = 3; X.scene.add(fm);
}
let pLive = false;   // set by spray()/foam(); updateParticles() clears it once every particle is gone (and that is uploaded)
function spray(x, y, z, vx, vy, vz, n) {
  if (!lakeNear) return;
  pLive = true;
  for (let k = 0; k < n; k++) { const i = spCur; spCur = (spCur + 1) % SP_N; spPos[i * 3] = x + R(-.3, .3); spPos[i * 3 + 1] = y; spPos[i * 3 + 2] = z + R(-.3, .3); spVel[i * 3] = vx + R(-1.5, 1.5); spVel[i * 3 + 1] = vy + R(-1, 2); spVel[i * 3 + 2] = vz + R(-1.5, 1.5); spLife[i] = R(.6, 1.1); }
}
let lakeNear = true;   // far from the lake nobody sees wakes or spray: don't pile them up to flash on return
function foam(x, z, size, life) { if (!lakeNear) return; pLive = true; const i = foCur; foCur = (foCur + 1) % FO_N; foPos[i * 3] = x; foPos[i * 3 + 1] = Math.random() * TAU; foPos[i * 3 + 2] = z; foLife[i] = life || 1; foSize[i] = size; foE[i] = edge(x, z); }
function updateParticles(dt) {
  spMesh.visible = foMesh.visible = pLive; if (!pLive) return; let alive = 0;
  for (let i = 0; i < SP_N; i++) { if (spLife[i] <= 0) continue; alive++; spLife[i] -= dt; spVel[i * 3 + 1] -= 14 * dt; spPos[i * 3] += spVel[i * 3] * dt; spPos[i * 3 + 1] += spVel[i * 3 + 1] * dt; spPos[i * 3 + 2] += spVel[i * 3 + 2] * dt; if (spLife[i] <= 0) spPos[i * 3 + 1] = -1e4; }
  spGeo.attributes.position.needsUpdate = true;
  const f = dt / 2.6; for (let i = 0; i < FO_N; i++) if (foLife[i] > 0) { alive++; foLife[i] = Math.max(0, foLife[i] - f); }
  foGeo.attributes.aP.needsUpdate = foGeo.attributes.aLife.needsUpdate = foGeo.attributes.aSize.needsUpdate = foGeo.attributes.aE.needsUpdate = true;
  if (!alive) pLive = false;   // this frame's upload already holds them all dead
}

// ================= boat physics (Phoenix's, the rivals', the ones drifting home) =================
const G_BOAT = 17;
const _fw = { x: 0, z: 0 };
function whirlFlow(b, dt) {
  const dx = b.pos.x - CX, dz = b.pos.z - CZ, rc = Math.hypot(dx, dz); if (rc > PULL) return 0;
  const k = 1 - rc / PULL, nx = dx / (rc || 1), nz = dz / (rc || 1);
  const vt = 16 * Math.pow(k, 1.2), vr = -10 * Math.pow(k, .8);   // around (counter-clockwise, like the arms) and in
  b.pos.x += (-nz * vt + nx * vr) * dt; b.pos.z += (nx * vt + nz * vr) * dt;
  b.heading += 1.5 * k * k * dt * (b.air ? .3 : b.inp.thr > 0 ? .55 : 1);
  if (rc < 5 && !b.air) {   // the bottom of the funnel: it throws you out
    const a = R(0, TAU); b.heading = a + R(-.3, .3); b.speed = 26; b.vy = 15; b.air = true; b.airT = 0; b.whirled = true;
    spray(b.pos.x, b.pos.y, b.pos.z, 0, 9, 0, 40);
    if (b === cur) { X.stuntText('WHIRLPOOL SLINGSHOT!', 'the lake spits you out'); X.sfx.whoosh && X.sfx.whoosh(0); X.state.stats.whirls = (X.state.stats.whirls || 0) + 1; }
  }
  return k;
}
function shorePush(b) {
  const e = edge(b.pos.x, b.pos.z), lim = b.S.r + 1.5; if (e >= lim) return false;
  const dx = b.pos.x - CX, dz = b.pos.z - CZ, rc = Math.hypot(dx, dz) || 1, push = lim - e;
  b.pos.x -= dx / rc * push; b.pos.z -= dz / rc * push;
  // slide along the shore: lose the part of the speed that points out
  const out = Math.sin(b.heading) * dx / rc + Math.cos(b.heading) * dz / rc;
  if (out > .2) { if (b === cur && Math.abs(b.speed) > 9 && (b.bumpCd || 0) <= 0) { X.sfx.thud && X.sfx.thud(); X.floatText('Beached! Back into the water'); b.bumpCd = 1.2; } b.speed *= .6; }
  return true;
}
const lerpAngleN = (a, b, t) => a + wrapA(b - a) * t;
const _sp = { x: 0, z: 0, y: 0 };
function boatPhys(b, dt, thr, steer, boost, jump) {
  const S = b.S; b.hopCd = Math.max(0, b.hopCd - dt); b.bumpCd = Math.max(0, (b.bumpCd || 0) - dt);
  const max = S.max * (boost ? S.boost : 1) * (b.skill || 1);
  if (!b.air) {
    if (thr > 0) b.speed = b.speed < max ? Math.min(max, b.speed + S.acc * (boost ? 1.5 : 1) * thr * dt) : lerp(b.speed, max, dt * 1.2);
    else if (thr < 0) b.speed = Math.max(-S.max * .3, b.speed + S.acc * 1.3 * thr * dt);
    else b.speed *= Math.pow(.5, dt);
    const yr = steer * S.turn * clamp(b.speed / 6, -1, 1) * (1 - .25 * clamp((b.speed - 18) / 15, 0, 1));
    b.heading += yr * dt; b.side += -yr * b.speed * .09 * dt; b.side *= Math.pow(.12, dt);
  } else { b.heading += steer * S.turn * .35 * dt; b.speed *= Math.pow(.92, dt); }
  const sh = Math.sin(b.heading), ch = Math.cos(b.heading);
  b.pos.x += (sh * b.speed + ch * b.side) * dt; b.pos.z += (ch * b.speed - sh * b.side) * dt;
  b.inWhirl = whirlFlow(b, dt);
  shorePush(b); deckPush(b.pos, S.r * .8);
  if (X.collide(b.pos, S.r * .7, true) && Math.abs(b.speed) > 6) { b.speed *= .5; if (b === cur && b.bumpCd <= 0) { X.sfx.thud && X.sfx.thud(); b.bumpCd = .8; } }
  // up and down: the water carries the boat; leave the water when it falls away faster than gravity; ramps off steep faces
  const s = surfY(b.pos.x, b.pos.z) + S.free;
  if (b.sPrev == null) b.sPrev = s;
  const ramp = (s - b.sPrev) / Math.max(dt, 1e-3); b.sPrev = s;
  if (jump && !b.air && b.hopCd <= 0) { b.vy = 7.5 + Math.abs(b.speed) * .16; b.air = true; b.airT = 0; b.hopCd = 1.1; b.trickN = 0; spray(b.pos.x, s, b.pos.z, sh * b.speed * .3, 4, ch * b.speed * .3, 18); if (b === cur) X.sfx.whoosh && X.sfx.whoosh(0); }
  else if (jump && b.air && !b.flip && b === cur) { b.flip = 1e-4; b.flipDir = steer >= 0 ? 1 : -1; }
  if (b.air) {
    b.airT += dt; b.vy -= G_BOAT * dt; b.pos.y += b.vy * dt;
    if (b.flip) { b.flip += dt / .75; if (b.flip >= 1) { b.flip = 0; b.trickN++; } }
    if (b.pos.y <= s && b.vy < 0) {
      const hard = -b.vy; b.air = false; b.pos.y = s; b.whirled = false;
      if (b.flip) { b.flip = 0; if (b === cur) { b.speed *= .4; X.floatText('Splashdown!'); } }
      spray(b.pos.x, s, b.pos.z, sh * b.speed * .2, Math.min(9, hard * .6), ch * b.speed * .2, Math.min(40, 8 + hard * 3));
      if (b === cur) {
        if (b.airT > .55) { const big = b.airT > 1.3, tn = b.trickN; X.stuntText(tn ? (tn > 1 ? `${tn}x BARREL ROLL!` : 'BARREL ROLL!') : big ? 'HUGE AIR!' : 'AIR!', `${b.airT.toFixed(1)} s over the waves`); if (big || tn) X.state.stats.boatAir = Math.max(X.state.stats.boatAir || 0, b.airT); }
        if (hard > 6) { X.shake && X.shake(Math.min(.8, hard * .06)); splashSfx(Math.min(1, hard / 14)); }
      }
      b.trickN = 0; b.vy = 0;
    }
  } else {
    const planing = Math.max(0, b.speed - 10) / 20;
    const lift = ramp > 0 ? ramp * (1 + planing * .9) : ramp;
    if (lift < b.vy - G_BOAT * dt * 1.05 && b.vy > 1.8) { b.air = true; b.airT = 0; b.vy -= G_BOAT * dt; b.pos.y += b.vy * dt; b.trickN = 0; }
    else { b.vy = lift; b.pos.y = s; }
  }
  // pitch and roll from the water under the bow, stern and both sides
  const L = S.L * .4, Bw = S.B * .55;
  if (!b.air) {
    const hb = surfY(b.pos.x + sh * L, b.pos.z + ch * L), hs = surfY(b.pos.x - sh * L, b.pos.z - ch * L);
    const hl = surfY(b.pos.x + ch * Bw, b.pos.z - sh * Bw), hr = surfY(b.pos.x - ch * Bw, b.pos.z + sh * Bw);
    const tp = -Math.atan2(hb - hs, L * 2) - .1 * clamp(b.speed / 20, 0, 1.2), tr = Math.atan2(hl - hr, Bw * 2) + b.side * .02 - (b.inp.steer || 0) * clamp(b.speed / 25, 0, 1) * .18;
    b.pitch = lerp(b.pitch, tp, Math.min(1, dt * 8)); b.roll = lerp(b.roll, tr, Math.min(1, dt * 6));
  } else { b.pitch = lerp(b.pitch, clamp(-b.vy * .045, -.45, .5), Math.min(1, dt * 3)); }
  b.g.rotation.set(b.pitch, b.heading, b.roll + (b.flip ? b.flipDir * b.flip * TAU : 0));
  // wake and spray
  const sp = Math.abs(b.speed);
  if (!b.air && sp > 2) {
    b.wakeT -= dt; if (b.wakeT <= 0) { b.wakeT = lowGfx ? .07 : .035; const bx = b.pos.x - sh * S.L * .5, bz = b.pos.z - ch * S.L * .5;
      foam(bx + ch * S.B * .4, bz - sh * S.B * .4, 1.6 + sp * .06, 1); foam(bx - ch * S.B * .4, bz + sh * S.B * .4, 1.6 + sp * .06, 1);
      if (sp > 12) foam(b.pos.x + sh * S.L * .3 + ch * S.B * .55, b.pos.z + ch * S.L * .3 - sh * S.B * .55, 1.1, .6);
      if (sp > 12) foam(b.pos.x + sh * S.L * .3 - ch * S.B * .55, b.pos.z + ch * S.L * .3 + sh * S.B * .55, 1.1, .6);
      if (sp > 14 && (b === cur || !lowGfx)) spray(bx, b.pos.y - .2, bz, -sh * sp * .25, 2 + sp * (boost ? .22 : .1), -ch * sp * .25, boost ? 3 : 1);
    }
  }
}
function splashSfx(k) {
  const a = X.audio; if (!a || !a.ctx || !a.noise) return; const t = a.ctx.currentTime;
  const s = a.ctx.createBufferSource(); s.buffer = a.noise; const f = a.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = .6;
  const g = a.ctx.createGain(); g.gain.setValueAtTime(.25 * k + .05, t); g.gain.exponentialRampToValueAtTime(.001, t + .7); s.connect(f); f.connect(g); g.connect(a.sfx); s.start(t, Math.random()); s.stop(t + .75);
}
function boatsSeparate() {
  for (let i = 0; i < boats.length; i++) for (let j = i + 1; j < boats.length; j++) {
    const a = boats[i], c = boats[j]; if (a.mode === 'dock' && c.mode === 'dock') continue;
    const dx = a.pos.x - c.pos.x, dz = a.pos.z - c.pos.z, rr = a.S.r + c.S.r, dd = dx * dx + dz * dz; if (dd >= rr * rr) continue;
    const d = Math.sqrt(dd) || .01, o = (rr - d) / 2, nx = dx / d, nz = dz / d;
    const fa = a.mode === 'dock' ? 0 : c.mode === 'dock' ? 2 : 1, fc = 2 - fa;
    a.pos.x += nx * o * fa; a.pos.z += nz * o * fa; c.pos.x -= nx * o * fc; c.pos.z -= nz * o * fc;
    if ((a === cur || c === cur) && (cur.bumpCd || 0) <= 0 && Math.abs(cur.speed) > 8) { X.sfx.thud && X.sfx.thud(); cur.bumpCd = .6; cur.speed *= .7; X.floatText('Bump!'); }
  }
  const ft = X.FTS.car;   // and Full Throttle, when she is on the water
  if (ft && edge(ft.pos.x, ft.pos.z) > 0) for (const b of boats) {
    const dx = b.pos.x - ft.pos.x, dz = b.pos.z - ft.pos.z, rr = b.S.r + 4.2, dd = dx * dx + dz * dz; if (dd >= rr * rr) continue;
    const d = Math.sqrt(dd) || .01, o = rr - d; if (b.mode === 'dock') { ft.pos.x -= dx / d * o; ft.pos.z -= dz / d * o; } else { b.pos.x += dx / d * o; b.pos.z += dz / d * o; }
  }
}

// ================= steering for boats nobody drives =================
function steerTo(b, tx, tz, spd, dt) {
  const want = Math.atan2(tx - b.pos.x, tz - b.pos.z), da = wrapA(want - b.heading);
  b.inp.steer = clamp(da * 2.2, -1, 1); b.inp.thr = Math.abs(da) > 1.6 ? .2 : spd; b.inp.boost = false;
  boatPhys(b, dt, b.inp.thr, b.inp.steer, false, false);
}
function cruisePoint(b) {   // somewhere on the lake, clear of the whirlpool and the dock
  for (let t = 0; t < 20; t++) {
    const a = R(0, TAU), r = R(PULL + 15, shoreR(a) - 25), x = CX + Math.cos(a) * r, z = CZ + Math.sin(a) * r;
    if (!nearDock(x, z, 15)) return { x, z };
  }
  return { x: CX + 120, z: CZ };
}
// keep clear of the whirlpool on the way (aim around it)
function aroundWhirl(b, t) {
  const dx = t.x - b.pos.x, dz = t.z - b.pos.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
  const cx = CX - b.pos.x, cz = CZ - b.pos.z, along = clamp(cx * ux + cz * uz, 0, L), px = b.pos.x + ux * along - CX, pz = b.pos.z + uz * along - CZ, d = Math.hypot(px, pz);
  if (d > PULL + 8) return t;
  const k = (PULL + 25) / (d || 1); return { x: CX + (d < 1 ? -uz : px) * k, z: CZ + (d < 1 ? ux : pz) * k };
}
const _slot = { x: 0, z: 0, h: 0 };
function autoBoat(b, dt) {
  if (b.mode === 'dock') {   // tied up: bob on the water at the slot
    slotPose(b.slot, _slot); b.pos.x = lerp(b.pos.x, _slot.x, Math.min(1, dt * 2)); b.pos.z = lerp(b.pos.z, _slot.z, Math.min(1, dt * 2)); b.heading = lerpAngleN(b.heading, _slot.h, Math.min(1, dt * 2)); b.speed = 0; b.side = 0;
    const s = surfY(b.pos.x, b.pos.z) + b.S.free; b.pos.y = s; b.air = false; b.sPrev = s;
    const t = T * 1.3 + b.slot[0]; b.g.rotation.set(Math.sin(t) * .03, b.heading, Math.sin(t * .8 + 1) * .04); return;
  }
  if (b.mode === 'left') {   // left on the water: after a while it finds its own way home
    b.away += dt; boatPhys(b, dt, 0, 0, false, false);
    if (b.away > 25 && Math.hypot(b.pos.x - P().pos.x, b.pos.z - P().pos.z) > 25) { b.mode = 'home'; b.away = 0; }
    return;
  }
  if (b.mode === 'home') {
    slotPose(b.slot, _slot); const app = dW(b.slot[2] ? 66 : b.slot[0], b.slot[2] ? b.slot[1] : b.slot[1] * 1.9, { x: 0, z: 0 });
    const d = Math.hypot(b.pos.x - _slot.x, b.pos.z - _slot.z), da = Math.hypot(b.pos.x - app.x, b.pos.z - app.z);
    if (b.wpHome !== 2 && da > 6) { const t = aroundWhirl(b, app); steerTo(b, t.x, t.z, .45, dt); }
    else { b.wpHome = 2; steerTo(b, _slot.x, _slot.z, .18, dt); if (d < 2.5) { b.mode = 'dock'; b.wpHome = 0; } }
    b.away += dt; if (b.away > 90) { b.mode = 'dock'; b.wpHome = 0; }   // stuck somewhere: tie up anyway
    return;
  }
  if (b.mode === 'cruise') {
    if (!b.wp || Math.hypot(b.wp.x - b.pos.x, b.wp.z - b.pos.z) < 14) b.wp = cruisePoint(b);
    const t = aroundWhirl(b, b.wp); steerTo(b, t.x, t.z, .5 + (b.lane || 0) * .05, dt); return;
  }
}

// ================= riding a boat =================
function board(b) {
  const Pp = P(); if (Pp.ride || Pp.vehicle || X.jailed()) return false;
  X.holster && X.holster(); Pp.sitting = Pp.dancing = false; Pp.flying = false; Pp.vel.set(0, 0, 0);
  cur = b; b.mode = 'ride'; b.away = 0; b.air = false; b.vy = 0; b.sPrev = null; b.wpHome = 0;
  const ride = { big: true, lake: true, boat: b, stand: !!b.S.stand, heading: b.heading, dist: b.S.cam, pos: b.pos, t: 0, v: b, mph: 0,
    update: (dt, inp) => rideUpdate(b, dt, inp), prompt: () => ridePrompt(b), exit: () => leave(b) };
  Pp.ride = ride; b.ride = ride; X.setCam && X.setCam(b.heading + PI, .22);
  X.sfx.chime && X.sfx.chime();
  const first = !(X.state.stats.boats > 0); X.state.stats.boats = (X.state.stats.boats || 0) + 1;
  X.toast(b.S.ski ? `Phoenix hops on ${b.name}. W to go, Shift to fly across the water, Space to jump the waves.` : b.st === 'party' ? `${b.name}: the party boat. Slow, loud and very sparkly. W to cruise.` :
    `Phoenix takes the wheel of ${b.name}. W throttle, Shift boost, Space jumps the waves.${first ? ' Press R at the dock to race the Oasis Cup!' : ''}`);
  return true;
}
function rideUpdate(b, dt, inp) {
  const Pp = P(), thr = (inp.fwd ? 1 : 0) - (inp.back ? 1 : 0), steer = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
  if (RACE.on && RACE.st === 'count') { boatPhys(b, dt, 0, steer * .2, false, false); b.speed = 0; }
  else if (AUTO.on && RACE.on) { const r = RACE.me, G = GATES[r.gate % NG], tx = G.x + G.tx * 10, tz = G.z + G.tz * 10, da = wrapA(Math.atan2(tx - b.pos.x, tz - b.pos.z) - b.heading); boatPhys(b, dt, Math.abs(da) > 1.2 ? .55 : 1, clamp(da * 2.4, -1, 1), AUTO.boost && Math.abs(da) < .3, false); }   // tests only
  else { b.inp.thr = thr; b.inp.steer = steer; boatPhys(b, dt, thr, steer, !!inp.boost, !!inp.jumpEdge); }
  b.ride.heading = b.heading; b.ride.mph = Math.abs(b.speed) * 2.237; b.ride.dist = b.S.cam + (b.air ? 3 : 0);
  // Phoenix in the seat
  const S = b.S, sh = Math.sin(b.heading), ch = Math.cos(b.heading), cp = Math.cos(b.pitch);
  const sx = S.seat[0], sy = S.seat[1], sz = S.seat[2];
  Pp.pos.set(b.pos.x + sx * ch + sz * sh * cp, b.pos.y + sy - sz * Math.sin(b.pitch) + (S.stand ? 0 : -.05), b.pos.z - sx * sh + sz * ch * cp);
  Pp.heading = b.heading; const pl = X.player; pl.g.rotation.order = 'YXZ'; pl.g.rotation.set(b.pitch, b.heading, b.roll + (b.flip ? b.flipDir * b.flip * TAU : 0));
  Pp.vy = 0; Pp.onGround = true; Pp.fallTop = Pp.pos.y;
}
function ridePrompt(b) {
  const k = s => `<kbd>${s}</kbd>`, base = s => `<span class="pbase">${s}</span>`;
  let lead = `${k('E')}${hopWhere(b) === 'deep' ? 'Fly off (wings out)' : 'Hop off'}`;
  if (RACE.on) lead = RACE.st === 'count' ? 'Get ready…' : `Oasis Cup · gate ${RACE.me.gate % NG + 1 === 1 ? 'START/FINISH' : RACE.me.gate % NG + 1} · ${k('E')}Quit the race`;
  else if (nearStart(b)) lead = `${k('R')}Race the Oasis Cup (3 laps) · ${lead}`;
  return lead + base(`${k('W')}${k('S')}Throttle ${k('A')}${k('D')}Steer ${k('Shift')}Boost ${k('Space')}Jump · in the air: roll ${k('H')}Horn`);
}
function nearStart(b) { dL(b.pos.x, b.pos.z, _dl); return _dl.u > -5 && _dl.u < 110 && Math.abs(_dl.w) < 60; }
function hopWhere(b) {
  dL(b.pos.x, b.pos.z, _dl);
  if (_dl.u > -4 && _dl.u < 64 && Math.abs(_dl.w) < 22) return 'dock';
  if (edge(b.pos.x, b.pos.z) < b.S.r + 12) return 'shore';
  return 'deep';
}
function leave(b) {
  const Pp = P(); if (cur !== b) return;
  if (RACE.on) endRace('quit');
  const where = hopWhere(b);
  endRide(b);
  if (where === 'dock') {   // step onto the nearest deck
    let best = null, bd = 1e9; dL(b.pos.x, b.pos.z, _dl);
    for (const d of DECKS) { const u = clamp(_dl.u, d[0] + .6, d[1] - .6), w = clamp(_dl.w, d[2] + .6, d[3] - .6), dd = (u - _dl.u) ** 2 + (w - _dl.w) ** 2; if (dd < bd) { bd = dd; best = { u, w }; } }
    dW(best.u, best.w, _sp); Pp.pos.set(_sp.x, DOCK.Y, _sp.z); Pp.onGround = true; Pp.vy = 0; Pp.fallTop = Pp.pos.y;
    X.floatText('Phoenix steps onto the dock'); return;
  }
  if (where === 'shore') {
    const dx = b.pos.x - CX, dz = b.pos.z - CZ, a = Math.atan2(dz, dx); shorePoint(a, 2.5, _sp);
    Pp.pos.set(_sp.x, 0, _sp.z); X.collide(Pp.pos, .45); Pp.pos.y = ground(Pp.pos.x, Pp.pos.z); Pp.onGround = true; Pp.vy = 0; Pp.fallTop = Pp.pos.y; return;
  }
  // out on deep water: Phoenix never gets stuck out there, he spreads his wings
  Pp.pos.set(b.pos.x, b.pos.y + 2, b.pos.z); Pp.flying = true; Pp.landing = false; Pp.onGround = false; Pp.fv.set(0, 6, 0);
  X.floatText('Wings out! The boat drifts back to the dock by itself');
}
function endRide(b) {
  const Pp = P(); if (Pp.ride && Pp.ride.v === b) Pp.ride = null; cur = null; b.ride = null; b.mode = b.slot ? 'left' : 'cruise'; b.away = 0; b.flip = 0;
  X.player.g.rotation.order = 'XYZ'; X.player.g.rotation.set(0, Pp.heading, 0); X.player.g.visible = true;
}

// ================= the Oasis Cup =================
const AUTO = { on: false, boost: true };   // a test autopilot for Phoenix's boat in a race
const RACE = { on: false, st: '', t: 0, cd: 0, me: null, racers: [], done: [], hud: null };
const BEST_KEY = 'phoenix.oasiscup.best';
function bestTime() { try { return +localStorage.getItem(BEST_KEY) || 0; } catch (_) { return 0; } }
function startRace() {
  const b = cur; if (!b || RACE.on) return;
  const rivals = boats.filter(x => x.rival);
  RACE.on = true; RACE.st = 'count'; RACE.cd = 3.99; RACE.t = 0; RACE.done = []; RACE.last = 3;
  // the grid: behind the start gate, two by two, everybody facing the way the race goes
  const G = GATES[0], list = [b, ...rivals];
  RACE.racers = list.map((x, i) => ({ b: x, gate: 1, lap: 0, side: 0, fin: 0, lane: [-6, 6, -6, 6][i] }));
  RACE.me = RACE.racers[0];
  X.flash && X.flash();
  list.forEach((x, i) => {
    const back = 22 + Math.floor(i / 2) * 14, lane = (i % 2 ? 6 : -6);
    x.pos.x = G.x - G.tx * back + G.nx * lane; x.pos.z = G.z - G.tz * back + G.nz * lane; x.heading = Math.atan2(G.tx, G.tz); x.speed = 0; x.side = 0; x.air = false; x.vy = 0; x.sPrev = null;
    if (x !== b) { x.mode = 'race'; x.skill = [1.0, .965, .94][i - 1] || .95; }
  });
  for (const r of RACE.racers) r.prev = sideOf(GATES[r.gate % NG], r.b);
  X.stuntText('OASIS CUP', `${LAPS} laps · ${NG} gates · go through every gate`); beep(440, .2);
  hud(true);
}
function sideOf(G, b) { return (b.pos.x - G.x) * G.tx + (b.pos.z - G.z) * G.tz; }
function progress(r) { const G = GATES[r.gate % NG], d = Math.hypot(r.b.pos.x - G.x, r.b.pos.z - G.z); return r.lap * NG + (r.gate - 1) + (1 - clamp(d / 160, 0, 1)) + (r.fin ? 1000 - r.fin : 0); }
function beep(f, d) { X.sfx.tone && X.sfx.tone(f, d || .25, 'square', .08); }
function updateRace(dt) {
  if (!RACE.on) return;
  if (!cur || cur !== RACE.me.b) { endRace('quit'); return; }
  if (RACE.st === 'count') {
    RACE.cd -= dt; const n = Math.ceil(RACE.cd);
    if (n !== RACE.last && n >= 1) { RACE.last = n; X.stuntText(String(n), 'get ready…'); beep(440, .2); }
    for (const r of RACE.racers) if (r.b !== cur) { r.b.speed = 0; boatPhys(r.b, dt, 0, 0, false, false); }
    if (RACE.cd <= 0) { RACE.st = 'go'; X.stuntText('GO!', 'full throttle!'); beep(880, .5); }
    hud(); return;
  }
  RACE.t += dt;
  const myProg = progress(RACE.me);
  for (const r of RACE.racers) {
    const b = r.b;
    if (b !== cur) {
      if (r.fin) { steerTo(b, b.pos.x + Math.sin(b.heading) * 30, b.pos.z + Math.cos(b.heading) * 30, .35, dt); }
      else {
        const G = GATES[r.gate % NG], gap = progress(r) - myProg;
        b.skill = clamp((b.baseSkill || (b.baseSkill = b.skill)) * (gap > 1.2 ? .9 : gap < -1 ? 1.07 : 1), .8, 1.1);
        // aim a little past the gate centre, in its own lane, so the boats spread out
        const tx = G.x + G.nx * r.lane + G.tx * 10, tz = G.z + G.nz * r.lane + G.tz * 10;
        const want = Math.atan2(tx - b.pos.x, tz - b.pos.z), da = wrapA(want - b.heading);
        b.inp.steer = clamp(da * 2.4, -1, 1); b.inp.thr = Math.abs(da) > 1.2 ? .55 : 1;
        boatPhys(b, dt, b.inp.thr, b.inp.steer, gap < -.5 && Math.abs(da) < .3, false);
      }
    }
    if (r.fin) continue;
    // through the gate? (crossed its line between the buoys, the right way)
    const G = GATES[r.gate % NG], sd = sideOf(G, b), across = (b.pos.x - G.x) * G.nx + (b.pos.z - G.z) * G.nz;
    if (r.prev < 0 && sd >= 0 && Math.abs(across) < GATE_W + 2) {
      if (r.gate % NG === 0) { r.lap++; if (r.lap >= LAPS) { r.fin = RACE.done.length + 1; RACE.done.push(r); if (b === cur) finishRace(r); continue; } if (b === cur) { X.stuntText(`LAP ${r.lap + 1} OF ${LAPS}`, fmtT(RACE.t)); beep(660, .3); } }
      else if (b === cur) beep(990, .12);
      r.gate++;
    } else if (b === cur && r.prev < 0 && sd >= 0 && Math.abs(across) < GATE_W + 30) X.floatText('Missed the gate! Go back through it');
    r.prev = sd;
  }
  hud();
}
function place() { const s = RACE.racers.slice().sort((a, b) => progress(b) - progress(a)); return s.indexOf(RACE.me) + 1; }
const ORD = ['1st', '2nd', '3rd', '4th'];
function finishRace(r) {
  const pl = r.fin, t = RACE.t, best = bestTime(), rec = !best || t < best;
  if (rec) try { localStorage.setItem(BEST_KEY, String(t)); } catch (_) { }
  const prize = [300, 140, 70, 30][pl - 1] || 20;
  X.earn && X.earn(prize, `Oasis Cup · ${ORD[pl - 1]}`);
  if (pl === 1) { X.addKarma && X.addKarma(20, 'Oasis Cup champion'); X.state.stats.cupWins = (X.state.stats.cupWins || 0) + 1; for (let i = 0; i < 4; i++) setTimeout(() => X.burst && X.burst(r.b.pos.x + R(-20, 20), 22 + R(0, 10), r.b.pos.z + R(-20, 20), pickOf([0xff4fa8, 0x46f1ff, 0xffd23f, 0xb4ff39])), i * 350); }
  X.stuntText(pl === 1 ? 'OASIS CUP CHAMPION!' : `${ORD[pl - 1]} PLACE`, `${fmtT(t)}${rec ? ' · new best time!' : ' · best ' + fmtT(best)}`);
  X.sfx.chime && X.sfx.chime();
  RACE.result = { place: pl, time: t, rec }; RACE.st = 'done'; RACE.on = false; hudT = 0; hud();
  for (const q of RACE.racers) if (q.b.rival) { q.b.mode = 'cruise'; q.b.skill = 1; q.b.baseSkill = 0; }   // right away: autoBoat has no 'race' mode, they would stop dead
  setTimeout(() => { if (!RACE.on) hud(false); }, 6000);
}
function endRace(why) {
  if (!RACE.on) return; RACE.on = false; RACE.st = '';
  for (const q of RACE.racers) if (q.b.rival) { q.b.mode = 'cruise'; q.b.skill = 1; q.b.baseSkill = 0; }
  if (why === 'quit') X.floatText('Race over. The rivals go back to cruising.');
  hud(false);
}
const fmtT = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
let hudEl = null, hudT = 0;
function hud(show) {
  if (!hudEl) {
    hudEl = document.createElement('div'); hudEl.id = 'lakeRace';
    hudEl.style.cssText = 'position:fixed;top:calc(206px + env(safe-area-inset-top,0px));right:16px;z-index:3;min-width:190px;padding:10px 14px;border-radius:10px;background:rgba(12,10,24,.72);box-shadow:0 0 0 2px rgba(70,241,255,.5),0 8px 24px rgba(0,0,0,.5);font-family:var(--mono);color:#eadcc0;font-size:13px;line-height:1.55;pointer-events:none';
    document.body.appendChild(hudEl); hudEl.hidden = true;
  }
  if (show === true) hudEl.hidden = false; else if (show === false) { hudEl.hidden = true; return; }
  if (hudEl.hidden) return;
  const now = performance.now(); if (show === undefined && now - hudT < 100) return; hudT = now;
  if (RACE.on) {
    const me = RACE.me, pl = place(), best = bestTime();
    hudEl.innerHTML = `<div style="font-family:var(--display);font-size:22px;color:#46f1ff;letter-spacing:.04em">OASIS CUP</div>` +
      `<div><b style="font-size:26px;color:#ffd23f">${ORD[pl - 1]}</b> of ${RACE.racers.length}</div>` +
      `<div>Lap <b>${Math.min(LAPS, me.lap + 1)}</b>/${LAPS} · Gate <b>${me.gate % NG === 0 ? 'finish' : me.gate % NG + 1}</b>/${NG}</div>` +
      `<div>Time <b>${RACE.st === 'count' ? '0:00.0' : fmtT(RACE.t)}</b>${best ? ` · best ${fmtT(best)}` : ''}</div>`;
  } else if (RACE.result) {
    const r = RACE.result; hudEl.innerHTML = `<div style="font-family:var(--display);font-size:22px;color:#46f1ff">OASIS CUP</div><div><b style="font-size:24px;color:#ffd23f">${ORD[r.place - 1]}</b> · ${fmtT(r.time)}</div><div>${r.rec ? 'New best time!' : 'Best ' + fmtT(bestTime())}</div>`;
  }
}

// ================= Full Throttle, the amphibious art car =================
// On the water she floats with her pontoons in the swell; on land she rolls on her wheels like any art car.
// On her own: a few laps of the lake, a rest at the end of the dock, then a tour of the deep playa round the lake, and back in.
const FTS_SINK = .95;   // the pontoon tubes' middle sits at the waterline
const FTX = { mode: 'lake', t: 0, laps: 0, wp: null, a: 0, tour: 0 };
export function floatCar(v, dt) {   // after the game moved a driven Full Throttle (or a turbo landing): float her if she is on the water
  if (v.turbo) { if (v.pos.y < surfY(v.pos.x, v.pos.z) - FTS_SINK && edge(v.pos.x, v.pos.z) > 1) { v.pos.y = surfY(v.pos.x, v.pos.z) - FTS_SINK; } return; }
  const e = edge(v.pos.x, v.pos.z);
  if (e < -1) { if (v.floating) { v.floating = false; v.g.rotation.x = v.g.rotation.z = 0; } if (e > -40 && v.pos.y < 0) v.pos.y = Math.min(0, v.pos.y + dt * 2); return; }
  floatOn(v, dt, e);
  if (v.driven) {
    if (Math.abs(v.speed) > 3 && Math.random() < dt * 20) { const sh = Math.sin(v.heading), ch = Math.cos(v.heading); for (const s of [-1, 1]) foam(v.pos.x - sh * 4.8 + ch * 1.15 * s, v.pos.z - ch * 4.8 - sh * 1.15 * s, 1.8, 1); }
    whirlArt(v, dt);
  }
}
const _ftp = { x: 0, z: 0 };
function floatOn(v, dt, e) {
  const s = surfY(v.pos.x, v.pos.z), wet = sstep(-1, 3, e);   // the beach: wheels on the sand blend into floating
  const gy = bedOf(e), y = lerp(Math.max(gy, 0 * gy), s - FTS_SINK, wet);
  if (!v.floating) { v.floating = true; v.g.rotation.order = 'YXZ'; if (v.driven && wet > .5) { spray(v.pos.x, s, v.pos.z, 0, 4, 0, 24); splashSfx(.6); } }
  v.pos.y = lerp(v.pos.y, y, Math.min(1, dt * 10));
  const sh = Math.sin(v.heading), ch = Math.cos(v.heading);
  const hb = surfY(v.pos.x + sh * 4, v.pos.z + ch * 4), hs = surfY(v.pos.x - sh * 4, v.pos.z - ch * 4), hl = surfY(v.pos.x + ch * 1.4, v.pos.z - sh * 1.4), hr = surfY(v.pos.x - ch * 1.4, v.pos.z + sh * 1.4);
  const tp = -Math.atan2(hb - hs, 8) * wet, tr = Math.atan2(hl - hr, 2.8) * wet;
  v.g.rotation.x = lerp(v.g.rotation.x, tp, Math.min(1, dt * 5)); v.g.rotation.z = lerp(v.g.rotation.z, tr, Math.min(1, dt * 5));
}
function whirlArt(v, dt) {
  const dx = v.pos.x - CX, dz = v.pos.z - CZ, rc = Math.hypot(dx, dz); if (rc > PULL) return;
  const k = 1 - rc / PULL, nx = dx / (rc || 1), nz = dz / (rc || 1);
  v.pos.x += (-nz * 10 * k - nx * 3 * k) * dt; v.pos.z += (nx * 10 * k - nz * 3 * k) * dt; v.heading += 1.6 * k * k * dt;
  if (v === X.P().vehicle && k > .6 && (v.wspin = (v.wspin || 0) + dt) > 2.5) { v.wspin = -6; X.stuntText('SPIN CYCLE!', 'Full Throttle in the whirlpool'); }
}
// Full Throttle on her own. Returns true when this module moved her (game.js then skips its own art car driving).
export function artCar(v, dt) {
  if (v !== X.FTS.car || v.driven || v.parked) return false;
  const e = edge(v.pos.x, v.pos.z), Pp = P(), pd = Math.hypot(v.pos.x - Pp.pos.x, v.pos.z - Pp.pos.z);
  FTX.t += dt;
  if (v.wait > 0) { v.wait -= dt; v.speed *= Math.pow(.3, dt); }
  // left somewhere far (Phoenix drove her across the playa): when nobody is near, she finds her way home to the lake
  if (e < -250 && pd > 300) { slotPose(FT_BERTH, _slot); v.pos.set(_slot.x, WL - FTS_SINK, _slot.z); v.heading = _slot.h; FTX.mode = 'dock'; FTX.t = 0; FTX.wp = null; return true; }   // far off across the playa and nobody watching: home
  let tx, tz, spd = v.cruise || 4.5;
  if (FTX.mode === 'lake') {
    if (!FTX.wp || Math.hypot(FTX.wp.x - v.pos.x, FTX.wp.z - v.pos.z) < 16) {
      FTX.a += .5; const a = DOCK.a + FTX.a, r = clamp(shoreR(a) - 40, PULL + 20, 300); FTX.wp = { x: CX + Math.cos(a) * r, z: CZ + Math.sin(a) * r };
      if (FTX.a > TAU * (FTX.laps + 1)) { FTX.laps++; FTX.mode = FTX.laps % 2 ? 'dock' : 'tour'; FTX.t = 0; FTX.wp = null; }
    }
    if (FTX.wp) { tx = FTX.wp.x; tz = FTX.wp.z; }
    if (e < -2) { const a = Math.atan2(v.pos.z - CZ, v.pos.x - CX); shorePoint(a, -30, _ftp); tx = _ftp.x; tz = _ftp.z; }   // left on the playa: back into the water first
  }
  if (FTX.mode === 'dock') {
    slotPose(FT_BERTH, _slot); const d = Math.hypot(_slot.x - v.pos.x, _slot.z - v.pos.z);
    if (d > 4) { const app = dW(68, 0, _ftp); if (d > 14) { tx = app.x; tz = app.z; if (Math.hypot(app.x - v.pos.x, app.z - v.pos.z) < 6) { tx = _slot.x; tz = _slot.z; } } else { tx = _slot.x; tz = _slot.z; spd = 2; } FTX.t = 0; }
    else { v.speed = lerp(v.speed, 0, Math.min(1, dt * 2)); v.heading = lerpAngleN(v.heading, _slot.h, Math.min(1, dt)); tx = null; if (FTX.t > 50 && pd > 12) { FTX.mode = 'lake'; FTX.t = 0; } }
  }
  if (FTX.mode === 'tour') {   // out of the water and once round the lake on the playa, then back in by the dock
    if (!FTX.wp || Math.hypot(FTX.wp.x - v.pos.x, FTX.wp.z - v.pos.z) < 14) {
      FTX.tour++; const a = DOCK.a + .9 + FTX.tour * .55;
      if (FTX.tour > 11) { FTX.mode = 'lake'; FTX.tour = 0; FTX.a = 0; FTX.laps = 0; FTX.wp = null; }   // laps restart with the angle: one lap, the dock, one lap, a tour
      else { const r = shoreR(a) + 55; FTX.wp = { x: CX + Math.cos(a) * r, z: CZ + Math.sin(a) * r }; }
    }
    if (FTX.wp) { tx = FTX.wp.x; tz = FTX.wp.z; }
    if (FTX.tour === 1 && e > 0) { const a = Math.atan2(v.pos.z - CZ, v.pos.x - CX); shorePoint(a, 40, _ftp); tx = _ftp.x; tz = _ftp.z; }   // straight up the nearest beach first
  }
  if (tx != null && !(v.wait > 0)) {
    let t = { x: tx, z: tz }; if (e > 0) t = aroundWhirlP(v.pos, t);
    const want = Math.atan2(t.x - v.pos.x, t.z - v.pos.z); v.heading = lerpAngleN(v.heading, want, Math.min(1, dt * .6)); v.speed = lerp(v.speed, spd, dt);
  }
  v.pos.x += Math.sin(v.heading) * v.speed * dt; v.pos.z += Math.cos(v.heading) * v.speed * dt;
  if (e > 0) { deckPush(v.pos, 3.2); if (e < 2 && FTX.mode !== 'tour') { const dx = v.pos.x - CX, dz = v.pos.z - CZ, rc = Math.hypot(dx, dz); v.pos.x -= dx / rc * (2 - e) * .5; v.pos.z -= dz / rc * (2 - e) * .5; } }
  else if (X.vehCollide) { const qx = v.pos.x, qz = v.pos.z; if (X.vehCollide(v)) { FTX.wp = null; v.heading += .6; void qx; void qz; } }
  if (e > -1) floatOn(v, dt, edge(v.pos.x, v.pos.z)); else { v.pos.y = 0; if (v.floating) { v.floating = false; v.g.rotation.x = v.g.rotation.z = 0; } }
  v.g.rotation.y = v.heading;
  return true;
}
function aroundWhirlP(p, t) { return aroundWhirl({ pos: p }, t); }

// ================= every other vehicle at the lake =================
// Only Full Throttle floats. Cars, bikes and the other art cars wade the shallow shelf and turn back where it gets deep:
// game.js calls carWall(v, dt) after it moved Phoenix's vehicle, and flycar.js asks deepWater(p) so a flying car does not
// come down on the lake (it glides on to the shore).
const DEEP_E = 6;   // meters in from the waterline: about half a meter of water over the bed
const deepAt = (x, z) => { const e = edge(x, z); return e > DEEP_E && !(e < 70 && onDeck(x, z)); };
export function carWall(v, dt) {
  if (!X || !v || v === X.FTS.car || (v.kind === 'car' && v.air)) return false;   // a car in the air: flycar.js
  if (v.turbo || v.air || v.pos.y > 2.5) { v.dry = null; return false; }   // rocket turbo or a bike jump: the air is no wall; where it lands is checked then
  const p = v.pos; v.wallCd = Math.max(0, (v.wallCd || 0) - dt);
  if (!deepAt(p.x, p.z)) { const d = v.dry || (v.dry = { x: 0, y: 0, z: 0 }); d.x = p.x; d.y = p.y; d.z = p.z; return false; }
  if (v.dry && Math.abs(v.dry.x - p.x) + Math.abs(v.dry.z - p.z) < 30) p.set(v.dry.x, v.dry.y, v.dry.z);   // back to where it was last frame, like a wall
  else { const dx = p.x - CX, dz = p.z - CZ, a = Math.atan2(dz, dx), r = shoreR(a) - DEEP_E; p.x = CX + Math.cos(a) * r; p.z = CZ + Math.sin(a) * r; if (v.kind === 'bike' && !v.air) p.y = ground(p.x, p.z); }
  v.speed *= -.25;
  if (v === P().vehicle && v.wallCd <= 0) { v.wallCd = 1.5; X.sfx.thud && X.sfx.thud(); X.floatText('Too deep! Only Full Throttle can swim'); spray(p.x, surfY(p.x, p.z), p.z, 0, 3, 0, 10); }
  return true;
}
const _dw = { x: 0, z: 0, y: 0 };
export function deepWater(p) {   // null, or the way out to the shore (x, z) and the water's height (y)
  if (!deepAt(p.x, p.z)) return null;
  const dx = p.x - CX, dz = p.z - CZ, rc = Math.hypot(dx, dz) || 1; _dw.x = dx / rc; _dw.z = dz / rc; _dw.y = surfY(p.x, p.z); return _dw;
}

// ================= Phoenix in the water =================
const SW = { on: false, wade: false, t: 0, said: false };
export function wade() { return SW.on ? .45 : SW.wade ? .7 : 1; }
export function afterMove(dt) {
  const Pp = P(); if (!X || Pp.vehicle || Pp.ride || Pp.sky) { if (SW.on) swimOff(); return; }
  const e = edge(Pp.pos.x, Pp.pos.z);
  if (e < -.5 || (e < 70 && onDeck(Pp.pos.x, Pp.pos.z) && Pp.pos.y > DOCK.Y - .3)) { if (SW.on) swimOff(); SW.wade = false; return; }
  const s = surfY(Pp.pos.x, Pp.pos.z);
  if (Pp.flying) {   // skim the swells, and a glide down to land ends in a swim
    if (Pp.pos.y < s + .5) { Pp.pos.y = s + .5; if (Pp.fv.y < 0) Pp.fv.y = 0; if (Pp.landing) { Pp.flying = false; Pp.landing = false; Pp.vy = 0; spray(Pp.pos.x, s, Pp.pos.z, 0, 4, 0, 16); } else if (Math.random() < dt * 25) spray(Pp.pos.x, s, Pp.pos.z, 0, 2, 0, 2); }
    if (SW.on) swimOff(); return;
  }
  if (Pp.pos.y > s + 1) Pp.fallTop = Math.min(Pp.fallTop, Pp.pos.y + 1);   // falling into water never hurts
  const depth = s - ground(Pp.pos.x, Pp.pos.z), moving = Math.hypot(Pp.vel.x, Pp.vel.z) > .5;
  if (depth < 1.25) {   // wading
    if (SW.on) swimOff(); SW.wade = depth > .15;
    if (SW.wade && moving && Math.random() < dt * 10) { foam(Pp.pos.x, Pp.pos.z, 1, .7); if (Math.random() < .4) spray(Pp.pos.x, s, Pp.pos.z, 0, 1.5, 0, 2); }
    if (SW.wade && !SW.said) { SW.said = true; if (!X.state.stats.lakeDip) { X.state.stats.lakeDip = 1; X.toast('Splash! The water is cool and clear. Wade out deeper to swim (no drowning in this lake, promise).'); } }
    return;
  }
  // swimming: head above the water, body along it; Space is a little dolphin leap
  const sy = s - .55;
  if (Pp.vy > 0 && Pp.pos.y > sy) { X.player.g.rotation.x = lerp(X.player.g.rotation.x, .3, Math.min(1, dt * 6)); return; }
  if (!SW.on) { SW.on = true; if (Pp.vy < -6) { spray(Pp.pos.x, s, Pp.pos.z, 0, 5, 0, 26); splashSfx(.7); } if (!(X.state.stats.swims > 0)) X.toast('Phoenix swims! Slow but lovely. Space leaps like a dolphin, V flies out of the water.'); X.state.stats.swims = (X.state.stats.swims || 0) + 1; }
  SW.t += dt;
  Pp.pos.y = sy + Math.sin(SW.t * 2.2) * .06; Pp.vy = 0; Pp.onGround = true; Pp.fallTop = Pp.pos.y;
  X.player.g.rotation.order = 'XYZ'; X.player.g.rotation.x = moving ? 1.2 : .35;
  if (moving && Math.random() < dt * 8) foam(Pp.pos.x - Math.sin(Pp.heading) * .8, Pp.pos.z - Math.cos(Pp.heading) * .8, 1.2, .8);
}
function swimOff() { SW.on = false; SW.t = 0; X.player.g.rotation.x = 0; }
export function swimming() { return SW.on; }

// ================= E, keys, engine, camera =================
function nearBoat() {
  const Pp = P(); if (Pp.ride || Pp.vehicle || Pp.flying || Pp.sky) return null;
  let best = null, bd = 1e9;
  for (const b of boats) { if (b.rival || b === cur) continue; const d = Math.hypot(b.pos.x - Pp.pos.x, b.pos.z - Pp.pos.z) - b.S.r; if (d < 3.2 && d < bd) { bd = d; best = b; } }
  return best;
}
export function prompt() {
  if (!X) return null; const b = nearBoat(); if (!b) return null;
  const what = b.S.ski ? 'jet ski' : b.st === 'party' ? 'party boat' : b.st === 'cig' ? 'cigarette boat' : 'speedboat';
  return `<kbd>E</kbd>Take the ${b.name} · ${what}`;
}
export function interact() { const b = nearBoat(); if (b) board(b); }
export function key(code) {
  if (!cur || P().ride !== cur.ride) return false;
  if (code === 'KeyR') { if (!RACE.on && nearStart(cur)) startRace(); else if (!RACE.on) X.floatText('Bring the boat to the dock to start the Oasis Cup'); return true; }
  if (code === 'KeyH') { X.sfx.tone(cur.S.ski ? 520 : 196, .45, 'square', .1); X.sfx.tone(cur.S.ski ? 660 : 247, .45, 'square', .06); return true; }
  return ['KeyF', 'KeyQ', 'KeyG', 'KeyX', 'KeyZ', 'KeyC', 'KeyJ', 'KeyV'].includes(code) || /^Digit/.test(code);
}
export function riding() { return !!(cur && P().ride === cur.ride); }
export function exitXZ() { const p = dW(-4, 0, { x: 0, z: 0 }); return { x: p.x, z: p.z }; }
const _eng = { g: 0, f: 0 };
export function engine() {
  if (!X) return null;
  if (riding()) { const s = Math.abs(cur.speed); _eng.g = .05 + s * .0045 + (cur.air ? -.02 : 0); _eng.f = (cur.S.ski ? 70 : 46) + s * (cur.S.ski ? 4.2 : 3) + (cur.air ? 25 : 0); return _eng; }
  const f = X.focusPos(); let best = 1e9, bb = null; for (const b of boats) { if (b.mode === 'dock') continue; const d = Math.hypot(b.pos.x - f.x, b.pos.z - f.z); if (d < best) { best = d; bb = b; } }
  if (bb && best < 70) { _eng.g = (1 - best / 70) * .045; _eng.f = 46 + Math.abs(bb.speed) * 3; return _eng; }
  return null;
}
export function camFloor(x, z) { const e = edge(x, z); return e > -2 ? surfY(x, z) + .9 : -1e9; }
export function places() {
  const dock = dW(-6, 0, { x: 0, z: 0 }), beach = shorePoint(DOCK.a + .55, 10, { x: 0, z: 0 });
  return [
    { id: 'lake', name: 'Oasis Lake', icon: '🏝️', col: '#46f1ff', pos: { x: beach.x, z: beach.z }, sub: 'a huge lake · big waves · the whirlpool · swim!' },
    { id: 'dock', name: 'Speedboat Dock', icon: '🚤', col: '#ff4fa8', pos: { x: dock.x, z: dock.z }, sub: 'take a speedboat · race the Oasis Cup' },
  ];
}
// for the painted map (gfx/mapart.js): the dock as lines, the whirlpool as three arms, in metres
let marks = null;
LAKE.marks = () => {
  if (marks) return marks; const P = (a, b) => dW(a, b, { x: 0, z: 0 });
  return (marks = { dock: [[P(-6, 0), P(58, 0)], [P(54, -15), P(54, 15)]], whirl: [0, 1, 2].map(s => Array.from({ length: 25 }, (_, i) => { const t = i / 24, a = s / 3 * TAU + t * 3.2, r = 4 + t * RW * 1.1; return { x: CX + Math.cos(a) * r, z: CZ + Math.sin(a) * r }; })) });
};
export function drawMap(dot, big) { for (const b of boats) if (b.mode !== 'dock') dot(b.pos, big ? 2.6 : 2.2, '#' + b.glow.getHexString()); }

// ================= every frame =================
let lightT = 0, hintT = 0;
const HINT_KEY = 'phoenix.lake.hint';
export function update(dt) {
  if (!X) return;
  T += dt; U.uT.value = T;
  const Pp = P(), night = X.night;
  if (cur && Pp.ride !== cur.ride) { const b = cur; cur = null; b.ride = null; b.mode = b.slot ? 'left' : 'cruise'; X.player.g.rotation.order = 'XYZ'; X.player.g.rotation.set(0, Pp.heading, 0); if (RACE.on) endRace('quit'); }   // jail, a new drop, the airport plane...
  const f = X.focusPos(), dl = Math.hypot(f.x - CX, f.z - CZ), near = dl < R0 + 700; lakeNear = near;
  for (const b of boats) {
    if (b === cur) continue;
    if (RACE.on && b.mode === 'race') continue;   // updateRace moves them
    if (!near && b.mode === 'dock') continue;
    autoBoat(b, dt);
    if (b.captain) { b.captain.g.visible = dl < R0 + 300; if (b.captain.g.visible) X.animPerson(b.captain, 'ride', dt, 0); }
  }
  updateRace(dt);
  if (near) boatsSeparate();
  if (near) floatThings(night);
  if (near) { updateParticles(dt); updateCourse(T); } else spMesh.visible = foMesh.visible = false;   // nobody near the lake: nothing of it to re-send to the graphics card
  if (foamMat) { foamMat.uniforms.uDay.value = .35 + .65 * (1 - night); }
  if (bulbs) bulbs.material.opacity = sstep(.25, .6, night);
  if (torches) { torches.material.opacity = sstep(.3, .65, night) * (.8 * SAFE.flame(T, .2)); torches.material.size = 1.2 + Math.sin(T * 9) * .15; }
  for (const m of signMats) m.emissiveIntensity = .35 + night * 1.1;
  // pick the lights nearest the camera for the water's reflections (twice a second)
  lightT -= dt; if (lightT <= 0 && near) { lightT = .5; pickLights(night); }
  else if (near) { const ft = X.FTS.car; if (ft && U.uL.value._ft != null) { U.uL.value[U.uL.value._ft].set(ft.pos.x, ft.pos.y + 3, ft.pos.z); } }
  // a one-time hint, once the opening mission is behind Phoenix
  hintT += dt;
  if (hintT > 20 && X.state.landed && X.state.quest >= 3 && !(X.busy && X.busy())) { hintT = -1e9; try { if (!localStorage.getItem(HINT_KEY)) { localStorage.setItem(HINT_KEY, '1'); X.toast('New: Oasis Lake! A huge lake out in the deep playa at 11:40: big waves, a whirlpool, speedboats and the Oasis Cup race. Find it on the map (M).'); } } catch (_) { } }
  if (dl < R0 + 30 && !X.state.stats.lakeSeen) { X.state.stats.lakeSeen = 1; X.stuntText('OASIS LAKE', 'real water · real palms · nobody can explain it'); }
}
const _lc = new THREE.Color();
function pickLights(night) {
  const c = X.camera.position, g = X.settings.gfx, NL = lowGfx || g === 'low' || g === 'medium' ? 4 : 8, L = U.uL.value, LC = U.uLC.value;
  const cand = LIGHTS.map(l => [l, (l.x - c.x) ** 2 + (l.z - c.z) ** 2]); const ft = X.FTS.car;
  if (ft && edge(ft.pos.x, ft.pos.z) > -2) cand.push([{ x: ft.pos.x, y: ft.pos.y + 3, z: ft.pos.z, col: _lc.set(0x2ee5d0), k: 1.6, ft: true }, (ft.pos.x - c.x) ** 2 + (ft.pos.z - c.z) ** 2 - 900]);
  for (const b of boats) if (b.st === 'party' || b.rival) cand.push([{ x: b.pos.x, y: b.pos.y + 2, z: b.pos.z, col: b.glow, k: 1.2 }, (b.pos.x - c.x) ** 2 + (b.pos.z - c.z) ** 2]);
  cand.sort((a, b) => a[1] - b[1]); L._ft = null; U.uLn.value = night > .02 || OLD ? Math.min(NL, Wmat.defines.NL, cand.length) : 0;   // by day no lamp shows on the water: the loop does not run
  for (let i = 0; i < 8; i++) {
    const q = i < NL && cand[i] ? cand[i][0] : null;
    if (!q) { L[i].set(0, -1e4, 0); LC[i].set(0, 0, 0); continue; }
    L[i].set(q.x, q.y, q.z); if (q.ft) L._ft = i;
    const k = q.k * (q.gate && RACE.on ? 2 : 1) * (OLD ? .08 + night * 1.6 : night * 1.68); LC[i].set(q.col.r * k, q.col.g * k, q.col.b * k);
  }
}

// ================= init =================
export function initLake(ctx) {
  X = ctx;
  paintMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .25 });
  glassMat = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, roughness: .05, metalness: .1, transparent: true, opacity: .45 });
  chromeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .15, metalness: 1 });
  buildWater(); basinMesh(); buildDecor(); roadSigns(); buildCourse(); buildParticles();
  DOCK_BOATS.forEach((d, i) => makeBoat(d, i, false));
  RIVALS.forEach((d, i) => { const b = makeBoat(d, i, true); b.lane = i; });
  // Full Throttle's home is the lake now: she starts the week tied up at the end of the dock
  const ft = X.FTS.car; if (ft) { slotPose(FT_BERTH, _slot); ft.pos.set(_slot.x, WL - FTS_SINK, _slot.z); ft.heading = _slot.h; ft.g.rotation.y = ft.heading; FTX.mode = 'dock'; FTX.t = 20; }
}
export const _dbg = { AUTO, geos: { palmGeo, reedGeo, hullGeo }, LAKE, boats, RACE, GATES, DOCK, SW, FTX, surfY, edge, ground, board, startRace, endRace, shoreR, dW, slotPose, get cur() { return cur; }, get T() { return T; }, setT(v) { T = v; },
  bestTime, nearStart, hopWhere, place: () => RACE.on ? place() : 0 };

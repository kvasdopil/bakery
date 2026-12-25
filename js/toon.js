// Cel shading: two-tone light with hue-shifted shade, inked outlines, a sun patch cast by the
// window, and stepped pools of lamp and oven light. Everything in the scene uses these materials.
import * as THREE from 'three';
import { LITE } from './quality.js';

export const WIN = { x: -2.3, y: 1.86, w: .74, h: .66, z: -2.3 };   // the window that shapes the sun patch
export const SUN = new THREE.Vector3(-.35, .9, -1).normalize();
export const U = {
  uTime: { value: 0 }, uSun: { value: 1 }, uDim: { value: 0 }, uWho: { value: new THREE.Vector3(0, 0, 9) }, uPx: { value: .001 },
  uGP: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -9, 0, .01)) }, uGC: { value: [0, 1, 2, 3].map(() => new THREE.Color(0)) },
};
const f = n => n.toFixed(4);
const VERT = /* glsl */`
#include <common>
#include <shadowmap_pars_vertex>
#include <skinning_pars_vertex>
varying vec3 vN,vP,vW,vC,vL; varying vec2 vUv;
#ifdef FACE
attribute float aFace; varying float vFace;
#endif
void main(){
  vUv=uv; vC=vec3(1.); vL=position;
  #ifdef USE_COLOR
  vC=color;
  #endif
  #ifdef USE_INSTANCING_COLOR
  vC*=instanceColor;
  #endif
  #ifdef FACE
  vFace=aFace;
  #endif
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vec4 wp=vec4(transformed,1.);
  #ifdef USE_INSTANCING
  wp=instanceMatrix*wp;
  #endif
  vW=(modelMatrix*wp).xyz; vN=transformedNormal; vP=mvPosition.xyz;
}`;
const FRAG = /* glsl */`
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
uniform vec3 uBase,uSh,uHi,uWho; uniform float uTime,uSun,uDim,uRim,uGloss,uEmit,uAlpha,uHov;
uniform vec4 uGP[4]; uniform vec3 uGC[4];
varying vec3 vN,vP,vW,vC,vL; varying vec2 vUv;
#ifdef TEX
uniform sampler2D tMap;
#endif
#ifdef FACE
uniform sampler2D tFace; varying float vFace;
#endif
const vec3 S=vec3(${f(SUN.x)},${f(SUN.y)},${f(SUN.z)});
float up(float a,float b,float x){return smoothstep(a,b,x);} float dn(float a,float b,float x){return 1.-smoothstep(a,b,x);}
float seg(vec3 o,vec3 a,vec3 b){ // distance from the sun ray to a segment
  vec3 u=S,v=b-a,w=o-a; float B=dot(u,v),C=dot(v,v),D=dot(u,w),E=dot(v,w),q=C-B*B; float t=clamp((E-B*D)/max(q,1e-4),0.,1.);
  float s=max(dot(a+v*t-o,u),0.); return length(o+u*s-a-v*t);
}
float win(vec3 w){
  if(uSun<=0.) return 0.;
  float t=(${f(WIN.z)}-w.z)/S.z; if(t<0.) return 0.;
  vec2 h=(w+S*t).xy-vec2(${f(WIN.x)},${f(WIN.y)}),a=abs(h); float e=.012+t*.004;
  float m=dn(${f(WIN.w)}-e,${f(WIN.w)}+e,a.x)*dn(${f(WIN.h)}-e,${f(WIN.h)}+e,a.y);
  m*=up(.022,.022+e*2.,a.x)*up(.02,.02+e*2.,abs(h.y-.14));
  float T=uTime*.5; float l=sin(h.x*11.+sin(h.y*8.+T)*1.3+T*.4)*sin(h.y*13.-sin(h.x*9.-T*.8)*1.2)+.9*(h.y*1.1-h.x*.7);
  m*=dn(1.02,1.06+e*2.,l);
  #ifdef CAST
  if(m<=.001) return 0.;
  vec3 b=uWho; float d=min(seg(w,b+vec3(0,.12,0),b+vec3(0,1.15,0))-.15,min(seg(w,b+vec3(0,1.42,0),b+vec3(0,1.5,0))-.19,seg(w,b+vec3(0,1.66,-.05),b+vec3(0,1.72,-.08))-.21));
  m*=up(-.012,.012,d);
  #endif
  return m;
}
#if defined(LITE) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
float soft(sampler2D m,vec2 size,float bias,vec4 q){ // nine taps with smooth weights: a clean edge from a small map
  vec3 p=q.xyz/q.w; p.z+=bias; if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.) return 1.;
  vec2 t=p.xy*size-.5,i=floor(t+.5),f=t-i; vec3 X=vec3(.5*(.5-f.x)*(.5-f.x),.75-f.x*f.x,.5*(.5+f.x)*(.5+f.x)),Y=vec3(.5*(.5-f.y)*(.5-f.y),.75-f.y*f.y,.5*(.5+f.y)*(.5+f.y)); float s=0.;
  #define TAP(a,b) step(p.z,unpackRGBAToDepth(textureLod(m,(i+.5+vec2(a,b))/size,0.)))
  s+=Y.x*(X.x*TAP(-1.,-1.)+X.y*TAP(0.,-1.)+X.z*TAP(1.,-1.)); s+=Y.y*(X.x*TAP(-1.,0.)+X.y*TAP(0.,0.)+X.z*TAP(1.,0.)); s+=Y.z*(X.x*TAP(-1.,1.)+X.y*TAP(0.,1.)+X.z*TAP(1.,1.));
  return s;
}
#endif
void main(){
  vec3 N=normalize(vN);
  #ifdef DOUBLE_SIDED
  if(!gl_FrontFacing) N=-N;
  #endif
  vec3 E=normalize(-vP),b=uBase*vC;
  #ifdef TEX
  b*=texture2D(tMap,vUv).rgb;
  #endif
  #ifdef FACE
  b=mix(b,texture2D(tFace,vUv).rgb,vFace);
  #endif
  vec3 c;
  #if NUM_DIR_LIGHTS > 0
  vec3 L=directionalLights[0].direction;
  float sh=1.,nl=dot(N,L);
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  if(receiveShadow){ DirectionalLightShadow q=directionalLightShadows[0];
  #ifdef LITE
  if(nl>-.06) sh=soft(directionalShadowMap[0],q.shadowMapSize,q.shadowBias,vDirectionalShadowCoord[0]);
  #else
  sh=getShadow(directionalShadowMap[0],q.shadowMapSize,q.shadowIntensity,q.shadowBias,q.shadowRadius,vDirectionalShadowCoord[0]);
  #endif
  sh=up(.32,.68,sh); }
  #endif
  float w=fwidth(nl)+.006,lit=up(.04-w,.04+w,nl)*sh;
  c=mix(b*uSh,b,lit);
  c*=mix(mix(vec3(1.),uSh,.42),vec3(1.),up(-.42-w,-.42+w,nl));
  c*=1.+.07*up(.80-w,.80+w,nl)*lit;
  vec3 H=normalize(L+E); float nh=dot(N,H);
  #ifdef HAIR
  float hb=nh;
  #ifndef SWIRL
  hb+=.010*sin(vL.x*90.+vL.y*50.);
  #endif
  float g=up(.862,.870,hb)*dn(.924,.932,hb)*up(.0,.12,dot(N,normalize(vec3(-.35,.8,.1)))-.42); c=mix(c,uHi,g*lit*.9);
  #ifdef SWIRL
  vec3 q=normalize(vL); float ra=acos(clamp(q.z,-1.,1.)),an=atan(q.y,q.x)/6.28318; float tu=ra*1.25-an; float ln=abs(fract(tu)-.5); float wd=.075*up(.10,.45,ra)*dn(1.35,1.75,ra); float aa=fwidth(ra)*1.4+.002; float dk=dn(wd-aa,wd+aa,ln)*step(.12,ra); c=mix(c,c*vec3(.56,.48,.46),dk*step(fwidth(tu),.3)*.9);
  #endif
  #endif
  c=mix(c,vec3(1.,.97,.9),uGloss*up(.972,.978,nh)*max(lit,.35));
  #else
  c=b;
  #endif
  vec3 wn=inverseTransformDirection(N,viewMatrix);
  float fr=1.-max(dot(N,E),0.); c=mix(c,b*1.22+vec3(.075,.06,.045),uRim*up(.64,.69,fr)*up(-.15,.25,wn.y+wn.x*-.35));
  float s=win(vW)*uSun*up(.0,.07,dot(wn,S)); c=mix(c,b*vec3(1.36,1.18,.90)+vec3(.075,.042,.0),s*.92);
  c*=mix(vec3(1.),vec3(.15,.17,.33),uDim);   // lamps off, curtains shut
  // hand-painted feel: a slow wash of lighter and darker colour, and everything upright gets a touch deeper towards the floor
  vec3 w3=vL*6.5; float wash=sin(w3.x+1.7*sin(w3.y*.8+.4))*sin(w3.y*1.2+1.5*sin(w3.z*.9))+.6*sin(w3.z*1.3+1.4*sin(w3.x*.7+2.)); c*=1.+.026*wash;
  #ifndef CAST
  c*=mix(vec3(.84,.76,.77),vec3(1.),up(-.05,.55,vW.y+abs(wn.y)*.25));
  #endif
  for(int i=0;i<4;i++){ vec3 d=uGP[i].xyz-vW; float l=length(d),a=1.-l/uGP[i].w; c+=b*uGC[i]*(up(0.,.03,a)*.4+up(.34,.37,a)*.6)*up(-.08,.08,dot(wn,d/max(l,.001))); }
  c=mix(c,b*uEmit,step(.001,uEmit)); c+=b*uHov*.22+uHov*.03;
  gl_FragColor=vec4(c,uAlpha);
  #include <colorspace_fragment>
}`;
const share = (m, keys) => { for (const k of keys) m.uniforms[k] = U[k]; };
const DEF = new THREE.Vector3(.70, .52, .47);
export function toon(o = {}) {
  const base = new THREE.Color(o.color ?? '#ffffff'); let sh = DEF.clone();
  if (o.shade) { const s = new THREE.Color(o.shade); sh.set(s.r / Math.max(base.r, .001), s.g / Math.max(base.g, .001), s.b / Math.max(base.b, .001)); }
  const defines = {}; if (LITE) defines.LITE = 1; if (o.map) defines.TEX = 1; if (o.face) defines.FACE = 1; if (o.hair) defines.HAIR = 1; if (o.swirl) defines.SWIRL = 1; if (o.cast2) defines.CAST = 1;
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, lights: true, defines, vertexColors: !!o.vc, side: o.side ?? THREE.FrontSide, transparent: o.alpha !== undefined,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, { uBase: { value: base }, uSh: { value: sh }, uHi: { value: new THREE.Color(o.hair || '#fff') }, uRim: { value: o.rim ?? 0 }, uGloss: { value: o.gloss ?? 0 }, uEmit: { value: o.emit ?? 0 }, uAlpha: { value: o.alpha ?? 1 }, uHov: { value: 0 } }]),
  });
  share(m, ['uTime', 'uSun', 'uDim', 'uWho', 'uGP', 'uGC']);
  if (o.map) m.uniforms.tMap = { value: o.map }; if (o.face) m.uniforms.tFace = { value: o.face };
  return m;
}
export function ink(o = {}) {
  const c = new THREE.Color(o.color ?? '#ffffff');
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, vertexColors: !!o.vc, defines: o.aol ? { AOL: 1 } : {},
    uniforms: { uBase: { value: c }, uW: { value: o.w ?? 1 }, uHov: { value: 0 } },
    vertexShader: /* glsl */`
#include <common>
#include <skinning_pars_vertex>
uniform float uW,uPx,uHov; varying vec3 vC;
#ifdef AOL
attribute float aOl;
#endif
void main(){
  vC=vec3(1.);
  #ifdef USE_COLOR
  vC=color;
  #endif
  #ifdef USE_INSTANCING_COLOR
  vC*=instanceColor;
  #endif
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vec3 n=objectNormal;
  #ifdef USE_INSTANCING
  n=mat3(instanceMatrix)*n;
  #endif
  n=normalize(normalMatrix*n); float w=.118*sqrt(uPx*-mvPosition.z)*uW*(1.+uHov*.9);
  #ifdef AOL
  w*=aOl;
  #endif
  mvPosition.xyz+=n*w; mvPosition.z-=.004; gl_Position=projectionMatrix*mvPosition;
}`,
    fragmentShader: /* glsl */`
uniform vec3 uBase; uniform float uHov; varying vec3 vC;
void main(){ vec3 b=uBase*vC; vec3 c=mix(b*vec3(.20,.10,.075),vec3(.055,.018,.01),.45); c=mix(c,vec3(1.,.93,.78),uHov); gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` });
  share(m, ['uPx']); return m;
}
// highlight every toon/ink material under an object
export const hover = (o, v) => o.traverse(m => { if (m.material?.uniforms?.uHov) m.material.uniforms.uHov.value = v; });

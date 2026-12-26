import * as THREE from 'three'
import { bend, clock } from './matter.ts'
import { NOISE } from './world.ts'

// Две пелены поверх холма: вода потопа и туман чумы. Фронт обеих идёт слева направо.

const WATER_V = `uniform float uTime,uFront,uLevel,uLow,uCrest,uBend; varying vec3 vAt; varying float vFoam;
${NOISE}
void main(){
  vec3 p=position; float edge=uFront+sin(p.z*.42+uTime*.5)*.55+(noise(vec2(p.z*.9,uTime*.7))-.5)*.9;
  float behind=1.-smoothstep(edge-1.5,edge+.75,p.x), d=p.x-edge+.45;
  float crest=uCrest*exp(-d*d/(d>0.?.22:1.5))*(.82+.36*noise(vec2(p.z*1.1+3.,uTime*1.3)));
  float swell=(noise(p.xz*.7+vec2(-uTime*1.5,uTime*.3))-.5)*.2+(noise(p.xz*1.9+vec2(-uTime*2.2,0.))-.5)*.08;
  p.y=mix(uLow,uLevel,behind)+crest+swell*(.35+.65*behind);
  p.x+=crest*.42;
  float beyond=max(0.,length(p.xz)-7.); p.y-=uBend*beyond*beyond;
  float tall=crest/max(.2,uCrest);
  vFoam=(smoothstep(.72,1.02,tall)*(d>0.?.75:1.)+(1.-smoothstep(0.,1.9,abs(d+1.5)))*.38+smoothstep(.55,1.05,d)*(1.-smoothstep(1.05,1.8,d))*.5)*step(.05,uCrest);
  vAt=(modelMatrix*vec4(p,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vAt,1.);
}`
const WATER_F = `uniform vec3 uShallow,uDeep,uGlint,uFog; uniform float uTime,uNear,uFar,uAlpha; varying vec3 vAt; varying float vFoam;
${NOISE}
void main(){
  vec3 n=normalize(cross(dFdx(vAt),dFdy(vAt))); if(n.y<0.)n=-n;
  vec3 v=cameraPosition-vAt; float far=length(v); v/=far;
  float lit=clamp(dot(n,normalize(vec3(-.45,.8,.4))),0.,1.), rim=pow(1.-max(0.,dot(n,v)),2.5);
  vec3 c=mix(uDeep,uShallow,lit*.85+.1); c=mix(c,uGlint,rim*.55);
  float lace=noise(vAt.xz*2.6+vec2(-uTime*1.7,uTime*.4))*.6+noise(vAt.xz*6.+vec2(-uTime*2.6,0.))*.4;
  float foam=smoothstep(.62,.72,vFoam*.62+lace*.6);
  c=mix(c,vec3(.9,.96,.96),foam*.92);
  c=mix(c,uFog,smoothstep(uNear,uFar,far)*.9);
  gl_FragColor=vec4(c,mix(uAlpha,1.,foam));
  #include <colorspace_fragment>
}`

/** Вода потопа: фронт с гребнем, за ним уровень level, перед ним долина на уровне low. */
export class Flood {
  readonly mesh: THREE.Mesh
  readonly u: Record<string, THREE.IUniform>
  constructor(scene: THREE.Scene) {
    const fog = scene.fog as THREE.Fog
    this.u = {
      uTime: clock, uBend: bend, uFront: { value: -34 }, uLevel: { value: 0.3 }, uLow: { value: -4 }, uCrest: { value: 1.8 }, uAlpha: { value: 0.86 },
      uShallow: { value: new THREE.Color('#5f98a2') }, uDeep: { value: new THREE.Color('#23505f') }, uGlint: { value: new THREE.Color('#c3dbdd') }, uFog: { value: fog.color }, uNear: { value: fog.near }, uFar: { value: fog.far },
    }
    const g = new THREE.PlaneGeometry(72, 46, 230, 122).rotateX(-Math.PI / 2).translate(0, 0, -9)
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: WATER_V, fragmentShader: WATER_F, transparent: true, side: THREE.DoubleSide }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 3
  }
  set(name: 'uFront' | 'uLevel' | 'uLow' | 'uCrest' | 'uAlpha', v: number) { this.u[name]!.value = v }
  get(name: 'uFront' | 'uLevel' | 'uLow' | 'uCrest'): number { return this.u[name]!.value as number }
}

const MIST_V = `varying vec3 vAt; varying vec2 vUv; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vAt=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`
const MIST_F = `uniform float uTime,uFront,uAmount,uShift; uniform vec3 uColor,uDark; varying vec3 vAt; varying vec2 vUv;
${NOISE}
void main(){
  vec2 p=vAt.xz*.85+vec2(-uTime*.42+uShift*3.,uTime*.1+uShift*5.);
  float n=fbm(p+fbm(p*1.6+uTime*.12)*1.4), lead=fbm(vec2(vAt.z*1.2+uShift,uTime*.4))*2.4;
  float k=smoothstep(uFront+1.2,uFront-1.6,vAt.x+lead-1.2);
  vec2 e=smoothstep(vec2(0.),vec2(.16),vUv)*smoothstep(vec2(0.),vec2(.16),1.-vUv);
  float a=smoothstep(.36,.72,n)*k*e.x*e.y*uAmount;
  if(a<.01) discard;
  gl_FragColor=vec4(mix(uDark,uColor,smoothstep(.4,.85,n)),a);
  #include <colorspace_fragment>
}`
/** Туман несколькими листами над улицами: дома торчат из него, а не тонут в сплошной краске. */
export class Mist {
  readonly group = new THREE.Group()
  readonly u: Record<string, THREE.IUniform>
  constructor(w: number, h: number, color: string, dark: string, sheets = 5, rise = 0.12) {
    this.u = { uTime: clock, uFront: { value: -20 }, uAmount: { value: 1 }, uColor: { value: new THREE.Color(color) }, uDark: { value: new THREE.Color(dark) } }
    for (let i = 0; i < sheets; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...this.u, uShift: { value: i * 1.37 } }, vertexShader: MIST_V, fragmentShader: MIST_F, transparent: true, depthWrite: false, side: THREE.DoubleSide }))
      m.position.y = 0.05 + i * rise
      m.renderOrder = 5
      this.group.add(m)
    }
  }
  set front(x: number) { this.u.uFront!.value = x }
  set amount(k: number) { this.u.uAmount!.value = k }
}

const LAVA_F = `uniform float uTime; varying vec3 vAt; varying vec2 vUv;
${NOISE}
void main(){
  vec2 p=vAt.xz*2.6+vec2(0.,vAt.y*2.6); float n=fbm(p+vec2(uTime*.25,-uTime*.6)), m=fbm(p*2.3-uTime*.5);
  float k=n*.7+m*.5;
  vec3 c=mix(vec3(.12,.012,.0),vec3(.85,.13,.008),smoothstep(.34,.56,k)); c=mix(c,vec3(1.,.55,.09),smoothstep(.58,.76,k));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`
/** Живая лава на дне разлома. */
export const lava = () => new THREE.ShaderMaterial({ uniforms: { uTime: clock }, vertexShader: MIST_V, fragmentShader: LAVA_F, side: THREE.DoubleSide })

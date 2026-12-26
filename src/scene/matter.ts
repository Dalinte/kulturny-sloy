import * as THREE from 'three'

// Общие рычаги материалов: один налёт на весь холм, одни часы на все мерцания, одна кривизна долины.

/** Время сцены в секундах для шейдеров. */
export const clock = { value: 0 }
/** Долина загибается вниз, как бок глобуса: так при взгляде сверху виден горизонт. */
export const bend = { value: 0.02 }
/** Налёт на верхних гранях всего холма: пепел, копоть, ил. amount от 0 до 1. */
export const cover = { amount: { value: 0 }, color: { value: new THREE.Color('#8f8a85') }, rough: { value: 1 } }

/** Тень падающего камня: x, z, радиус и сила. Ложится на верхний этаж и на всё, что на нём стоит. */
export const shade = { value: new THREE.Vector4(0, 0, 0.7, 0) }
const SHADE = `
if ( uShade.w > .004 && vAt.y > -.2 ) diffuseColor.rgb *= 1. - uShade.w * ( 1. - smoothstep( uShade.z * .5, uShade.z, length( vAt.xz - uShade.xy ) ) );`
/** Выбранный столбец: x, z, высота верхнего этажа и насколько гаснет остальное под ним. top гасит сам верхний этаж. */
export const focus = { at: { value: new THREE.Vector4(0, 0, 0, 0) }, top: { value: 0 } }
const FOCUS = `
{
  float inside = step( abs( vAt.x - uFocus.x ), .5 ) * step( abs( vAt.z - uFocus.y ), .5 );
  diffuseColor.rgb *= 1. - ( vAt.y < uFocus.z - .1 ? uFocus.w : uFocusTop ) * ( 1. - inside );
}`

const WORLD = `vec4 atWorld = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
atWorld = instanceMatrix * atWorld;
#endif
atWorld = modelMatrix * atWorld;`

/** Клетки участков на плитках: рисунок эпохи приглушён, чтобы места читались с первого взгляда. */
export interface Grid { w: number; h: number; calm: THREE.Color; mute: number }

/** Материал, на который ложится налёт. В userData.grey лежит серость проклятых домов, в userData.heat жар: он проступает прожилками. */
export function coated<T extends THREE.MeshStandardMaterial>(m: T, grid?: Grid): T {
  const grey = (m.userData.grey ??= { value: 0 }) as THREE.IUniform, heat = (m.userData.heat ??= { value: 0 }) as THREE.IUniform
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uCover: cover.amount, uCoverColor: cover.color, uCoverRough: cover.rough, uGrey: grey, uHeat: heat, uFocus: focus.at, uFocusTop: focus.top, uShade: shade })
    if (grid) Object.assign(s.uniforms, { uGrid: { value: new THREE.Vector2(grid.w, grid.h) }, uCalm: { value: grid.calm }, uMute: { value: grid.mute } })
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt;${grid ? ' varying vec3 vTile;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>\n${WORLD}\nvAt = atWorld.xyz;${grid ? '\nvTile = vec3( ( instanceMatrix * vec4( transformed, 1.0 ) ).xz, normal.y );' : ''}`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; uniform float uCover; uniform vec3 uCoverColor; uniform float uCoverRough; uniform float uGrey; uniform float uHeat; uniform vec4 uFocus; uniform float uFocusTop; uniform vec4 uShade;${grid ? ' varying vec3 vTile; uniform vec2 uGrid; uniform vec3 uCalm; uniform float uMute;' : ''}`).replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( .3, .55, .15 ) ) ) * vec3( .8, .88, .8 ), uGrey );${grid ? `
float plotLine = 0.;
{
  vec2 g = vTile.xy + uGrid * .5, cell = floor( g ), e = abs( fract( g ) - .5 );
  float top = step( .5, vTile.z ), edge = max( e.x, e.y ), soft = fwidth( edge ) + .0015;
  diffuseColor.rgb = mix( diffuseColor.rgb, uCalm, uMute * ( .55 + .45 * top ) );
  diffuseColor.rgb *= mix( 1., mix( .9, 1.06, mod( cell.x + cell.y, 2. ) ), top );
  plotLine = smoothstep( .474 - soft, .474 + soft, edge );
  diffuseColor.rgb = mix( diffuseColor.rgb, uCalm * .3, plotLine * .85 );
}` : ''}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
${grid ? 'normal = normalize( mix( normal, normalize( ( viewMatrix * vec4( 0., 1., 0., 0. ) ).xyz ), .75 * step( .3, vTile.z ) ) );' : ''}
if ( uCover > 0.004 ) {
  float up = dot( normal, normalize( ( viewMatrix * vec4( 0., 1., 0., 0. ) ).xyz ) );
  vec3 q = vAt * 4.7;
  float grain = sin( q.x + sin( q.z * 1.7 ) * 1.3 ) * sin( q.z * 1.1 + sin( q.x * 1.3 ) * 1.3 ) * .5 + .5;
  float k = smoothstep( .3, .75, up ) * smoothstep( 0., .35, uCover * 1.35 - grain ) * min( 1., .35 + uCover )${grid ? ' * ( 1. - .7 * plotLine )' : ''};
  diffuseColor.rgb = mix( diffuseColor.rgb, uCoverColor, k );
  roughnessFactor = mix( roughnessFactor, uCoverRough, k );
  metalnessFactor *= 1. - k;
}${SHADE}${FOCUS}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if ( uHeat > .004 ) {
  vec3 q = vAt * 12.;
  float vein = sin( q.x + sin( q.y * 1.3 ) * 1.6 ) * sin( q.y * 1.15 + sin( q.z * 1.7 ) * 1.3 ) * .5 + sin( q.z * 1.4 + sin( q.x * 1.9 + q.y ) ) * .28 + .5;
  float k = smoothstep( 1.06 - uHeat, 1.34 - uHeat * .8, vein );
  totalEmissiveRadiance += mix( vec3( .34, .016, 0. ), vec3( 1.05, .27, .012 ), k * k ) * k * ( .5 + uHeat * .6 );
  diffuseColor.rgb *= 1. - .6 * uHeat * k;
}`)
  }
  m.customProgramCacheKey = () => (grid ? 'tile' : 'cover')
  return m
}

/** Материал долины: дальние точки опускаются за горизонт. */
export function curved<T extends THREE.Material>(m: T): T {
  m.onBeforeCompile = (s) => {
    s.uniforms.uBend = bend
    s.vertexShader = 'uniform float uBend;\n' + s.vertexShader.replace('#include <project_vertex>', `${WORLD}
float beyond = max( 0., length( atWorld.xz ) - 7. );
atWorld.y -= uBend * beyond * beyond;
vec4 mvPosition = viewMatrix * atWorld;
gl_Position = projectionMatrix * mvPosition;`)
  }
  m.customProgramCacheKey = () => 'curved'
  return m
}

/** Окна светят ровно, а огонь горнов и костров дрожит: его выдаёт рыжий цвет. */
export function flicker(m: THREE.MeshBasicMaterial): THREE.MeshBasicMaterial {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uClock: clock, uFocus: focus.at, uFocusTop: focus.top })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSeed; varying vec3 vAt;').replace('#include <project_vertex>', `#include <project_vertex>\n${WORLD}\nvAt = atWorld.xyz;\nvSeed = modelMatrix[3].x * 3.1 + modelMatrix[3].z * 5.7 + position.x * 2.;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSeed; varying vec3 vAt; uniform float uClock; uniform vec4 uFocus; uniform float uFocusTop;').replace('#include <color_fragment>', `#include <color_fragment>
float ember = 1. - smoothstep( .3, .5, diffuseColor.g / max( .01, diffuseColor.r ) );
diffuseColor.rgb *= 1. + ember * ( .2 * sin( uClock * 8. + vSeed ) + .14 * sin( uClock * 19. + vSeed * 2.3 ) ) + ( 1. - ember ) * .05 * sin( uClock * 1.1 + vSeed );${FOCUS}`)
  }
  m.customProgramCacheKey = () => 'flicker'
  return m
}

// ───────────────────────────── Окраска одного предмета ─────────────────────────────

/** Золотой контур: та же форма, чуть раздутая и видимая только с изнанки, поэтому своих цветов дом не теряет. */
const rim = new THREE.MeshBasicMaterial({ name: 'rim', color: '#ffbf38', side: THREE.BackSide, toneMapped: false })
rim.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, { uFocus: focus.at, uFocusTop: focus.top })
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize( vec3( position.x, position.y * .8 - .2, position.z ) + 1e-4 ) * .014;')
    .replace('#include <project_vertex>', `#include <project_vertex>\n${WORLD}\nvAt = atWorld.xyz;`)
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform vec4 uFocus; uniform float uFocusTop;').replace('#include <color_fragment>', `#include <color_fragment>${FOCUS}`)
}
rim.customProgramCacheKey = () => 'rim'

/** Обводит звёздное здание или руину золотом. */
export function gild(model: THREE.Object3D, on: boolean) {
  const old: THREE.Object3D[] = [], bodies: THREE.Mesh[] = []
  model.traverse((o) => { if (o.userData.rim) old.push(o); else if (o instanceof THREE.Mesh && (o.userData.own ?? o.material) instanceof THREE.MeshStandardMaterial) bodies.push(o) })
  for (const o of old) o.removeFromParent()
  if (on) for (const o of bodies) { const r = new THREE.Mesh(o.geometry, rim); r.userData.rim = true; o.add(r) }
}
/** Свои копии материалов у одной модели: дом чернеет, краснеет или гаснет, а остальные не меняются. */
export interface Coat { body: THREE.MeshStandardMaterial[]; lamps: THREE.MeshBasicMaterial[] }
export function coat(model: THREE.Object3D): Coat {
  const old = model.userData.coat as Coat | undefined
  if (old) return old
  const made = new Map<THREE.Material, THREE.Material>(), out: Coat = { body: [], lamps: [] }
  model.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.userData.rim) return
    const own = o.material as THREE.Material
    o.userData.own ??= own
    let m = made.get(own)
    if (!m) {
      m = own.clone()
      if (m instanceof THREE.MeshStandardMaterial) out.body.push(coated(m))
      else if (m instanceof THREE.MeshBasicMaterial) out.lamps.push(flicker(m))
      made.set(own, m)
    }
    o.material = m
  })
  model.userData.coat = out
  return out
}
/** Меняет у всей окраски одно число: grey или heat. */
export const dial = (c: Coat, name: 'grey' | 'heat', v: number) => { for (const m of c.body) (m.userData[name] as THREE.IUniform).value = v }
/** Возвращает модели общие материалы. */
export function strip(model: THREE.Object3D) {
  const c = model.userData.coat as Coat | undefined
  if (!c) return
  model.traverse((o) => { if (o instanceof THREE.Mesh && o.userData.own) { o.material = o.userData.own; delete o.userData.own } })
  for (const m of [...c.body, ...c.lamps]) m.dispose()
  delete model.userData.coat
}

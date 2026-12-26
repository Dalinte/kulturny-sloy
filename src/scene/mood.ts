import * as THREE from 'three'
import type { DoomId } from '../core/types.ts'

// Настроение сцены: небо, дымка, солнце и облака. Катастрофы меняют его целиком, за два поколения до удара оно уже чувствуется.

export interface Mood {
  /** Небо сверху вниз, сияние у горизонта и его сила. */
  top: THREE.Color; mid: THREE.Color; low: THREE.Color; glow: THREE.Color; halo: number
  /** Тучи на небе от 0 до 1 и их цвет. */
  storm: number; cloud: THREE.Color
  fog: THREE.Color; near: number; far: number
  sun: THREE.Color; power: number; ambient: number; exposure: number
  /** Оттенок долины и вода реки. */
  land: THREE.Color; water: THREE.Color
  /** Налёт на холме. */
  cover: number; coverColor: THREE.Color; coverRough: number
  /** Яркость окон. */
  lamps: number
}
type Raw = { [K in keyof Mood]: Mood[K] extends number ? number : string }

const DAY: Raw = {
  top: '#4f86bd', mid: '#b9bfc4', low: '#ffc78e', glow: '#ff9448', halo: 0.9, storm: 0.12, cloud: '#fff0dd', fog: '#e6b88c', near: 15, far: 52,
  sun: '#ffd196', power: 3.25, ambient: 0.44, exposure: 1.05, land: '#ffffff', water: '#4f94a6', cover: 0, coverColor: '#8f8a85', coverRough: 1, lamps: 1,
}
const raw = (patch: Partial<Raw>): Mood => {
  const all = { ...DAY, ...patch }
  return Object.fromEntries(Object.entries(all).map(([k, v]) => [k, typeof v === 'number' ? v : new THREE.Color(v)])) as unknown as Mood
}

export const day = raw({})
export const DOOM_MOOD: Record<DoomId, Mood> = {
  fire: raw({ top: '#33202c', mid: '#7d3c2b', low: '#f58f4a', glow: '#ff5a18', halo: 1.2, storm: 0.6, cloud: '#6a3f36', fog: '#b9582f', near: 13, far: 44, sun: '#ff9c58', power: 2.3, ambient: 0.32, land: '#c98a68', water: '#a8573c', cover: 0.3, coverColor: '#2b2320', lamps: 1.25 }),
  eruption: raw({ top: '#17151d', mid: '#43272a', low: '#b04a2c', glow: '#ff5a22', halo: 1.1, storm: 0.95, cloud: '#473a3a', fog: '#5e4440', near: 12, far: 46, sun: '#e09a78', power: 1.5, ambient: 0.3, land: '#8b7772', water: '#5f4540', cover: 0.85, coverColor: '#8d8681', lamps: 1.35 }),
  flood: raw({ top: '#2b3f4d', mid: '#5b747d', low: '#a9bab4', glow: '#dfe9dd', halo: 0.35, storm: 1, cloud: '#64757d', fog: '#7f979b', near: 11, far: 42, sun: '#c4d8de', power: 1.7, ambient: 0.52, land: '#93a49c', water: '#4b6f78', cover: 0.5, coverColor: '#4f4436', coverRough: 0.35, lamps: 1.2 }),
  invasion: raw({ top: '#19182f', mid: '#4a2f55', low: '#c9654a', glow: '#ff5a2a', halo: 1.05, storm: 0.45, cloud: '#6d3f56', fog: '#5b3a52', near: 13, far: 48, sun: '#ff9473', power: 1.6, ambient: 0.33, land: '#8f7385', water: '#6b4460', lamps: 1.4 }),
  quake: raw({ top: '#6b5a4c', mid: '#a98864', low: '#dcb283', glow: '#ffd08a', halo: 0.5, storm: 0.55, cloud: '#c7a987', fog: '#b8976f', near: 11, far: 42, sun: '#ffe0b0', power: 2.4, ambient: 0.42, land: '#d9c0a0', water: '#8d8064', cover: 0.35, coverColor: '#c0a27c' }),
  plague: raw({ top: '#22332c', mid: '#566d47', low: '#b1ba6c', glow: '#d5e07a', halo: 0.6, storm: 0.7, cloud: '#6f8259', fog: '#7c8b55', near: 10, far: 36, sun: '#d2e08e', power: 1.5, ambient: 0.42, land: '#9fae78', water: '#5d7350', lamps: 1.1 }),
  meteor: raw({ top: '#6d8fd0', mid: '#ffe6b8', low: '#fff4dc', glow: '#ffffff', halo: 1.8, storm: 0.1, cloud: '#ffffff', fog: '#fbe3bd', near: 13, far: 46, sun: '#fff0cf', power: 4.4, ambient: 0.62, exposure: 1.14, land: '#fff2dc', water: '#b9d0d8', lamps: 0.9 }),
}
/** После удара метеорита: пыль и гарь. */
export const DUST = raw({ top: '#4d4657', mid: '#a5714f', low: '#f0a565', glow: '#ff8a3a', halo: 1.1, storm: 0.6, cloud: '#8d6a58', fog: '#c08a5e', near: 11, far: 42, sun: '#ffc389', power: 2.3, ambient: 0.4, land: '#c79f7c', water: '#8a7463', cover: 0.4, coverColor: '#6c5646' })
/** Победа: золотой вечер. Поражение: холодный туман и первый свет. */
export const TRIUMPH = raw({ top: '#3f5c93', mid: '#c98e86', low: '#ffc878', glow: '#ffb03c', halo: 1.7, storm: 0.3, cloud: '#ffd9a8', fog: '#e0a878', near: 17, far: 60, sun: '#ffcb85', power: 2.7, ambient: 0.42, lamps: 1.35 })
export const DAWN = raw({ top: '#6f83a8', mid: '#c7b3bd', low: '#ffd6ae', glow: '#ffdca0', halo: 1.5, storm: 0.5, cloud: '#d8c9cc', fog: '#d3c3c4', near: 9, far: 30, sun: '#ffd8b8', power: 1.7, ambient: 0.5, land: '#c9c4cb', water: '#a9b6bd', lamps: 0.35 })

export function mixMood(a: Mood, b: Mood, k: number): Mood {
  const out = {} as Record<string, number | THREE.Color>
  for (const key of Object.keys(a) as (keyof Mood)[]) {
    const x = a[key], y = b[key]
    out[key] = typeof x === 'number' ? x + ((y as number) - x) * k : x.clone().lerp(y as THREE.Color, k)
  }
  return out as unknown as Mood
}

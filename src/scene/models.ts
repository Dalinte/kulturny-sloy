import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { coated, flicker } from './matter.ts'

/** Окна, фонари и огни: горят своим цветом без освещения. Яркость на всю игру меняется через glow.color. */
export const glow = flicker(new THREE.MeshBasicMaterial({ name: 'glow', vertexColors: true }))

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
/** Материалы с одним именем во всех файлах это один материал. */
const shared = new Map<string, THREE.Material>([['glow', glow]])

/** Наборы моделей: один .glb содержит много именованных узлов, каждый узел это модель. */
export class Models {
  private readonly nodes = new Map<string, THREE.Object3D>()

  async load(urls: string[], onProgress?: (done: number, total: number) => void) {
    let done = 0
    await Promise.all(urls.map(async (url) => {
      const { scene } = await loader.loadAsync(url)
      for (const node of [...scene.children]) {
        node.position.set(0, 0, 0)
        node.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return
          o.castShadow = o.receiveShadow = true
          // В glTF свечение не умеет брать цвет из вершин, поэтому материал подменяется здесь.
          const m = o.material as THREE.MeshStandardMaterial
          if (!shared.has(m.name)) shared.set(m.name, coated(m))
          o.material = shared.get(m.name)!
          if (m.name === 'glow') o.castShadow = false
        })
        this.nodes.set(node.name, node)
      }
      onProgress?.(++done, urls.length)
    }))
    return this
  }

  has(name: string) { return this.nodes.has(name) }
  names() { return [...this.nodes.keys()] }

  /** Копия модели. Геометрия и материалы общие, поэтому копии дешёвые. */
  make(name: string): THREE.Object3D {
    const node = this.nodes.get(name)
    if (node) return node.clone()
    console.warn(`Нет модели «${name}»`)
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6).translate(0, 0.3, 0), new THREE.MeshStandardMaterial({ color: '#ff3df2' }))
    box.name = name
    return box
  }

  /** Много одинаковых копий одним вызовом отрисовки. */
  many(name: string, places: readonly THREE.Matrix4[]): THREE.Group {
    const out = new THREE.Group(), node = this.nodes.get(name)
    if (!node || !places.length) return out
    node.updateMatrixWorld(true)
    const m = new THREE.Matrix4()
    node.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      const mesh = new THREE.InstancedMesh(o.geometry, o.material as THREE.Material, places.length)
      places.forEach((p, i) => mesh.setMatrixAt(i, m.multiplyMatrices(p, o.matrixWorld)))
      mesh.castShadow = o.castShadow
      mesh.receiveShadow = true
      out.add(mesh)
    })
    return out
  }
}

/** Призрак постройки: одна полупрозрачная окраска поверх формы модели. */
export function ghost(object: THREE.Object3D, color: THREE.ColorRepresentation, opacity = 0.55): THREE.Object3D {
  const material = new THREE.MeshStandardMaterial({ color, transparent: true, opacity, emissive: color, emissiveIntensity: 0.35, depthWrite: false })
  object.traverse((o) => { if (o instanceof THREE.Mesh) { o.material = material; o.castShadow = false } })
  return object
}

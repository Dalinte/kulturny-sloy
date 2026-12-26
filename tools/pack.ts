// Сжимает модели готовой сборки на месте: node tools/pack.ts dist
// Исходники в public/models остаются как есть. Имена узлов сохраняются, сцена читает сжатие сама (MeshoptDecoder).
import { execFileSync } from 'node:child_process'
import { readdirSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'

export function pack(dir: string) {
  const models = join(dir, 'models')
  let before = 0, after = 0
  for (const name of readdirSync(models).filter((f) => f.endsWith('.glb'))) {
    const file = join(models, name), small = file + '.small.glb'
    before += statSync(file).size
    execFileSync(process.execPath, ['node_modules/gltfpack/cli.js', '-i', file, '-o', small, '-kn', '-km', '-cc', '-vp', '14', '-vc', '8'], { stdio: 'inherit' })
    renameSync(small, file)
    after += statSync(file).size
  }
  console.log(`Модели: ${(before / 1e6).toFixed(1)} → ${(after / 1e6).toFixed(1)} МБ`)
}
if (process.argv[1]?.endsWith('pack.ts')) pack(process.argv[2] ?? 'dist')

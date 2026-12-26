import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { test } from 'node:test'

// Переключатель волны читается при загрузке, поэтому каждая волна идёт в своём процессе.
const CODE = `
  import { FIRST_RUN, WAVE } from './src/content/index.ts'
  import { core } from './src/core/index.ts'
  import { newMind, next } from './tools/brain.ts'
  const out = []
  for (let i = 0; i < 12; i++) {
    let state = core.createRun({ ...FIRST_RUN, seed: 'урок-' + i }).state
    const mind = newMind('урок-' + i, i % 2 ? 'novice' : 'simple')
    while (state.phase !== 'won' && state.phase !== 'lost') state = core.apply(state, next(state, mind)).state
    out.push(state)
  }
  console.log(JSON.stringify({ wave: WAVE, out }))
`
const lesson = (wave: number) => JSON.parse(execFileSync(process.execPath, ['--input-type=module-typescript', '-e', CODE], { cwd: new URL('..', import.meta.url).pathname, env: { ...process.env, WAVE: String(wave) }, maxBuffer: 1 << 26 }).toString())

test('вторая волна не меняет учебный забег', () => {
  const [a, b] = [lesson(1), lesson(2)]
  assert.deepEqual([a.wave, b.wave], [1, 2])
  assert.deepEqual(a.out, b.out)
})

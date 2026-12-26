import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { core } from '../src/core/index.ts'
import type { Command, GameState } from '../src/core/types.ts'

test('в ядре нет часов, случайности браузера, DOM и Three.js', () => {
  const dir = new URL('../src/core/', import.meta.url)
  for (const f of readdirSync(dir)) {
    const code = readFileSync(new URL(f, dir), 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')
    assert.doesNotMatch(code, /Math\.random|\bDate\b|performance|\bdocument\b|\bwindow\b|localStorage|from 'three/, f)
    for (const [, path] of code.matchAll(/from '([^']+)'/g)) assert.match(path!, /^\.\/|^\.\.\/content\//, f)
  }
})
const fixture = (name: string) => JSON.parse(readFileSync(new URL(`fixtures/${name}.json`, import.meta.url), 'utf8'))
test('записанные журналы повторяются ядром', () => {
  for (const f of readdirSync(new URL('fixtures/', import.meta.url)).filter((x) => x.startsWith('journal-'))) {
    const { before, command, applied } = fixture(f.replace('.json', ''))
    assert.deepEqual(JSON.parse(JSON.stringify(core.apply(before, command))), applied, f)
  }
})
test('прогноз на Рудной горе в пятой эпохе быстрее 2 мс', () => {
  const s = fixture('state-atom-7') as GameState, times: number[] = []
  for (let round = 0; round < 12; round++) {
    const fresh = { ...s }
    for (const [tray] of s.trays.entries()) for (const plot of s.plots.keys()) {
      const c: Command = { type: 'build', tray, plot }
      if (core.check(fresh, c)) continue
      const t = performance.now()
      core.forecast(fresh, c)
      times.push(performance.now() - t)
    }
  }
  times.sort((a, b) => a - b)
  const middle = times[times.length >> 1]!, slow = times[Math.floor(times.length * 0.95)]!
  console.log(`forecast: середина ${middle.toFixed(2)} мс, 95% быстрее ${slow.toFixed(2)} мс, вызовов ${times.length}`)
  assert.ok(middle < 2, `${middle} мс`)
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { core } from '../src/core/index.ts'
import { town } from './town.ts'

test('пример счёта из GDD даёт 53', () => {
  const s = town({ hill: 'knoll', epoch: 3, walls: ['back'], at: { 0: ['totem', 'temple*', '^cathedral*'] } })
  const [r] = core.city(s)
  assert.deepEqual([r!.base, r!.power, r!.percent, r!.once], [12, 20, 266, 53])
})

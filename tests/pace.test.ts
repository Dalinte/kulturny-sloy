import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Pace } from '../src/scene/pace.ts'

/** Кадры подряд: секунды движения и длина каждого кадра. */
const play = (p: Pace, seconds: number, frame: (i: number) => number) => { for (let t = 0, i = 0; t < seconds; i++) { const gap = frame(i); p.add(gap); t += gap } return p.sharp }

test('редкие рывки не портят чёткость быстрому компьютеру', () => {
  assert.equal(play(new Pace(), 60, (i) => (i % 9 === 0 ? 0.09 : 1 / 60)), 1)
})
test('частые пропуски кадров снижают чёткость до предела и не ниже', () => {
  const p = new Pace()
  assert.equal(play(p, 1, () => 1 / 30), 1)
  assert.ok(play(p, 3, () => 1 / 30) < 1)
  assert.equal(play(p, 20, () => 1 / 30), 0.7)
})
test('очень медленная видеокарта тоже получает облегчение', () => {
  assert.equal(play(new Pace(), 20, () => 0.14), 0.7)
})
test('свёрнутая вкладка и загрузка не считаются', () => {
  const p = new Pace()
  for (let i = 0; i < 50; i++) p.add(2)
  assert.equal(play(p, 10, () => 1 / 60), 1)
})
test('новый холм начинается с полной чёткости', () => {
  const p = new Pace()
  play(p, 20, () => 1 / 30)
  p.reset()
  assert.equal(p.sharp, 1)
})

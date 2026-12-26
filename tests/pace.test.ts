import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Pace } from '../src/scene/pace.ts'

/** Кадры подряд: секунды движения и длина каждого кадра. Экран показывает кадр только раз в 1/60 секунды. */
const play = (p: Pace, seconds: number, frame: (i: number, sharp: number) => number) => {
  for (let t = 0, i = 0; t < seconds; i++) { const gap = Math.ceil(frame(i, p.sharp) * 60 - 1e-6) / 60; p.add(gap); t += gap }
  return p.sharp
}

test('редкие рывки не портят чёткость быстрому компьютеру', () => {
  assert.equal(play(new Pace(), 60, (i) => (i % 9 === 0 ? 0.09 : 0.012)), 1)
})
test('видеокарта не успевает: чёткость падает, пока кадр не уложится в срок', () => {
  const p = new Pace(), gpu = (_: number, sharp: number) => 0.021 * sharp * sharp
  assert.equal(play(p, 1, gpu), 1)
  const sharp = play(p, 30, gpu)
  assert.ok(sharp < 1 && sharp >= 0.7 && 0.021 * sharp * sharp <= 1 / 60, String(sharp))
})
test('очень медленной видеокарте помогает предел, ниже чёткость не падает', () => {
  assert.equal(play(new Pace(), 40, (_, sharp) => 0.14 * sharp * sharp), 0.7)
})
test('тормозит процессор: мельче рисовать бесполезно, полная чёткость возвращается', () => {
  const p = new Pace()
  let least = 1
  for (let i = 0; i < 60; i++) least = Math.min(least, play(p, 0.5, () => 0.03))
  assert.equal(least, 0.7)
  assert.equal(p.sharp, 1)
})
test('свёрнутая вкладка и загрузка не считаются', () => {
  const p = new Pace()
  for (let i = 0; i < 50; i++) p.add(2)
  assert.equal(play(p, 10, () => 0.012), 1)
})
test('новый холм начинается с полной чёткости', () => {
  const p = new Pace()
  play(p, 40, (_, sharp) => 0.14 * sharp * sharp)
  p.reset()
  assert.equal(p.sharp, 1)
})

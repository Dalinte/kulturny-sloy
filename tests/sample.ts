import { readFileSync } from 'node:fs'
import * as content from '../src/content/index.ts'
import type { BuildingDef } from '../src/core/types.ts'

// Учебное содержимое: застывшая копия первой волны и несколько придуманных зданий. Проверки правил считают по нему,
// поэтому баланс их не ломает. Живые числа проверяют content.test.ts, content-works.test.ts и случайные забеги.
// Этот файл подключают ПЕРВЫМ, раньше ядра: ядро строит свои указатели по спискам, когда загружается.
const sample = JSON.parse(readFileSync(new URL('sample.json', import.meta.url), 'utf8')) as Record<string, unknown>

/** Здания только для проверок: по одному на правило, которого нет у первой волны. */
const plain = (id: string, more: Partial<BuildingDef> = {}): BuildingDef => ({ id, era: 1, tradition: null, occupation: 'war', material: 'wood', name: id, power: 1, text: '', best: '', effects: [], ruin: { name: '', text: '', effects: [] }, ...more })
export const INVENTED: readonly BuildingDef[] = [
  plain('testEdge', { effects: [{ do: 'power', n: 10, per: { stat: 'edge' } }] }),
  plain('testWalls', { effects: [{ do: 'power', n: 10, per: { stat: 'walls' } }] }),
  plain('testRaid', { effects: [{ do: 'fortify', n: 1 }, { if: [{ count: { stat: 'raid' }, min: 1 }], do: 'repeat', n: 2 }] }),
  plain('testBare', { effects: [{ to: 'city', only: { bare: true }, do: 'bonus', n: 50 }] }),
  plain('testDigger', { effects: [{ on: 'dig', do: 'grow', n: 4 }] }),
]
for (const [name, value] of Object.entries(sample)) {
  const live = (content as Record<string, unknown>)[name]
  if (Array.isArray(live)) live.splice(0, live.length, ...(value as unknown[]))
  else Object.assign(live as object, value)
}
// Придуманные здания не попадают в мешок: у них эпоха, которой нет в забеге.
;(content.BUILDINGS as BuildingDef[]).push(...INVENTED.map((b) => ({ ...b, era: 9 as unknown as BuildingDef['era'] })))

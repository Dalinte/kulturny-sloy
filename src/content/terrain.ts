import type { TerrainDef } from '../core/types.ts'

export const TERRAIN: readonly TerrainDef[] = [
  { id: 'spring', name: 'Родник', text: 'Соседи здания у родника получают +{0}% славы.', effects: [{ to: 'neighbors', do: 'bonus', n: 20 }] },
  { id: 'vein', name: 'Жила руды', text: 'Здание на жиле [[рост|растёт]] на {0} каждое поколение.', effects: [{ on: 'gen', do: 'grow', n: 1 }] },
  { id: 'cave', name: 'Пещера', text: 'Здание над пещерой всегда [[укрепление|укреплено]].', effects: [{ do: 'fortify', n: 1 }] },
  { id: 'cliff', name: 'Обрыв', text: 'Здание на обрыве живёт без соседей и получает +{0}% славы.', effects: [{ do: 'bonus', n: 30 }], isolated: true },
  { id: 'bog', name: 'Болото', text: 'Сила с таблички здесь не считается, зато руины под зданием действуют ещё раз.', effects: [{ do: 'power', n: -1, per: { stat: 'base' } }, { to: 'ruins', do: 'echo', n: 1 }] },
  { id: 'shore', name: 'Берег', text: 'Здания торговли и пищи на берегу получают +{0}% славы.', effects: [{ only: { occupation: 'trade' }, do: 'bonus', n: 30 }, { only: { occupation: 'food' }, do: 'bonus', n: 30 }] },
  { id: 'crater', name: 'Кратер', text: 'Звёздное железо даёт зданию +{0}% славы.', effects: [{ do: 'bonus', n: 40 }] },
]

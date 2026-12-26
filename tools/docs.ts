// Собирает docs/CONTENT.md из src/content: node tools/docs.ts
import { writeFileSync } from 'node:fs'
import { BUILDINGS, DOOMS, ERAS, EXHIBITS, FINDS, FIND_SETS, HALLS, LEGENDS, MATERIALS, OCCUPATIONS, STEPS, TERRAIN, TRADITIONS, describe } from '../src/content/index.ts'

const table = (title: string, head: string[], rows: (string | number)[][]) =>
  `## ${title}: ${rows.length}\n\n| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n${rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}\n`
const plain = (text: string) => text.replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (_, key: string, form: string) => form || key)
const say = (o: { text: string; effects: Parameters<typeof describe>[1] }) => plain(describe(o.text, o.effects))
const tradition = (id: string | null) => TRADITIONS.find((t) => t.id === id)?.name ?? 'Общее'
const RARITY = { common: 'обычная', rare: 'редкая', legendary: 'легендарная' }

const parts = [
  ...ERAS.map((e) => table(e.name, ['Здание', 'Традиция', 'Занятие', 'Материал', 'Сила', 'Наверху', 'Руина', 'Под землёй', 'Когда строить'],
    BUILDINGS.filter((b) => b.era === e.era).map((b) => [b.name, tradition(b.tradition), OCCUPATIONS[b.occupation].name, MATERIALS[b.material].name, b.power, (b.buries ? 'Погребает. ' : '') + say(b), b.ruin.name, say(b.ruin), b.best]))),
  table('Находки', ['Находка', 'Редкость', 'Набор', 'Что делает'], FINDS.map((f) => [f.name, RARITY[f.rarity], FIND_SETS.find((s) => s.id === f.set)?.name ?? '', say(f)])),
  table('Наборы находок', ['Набор', 'Когда собраны все три'], FIND_SETS.map((s) => [s.name, say(s)])),
  table('Легенды места', ['Легенда', 'Что собрать', 'Что даёт'], LEGENDS.map((l) => [l.name, l.need, say(l)])),
  table('Катастрофы', ['Катастрофа', 'Что случится', 'Чем полезна'], DOOMS.map((d) => [d.name, plain(d.text), plain(d.upside)])),
  table('Рельеф', ['Рельеф', 'Что даёт'], TERRAIN.map((t) => [t.name, say(t)])),
  table('Ступени сложности', ['Ступень', 'Имя', 'Что меняет'], STEPS.map((s) => [s.step, s.name, say(s)])),
  ...HALLS.map((h) => table(h.name, ['Экспонат', 'Билеты', 'После чего', 'Что открывает'], EXHIBITS.filter((x) => x.hall === h.id).map((x) => [x.name, x.price, x.after.map((a) => EXHIBITS.find((y) => y.id === a)!.name).join(', ') || 'сразу', x.text]))),
]
writeFileSync('docs/CONTENT.md', `# Культурный слой: содержимое\n\nФайл собран командой \`node tools/docs.ts\`, руками не правится.\n\n${parts.join('\n')}`)

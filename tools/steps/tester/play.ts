// Играет забег по короткому списку действий из переменной ACT, как живой игрок: мышь и клавиши.
//   ACT='click 800 400; plot 5; text Начать; over 100 200; key Enter; wait 500; shot имя; say; new; probe'
//   text ищет видимый элемент по надписи и щёлкает в его середину, say печатает весь видимый текст,
//   probe печатает короткую сверку состояния, new начинает с чистого профиля.
// После ACT сценарий ещё до полутора-двух минут ждёт следующие списки в .shots/tester/in и отвечает в .shots/tester/out:
// так за один запуск из очереди можно посмотреть на снимок и решить, что нажать. Полминуты тишины закрывают его.
// Сохранение лежит в .shots/tester/save.json (другой файл: SAVE=имя).
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import type { Page } from 'playwright-core'

const file = `.shots/tester/${process.env.SAVE ?? 'save'}.json`

export default async function (page: Page, shot: (name: string) => Promise<void>) {
  // Пока заявка ждёт очередь, список можно переписать в .shots/tester/plan.
  const plan = '.shots/tester/plan', list = (existsSync(plan) ? readFileSync(plan, 'utf8') : process.env.ACT ?? 'shot now').split(/[;\n]/).map((s) => s.trim()).filter(Boolean)
  rmSync(plan, { force: true })
  if (list[0] === 'new') list.shift()
  else if (existsSync(file)) {
    await page.evaluate((s) => { localStorage.clear(); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v as string) }, JSON.parse(readFileSync(file, 'utf8')))
    await page.reload({ waitUntil: 'load' })
    await page.waitForTimeout(2000)
    const on = await page.getByText('Продолжить').boundingBox({ timeout: 1500 }).catch(() => null)
    if (on && !process.env.MENU) { await page.mouse.click(on.x + on.width / 2, on.y + on.height / 2); await page.waitForTimeout(2500) }
  }
  let out: string[] = []
  const say = (...a: unknown[]) => { out.push(a.join(' ')); console.log(...a) }
  const save = async () => writeFileSync(file, JSON.stringify(await page.evaluate(() => ({ ...localStorage }))))
  const answer = () => { writeFileSync('.shots/tester/out.tmp', out.join('\n') + '\n'); renameSync('.shots/tester/out.tmp', '.shots/tester/out'); out = [] }
  page.on('pageerror', (e) => say('ОШИБКА СТРАНИЦЫ', e.message))
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') say('КОНСОЛЬ', m.text()) })
  const spot = (n: number) => page.evaluate((n) => { const p = (window as any).hill.place({ at: 'plot', plot: n }); return [p.x + (p.w ?? p.width) / 2, p.y + (p.h ?? p.height) * 0.76] as [number, number] }, n)
  const run = async (list: string[]) => {
    for (const line of list) {
      await page.evaluate(() => { // журнал показа со временем: по нему считаем темп
        const w = window as any, g = w.game
        if (w.testerLog || !g) return
        w.testerLog = []
        let was = false
        g.on('journal', ({ event }: any) => w.testerLog.push({ at: performance.now(), type: event.type }))
        g.on('change', () => { if (g.playing !== was) { was = g.playing; w.testerLog.push({ at: performance.now(), type: was ? 'ПОКАЗ' : 'КОНЕЦ' }) } })
      })
      const [verb, ...rest] = line.split(' ')
      const arg = rest.join(' ')
      if (verb === 'click' || verb === 'over') {
        await page.mouse.move(+rest[0], +rest[1], { steps: 4 })
        if (verb === 'click') { await page.waitForTimeout(120); await page.mouse.down(); await page.waitForTimeout(40); await page.mouse.up() }
      } else if (verb === 'plot' || verb === 'overplot') {
        const p = await page.evaluate((n) => (window as any).hill.place({ at: 'plot', plot: n }), +rest[0])
        await page.mouse.move(p.x, p.y, { steps: 4 })
        if (verb === 'plot') { await page.waitForTimeout(120); await page.mouse.down(); await page.waitForTimeout(40); await page.mouse.up() }
      } else if (verb === 'exact') { // надпись целиком, без похожих
        const b = await page.getByText(arg, { exact: true }).filter({ visible: true }).last().boundingBox({ timeout: 2500 }).catch(() => null)
        if (b) await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
        else say('НЕТ НАДПИСИ:', arg)
        await page.waitForTimeout(700)
      } else if (verb === 'text' || verb === 'overtext') {
        const box = await page.getByText(arg, { exact: false }).filter({ visible: true }).last().boundingBox({ timeout: 2500 }).catch(() => null)
        if (!box) { say('НЕТ НАДПИСИ:', arg); continue }
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 })
        if (verb === 'text') { await page.waitForTimeout(120); await page.mouse.down(); await page.waitForTimeout(40); await page.mouse.up() }
      } else if (verb === 'key') await page.keyboard.press(arg)
      else if (verb === 'down') await page.keyboard.down(arg)
      else if (verb === 'up') await page.keyboard.up(arg)
      else if (verb === 'wait') await page.waitForTimeout(+arg)
      else if (verb === 'shot') await shot('tester/' + arg)
      else if (verb === 'say') say('--- ТЕКСТ\n' + (await page.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | '))
      else if (verb === 'probe') say('--- СОСТОЯНИЕ ' + await page.evaluate((p) => JSON.stringify(p ? eval(p) : Object.keys((window as any).game.state ?? {})), arg))
      else if (verb === 'plots') say('--- УЧАСТКИ ' + await page.evaluate(() => JSON.stringify(Array.from({ length: 40 }, (_, i) => { try { const p = (window as any).hill.place({ at: 'plot', plot: i }); return p && [i, Math.round(p.x), Math.round(p.y)] } catch { return null } }).filter(Boolean))))
      if (verb === 'do') { // do b 1 14, station 3, end: ходы из sim.ts настоящей мышью
        const idle = async () => { await page.waitForTimeout(150); for (let i = 0; i < 400 && await page.evaluate(() => (window as any).game.playing); i++) await page.waitForTimeout(80) }
        const tap = async (n: number) => { const at = await spot(n); await page.mouse.move(at[0], at[1], { steps: 3 }); await page.waitForTimeout(120); await page.mouse.down(); await page.mouse.up(); await idle() }
        const key: Record<string, string> = { dig: 'q', move: 'w', refresh: 'e', fort: 'r', station: 't', shaft: 't', cap: 'y', hire: 'h' }
        for (const x of arg.split(',').map((t) => t.trim())) {
          const [v, a, b] = x.split(/\s+/), before = await page.evaluate(() => JSON.stringify([(window as any).game.state.nextUid, (window as any).game.state.walls.length, (window as any).game.state.built, (window as any).game.state.labor, (window as any).game.state.generation, (window as any).game.state.coins, (window as any).game.state.finds, (window as any).game.state.phase, !!(window as any).game.state.choice]))
          if (v === 'b') { await page.keyboard.press(a!); await page.waitForTimeout(150); await tap(+b!) }
          else if (v === 'end') { await page.keyboard.press('Space'); await page.waitForTimeout(300); await idle() }
          else if (v === 'wall') {
            await page.keyboard.press('t'); await page.waitForTimeout(150)
            const at = await page.evaluate((side) => { const p = (window as any).hill.place({ at: 'side', side }); return [p.x + (p.w ?? 0) / 2, p.y + (p.h ?? 0) / 2] }, a)
            await page.mouse.move(at[0], at[1], { steps: 3 }); await page.waitForTimeout(150); await page.mouse.down(); await page.mouse.up(); await idle(); if (await page.evaluate(() => !!(window as any).game.hand)) await page.keyboard.press('Escape'); await page.waitForTimeout(120)
          } else if (v === 'take') { // take 0 [2]: взять находку, при полной витрине убрать третью
            if (a === 'no') await page.getByText(/Ничего не брать|Не брать и получить/).filter({ visible: true }).first().click()
            else { const c = page.locator('.find-item'); await c.nth(+a!).click(); await page.waitForTimeout(500); const y = page.getByText('Взять находку', { exact: true }).filter({ visible: true }); if (await y.count()) await y.first().click(); if (b) { await page.waitForTimeout(500); await page.locator('.find-item').nth(+b).click() } }
            await page.waitForTimeout(600); await idle()
          } else if (key[v!]) { await page.keyboard.press(key[v!]!); await page.waitForTimeout(150); if (a) await tap(+a); if (b) await tap(+b); await idle(); if (a) { await page.keyboard.press(key[v!]!); await page.waitForTimeout(120) } }
          else say('НЕ УМЕЮ', x)
          const after = await page.evaluate(() => JSON.stringify([(window as any).game.state.nextUid, (window as any).game.state.walls.length, (window as any).game.state.built, (window as any).game.state.labor, (window as any).game.state.generation, (window as any).game.state.coins, (window as any).game.state.finds, (window as any).game.state.phase, !!(window as any).game.state.choice]))
          if (after === before) { say('НЕ СРАБОТАЛО', x, after); await shot('tester/fail-' + v) }
        }
      } else if (verb === 'reload') { // выйти и открыть игру заново, забег остаётся в браузере
        await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(2500)
      } else if (verb === 'load') { // load имя: сохранение из .shots/tester/saves, дальше настоящая мышь
        await page.evaluate((x) => {
          (window as any).game.load(x)
        }, JSON.parse(readFileSync(`.shots/tester/saves/${arg}.json`, 'utf8')))
        await page.waitForTimeout(1800)
      } else if (verb === 'speed') { // speed 1|2|4: щёлкать клавишей F, пока не станет нужная
        for (let i = 0; i < 4; i++) { if (await page.evaluate((n) => [...document.querySelectorAll('button')].some((b) => b.textContent === '×' + n && b.offsetParent), arg)) break; await page.keyboard.press('f'); await page.waitForTimeout(200) }
      } else if (verb === 'best') { // прогноз над всеми участками для каждого лотка, лучшие шесть
        const n = await page.evaluate(() => { const s = (window as any).game.state; return { t: s.trays.map((t: any) => t.id + (t.gift ? '(' + t.gift.kind + ')' : '')), p: s.width * s.height } })
        for (let t = 0; t < n.t.length; t++) {
          await page.keyboard.press(String(t + 1)); await page.waitForTimeout(150)
          const got: [number, string][] = []
          for (let i = 0; i < n.p; i++) {
            const at = await spot(i)
            await page.mouse.move(at[0], at[1]); await page.waitForTimeout(70)
            const text = await page.evaluate(() => document.body.innerText)
            const m = /принесёт\s+[\d\s]+?\s*([+−])([\d\u00a0\u202f ]+)/.exec(text), f = /Финал добавит\s+[\d\s]+?\s*([+−])([\d\u00a0\u202f ]+)/.exec(text)
            if (m) got.push([(m[1] === '−' ? -1 : 1) * Number(m[2].replace(/\D/g, '')), `${i}: ${m[1]}${m[2].trim()}${f ? ` (финал ${f[1]}${f[2].trim()})` : ''}`])
          }
          await page.keyboard.press(String(t + 1)); await page.waitForTimeout(100)
          say(`${t + 1} ${n.t[t]} → ` + got.sort((a, b) => b[0] - a[0]).slice(0, 6).map((x) => x[1]).join(', '))
        }
        await page.mouse.move(800, 40)
      } else if (verb === 'end') { // end [имя шаг_мс снимков]: завершить поколение, засечь показ, сверить табло
        const read = () => page.evaluate(() => { const s = (window as any).game.state, t = document.body.innerText; return { glory: s.glory, epoch: s.epoch, gen: s.generation, phase: s.phase, plaque: /принесёт\s+([\d\s]+)/i.exec(t)?.[1]?.replace(/\D/g, ''), finale: /Финал добавит\s+([\d\s]+)/.exec(t)?.[1]?.replace(/\D/g, ''), n: (window as any).testerLog?.length ?? 0 } })
        await page.mouse.move(800, 40); await page.waitForTimeout(250)
        const a = await read()
        await page.keyboard.press('Space')
        for (let i = 0; i < +(rest[2] ?? 0); i++) { await page.waitForTimeout(+rest[1]); await shot(`tester/${rest[0]}-${i}`) }
        await page.waitForTimeout(300)
        for (let i = 0; i < 600 && await page.evaluate(() => (window as any).game.playing); i++) await page.waitForTimeout(100)
        const b = await read()
        const log = await page.evaluate((n) => { const l = (window as any).testerLog ?? []; return l.slice(n).map((x: any) => [x.at, x.type]) }, a.n) as [number, string][]
        const t0 = log.find((x) => x[1] === 'ПОКАЗ')?.[0] ?? 0, marks = log.filter((x, i) => i === 0 || log[i - 1]![1] !== x[1]).map((x) => `${x[1]} ${((x[0] - t0) / 1000).toFixed(1)}`)
        say(`эпоха ${a.epoch}, поколение ${a.gen}: было ${a.glory}, табло ${a.plaque}, финал ${a.finale ?? 'нет'}; стало ${b.glory} (${b.phase}, эпоха ${b.epoch}, поколение ${b.gen})\n   ` + marks.join(', '))
        await page.waitForTimeout(600)
      } else if (verb === 'cell' || verb === 'overcell') { // участок по номеру: ряд за рядом слева направо
        const at = await spot(+rest[0])
        await page.mouse.move(at[0], at[1], { steps: 4 })
        if (verb === 'cell') { await page.waitForTimeout(120); await page.mouse.down(); await page.waitForTimeout(40); await page.mouse.up() }
      } else if (verb === 'try') { // try 2 0 1 5: взять здание из лотка 2 и посмотреть прогноз над участками 0, 1 и 5
        await page.keyboard.press(rest[0]); await page.waitForTimeout(250)
        const seen: string[] = []
        for (const n of rest.slice(1).flatMap((x) => x === '*' ? Array.from({ length: 20 }, (_, i) => String(i)) : [x])) {
          const at = await spot(+n)
          await page.mouse.move(at[0], at[1], { steps: 3 }); await page.waitForTimeout(260)
          const text = await page.evaluate(() => document.body.innerText)
          seen.push(n + ': ' + (/Поколение принесёт\s+\d+\s+([+−]\d+)/.exec(text)?.[1] ?? '?'))
        }
        await page.keyboard.press('Escape'); await page.waitForTimeout(150)
        say(`лоток ${rest[0]} →`, seen.join(', '))
      } else if (verb === 'auto') { // auto 3: три поколения подряд брать самый большой прогноз, как игрок, который смотрит только на «+N»
        for (let g = 0; g < +rest[0]; g++) {
          const ok = page.getByText('Понятно', { exact: true }).filter({ visible: true })
          const b = await ok.first().boundingBox({ timeout: 300 }).catch(() => null)
          if (b) { await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(300) }
          const st = await page.evaluate(() => { const s = (window as any).game.state; return { phase: s.phase, trays: s.trays.map((t: any) => t.id), plots: s.width * s.height, epoch: s.epoch, gen: s.generation, glory: s.glory, goal: s.goal, coins: s.coins } })
          let best = { v: -999, tray: 0, plot: 0 }
          const blocked: number[] = []
          for (let t = 0; t < st.trays.length; t++) {
            await page.keyboard.press(String(t + 1)); await page.waitForTimeout(120)
            for (let n = 0; n < st.plots; n++) {
              const at = await spot(n)
              await page.mouse.move(at[0], at[1]); await page.waitForTimeout(110)
              if (t === 0 && await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName !== 'CANVAS', at)) blocked.push(n)
              const m = /Поколение принесёт\s+[\d\s]+?\s*([+−])([\d ]+)/.exec(await page.evaluate(() => document.body.innerText))
              const v = m ? (m[1] === '−' ? -1 : 1) * Number(m[2].replace(/\D/g, '')) : -999
              if (v > best.v) best = { v, tray: t, plot: n }
            }
            await page.keyboard.press(String(t + 1)); await page.waitForTimeout(80)
          }
          await page.keyboard.press(String(best.tray + 1)); await page.waitForTimeout(150)
          const at = await spot(best.plot)
          await page.mouse.move(at[0], at[1]); await page.waitForTimeout(150); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(1800)
          const income = await page.evaluate(() => /Поколение принесёт\s+([\d\s]+)/.exec(document.body.innerText)?.[1]?.trim())
          say(`эпоха ${st.epoch}, поколение ${st.gen}: слава ${st.glory}/${st.goal}, монет ${st.coins}, лотки ${st.trays.join(' ')} → ${st.trays[best.tray]} на ${best.plot}, ${best.v > 0 ? '+' : ''}${best.v}, доход ${income}` + (blocked.length ? `, закрыты интерфейсом: ${blocked.join(' ')}` : ''))
          if (+rest[1] === g + 1 || rest[1] === 'stay') return
          await page.keyboard.press('Space')
          for (let i = 0; i < 40; i++) { await page.waitForTimeout(200); if (await page.evaluate((x) => { const s = (window as any).game.state; return s.generation !== x.gen || s.epoch !== x.epoch || s.phase !== 'build' && false }, st)) break }
          await page.waitForTimeout(1300)
          const after = await page.evaluate(() => { const s = (window as any).game.state; return { glory: s.glory, epoch: s.epoch, phase: s.phase } })
          if (after.epoch === st.epoch && income && after.glory - st.glory !== Number(income.replace(/\D/g, ''))) say(`  ПРОГНОЗ ${income} НЕ СОШЁЛСЯ: пришло ${after.glory - st.glory}`)
          if (after.epoch !== st.epoch || after.phase !== 'build') { say('  дальше фаза', after.phase, 'эпоха', after.epoch); break }
        }
      } else if (verb === 'trays') { // навести мышь на каждый лоток и прочитать карточку
        const n = await page.evaluate(() => (window as any).game.state.trays.length)
        for (let i = 0; i < n; i++) {
          await page.mouse.move((n === 4 ? 440 : n === 3 ? 555 : 800 - (n - 1) * 114) + i * 228, 740, { steps: 3 }); await page.waitForTimeout(350)
          const all = (await page.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ')
          const cards = all.split(/(?=[^|]+\| (?:вера|пища|ремесло|война|знание) \|)/)
          say(`лоток ${i + 1}: ` + (cards.at(-1) ?? '').slice(0, 210))
        }
        await page.mouse.move(800, 60)
      }
      if (['cell', 'click', 'plot', 'text', 'key'].includes(verb)) await page.waitForTimeout(700)
    }
  }
  const start = Date.now(), quick = !!process.env.QUICK // на быстрой дорожке команду снимают через 45 секунд
  let quiet = start
  rmSync('.shots/tester/in', { force: true })
  writeFileSync('.shots/tester/alive', String(process.pid))
  try {
    try { await run(list) } catch (e) { say('СБОЙ', String(e).slice(0, 300)) }
    await save(); answer()
    while ((quick ? process.uptime() < 35 : Date.now() - start < 165_000) && Date.now() - quiet < (quick ? 12_000 : 40_000)) {
      if (!existsSync('.shots/tester/in')) { await page.waitForTimeout(100); continue }
      const next = readFileSync('.shots/tester/in', 'utf8')
      rmSync('.shots/tester/in')
      try { await run(next.split(';').map((x) => x.trim()).filter(Boolean)) } catch (e) { say('СБОЙ', String(e)) }
      await save(); answer(); quiet = Date.now()
    }
  } finally {
    rmSync('.shots/tester/alive', { force: true })
  }
}

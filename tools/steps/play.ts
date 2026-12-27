import type { Page } from 'playwright-core'
import { openProfile } from './seen.ts'

// Проверка интерфейса настоящими нажатиями: мышь, клавиши, перетаскивание, лавка, витрина, музей, перезагрузка.
export default async (page: Page, shot: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(4000)
  let bad = 0
  const wait = (ms: number) => page.waitForTimeout(ms), get = <T>(code: string) => page.evaluate(code) as Promise<T>
  const idle = async () => { await wait(60); await page.evaluate('window.game.skip()'); await page.waitForFunction('!window.game.playing'); await wait(330) }
  const ok = async (name: string, code: string) => { const yes = !!(await get(code)); if (!yes) bad++; console.log(`${yes ? 'да ' : 'НЕТ'} ${name}`) }
  const step = async (name: string, act: () => Promise<void>) => { try { await act() } catch (e) { bad++; console.log(`НЕТ ${name}: ${String(e).split('\n')[0]}`); await shot(`play-${bad}`) } }
  const at = async (plot: number) => (await get<{ x: number; y: number }>(`(() => { const p = window.hill.place({ at: 'plot', plot: ${plot} }); return { x: p.x + (p.w ?? 0) / 2, y: p.y + (p.h ?? 0) * 0.62 } })()`))
  const click = async (plot: number) => { const p = await at(plot); await page.mouse.move(p.x - 3, p.y); await page.mouse.move(p.x, p.y); await wait(60); await page.mouse.click(p.x, p.y) }
  // Экран начала эпохи от прошлого шага остаётся сверху и съел бы первое нажатие.
  const open = async (name: string) => { await get(`window.openState('${name}')`); await wait(500); if (await page.locator('.epoch-screen').count()) { await page.mouse.click(960, 540); await wait(400) } }
  await page.waitForFunction('window.ready === true')
  await get(`localStorage.setItem('sloy.settings', JSON.stringify({ music: 0, sfx: 0, speed: 4, calm: false, hints: false }))`)
  await page.reload(); await page.waitForFunction('window.ready === true')

  await step('первый забег', async () => {
    await page.getByRole('button', { name: 'Новый забег' }).click(); await idle()
    await page.mouse.click(960, 540); await wait(400)
    await ok('забег начался без сборов', `window.game.state?.config.hill === 'knoll' && !document.querySelector('.stage')`)
    const t = await page.locator('[data-tray="0"]').boundingBox(), p = await at(5)
    await page.mouse.move(t!.x + 90, t!.y + 60); await page.mouse.down(); await page.mouse.move(p.x - 60, p.y - 20, { steps: 4 }); await page.mouse.move(p.x, p.y, { steps: 3 }); await wait(80); await page.mouse.up(); await idle()
    await ok('лоток перетащили на холм', 'window.game.state.stats.built === 1')
    await page.keyboard.press('KeyZ'); await wait(200); await ok('отмена вернула лоток', 'window.game.state.stats.built === 0 && document.querySelectorAll("[data-tray]").length === 3')
    await page.keyboard.press('Digit2'); await ok('клавиша 2 берёт лоток', 'window.game.hand?.tray === 1')
    await page.mouse.click(900, 300, { button: 'right' }); await ok('правая кнопка кладёт обратно', 'window.game.hand === null')
    await page.keyboard.press('Space'); await wait(120); await ok('конец без постройки переспрашивает', '!!document.querySelector(".ask") && window.game.state.generation === 1')
    await page.keyboard.press('Escape'); await wait(100); await ok('Esc закрывает вопрос', '!document.querySelector(".ask")')
    await page.keyboard.press('Digit1'); await page.keyboard.press('Escape'); await wait(80); await ok('Esc кладёт лоток, паузы нет', 'window.game.hand === null && !document.querySelector(".pause")')
    await page.keyboard.press('Escape'); await wait(350); await ok('второй Esc открывает паузу', '!!document.querySelector(".pause.on")')
    await page.keyboard.press('Escape'); await wait(350); await ok('Esc закрывает паузу', '!document.querySelector(".pause.on")')
    await page.keyboard.press('Digit1'); await click(6); await idle(); await page.keyboard.press('Space'); await idle()
    await ok('Пробел завершает поколение', 'window.game.state.generation === 2 && window.game.state.glory > 0')
  })
  await step('перезагрузка', async () => {
    await page.reload(); await page.waitForFunction('window.ready === true'); await page.getByRole('button', { name: 'Продолжить' }).click(); await wait(400)
    await ok('перезагрузка вернула в тот же ход', 'window.game.state?.generation === 2')
    await page.keyboard.press('Escape'); await wait(300); await page.getByRole('button', { name: 'Выйти в музей' }).click(); await wait(400)
    await ok('пауза выводит на фасад', '!window.game.state && !!document.querySelector(".stage.title")'); await shot('play-title')
  })
  await step('развилка', async () => { await open('omen'); await page.locator('.peek-go').click(); await wait(250); await ok('с развилки видно холм', `getComputedStyle(document.querySelector('.stage.omens')).opacity < 0.2`); await shot('play-peek'); await page.locator('.peek-back').click(); await wait(350); await page.locator('button.omen').nth(1).click(); await idle(); await wait(300); await ok('выбор предзнаменования открывает лавку или находку', `!!document.querySelector('.shelf, .find-screen')`) })
  await step('лавка', async () => {
    await open('shop'); const coins = await get<number>('window.game.state.coins')
    await page.locator('.niche.find').first().click(); await idle(); await ok('находка куплена', `window.game.state.coins < ${coins} && window.game.state.finds.length > 0`)
    await page.locator('.niche.restore').click(); await wait(400); await ok('реставрация открывает холм', '!document.querySelector(".shelf") && window.game.hand?.tool === "restore"'); await shot('play-restore')
    const plot = await get<number>('window.game.state.plots.findIndex((p) => p.ruins.length && !p.ruins.at(-1).star)')
    if (plot >= 0) { await click(plot); await idle(); await wait(400); await ok('звезда поставлена, лавка вернулась', `window.game.state.plots[${plot}].ruins.at(-1).star && !!document.querySelector('.shelf')`) } else { await page.keyboard.press('Escape'); await wait(400); await ok('Esc возвращает в лавку', `!!document.querySelector('.shelf')`) }
    await page.locator('.own .case-cell.full').first().click(); await wait(80); await page.locator('.ask .enamel').click(); await idle(); await ok('своя находка продана', `!document.querySelector('.ask')`)
    await page.getByRole('button', { name: 'Начать новую эпоху' }).click(); await idle(); await ok('началась эпоха', `!!document.querySelector('.epoch-screen')`); await page.mouse.click(960, 540); await wait(400); await ok('экран эпохи закрылся', `!document.querySelector('.epoch-screen.on')`)
  })
  await step('находка', async () => { await open('find'); const before = await get<string>('window.game.state.finds.join()'); await page.locator('.find-item').first().click(); await wait(250); if (await page.locator('.swap').count()) await page.locator('.swap .find-item').first().click(); await idle(); await ok('находка заняла место в полной витрине', `window.game.state.finds.join() !== '${before}' && !window.game.state.choice`) })
  await step('музей', async () => {
    await get('window.game.leave()'); await openProfile(page, 14, 9); await page.getByRole('button', { name: /^Музей/ }).click(); await wait(500)
    await page.locator('[data-exhibit="restorer"]').click(); await wait(80); await page.locator('.ask .enamel').click(); await wait(1000); await shot('play-buy'); await wait(1300); await shot('play-bought')
    await ok('экспонат куплен', `window.game.profile.exhibits.includes('restorer') && window.game.profile.tickets === 9`)
    await page.keyboard.press('Escape'); await wait(350); await page.getByRole('button', { name: 'Новый забег' }).click(); await wait(200); if (await page.locator('.ask').count()) await page.locator('.ask .enamel').click(); await wait(400); await page.getByRole('button', { name: 'Начать раскопки' }).click(); await idle(); await ok('забег со сборов начался', `window.game.state?.config.hill === 'ore'`)
  })
  await step('дела пояса', async () => {
    // Предпоследнее поколение и полный труд: доступны все дела эпохи сразу.
    const ready = async (name: string) => { await open(name); await get(`(() => { const s = structuredClone(window.game.state); s.labor = 6; s.generation = window.game.core.rule(s, 'generations') - 1; s.capsuled = false; for (const p of s.plots) if (p.building) p.building.station = false; window.game.load(s) })()`); await wait(250) }
    const use = async (key: string, type: string, done: string) => {
      const n = await get<number>(`window.game.state.plots.findIndex((_, i) => !window.game.core.check(window.game.state, { type: '${type}', plot: i }))`)
      if (n < 0) return ok(`${type}: нашёлся подходящий участок`, 'false')
      await page.keyboard.press(key); await click(n); await idle(); await ok(`${type}: дело сделано клавишей и щелчком`, done.replaceAll('#', String(n)))
    }
    await ready('medieval-5')
    await use('KeyR', 'fortify', 'window.game.state.plots[#].building.fortified'); await get('window.game.take(null)')
    await use('KeyY', 'capsule', 'window.game.state.plots[#].building.capsule'); await ok('после капсулы рука пуста', 'window.game.hand === null')
    await page.keyboard.press('KeyT'); const side = await get<{ x: number; y: number }>(`(() => { const p = window.hill.place({ at: 'side', side: 'right' }); return { x: p.x + (p.w ?? 0) / 2, y: p.y + (p.h ?? 0) / 2 } })()`)
    await page.mouse.move(side.x - 3, side.y); await page.mouse.move(side.x, side.y); await wait(60); await page.mouse.click(side.x, side.y); await idle(); await ok('стена встала со стороны щелчка', `window.game.state.walls.includes('right')`); await get('window.game.take(null)')
    const [from, to] = await get<[number, number]>('[window.game.state.plots.findIndex((p) => p.building), window.game.state.plots.findIndex((p) => !p.building)]')
    await page.keyboard.press('KeyW'); await click(from); await wait(80); await click(to); await idle(); await ok('здание перенесли двумя щелчками', `window.game.state.plots[${to}].building && !window.game.state.plots[${from}].building`); await get('window.game.take(null)')
    const [coins, labor] = await get<[number, number]>('[window.game.state.coins, window.game.state.labor]')
    await page.locator('.hire').click(); await idle(); await ok('наём меняет монеты на труд', `window.game.state.coins < ${coins} && window.game.state.labor === ${labor + 1}`)
    await ready('steam-6'); await use('KeyT', 'station', 'window.game.state.plots[#].building.station'); await get('window.game.take(null)')
    await ready('atom-7'); await use('KeyT', 'shaft', 'window.game.state.plots[#].shaft'); await get('window.game.take(null)')
  })
  await step('призыв катастрофы', async () => {
    await open('steam-6'); await get('window.game.load({ ...window.game.state, glory: window.game.state.goal })'); await wait(200); const epochs = await get<number>('window.game.state.history.length')
    await page.locator('.summon').click(); await wait(80); await ok('призыв переспрашивает и называет монеты', `/получит \\d+ монет/.test(document.querySelector('.ask')?.textContent ?? '')`)
    await page.locator('.ask .enamel').click(); await idle(); await wait(500); await ok('катастрофа пришла, открылся итог эпохи', `window.game.state.history.length === ${epochs + 1} && !!document.querySelector('.stage.omens.on')`)
  })
  // Перезагрузка посреди выбора: экран должен открыться снова.
  const again = async () => { await page.reload(); await page.waitForFunction('window.ready === true'); await page.getByRole('button', { name: 'Продолжить' }).click(); await wait(600) }
  await step('перезагрузка в лавке', async () => { await open('shop'); await page.locator('.again').click(); await idle(); await again(); await ok('лавка открылась после перезагрузки', `window.game.state?.phase === 'shop' && !!document.querySelector('.shelf')`) })
  await step('перезагрузка перед находкой', async () => {
    await open('antiquity-3'); const plot = await get<number>('window.game.state.plots.findIndex((p) => !p.building && p.ruins.length)')
    await page.keyboard.press('KeyQ'); await click(plot); await idle(); await ok('раскоп предложил находку', `!!window.game.state.choice && !!document.querySelector('.find-screen')`)
    await again(); await ok('выбор находки открылся после перезагрузки', `!!document.querySelector('.find-screen')`); await page.keyboard.press('Digit1'); await idle(); if (await page.locator('.swap').count()) { await page.keyboard.press('Digit1'); await idle() }
    await ok('клавиша 1 берёт находку', '!window.game.state.choice')
  })
  await step('конец забега', async () => {
    await open('medieval-5'); await page.keyboard.press('Escape'); await wait(300); await page.getByRole('button', { name: 'Закончить забег' }).click(); await wait(80); await page.locator('.ask .enamel').click(); await wait(900)
    await ok('забег закончился итогом', `!!document.querySelector('.result.lost') && !document.querySelector('.pause.on')`); await shot('play-end')
    await page.getByRole('button', { name: 'В музей' }).click(); await wait(700); await ok('из итога попали в музей', `!window.game.state && !!document.querySelector('.stage.museum.on') && !document.querySelector('.result.on')`)
    await page.keyboard.press('Escape'); await wait(350); await ok('из музея вышли на фасад, продолжать нечего', `!!document.querySelector('.stage.title') && !document.querySelector('.stage.museum.on') && !window.game.hasSave`)
    await open('lost'); await get('window.game.abandon()'); await wait(900); await page.getByRole('button', { name: 'Новый забег' }).click(); await wait(700); await ok('из итога попали на сборы', `!window.game.state && !!document.querySelector('.stage.camp.on')`)
  })
  await step('меньше движения', async () => {
    await get(`localStorage.setItem('sloy.settings', JSON.stringify({ music: 0, sfx: 0, speed: 1, calm: true, hints: false }))`); await page.reload(); await page.waitForFunction('window.ready === true')
    await open('omen'); await shot('play-calm-omen'); await open('medieval-5'); await get('window.game.abandon()'); await wait(700)
    await ok('без движения всё видно', `[...document.querySelectorAll('.result h1, .result .city-tag, .result-tickets li, .opened, .result-go button')].every((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))`); await shot('play-calm-end')
  })
  console.log(bad ? `Ошибок: ${bad}` : 'Всё работает')
}

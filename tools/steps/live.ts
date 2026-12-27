// Проверка 3: учебный забег на готовой ссылке, только мышь, клавиши и то, что видно на экране. Служебных окон в выпуске нет.
// Игрок просто ставит дома и никогда не тратит труд: остальные уроки обязаны прийти и к нему.
// npm run shot -- --url https://dalinte.github.io/kulturny-sloy/ --steps tools/steps/live.ts
import type { Page } from 'playwright-core'

// Участки Пригорка на экране 1920×1080 в трёх эпохах: камера стоит всегда одинаково.
const SPOTS: Record<string, [number, number][]> = {
  1: [[627, 317], [839, 317], [1059, 317], [1271, 317], [598, 412], [828, 412], [1068, 412], [1298, 412], [563, 525], [815, 525], [1079, 525], [1331, 525]],
  2: [[638, 254], [843, 254], [1055, 254], [1260, 254], [611, 341], [832, 341], [1063, 341], [1285, 341], [579, 443], [821, 443], [1073, 443], [1314, 443]],
  3: [[685, 228], [859, 228], [1038, 228], [1212, 228], [666, 299], [851, 299], [1044, 299], [1229, 299], [644, 380], [843, 380], [1050, 380], [1249, 380]],
}

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(6000)
  const wait = (ms: number) => page.waitForTimeout(ms), text = (s: string) => page.evaluate((s) => document.querySelector(s)?.textContent?.trim() ?? '', s), has = (s: string) => page.evaluate((s) => !!document.querySelector(s)?.checkVisibility({ opacityProperty: true, visibilityProperty: true }), s)
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.getByRole('button', { name: 'Новый забег' }).first().click({ timeout: 40000 })
  // Заставка первой эпохи открывается через четверть секунды: пока её нет, нажимать рано.
  await page.waitForSelector('.epoch-screen.on')
  const start = Date.now(), told: string[] = [], lessons = new Set<string>()
  let epoch = 1, moves = 0, still = 0
  const upTo = Number(process.env.MOVES ?? 99)
  for (let i = 0; i < 260 && moves < upTo; i++) {
    await wait(260)
    if (await has('.result.on')) break
    const lesson = await text('.hint.on p')
    if (lesson) lessons.add(lesson)
    if (await has('.epoch-screen.on')) { const name = await text('.epoch-card h1'); epoch = ['Каменный век', 'Древность', 'Средневековье'].indexOf(name) + 1; await page.mouse.click(960, 960); await page.keyboard.press('KeyF'); continue }
    if (await has('.omen-go')) { told.push(`${await text('.ending h1')}: ${(await text('.ending-row')).replace(/\s+/g, ' ')}`); await page.locator('.omen-go').click(); continue }
    if (await has('.find-screen.on')) { await page.keyboard.press('Digit1'); continue }
    if (await has('.hint.on .hint-ok')) { await page.locator('.hint-ok').click(); continue }
    if (await has('.ask')) { await page.locator('.ask .enamel').click(); continue }
    const word = await text('.wheel-word')
    if (/Пропустить/.test(word)) { if (++still > 2) { await page.keyboard.press('Space'); still = 0 } continue }
    still = 0
    const trays = await page.locator('.tray[data-tray]').count()
    if (!trays) { await page.mouse.move(960, 1000); await page.keyboard.press('Space'); moves++; continue }
    // Каждое здание примеряем на каждый участок и читаем прогноз с табло, как внимательный игрок.
    let best = { tray: 0, spot: SPOTS[epoch]![5]!, gain: -1 }
    for (let tray = 0; tray < Math.min(trays, 3); tray++) {
      await page.mouse.move(960, 1000); await page.keyboard.press(`Digit${tray + 1}`)
      for (const spot of SPOTS[epoch]!) {
        // Мышь доходит до игры вместе с кадром: ждём два, иначе прочтём прогноз прошлого участка. Красный отказ на бирке значит, что сюда нельзя.
        await page.mouse.move(spot[0], spot[1])
        const [delta, no] = await page.evaluate(() => new Promise<[string, boolean]>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok([document.querySelector('.plaque-delta.on')?.textContent ?? '', !!document.querySelector('.aim.on .aim-no')])))))
        const gain = no ? -1 : Number(delta.replace('−', '-').replace(/[^\d-]/g, '')) || 0
        if (gain > best.gain) best = { tray, spot, gain }
      }
      await page.keyboard.press(`Digit${tray + 1}`)
    }
    await page.keyboard.press(`Digit${best.tray + 1}`); await page.mouse.move(...best.spot); await wait(60); await page.mouse.click(...best.spot); await wait(300)
    if (await page.locator('.tray[data-tray]').count()) {
      const under = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x!, y!); return `${e?.tagName}.${e?.className || e?.id}` }, best.spot)
      await shot('live-miss'); await wait(900)
      const late = !(await page.locator('.tray[data-tray]').count())
      told.push(`${late ? 'да  здание встало, лотки уехали позже' : 'НЕТ щелчок не поставил здание'}: эпоха ${epoch}, поколение ${moves + 1}, место ${best.spot}, лоток ${best.tray + 1}, прогноз ${best.gain}, под мышью ${under}, урок «${await text('.hint.on p')}»`)
      if (!late) await page.mouse.click(best.spot[0], best.spot[1] + 14)
    }
  }
  if (moves >= upTo) { console.log(told.join('\n') || 'все щелчки сработали'); return }
  await wait(1600)
  await shot('live-result')
  console.log(`${told.join('\n')}\nИтог: ${await text('.result-head h1')}, ${(await text('.result-sum')).replace(/\s+/g, ' ')}\nпоколений ${moves}, ${Math.round((Date.now() - start) / 1000)} с\nуроков ${lessons.size}: ${[...lessons].map((x) => x.split(' ').slice(0, 4).join(' ')).join('; ')}`)
  await page.getByRole('button', { name: 'В музей' }).click(); await wait(1200)
  const buy = page.locator('.exhibit.yes').first()
  if (await buy.count()) { const name = await buy.getAttribute('data-exhibit'); await buy.click(); await wait(250); await page.locator('.ask .enamel').click(); await wait(2600); console.log(`куплен экспонат ${name}: ${(await page.locator(`[data-exhibit="${name}"]`).getAttribute('class'))?.includes('owned') ? 'да' : 'НЕТ'}`) }
  await shot('live-museum')
  await page.reload(); await page.getByRole('button', { name: 'Новый забег' }).first().waitFor({ timeout: 40000 })
  await page.getByRole('button', { name: 'Музей' }).first().click(); await wait(1200)
  console.log(`после перезагрузки: ${(await text('.stage.museum')).match(/Экспонатов в музее: \d+ из \d+/)?.[0] ?? 'музей пуст'}`)
}

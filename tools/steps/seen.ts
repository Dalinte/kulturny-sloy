import type { Page } from 'playwright-core'

/** Профиль опытного игрока: половина справочника открыта. Для снимков справочника и сборов. */
export const openProfile = async (page: Page, tickets = 14, exhibits = 9) => {
  await page.evaluate(([n, count]) => {
    const own = ['hillRiver', 'hillOre', 'hallMerchants', 'hallUndertakers', 'doomFlood', 'doomQuake', 'doomInvasion', 'doomPlague', 'doomMeteor', 'fundRelics', 'fundTools', 'restorer', 'projects'].slice(0, count)
    const seen = {
      buildings: ['campfire', 'huntersCamp', 'paintedCave', 'totem', 'stoneCircle', 'flintWorkshop', 'potteryPit', 'temple', 'arena', 'mine', 'aqueduct', 'cathedral', 'castle', 'windmill', 'factory', 'brewery'],
      ruins: ['campfire', 'totem', 'stoneCircle', 'temple', 'mine', 'cathedral'], finds: ['stoneVenus', 'bellows', 'trowel', 'mosaic', 'chalice', 'compass', 'amber'], legends: ['holyPlace', 'oldMine', 'familyNest'], dooms: ['fire', 'eruption', 'flood'],
    }
    localStorage.setItem('sloy.profile', JSON.stringify({ v: 1, data: { version: 1, tickets: n, exhibits: own, runs: 6, hills: { knoll: { won: true, step: 1, best: 1240 }, river: { won: false, step: 0, best: 3120 } }, guide: [], seen } }))
  }, [tickets, exhibits] as const)
  await page.reload({ waitUntil: 'load' })
  await page.waitForTimeout(500)
}

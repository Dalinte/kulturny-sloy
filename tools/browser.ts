// Собирает игру, раздаёт её из памяти процесса и открывает в Chromium без окна, на видеокарте.
// Сервер живёт только пока идёт проверка: после finish() не остаётся ни порта, ни процесса.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync, readdirSync, rmSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { homedir } from 'node:os'
import { build } from 'vite'
import { chromium, type Page } from 'playwright-core'
import { pack } from './pack.ts'

const TYPES: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wasm': 'application/wasm',
}

function chrome(): string {
  const root = join(homedir(), '.cache/ms-playwright')
  const dir = readdirSync(root).filter((d) => /^chromium-\d+$/.test(d)).sort().at(-1)
  const path = dir && join(root, dir, 'chrome-linux64/chrome')
  if (!path || !existsSync(path)) throw new Error('Не нашёл Chromium в ~/.cache/ms-playwright')
  return path
}

// Несколько исполнителей снимают игру из одной папки, поэтому у каждого своя сборка.
// SHOT_BUILD=имя оставляет её для --skip-build, без имени сборка удаляется после снимка.
const OUT = join('.shots', 'build-' + (process.env.SHOT_BUILD ?? process.pid))

export interface Session { page: Page; url: string; errors: string[]; finish(): Promise<void> }

export async function open(o: { page?: string; size?: [number, number]; skipBuild?: boolean; url?: string; mode?: string; keepProfile?: string } = {}): Promise<Session> {
  let base = o.url, close = async () => {}
  if (!base) {
    if (!o.skipBuild || !existsSync(OUT)) {
      await build({ logLevel: 'warn', mode: o.mode ?? process.env.MODE ?? 'work', build: { outDir: OUT, emptyOutDir: true } })
      // PACK=1 проверяет игру со сжатыми моделями, как в выпуске.
      if (process.env.PACK) pack(OUT)
    }
    const server = createServer(async (req, res) => {
      const path = normalize(decodeURIComponent(new URL(req.url!, 'http://x').pathname)).replace(/^\/+/, '') || 'index.html'
      try {
        const body = await readFile(join(OUT, path))
        res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(body)
      } catch { res.writeHead(404).end() }
    })
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
    const address = server.address()
    base = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}/`
    close = async () => {
      server.closeAllConnections()
      await new Promise<void>((ok) => server.close(() => ok()))
      if (!process.env.SHOT_BUILD) rmSync(OUT, { recursive: true, force: true })
    }
  }
  const browser = await chromium.launch({
    executablePath: chrome(),
    args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl-egl', '--autoplay-policy=no-user-gesture-required', '--mute-audio',
      // FREE=1 снимает ограничение частоты: в экономном режиме браузер показывает 30 кадров, и настоящая цена кадра не видна.
      ...(process.env.FREE ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])],
  })
  const [width, height] = o.size ?? [1920, 1080]
  const page = await browser.newPage({ viewport: { width, height } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push('Ошибка: ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()) })
  // Запрос, который отменила сама страница, например при перезагрузке, это не ошибка.
  page.on('requestfailed', (r) => { const why = r.failure()?.errorText ?? 'причина неизвестна'; if (why !== 'net::ERR_ABORTED') errors.push(`Не загрузилось: ${r.url()} (${why})`) })
  page.on('response', (r) => { if (r.status() >= 400) errors.push(r.status() + ': ' + r.url()) })
  await page.goto(base + (o.page ?? ''), { waitUntil: 'load' })
  return { page, url: base, errors, async finish() { await browser.close(); await close() } }
}

/**
 * Tanıtım sayfasındaki ürün ekran görüntülerini ve paylaşım görselini üretir (R23).
 *
 * Kullanım (proje kökünde):
 *   npm run dev                          # ayrı bir terminalde; http://localhost:5173
 *   npm i --no-save puppeteer-core       # bir kez; package.json'a eklenmez
 *   node scripts/screenshots.mjs [http://localhost:5173]
 *
 * Makinedeki Google Chrome kullanılır (yolu CHROME_PATH ile değiştirilebilir). Her çalıştırmada
 * boş bir tarayıcı profili açılır; görüntüler Model v1.0 ve başlangıç demo verisiyle alınır.
 *
 * Çıktı:
 *   src/assets/screens/{tahsis,portfoy,model}-{1440,2880}.webp   1440×900 görünüm, 1x ve 2x
 *   public/og-image.png                                          1200×630 paylaşım görseli (slogan +
 *                                                                tanıtım sayfasındaki canlı örnek kart)
 */

import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const BASE = (process.argv[2] ?? 'http://localhost:5173').replace(/\/$/, '')
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const SCREENS_DIR = join(ROOT, 'src/assets/screens')
const VIEWPORT = { width: 1440, height: 900 }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Rolü seçip sayfayı açar. Sorgu dizesi tam yükleme sağlar; rol uygulama açılırken localStorage'dan okunur. */
async function openAs(browser, role, hash, scale) {
  const page = await browser.newPage()
  await page.setViewport({ ...VIEWPORT, deviceScaleFactor: scale })
  await page.goto(`${BASE}/?yukle=0#/`, { waitUntil: 'networkidle0' })
  await page.evaluate((r) => localStorage.setItem('alphaanalytica:ui', JSON.stringify({ role: r, presentation: false })), role)
  await page.goto(`${BASE}/?yukle=1${hash}`, { waitUntil: 'networkidle0' })
  await page.evaluate(() => document.fonts.ready)
  await page.mouse.move(0, VIEWPORT.height - 1)
  return page
}

const SCREENS = [
  // Firma değerlendirmesi: analiz animasyonu bitene kadar beklenir
  { name: 'tahsis', role: 'tahsis', hash: '#/tahsis/firma/defne-kirtasiye', wait: 2500 },
  { name: 'portfoy', role: 'portfoy', hash: '#/portfoy/firma/mavi-sepet', wait: 800 },
  {
    name: 'model',
    role: 'model',
    hash: '#/model/denge',
    wait: 800,
    // Alternatif ağırlığı %30'a çekilir (kaydedilmez), etki simülasyonu açılır
    async prepare(page) {
      await page.locator('::-p-text(%70 / %30)').click()
      await page.evaluate(() => {
        window.location.hash = '#/model/etki'
      })
    },
  },
]

/** Fontsource CSS'ini dosyaları gömülü hâle getirir (paylaşım görseli sunucusuz çizilir). */
function inlineFontCss(weight) {
  const dir = join(ROOT, 'node_modules/@fontsource/ibm-plex-sans')
  return readFileSync(join(dir, `${weight}.css`), 'utf8').replace(/url\(\.\/files\/([^)]+)\)/g, (_, file) => {
    const data = readFileSync(join(dir, 'files', file)).toString('base64')
    return `url(data:font/woff2;base64,${data})`
  })
}

function ogHtml(cardPng) {
  const logo = readFileSync(join(ROOT, 'src/assets/brand/alpha-loop-primary-navy.svg')).toString('base64')
  const card = cardPng.toString('base64')
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>
${inlineFontCss(300)}
${inlineFontCss(400)}
${inlineFontCss(600)}
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; overflow: hidden; background: #f5f6f2; font-family: 'IBM Plex Sans', sans-serif; color: #18202c; position: relative; }
.text { position: absolute; left: 72px; top: 64px; width: 520px; }
.logo { width: 280px; display: block; }
h1 { margin-top: 92px; font-size: 64px; line-height: 1.06; font-weight: 300; letter-spacing: -0.01em; color: #12233d; }
h1 b { font-weight: 600; }
p { margin-top: 28px; font-size: 22px; line-height: 1.45; color: #56606e; }
.foot { position: absolute; left: 72px; bottom: 56px; width: 488px; padding-top: 16px; border-top: 1px solid #12233d; font-size: 17px; color: #12233d; }
.card { position: absolute; right: 72px; top: 50%; transform: translateY(-50%); width: 456px; }
</style></head><body>
<div class="text">
  <img class="logo" src="data:image/svg+xml;base64,${logo}" alt="">
  <h1>Her sektör <b>kendi ölçüsüyle</b>.</h1>
  <p>Mizan, beyanname ve sektöre özgü alternatif veriyi tek bir açıklanabilir risk skorunda birleştiren platform.</p>
</div>
<div class="foot">Dinamik Bilançolar ile Risk Analizi</div>
<img class="card" src="data:image/png;base64,${card}" alt="">
</body></html>`
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true })
try {
  mkdirSync(SCREENS_DIR, { recursive: true })
  for (const s of SCREENS) {
    for (const scale of [1, 2]) {
      const page = await openAs(browser, s.role, s.hash, scale)
      if (s.prepare) await s.prepare(page)
      await sleep(s.wait)
      const file = join(SCREENS_DIR, `${s.name}-${VIEWPORT.width * scale}.webp`)
      await page.screenshot({ path: file, type: 'webp', quality: scale === 1 ? 86 : 80 })
      await page.close()
      console.log(`yazıldı: ${file}`)
    }
  }

  // Tanıtım sayfası girişindeki canlı örnek kart (Defne Kırtasiye), 2x
  const landing = await browser.newPage()
  await landing.setViewport({ ...VIEWPORT, deviceScaleFactor: 2 })
  await landing.goto(`${BASE}/?yukle=2#/`, { waitUntil: 'networkidle0' })
  await landing.evaluate(() => document.fonts.ready)
  const card = await (await landing.$('main section figure > div')).screenshot({ type: 'png' })
  await landing.close()

  const og = await browser.newPage()
  await og.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 })
  await og.setContent(ogHtml(card), { waitUntil: 'load' })
  await og.evaluate(() => document.fonts.ready)
  const ogFile = join(ROOT, 'public/og-image.png')
  await og.screenshot({ path: ogFile, type: 'png' })
  console.log(`yazıldı: ${ogFile}`)
} finally {
  await browser.close()
}

/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Paylaşım etiketleri (R23): og:image ve og:url mutlak adres ister. Vercel derlemesinde sitenin ana
 * adresi (VERCEL_PROJECT_PRODUCTION_URL) yazılır; adres yoksa görsel kök yoldan verilir, og:url çıkarılır.
 */
function siteUrlPlugin(): Plugin {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
  const siteUrl = host ? `https://${host}` : ''
  return {
    name: 'alphaanalytica-site-url',
    transformIndexHtml(html) {
      const out = siteUrl ? html : html.replace(/\n\s*<meta property="og:url"[^>]*>/, '')
      return out.replaceAll('__SITE_URL__', siteUrl)
    },
  }
}

/** Tembel yüklenen dosya okuma kütüphaneleri ve bağımlılıkları. */
const LAZY_LIBRARIES = /node_modules\/(pdfjs-dist|read-excel-file|fflate|saxen|unzipper-esm|worker-f)\//

// https://vite.dev/config/
export default defineConfig({
  // Göreli yollar: dist/ herhangi bir alt klasörden sunulabilir
  base: './',
  plugins: [react(), tailwindcss(), siteUrlPlugin()],
  // Ziyaretçi istatistikleri yalnızca Vercel derlemesinde (VERCEL=1); yerel ve çevrimdışı kullanımda kapalı
  define: { __VERCEL_ANALYTICS__: JSON.stringify(process.env.VERCEL === '1') },
  // Çevrimdışı demo: uygulama kodu ve kütüphaneler iki ayrı pakette (tarayıcı önbelleği için)
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        // PDF ve Excel okuyucuları (R28) yalnızca "Yeni başvuru" ekranında yüklenir; ortak pakete girmez
        manualChunks: (id: string) =>
          id.includes('node_modules') && !id.includes('@vercel/analytics') && !LAZY_LIBRARIES.test(id) ? 'vendor' : undefined,
      },
    },
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})

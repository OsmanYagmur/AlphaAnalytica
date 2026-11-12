/**
 * Erişilebilirlik yardımcıları (R27): ana içeriğe odak ve "hareketi azalt" tercihi.
 */

import { useEffect } from 'react'

/** Ana içerik bölgesinin kimliği (`<main id="icerik" tabIndex={-1}>`). */
export const MAIN_ID = 'icerik'

export function focusMain(): void {
  document.getElementById(MAIN_ID)?.focus({ preventScroll: true })
}

let initialLoad = true

/**
 * Sayfa değişince odağı ana içeriğe taşır (ekran okuyucu ve klavye kullanıcıları yeni sayfanın
 * başından devam eder). İlk yüklemede odak taşınmaz. Sayfa kabuklarında (AppShell, tanıtım, rol seçimi) çağrılır.
 */
export function useFocusMainOnMount(): void {
  useEffect(() => {
    if (initialLoad) {
      initialLoad = false
      return
    }
    focusMain()
  }, [])
}

/** Kullanıcı sistemde "hareketi azalt" tercihini açmış mı. */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

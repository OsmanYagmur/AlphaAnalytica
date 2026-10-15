/**
 * Demo saati (R22): tarih sabit demo günüdür (DEMO_DATE), saat gerçek yerel saattir.
 * Uygulamada "şimdi" gereken her yer (bekleme süresi; karar, model sürümü, denetim izi
 * ve piyasa istihbaratı kayıtları) bunu kullanır.
 */

import { DEMO_DATE } from '../data'

export function demoNow(real: Date = new Date()): Date {
  const [y, m, d] = DEMO_DATE.split('-').map(Number)
  return new Date(y, m - 1, d, real.getHours(), real.getMinutes(), real.getSeconds(), real.getMilliseconds())
}

/** Demo saatine göre ISO zaman damgası. */
export function demoNowIso(): string {
  return demoNow().toISOString()
}

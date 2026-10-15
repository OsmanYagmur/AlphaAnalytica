/**
 * Kredi teklif özetinden değerlendirmeye dönüşte analiz animasyonu yeniden oynatılmaz:
 * dönüş bir kez işaretlenir, değerlendirme açılırken işaret tüketilir.
 */

let returningTo: string | null = null

export function skipNextAnalysis(firmId: string): void {
  returningTo = firmId
}

/** İşaret bu firma içinse true döner ve işareti temizler. */
export function consumeAnalysisSkip(firmId: string): boolean {
  if (returningTo !== firmId) return false
  returningTo = null
  return true
}

/**
 * Portföy özeti: tek firma yoğunlaşması (R22).
 */

import { beforeEach, describe, expect, it } from 'vitest'
import { CREDIT_GRADES } from '../engine/modelConfig'
import { actions, getState } from './appStore'
import { buildFirmViews } from './evaluations'
import { approvedLimit, matchesSegment, summarizePortfolio } from './portfolio'

beforeEach(() => actions.resetDemo())

describe('tek firma yoğunlaşması', () => {
  it('onaylı limiti en büyük firmayı ve toplamdaki payını verir', () => {
    const views = buildFirmViews(getState())
    const summary = summarizePortfolio(views, CREDIT_GRADES)
    const largest = summary.largest!
    expect(largest.view.firm.id).toBe('kuzeyhan-holding')
    expect(largest.share).toBeCloseTo(approvedLimit(largest.view) / summary.totalLimit, 12)
    expect(largest.share).toBeGreaterThan(0.9)
  })

  it('KOBİ görünümünde holding hesaba katılmaz', () => {
    const views = buildFirmViews(getState()).filter((v) => matchesSegment(v, 'sme'))
    const summary = summarizePortfolio(views, CREDIT_GRADES)
    expect(summary.largest!.view.firm.segment).not.toBe('holding')
    expect(summary.largest!.share).toBeLessThan(0.5)
  })

  it('portföy boşsa yoğunlaşma yoktur', () => {
    expect(summarizePortfolio([], CREDIT_GRADES).largest).toBeNull()
  })
})

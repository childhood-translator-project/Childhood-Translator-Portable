import assert from 'node:assert/strict'
import test from 'node:test'
import {buildSemanticUrgentResponse, parseSemanticRiskAssessment} from './semanticRisk.js'

test('accepts a complete semantic risk assessment', () => {
  const result = parseSemanticRiskAssessment({
    level: 'elevated',
    categories: ['functional_decline'],
    evidence: ['孩子已经连续两周拒绝上学。'],
    confidence: 'high',
    requiresFixedSafetyResponse: false
  })

  assert.equal(result.level, 'elevated')
})

test('requires fixed safety response for urgent semantic risk', () => {
  assert.throws(
    () =>
      parseSemanticRiskAssessment({
        level: 'urgent',
        categories: ['self_harm'],
        evidence: ['孩子把物品送人并询问从高处跳下。'],
        confidence: 'high',
        requiresFixedSafetyResponse: false
      }),
    /must require a fixed safety response/
  )
})

test('rejects fixed safety response for non-urgent risk', () => {
  assert.throws(
    () =>
      parseSemanticRiskAssessment({
        level: 'elevated',
        categories: ['severe_distress'],
        evidence: ['孩子最近持续哭泣。'],
        confidence: 'medium',
        requiresFixedSafetyResponse: true
      }),
    /Only urgent semantic risk/
  )
})

test('uses deterministic guidance for semantic urgent risk', () => {
  const result = buildSemanticUrgentResponse(
    {
      level: 'urgent',
      categories: ['self_harm'],
      evidence: ['孩子询问从高处跳下去会不会很快。'],
      confidence: 'high',
      requiresFixedSafetyResponse: true
    },
    'zh-CN'
  )

  assert.equal(
    result.safety.guidance,
    '请优先确保孩子和周围人员的现实安全，并立即联系当地紧急服务、医疗机构或可以到场的可信成年人。不要仅依赖本工具处理即时危险。'
  )
})

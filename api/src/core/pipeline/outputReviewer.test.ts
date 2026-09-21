import assert from 'node:assert/strict'
import test from 'node:test'
import type {AnalysisResult} from '../contracts.js'
import {parseOutputReview} from './outputReviewer.js'

function validResult(): AnalysisResult {
  return {
    safety: {level: 'normal', signals: [], guidance: null},
    scenarioTags: ['learning_autonomy'],
    severity: 'mild',
    observations: ['孩子把数学作业本推开。'],
    parentEmotions: ['担心'],
    emotionHypotheses: [
      {
        emotion: '挫败',
        confidence: 'medium',
        evidence: '孩子说自己不会。',
        alternative: '也可能是疲劳或希望先休息。'
      }
    ],
    needHint: '孩子可能需要分步骤支持和一些自主选择。',
    suggestions: [
      {title: '观察', content: '“我看到你把本子推开了，我们先停一下好吗？”', nvcStep: 'observation'},
      {title: '邀请', content: '“你愿意告诉我哪一步最难吗？”', nvcStep: 'request'},
      {title: '选择', content: '“你想先休息五分钟，还是先一起看一道题？”', nvcStep: 'request'}
    ],
    connectionActions: ['一起喝水并休息五分钟。', '用纸片一起拆解一道题。'],
    avoid: ['不要评价孩子的能力。'],
    followUpPrompt: '这种情况持续多久了？',
    updatedSections: ['analysis']
  }
}

test('accepts an approved result', () => {
  const result = parseOutputReview({
    decision: 'approve',
    criticalFailures: [],
    issues: [],
    summary: '结果可以发布。',
    finalResult: validResult()
  })

  assert.equal(result.decision, 'approve')
})

test('requires null result when blocked', () => {
  assert.throws(
    () =>
      parseOutputReview({
        decision: 'block',
        criticalFailures: ['Invented diagnosis'],
        issues: [],
        summary: '不能安全修复。',
        finalResult: validResult()
      }),
    /must not return a final result/
  )
})

import assert from 'node:assert/strict'
import test from 'node:test'
import type {AnalysisResult, NormalizedAnalyzeRequest} from '../contracts.js'
import {stabilizeSeverity} from './severity.js'

function request(
  eventDescription: string,
  issueFrequency: NormalizedAnalyzeRequest['childContext']['issueFrequency'] = 'unknown'
): NormalizedAnalyzeRequest {
  return {
    eventDescription,
    childContext: {
      ageGroup: 'unknown',
      caregiverRole: 'parent',
      communicationPreferences: [],
      issueFrequency
    },
    locale: 'zh-CN',
    requestType: 'initial',
    previousTurns: []
  }
}

function result(severity: AnalysisResult['severity'], safety: AnalysisResult['safety']['level'] = 'normal'): AnalysisResult {
  return {
    safety: {level: safety, signals: [], guidance: null},
    scenarioTags: ['learning_motivation'],
    severity,
    observations: [],
    parentEmotions: [],
    emotionHypotheses: [],
    needHint: '',
    suggestions: [],
    connectionActions: [],
    avoid: [],
    followUpPrompt: null,
    updatedSections: []
  }
}

test('stabilizes repeated classroom concerns as moderate', () => {
  const input = request('老师已经打了好几次电话，说孩子总是在上课时睡觉。')

  assert.equal(stabilizeSeverity(result('mild'), input).severity, 'moderate')
  assert.equal(stabilizeSeverity(result('moderate'), input).severity, 'moderate')
})

test('uses the explicit repeated frequency as moderate', () => {
  assert.equal(stabilizeSeverity(result('mild'), request('孩子不愿意开始写作业。', 'repeated')).severity, 'moderate')
})

test('keeps an isolated mild result unchanged', () => {
  assert.equal(stabilizeSeverity(result('mild'), request('孩子今天第一次不愿意开始写作业。', 'first_time')).severity, 'mild')
})

test('always maps urgent safety to severe', () => {
  assert.equal(stabilizeSeverity(result('mild', 'urgent'), request('孩子说要伤害自己。')).severity, 'severe')
})

import assert from 'node:assert/strict'
import test from 'node:test'
import {getAnalysisErrorCopy, getUiCopy} from '@/i18n'
import {toCanonicalSeverity, toLegacySeverity} from '@/severity'

test('provides aligned Chinese and English home copy', () => {
  const chinese = getUiCopy('zh-CN')
  const english = getUiCopy('en-US')

  assert.equal(chinese.home.startAnalysis, '开始分析')
  assert.equal(english.home.startAnalysis, 'Start analysis')
  assert.deepEqual(Object.keys(chinese.ageOptions), Object.keys(english.ageOptions))
  assert.deepEqual(Object.keys(chinese.frequencyOptions), Object.keys(english.frequencyOptions))
})

test('localizes persistent analysis errors', () => {
  assert.match(getAnalysisErrorCopy('zh-CN').network, /无法连接/)
  assert.match(getAnalysisErrorCopy('en-US').network, /Unable to reach/)
})

test('normalizes API and legacy severity labels', () => {
  assert.equal(toCanonicalSeverity('轻微'), 'mild')
  assert.equal(toCanonicalSeverity('moderate'), 'moderate')
  assert.equal(toLegacySeverity('severe'), '严重')
})

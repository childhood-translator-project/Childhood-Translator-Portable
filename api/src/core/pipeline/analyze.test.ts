import assert from 'node:assert/strict'
import test from 'node:test'
import type {NormalizedAnalyzeRequest} from '../contracts.js'
import type {StructuredModelClient} from '../modelClient.js'
import {runAnalysisPipeline} from './analyze.js'

function request(): NormalizedAnalyzeRequest {
  return {
    eventDescription: '孩子写数学作业时把本子推开，说自己不会做。',
    childContext: {
      ageGroup: '10-12',
      caregiverRole: 'parent',
      communicationPreferences: [],
      issueFrequency: 'occasional'
    },
    locale: 'zh-CN',
    requestType: 'initial',
    previousTurns: []
  }
}

test('runs the Core with an injected model client', async () => {
  let calls = 0
  const modelClient: StructuredModelClient = {
    async generate() {
      calls += 1
      return {
        safety: {level: 'normal', signals: [], guidance: null},
        scenarioTags: ['learning_autonomy'],
        severity: 'mild',
        observations: ['孩子把数学作业本推开，并说自己不会做。'],
        parentEmotions: ['担心'],
        emotionHypotheses: [
          {
            emotion: '挫败',
            confidence: 'medium',
            evidence: '孩子说自己不会做。',
            alternative: '也可能是疲劳，或暂时不知道如何开始。'
          }
        ],
        needHint: '孩子可能需要把任务分小，并保留一些自主选择。',
        suggestions: [
          {
            title: '先停一下',
            content: '“我看到你把本子推开了，我们先停一下好吗？”',
            nvcStep: 'observation'
          },
          {
            title: '了解困难',
            content: '“你愿意告诉我，是哪一步让你最难开始吗？”',
            nvcStep: 'request'
          },
          {
            title: '提供选择',
            content: '“你想先休息五分钟，还是我们一起看第一道题？”',
            nvcStep: 'request'
          }
        ],
        connectionActions: ['一起喝水并安静休息五分钟。', '让孩子选择先看哪一道题。'],
        avoid: ['不要评价孩子的能力或贴上懒惰标签。'],
        followUpPrompt: '这种情况最近出现了几次？',
        updatedSections: ['analysis']
      }
    }
  }

  const result = await runAnalysisPipeline(request(), modelClient)

  assert.equal(calls, 1)
  assert.equal(result.severityLevel, '轻微')
  assert.equal(result.pipelineVersion.length > 0, true)
})

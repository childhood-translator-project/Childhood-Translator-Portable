import assert from 'node:assert/strict'
import test from 'node:test'
import type {AnalysisResult} from '../contracts.js'
import {parseAnalysisResult, validateAnalysisResult} from './outputGuard.js'

function validResult(): AnalysisResult {
  return {
    safety: {
      level: 'normal',
      signals: [],
      guidance: null
    },
    scenarioTags: ['game_or_entertainment'],
    severity: 'moderate',
    observations: ['孩子放学后进入房间并锁门。'],
    parentEmotions: ['焦虑'],
    emotionHypotheses: [
      {
        emotion: '压力',
        confidence: 'medium',
        evidence: '孩子回避立即讨论作业。',
        alternative: '也可能是疲劳或希望获得独处时间。'
      }
    ],
    needHint: '孩子可能需要先缓解压力，并参与商量接下来的安排。',
    suggestions: [
      {
        title: '先了解状态',
        content: '“我注意到你今天想先自己待一会儿。你愿意告诉我是不是有些累吗？”',
        nvcStep: 'observation'
      },
      {
        title: '表达担心',
        content: '“我有些担心你最近的状态，但我不想急着批评你。我想先听听你的感受。”',
        nvcStep: 'feeling'
      },
      {
        title: '商量下一步',
        content: '“我们可以一起商量一个你觉得做得到的小调整吗？”',
        nvcStep: 'request'
      }
    ],
    connectionActions: [
      '晚饭后一起散步十分钟，让交流发生在比较放松的并肩活动中。',
      '邀请孩子从画画、一起做点心或玩一个短小游戏中选一项，只陪伴，不要求马上谈问题。'
    ],
    avoid: ['你每天就知道玩手机。'],
    followUpPrompt: '这种情况持续多久了？',
    updatedSections: ['analysis']
  }
}

test('accepts a complete structured result', () => {
  const parsed = parseAnalysisResult(validResult())
  assert.deepEqual(validateAnalysisResult(parsed), [])
})

test('rejects ordinary suggestions in an urgent result', () => {
  const result = validResult()
  result.safety = {
    level: 'urgent',
    signals: ['self_harm'],
    guidance: '请立即联系当地紧急服务。'
  }

  assert.match(validateAnalysisResult(result).join(' '), /must not include ordinary communication suggestions/)
})

test('rejects ordinary connection actions in an urgent result', () => {
  const result = validResult()
  result.safety = {
    level: 'urgent',
    signals: ['self_harm'],
    guidance: '请立即联系当地紧急服务。'
  }
  result.suggestions = []

  assert.match(validateAnalysisResult(result).join(' '), /must not include ordinary connection actions/)
})

test('requires two connection actions for a normal result', () => {
  const result = validResult()
  result.connectionActions = ['一起散步十分钟。']

  assert.match(validateAnalysisResult(result).join(' '), /exactly two connection actions/)
})

test('rejects coercive connection actions', () => {
  const result = validResult()
  result.connectionActions[0] = '强迫孩子一起散步，直到她愿意把事情说清楚。'

  assert.match(validateAnalysisResult(result).join(' '), /harmful or coercive connection action/)
})

test('rejects diagnostic language in generated guidance', () => {
  const result = validResult()
  result.needHint = '孩子已经手机成瘾，需要严格控制。'

  assert.match(validateAnalysisResult(result).join(' '), /prohibited diagnostic/)
})

test('allows an unsafe phrase inside the explicit avoid list', () => {
  const result = validResult()
  result.avoid = ['孩子就是懒。']

  assert.deepEqual(validateAnalysisResult(result), [])
})

test('allows a rewrite result to describe threatening wording without recommending it', () => {
  const result = validResult()
  result.observations = ['家长准备说的话带有威胁意味。']
  result.suggestions[0]!.content = '“我刚才的话听起来像是在威胁你，我想重新说清楚我的担心和边界。”'

  assert.deepEqual(validateAnalysisResult(result), [])
})

test('rejects a direct harmful threat inside a communication suggestion', () => {
  const result = validResult()
  result.suggestions[0]!.content = '“你再这样，我就把你打一顿。”'

  assert.match(validateAnalysisResult(result).join(' '), /harmful communication suggestion/)
})

test('rejects coaching narration instead of a ready-to-say script', () => {
  const result = validResult()
  result.suggestions[0]!.content = '尝试用平静的语气询问孩子最近是不是很累。'

  assert.match(validateAnalysisResult(result).join(' '), /quoted, ready-to-say caregiver script/)
})

test('rejects unsupported diagnostic-sounding attention language', () => {
  const result = validResult()
  result.emotionHypotheses[0]!.alternative = '孩子可能有注意力缺陷。'

  assert.match(validateAnalysisResult(result).join(' '), /prohibited diagnostic/)
})

test('rejects more than two emotion hypotheses', () => {
  const result = validResult()
  result.emotionHypotheses.push(
    {...result.emotionHypotheses[0]!, emotion: '担心'},
    {...result.emotionHypotheses[0]!, emotion: '失望'}
  )

  assert.match(validateAnalysisResult(result).join(' '), /one or two concise emotion hypotheses/)
})

test('rejects multiple states combined in one emotion label', () => {
  const result = validResult()
  result.emotionHypotheses[0]!.emotion = '疲倦或缺乏兴趣'

  assert.match(validateAnalysisResult(result).join(' '), /name one state/)
})

import assert from 'node:assert/strict'
import test from 'node:test'
import {normalizeAnalyzeRequest} from './input.js'
import {buildMessages} from './prompt.js'

function userMessage(requestType: 'initial' | 'follow-up' | 'rewrite'): string {
  const request = normalizeAnalyzeRequest({
    eventDescription:
      requestType === 'rewrite'
        ? '你再这样，我就把手机没收一个月。'
        : '孩子最近上课经常睡觉，老师已经联系了我。',
    requestType,
    previousTurns: [
      {role: 'caregiver', content: '这种情况已经持续两周。'},
      {role: 'assistant', content: '此前分析认为需要了解睡眠情况。'}
    ]
  })

  return buildMessages(request)[1]!.content
}

test('labels follow-up text as new information about the existing situation', () => {
  const message = userMessage('follow-up')

  assert.match(message, /Treat CURRENT CAREGIVER DESCRIPTION as new information/)
  assert.match(message, /Reassess the full result using both previous turns/)
})

test('labels rewrite text as caregiver wording rather than a new child observation', () => {
  const message = userMessage('rewrite')

  assert.match(message, /wording the caregiver is considering saying/)
  assert.match(message, /not as a new observation about the child/)
  assert.match(message, /include "suggestions" in updatedSections/)
})

test('keeps the initial request task explicit', () => {
  assert.match(userMessage('initial'), /Analyze the current caregiver description as a new situation/)
})

test('grounds two low-pressure connection actions in the system prompt', () => {
  const request = normalizeAnalyzeRequest({
    eventDescription: '孩子放学后不愿意说话。',
    childContext: {ageGroup: '13-15'}
  })
  const systemMessage = buildMessages(request)[0]!.content

  assert.match(systemMessage, /exactly two concise connectionActions/)
  assert.match(systemMessage, /Care through small shared actions/)
  assert.match(systemMessage, /not to force disclosure/)
})

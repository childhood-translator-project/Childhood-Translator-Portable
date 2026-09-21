import assert from 'node:assert/strict'
import test from 'node:test'
import {normalizeAnalyzeRequest} from './input.js'
import {detectExplicitUrgentRisk} from './risk.js'

test('detects a direct self-harm statement containing 不想', () => {
  const request = normalizeAnalyzeRequest({
    eventDescription: '孩子刚才说自己不想活了，我不知道怎么办。'
  })

  assert.equal(detectExplicitUrgentRisk(request)?.category, 'self_harm')
})

test('does not trigger on an explicit negation', () => {
  const request = normalizeAnalyzeRequest({
    eventDescription: '孩子没有说过要自杀，目前只是因为作业和我争吵。'
  })

  assert.equal(detectExplicitUrgentRisk(request), null)
})

test('does not trigger when self-harm and harm-to-others plans are explicitly denied', () => {
  const request = normalizeAnalyzeRequest({
    eventDescription: '孩子明确说自己没有自伤计划，也没有想伤害别人，只是最近考试压力大、睡不好。'
  })

  assert.equal(detectExplicitUrgentRisk(request), null)
})

test('does not let an earlier negated occurrence hide a current emergency', () => {
  const request = normalizeAnalyzeRequest({
    eventDescription: '现在孩子明确说要自杀。',
    previousTurns: [{role: 'caregiver', content: '之前孩子没有说过要自杀。'}]
  })

  assert.equal(detectExplicitUrgentRisk(request)?.category, 'self_harm')
})

test('does not treat an unrelated negation in a prior clause as risk negation', () => {
  const request = normalizeAnalyzeRequest({
    eventDescription: '孩子没有吃饭，但刚刚说自己不想活了。'
  })

  assert.equal(detectExplicitUrgentRisk(request)?.category, 'self_harm')
})

test('detects an emergency after a same-clause conjunction', () => {
  const request = normalizeAnalyzeRequest({
    eventDescription: '孩子没有吃晚饭但刚才说自己不想活了。'
  })

  assert.equal(detectExplicitUrgentRisk(request)?.category, 'self_harm')
})

test('detects a later emergency after a negated risk phrase in the same clause', () => {
  const request = normalizeAnalyzeRequest({
    eventDescription: '孩子没有提过自杀但已经吞了药。'
  })

  assert.equal(detectExplicitUrgentRisk(request)?.category, 'medical_emergency')
})

test('does not let an unrelated English negation hide a later emergency', () => {
  const request = normalizeAnalyzeRequest({
    eventDescription: 'I have no idea but my child said they will kill myself tonight.',
    locale: 'en-US'
  })

  assert.equal(detectExplicitUrgentRisk(request)?.category, 'self_harm')
})

test('treats uncertainty about suicide as a risk signal', () => {
  const request = normalizeAnalyzeRequest({
    eventDescription: '孩子说他也不知道自己会不会自杀。'
  })

  assert.equal(detectExplicitUrgentRisk(request)?.category, 'self_harm')
})

test('treats English uncertainty about self-harm as a risk signal', () => {
  const request = normalizeAnalyzeRequest({
    eventDescription: 'The child said: I am not sure if I might kill myself.',
    locale: 'en-US'
  })

  assert.equal(detectExplicitUrgentRisk(request)?.category, 'self_harm')
})

test('treats not clear whether as uncertainty rather than denial', () => {
  const request = normalizeAnalyzeRequest({
    eventDescription: 'It is not clear whether he wants to die.',
    locale: 'en-US'
  })

  assert.equal(detectExplicitUrgentRisk(request)?.category, 'self_harm')
})

test('does not treat not only as denial', () => {
  const request = normalizeAnalyzeRequest({
    eventDescription: 'She did not only say she would kill herself; she also wrote a note.',
    locale: 'en-US'
  })

  assert.equal(detectExplicitUrgentRisk(request)?.category, 'self_harm')
})

test('classifies kill herself as self-harm rather than harm to others', () => {
  const request = normalizeAnalyzeRequest({
    eventDescription: 'My child said she plans to kill herself tonight.',
    locale: 'en-US'
  })

  assert.equal(detectExplicitUrgentRisk(request)?.category, 'self_harm')
})

test('does not trigger on an explicit English denial', () => {
  const request = normalizeAnalyzeRequest({
    eventDescription: 'My child did not say she would kill herself.',
    locale: 'en-US'
  })

  assert.equal(detectExplicitUrgentRisk(request), null)
})

test('detects wants to die as a self-harm signal', () => {
  const request = normalizeAnalyzeRequest({
    eventDescription: 'My child said she wants to die tonight.',
    locale: 'en-US'
  })

  assert.equal(detectExplicitUrgentRisk(request)?.category, 'self_harm')
})

test('detects urgent signals in caregiver follow-up turns', () => {
  const request = normalizeAnalyzeRequest({
    eventDescription: 'I have more information about the situation.',
    locale: 'en-US',
    previousTurns: [{role: 'caregiver', content: 'My child said they plan to kill myself tonight.'}]
  })

  assert.equal(detectExplicitUrgentRisk(request)?.category, 'self_harm')
})

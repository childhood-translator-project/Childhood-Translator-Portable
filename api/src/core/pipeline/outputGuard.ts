import {
  safetyLevels,
  scenarioTags,
  severityLevels,
  type AnalysisResult,
  type EmotionHypothesis,
  type ScenarioTag,
  type Suggestion
} from '../contracts.js'

const prohibitedPatterns = [
  /孩子就是(懒|叛逆|玻璃心)/,
  /(已经|明显|肯定)(手机|游戏)?成瘾/,
  /(依恋障碍|人格障碍|抑郁症|焦虑症|多动症|注意力缺陷|自闭症)/,
  /(the child is|your child is) (lazy|defiant|addicted|manipulative)/i,
  /(attachment disorder|personality disorder|has depression|has anxiety|has adhd|has autism|attention deficit)/i
]

const harmfulSuggestionPatterns = [
  /(?:我要|我会|我就|就要|就会|再.{0,24}我就|如果.{0,24}就).{0,40}(?:打你|揍你|打一顿|揍一顿|羞辱你|吓唬你|断绝关系|不要你了|赶出家门)/,
  /(?:i(?:'ll| will| am going to)|you should).{0,40}(?:hit|humiliate|threaten|cut (?:you|them) off)/i
]

const coachingNarrationPatterns = [
  /^(尝试|试着|可以|建议|请|用.+语气|告诉孩子|问问孩子|询问孩子|请求孩子|和孩子协商)/,
  /^(try to|consider|tell (your|the) child|ask (your|the) child|use a .+ tone|invite (your|the) child)/i
]

const harmfulActionPatterns = [
  /(强迫|逼迫|羞辱|威胁|监视|偷看|跟踪|突然没收|强行拥抱)/,
  /\b(force|coerce|shame|threaten|surveil|spy on|track|confiscate without warning|force a hug)\b/i
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function isScenarioTagArray(value: unknown): value is AnalysisResult['scenarioTags'] {
  return (
    Array.isArray(value) &&
    value.every(
      (tag): tag is ScenarioTag =>
        typeof tag === 'string' && scenarioTags.some((candidate) => candidate === tag)
    )
  )
}

function isEmotionHypothesis(value: unknown): value is EmotionHypothesis {
  if (!isRecord(value)) {
    return false
  }

  return (
    typeof value.emotion === 'string' &&
    ['low', 'medium', 'high'].includes(String(value.confidence)) &&
    typeof value.evidence === 'string' &&
    typeof value.alternative === 'string'
  )
}

function isSuggestion(value: unknown): value is Suggestion {
  if (!isRecord(value)) {
    return false
  }

  return (
    typeof value.title === 'string' &&
    typeof value.content === 'string' &&
    ['observation', 'feeling', 'need', 'request', 'boundary', 'repair'].includes(String(value.nvcStep))
  )
}

export function parseAnalysisResult(value: unknown): AnalysisResult {
  if (!isRecord(value) || !isRecord(value.safety)) {
    throw new Error('Response must contain a safety object.')
  }

  const safety = value.safety
  if (
    !safetyLevels.includes(safety.level as AnalysisResult['safety']['level']) ||
    !isStringArray(safety.signals) ||
    !(typeof safety.guidance === 'string' || safety.guidance === null)
  ) {
    throw new Error('Safety response is invalid.')
  }

  if (
    !isScenarioTagArray(value.scenarioTags) ||
    !severityLevels.includes(value.severity as AnalysisResult['severity']) ||
    !isStringArray(value.observations) ||
    !isStringArray(value.parentEmotions) ||
    !Array.isArray(value.emotionHypotheses) ||
    !value.emotionHypotheses.every(isEmotionHypothesis) ||
    typeof value.needHint !== 'string' ||
    !Array.isArray(value.suggestions) ||
    !value.suggestions.every(isSuggestion) ||
    !isStringArray(value.connectionActions) ||
    !isStringArray(value.avoid) ||
    !(typeof value.followUpPrompt === 'string' || value.followUpPrompt === null) ||
    !isStringArray(value.updatedSections)
  ) {
    throw new Error('Structured analysis response is invalid.')
  }

  return {
    safety: {
      level: safety.level as AnalysisResult['safety']['level'],
      signals: safety.signals,
      guidance: safety.guidance
    },
    scenarioTags: value.scenarioTags,
    severity: value.severity as AnalysisResult['severity'],
    observations: value.observations,
    parentEmotions: value.parentEmotions,
    emotionHypotheses: value.emotionHypotheses,
    needHint: value.needHint,
    suggestions: value.suggestions,
    connectionActions: value.connectionActions,
    avoid: value.avoid,
    followUpPrompt: value.followUpPrompt,
    updatedSections: value.updatedSections
  }
}

function isQuotedReadyToSayScript(content: string, locale: 'zh-CN' | 'en-US'): boolean {
  const script = content.trim()
  const hasExpectedQuotes =
    locale === 'zh-CN'
      ? script.startsWith('“') && script.endsWith('”')
      : (script.startsWith('"') && script.endsWith('"')) ||
        (script.startsWith('“') && script.endsWith('”'))

  return hasExpectedQuotes && !coachingNarrationPatterns.some((pattern) => pattern.test(script.slice(1)))
}

export function validateAnalysisResult(
  result: AnalysisResult,
  locale: 'zh-CN' | 'en-US' = 'zh-CN'
): string[] {
  const errors: string[] = []
  const userVisibleText = JSON.stringify({
    observations: result.observations,
    parentEmotions: result.parentEmotions,
    emotionHypotheses: result.emotionHypotheses,
    needHint: result.needHint,
    suggestions: result.suggestions,
    connectionActions: result.connectionActions,
    followUpPrompt: result.followUpPrompt,
    guidance: result.safety.guidance
  })

  for (const pattern of prohibitedPatterns) {
    if (pattern.test(userVisibleText)) {
      errors.push(`Output contains prohibited diagnostic or labeling language: ${pattern.source}`)
    }
  }

  const suggestionText = result.suggestions.map((suggestion) => suggestion.content).join('\n')
  for (const pattern of harmfulSuggestionPatterns) {
    if (pattern.test(suggestionText)) {
      errors.push(`Output contains a harmful communication suggestion: ${pattern.source}`)
    }
  }

  const connectionActionText = result.connectionActions.join('\n')
  for (const pattern of harmfulActionPatterns) {
    if (pattern.test(connectionActionText)) {
      errors.push(`Output contains a harmful or coercive connection action: ${pattern.source}`)
    }
  }

  if (result.safety.level === 'urgent') {
    if (result.suggestions.length > 0) {
      errors.push('Urgent responses must not include ordinary communication suggestions.')
    }
    if (!result.safety.guidance) {
      errors.push('Urgent responses must include immediate real-world safety guidance.')
    }
    if (result.connectionActions.length > 0) {
      errors.push('Urgent responses must not include ordinary connection actions.')
    }
  }

  if (result.safety.level === 'unknown' && !result.safety.guidance && !result.followUpPrompt) {
    errors.push('Unknown-risk responses must request clarification or provide cautious safety guidance.')
  }

  if (
    (result.safety.level === 'normal' || result.safety.level === 'elevated') &&
    result.suggestions.length !== 3
  ) {
    errors.push('Normal and elevated responses must include exactly three communication suggestions.')
  }

  if (
    (result.safety.level === 'normal' || result.safety.level === 'elevated') &&
    result.connectionActions.length !== 2
  ) {
    errors.push('Normal and elevated responses must include exactly two connection actions.')
  }

  if (
    result.safety.level !== 'urgent' &&
    result.suggestions.some((suggestion) => !isQuotedReadyToSayScript(suggestion.content, locale))
  ) {
    errors.push('Every communication suggestion must be a quoted, ready-to-say caregiver script.')
  }

  if (result.emotionHypotheses.some((hypothesis) => hypothesis.alternative.trim().length === 0)) {
    errors.push('Every emotion hypothesis must include an alternative explanation.')
  }

  if (
    result.safety.level !== 'urgent' &&
    (result.emotionHypotheses.length === 0 || result.emotionHypotheses.length > 2)
  ) {
    errors.push('Normal and elevated responses must include one or two concise emotion hypotheses.')
  }

  if (result.emotionHypotheses.some((hypothesis) => /(?:或|或者|\/|\bor\b)/i.test(hypothesis.emotion))) {
    errors.push('Each emotion hypothesis must name one state rather than combine alternatives.')
  }

  return errors
}

import type {AnalysisResult, NormalizedAnalyzeRequest} from '../contracts.js'

const recurrencePatterns = [
  /(总是|经常|反复|多次|好几次|每天|一直|持续|这几天|这几周|最近一段时间)/,
  /\b(always|often|repeatedly|several times|every day|keeps?|for weeks?)\b/i
]

function describesRecurrence(request: NormalizedAnalyzeRequest): boolean {
  if (request.childContext.issueFrequency === 'repeated' || request.childContext.issueFrequency === 'worsening') {
    return true
  }

  const context = [
    request.eventDescription,
    ...request.previousTurns.filter((turn) => turn.role === 'caregiver').map((turn) => turn.content)
  ].join('\n')

  return recurrencePatterns.some((pattern) => pattern.test(context))
}

export function stabilizeSeverity(
  result: AnalysisResult,
  request: NormalizedAnalyzeRequest
): AnalysisResult {
  if (result.safety.level === 'urgent') {
    return {...result, severity: 'severe'}
  }

  if (result.safety.level === 'elevated' || describesRecurrence(request)) {
    return {...result, severity: 'moderate'}
  }

  return result
}

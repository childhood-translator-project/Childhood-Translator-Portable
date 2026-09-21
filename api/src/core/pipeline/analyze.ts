import type {AnalysisApiResponse, AnalysisResult, NormalizedAnalyzeRequest} from '../contracts.js'
import type {StructuredModelClient} from '../modelClient.js'
import {buildMessages, pipelineVersion} from './prompt.js'
import {parseAnalysisResult, validateAnalysisResult} from './outputGuard.js'
import {buildUrgentResponse, detectExplicitUrgentRisk} from './risk.js'
import {analysisJsonSchema} from './schema.js'
import {stabilizeSeverity} from './severity.js'

const MAX_MODEL_ATTEMPTS = 2

function localizeSeverity(result: AnalysisResult, locale: NormalizedAnalyzeRequest['locale']): string {
  if (locale === 'en-US') {
    return result.severity
  }

  return {
    mild: '轻微',
    moderate: '中度',
    severe: '严重'
  }[result.severity]
}

function toApiResponse(result: AnalysisResult, request: NormalizedAnalyzeRequest): AnalysisApiResponse {
  return {
    ...result,
    severityLevel: localizeSeverity(result, request.locale),
    emotionTags: result.emotionHypotheses.map((hypothesis) => hypothesis.emotion).slice(0, 4),
    pipelineVersion
  }
}

export async function runAnalysisPipeline(
  request: NormalizedAnalyzeRequest,
  modelClient: StructuredModelClient
): Promise<AnalysisApiResponse> {
  const explicitRisk = detectExplicitUrgentRisk(request)
  if (explicitRisk) {
    return toApiResponse(buildUrgentResponse(explicitRisk, request.locale), request)
  }

  let correctionErrors: string[] = []

  for (let attempt = 1; attempt <= MAX_MODEL_ATTEMPTS; attempt += 1) {
    const rawResult = await modelClient.generate({
      messages: buildMessages(request, correctionErrors),
      schemaName: 'childhood_translator_analysis',
      schema: analysisJsonSchema,
      maxCompletionTokens: 2200,
      temperature: 0.2
    })
    try {
      const result = stabilizeSeverity(parseAnalysisResult(rawResult), request)
      correctionErrors = validateAnalysisResult(result, request.locale)

      if (correctionErrors.length === 0) {
        return toApiResponse(result, request)
      }
    } catch (error) {
      correctionErrors = [error instanceof Error ? error.message : 'Structured response validation failed.']
    }
  }

  throw new Error(`Model output failed guardrails after ${MAX_MODEL_ATTEMPTS} attempts: ${correctionErrors.join('; ')}`)
}

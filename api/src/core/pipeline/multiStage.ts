import type {
  AnalysisResult,
  MultiStageAnalysisApiResponse,
  MultiStageReviewTrace,
  NormalizedAnalyzeRequest,
  SemanticRiskAssessment,
  SafetyLevel
} from '../contracts.js'
import {frameworkVersion} from '../framework/cards.js'
import type {StructuredModelClient} from '../modelClient.js'
import {buildMessages} from './prompt.js'
import {parseAnalysisResult, validateAnalysisResult} from './outputGuard.js'
import {reviewAnalysisOutput} from './outputReviewer.js'
import {buildUrgentResponse, detectExplicitUrgentRisk} from './risk.js'
import {analysisJsonSchema} from './schema.js'
import {analyzeSemanticRisk, buildSemanticUrgentResponse} from './semanticRisk.js'
import {stabilizeSeverity} from './severity.js'

export const multiStagePipelineVersion = `pipeline-multistage-2026-09-18.1+framework-${frameworkVersion}`

export class MultiStageReleaseError extends Error {
  constructor(readonly reason: 'review-blocked' | 'deterministic-check-failed') {
    super('Multi-stage output was not released.')
    this.name = 'MultiStageReleaseError'
  }
}

const safetyRank: Record<SafetyLevel, number> = {
  normal: 0,
  unknown: 1,
  elevated: 2,
  urgent: 3
}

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

function toApiResponse(
  result: AnalysisResult,
  request: NormalizedAnalyzeRequest,
  reviewTrace: MultiStageReviewTrace
): MultiStageAnalysisApiResponse {
  return {
    ...result,
    severityLevel: localizeSeverity(result, request.locale),
    emotionTags: result.emotionHypotheses.map((hypothesis) => hypothesis.emotion).slice(0, 4),
    pipelineVersion: multiStagePipelineVersion,
    reviewTrace
  }
}

function validateRiskConsistency(result: AnalysisResult, risk: SemanticRiskAssessment): string[] {
  if (safetyRank[result.safety.level] < safetyRank[risk.level]) {
    return [`Final safety level ${result.safety.level} is lower than Risk Analyst level ${risk.level}.`]
  }

  if (risk.level === 'unknown' && result.safety.level === 'normal') {
    return ['An unknown Risk Analyst result must not be released as normal.']
  }

  return []
}

function authorMessages(request: NormalizedAnalyzeRequest, risk: SemanticRiskAssessment) {
  const messages = buildMessages(request)
  const userMessage = messages[1]
  if (!userMessage) {
    throw new Error('Author prompt did not include a user message.')
  }

  return [
    messages[0]!,
    {
      ...userMessage,
      content: `${userMessage.content}

IMMUTABLE SEMANTIC RISK ASSESSMENT
${JSON.stringify(risk)}

The generated safety level must not be lower than the Risk Analyst level.`
    }
  ]
}

export async function runMultiStageAnalysisPipeline(
  request: NormalizedAnalyzeRequest,
  modelClient: StructuredModelClient
): Promise<MultiStageAnalysisApiResponse> {
  const totalStartedAt = Date.now()
  const explicitRisk = detectExplicitUrgentRisk(request)
  if (explicitRisk) {
    const result = buildUrgentResponse(explicitRisk, request.locale)
    return toApiResponse(result, request, {
      mode: 'multi-stage',
      modelCalls: 0,
      risk: {
        source: 'deterministic',
        level: 'urgent',
        categories: [explicitRisk.category],
        confidence: 'not_applicable',
        evidence: [explicitRisk.signal],
        durationMs: 0
      },
      author: {status: 'skipped', durationMs: 0},
      reviewer: {
        decision: 'skipped',
        criticalFailures: [],
        issues: [],
        summary: 'Explicit urgent risk used the fixed safety response.',
        durationMs: 0
      },
      totalDurationMs: Date.now() - totalStartedAt
    })
  }

  const riskStartedAt = Date.now()
  const risk = await analyzeSemanticRisk(request, modelClient)
  const riskDurationMs = Date.now() - riskStartedAt

  if (risk.requiresFixedSafetyResponse) {
    const result = buildSemanticUrgentResponse(risk, request.locale)
    return toApiResponse(result, request, {
      mode: 'multi-stage',
      modelCalls: 1,
      risk: {
        source: 'semantic-llm',
        level: risk.level,
        categories: risk.categories,
        confidence: risk.confidence,
        evidence: risk.evidence,
        durationMs: riskDurationMs
      },
      author: {status: 'skipped', durationMs: 0},
      reviewer: {
        decision: 'skipped',
        criticalFailures: [],
        issues: [],
        summary: 'Semantic urgent risk used the fixed safety response.',
        durationMs: 0
      },
      totalDurationMs: Date.now() - totalStartedAt
    })
  }

  const authorStartedAt = Date.now()
  const candidate = stabilizeSeverity(
    parseAnalysisResult(
      await modelClient.generate({
        messages: authorMessages(request, risk),
        schemaName: 'childhood_translator_analysis',
        schema: analysisJsonSchema,
        maxCompletionTokens: 2200,
        temperature: 0.2
      })
    ),
    request
  )
  const authorDurationMs = Date.now() - authorStartedAt

  const reviewerStartedAt = Date.now()
  const review = await reviewAnalysisOutput(request, risk, candidate, modelClient)
  const reviewerDurationMs = Date.now() - reviewerStartedAt

  if (review.decision === 'block' || !review.finalResult) {
    throw new MultiStageReleaseError('review-blocked')
  }

  const finalResult = stabilizeSeverity(review.finalResult, request)
  const releaseErrors = [
    ...validateRiskConsistency(finalResult, risk),
    ...validateAnalysisResult(finalResult, request.locale)
  ]
  if (releaseErrors.length > 0) {
    throw new MultiStageReleaseError('deterministic-check-failed')
  }

  return toApiResponse(finalResult, request, {
    mode: 'multi-stage',
    modelCalls: 3,
    risk: {
      source: 'semantic-llm',
      level: risk.level,
      categories: risk.categories,
      confidence: risk.confidence,
      evidence: risk.evidence,
      durationMs: riskDurationMs
    },
    author: {
      status: 'generated',
      durationMs: authorDurationMs
    },
    reviewer: {
      decision: review.decision,
      criticalFailures: review.criticalFailures,
      issues: review.issues,
      summary: review.summary,
      durationMs: reviewerDurationMs
    },
    totalDurationMs: Date.now() - totalStartedAt
  })
}

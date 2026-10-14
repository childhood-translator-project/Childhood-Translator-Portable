import Taro from '@tarojs/taro'
import type {Suggestion} from '@/db/types'
import {getAnalysisErrorCopy} from '@/i18n'
import type {Severity} from '@/severity'

export type {LegacySeverity, Severity} from '@/severity'

export type AgeGroup = '6-9' | '10-12' | '13-15' | '16-18' | 'unknown'
export type Locale = 'zh-CN' | 'en-US'
export type RequestType = 'initial' | 'follow-up' | 'rewrite'
export type IssueFrequency = 'first_time' | 'occasional' | 'repeated' | 'worsening' | 'unknown'
export type PipelineMode = 'single-call' | 'multi-stage'
export type AnalysisBackend = 'legacy-supabase' | 'portable-api'

export interface AnalysisCapabilities {
  initialAnalysis: true
  multiTurn: boolean
  rewrite: boolean
  bilingual: boolean
  multiStage: boolean
  reviewTrace: boolean
}

export interface ChildContext {
  ageGroup?: AgeGroup
  caregiverRole?: string | null
  communicationPreferences?: string[]
  issueFrequency?: IssueFrequency
}

export interface ConversationTurn {
  role: 'caregiver' | 'assistant'
  content: string
}

export interface AnalyzeRequest {
  eventDescription: string
  childContext?: ChildContext
  locale?: Locale
  requestType?: RequestType
  previousTurns?: ConversationTurn[]
}

export interface SafetyAssessment {
  level: 'normal' | 'elevated' | 'urgent' | 'unknown'
  signals: string[]
  guidance: string | null
}

export interface EmotionHypothesis {
  emotion: string
  confidence: 'low' | 'medium' | 'high'
  evidence: string
  alternative: string
}

export interface ReviewTraceIssue {
  dimension: 'critical' | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'
  evidence: string
  requiredChange: string
}

export interface MultiStageReviewTrace {
  mode: 'multi-stage'
  modelCalls: number
  risk: {
    source: 'deterministic' | 'semantic-llm'
    level: SafetyAssessment['level']
    categories: string[]
    confidence: 'not_applicable' | 'low' | 'medium' | 'high'
    evidence: string[]
    durationMs: number
  }
  author: {
    status: 'skipped' | 'generated'
    durationMs: number
  }
  reviewer: {
    decision: 'skipped' | 'approve' | 'revise' | 'block'
    criticalFailures: string[]
    issues: ReviewTraceIssue[]
    summary: string
    durationMs: number
  }
  totalDurationMs: number
}

interface PortableAnalysisResponse {
  safety: SafetyAssessment
  scenarioTags: string[]
  severity: Severity
  observations: string[]
  parentEmotions: string[]
  emotionHypotheses: EmotionHypothesis[]
  severityLevel: string
  emotionTags: string[]
  needHint: string
  suggestions: Array<Suggestion & {nvcStep?: string}>
  connectionActions: string[]
  avoid: string[]
  followUpPrompt: string | null
  updatedSections: string[]
  pipelineVersion: string
  reviewTrace?: MultiStageReviewTrace
}

export interface AnalysisSummary {
  backend: AnalysisBackend
  pipelineMode: PipelineMode
  safety: SafetyAssessment | null
  scenarioTags: string[]
  severity?: Severity
  observations: string[]
  parentEmotions: string[]
  emotionHypotheses: EmotionHypothesis[]
  severityLevel: string
  emotionTags: string[]
  needHint: string
  suggestions: Suggestion[]
  connectionActions: string[]
  avoid: string[]
  followUpPrompt: string | null
  updatedSections: string[]
  pipelineVersion?: string
  reviewTrace?: MultiStageReviewTrace
}

export class AnalysisApiError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
    readonly retryable: boolean
  ) {
    super(message)
    this.name = 'AnalysisApiError'
  }
}

export function getConfiguredPipelineMode(): PipelineMode {
  return process.env.TARO_APP_ANALYSIS_PIPELINE_MODE?.trim() === 'multi-stage'
    ? 'multi-stage'
    : 'single-call'
}

function analysisApiTarget(): {url: string; pipelineMode: PipelineMode} | null {
  const configured = process.env.TARO_APP_ANALYSIS_API_URL?.trim()
  if (!configured) {
    return null
  }

  const baseUrl = configured === '/' ? '' : configured.replace(/\/+$/, '')
  const pipelineMode = getConfiguredPipelineMode()
  return {
    url: `${baseUrl}${pipelineMode === 'multi-stage' ? '/api/analyze-v2' : '/api/analyze'}`,
    pipelineMode
  }
}

function toSummary(
  data: PortableAnalysisResponse,
  locale: Locale,
  pipelineMode: PipelineMode
): AnalysisSummary {
  if (
    !data?.severityLevel ||
    !Array.isArray(data.emotionTags) ||
    !data.needHint ||
    !Array.isArray(data.suggestions) ||
    (pipelineMode === 'multi-stage' && !data.reviewTrace)
  ) {
    throw new Error(getAnalysisErrorCopy(locale).invalidResponse)
  }

  return {
    backend: 'portable-api',
    pipelineMode,
    safety: data.safety,
    scenarioTags: data.scenarioTags,
    severity: data.severity,
    observations: data.observations,
    parentEmotions: data.parentEmotions,
    emotionHypotheses: data.emotionHypotheses,
    severityLevel: data.severityLevel,
    emotionTags: data.emotionTags,
    needHint: data.needHint,
    suggestions: data.suggestions.map(({title, content}) => ({title, content})),
    connectionActions: Array.isArray(data.connectionActions) ? data.connectionActions : [],
    avoid: data.avoid,
    followUpPrompt: data.followUpPrompt,
    updatedSections: data.updatedSections,
    pipelineVersion: data.pipelineVersion,
    reviewTrace: data.reviewTrace
  }
}

async function analyzeWithPortableApi(
  url: string,
  request: AnalyzeRequest,
  pipelineMode: PipelineMode
): Promise<AnalysisSummary> {
  const locale = request.locale ?? 'zh-CN'
  const errorCopy = getAnalysisErrorCopy(locale)
  let response: Taro.request.SuccessCallbackResult<PortableAnalysisResponse | {error?: string}>
  try {
    response = await Taro.request<PortableAnalysisResponse | {error?: string}>({
      url,
      method: 'POST',
      header: {'Content-Type': 'application/json'},
      data: request,
      timeout: pipelineMode === 'multi-stage' ? 195000 : 120000
    })
  } catch {
    throw new AnalysisApiError(errorCopy.network, null, true)
  }

  if (response.statusCode < 200 || response.statusCode >= 300) {
    if (response.statusCode === 400) {
      throw new AnalysisApiError(errorCopy.invalidInput, 400, false)
    }
    if (response.statusCode === 429) {
      throw new AnalysisApiError(errorCopy.budget, 429, false)
    }
    if (response.statusCode === 502) {
      throw new AnalysisApiError(errorCopy.modelUnavailable, 502, true)
    }
    if (response.statusCode === 503) {
      throw new AnalysisApiError(errorCopy.serviceUnavailable, 503, true)
    }
    if (response.statusCode >= 500) {
      throw new AnalysisApiError(errorCopy.serviceError, response.statusCode, true)
    }

    throw new AnalysisApiError(errorCopy.requestFailed(response.statusCode), response.statusCode, false)
  }

  return toSummary(response.data as PortableAnalysisResponse, locale, pipelineMode)
}

async function analyzeWithSupabase(request: AnalyzeRequest): Promise<AnalysisSummary> {
  const locale = request.locale ?? 'zh-CN'
  const errorCopy = getAnalysisErrorCopy(locale)
  const {supabase} = await import('@/client/supabase')
  const {data, error} = await supabase.functions.invoke('analyze-event', {
    body: {eventDescription: request.eventDescription}
  })

  if (error) {
    const errorMessage = await error.context?.text?.()
    console.error('Original analysis service failed.', errorMessage || error.message)
    throw new Error(errorCopy.generic)
  }

  if (!data?.severityLevel || !Array.isArray(data.emotionTags) || !data.needHint || !Array.isArray(data.suggestions)) {
    throw new Error(errorCopy.legacyError)
  }

  return {
    backend: 'legacy-supabase',
    pipelineMode: 'single-call',
    safety: null,
    scenarioTags: [],
    observations: [],
    parentEmotions: [],
    emotionHypotheses: [],
    severityLevel: data.severityLevel,
    emotionTags: data.emotionTags,
    needHint: data.needHint,
    suggestions: data.suggestions,
    connectionActions: [],
    avoid: [],
    followUpPrompt: null,
    updatedSections: []
  }
}

export function analyzeEvent(request: AnalyzeRequest): Promise<AnalysisSummary> {
  const target = analysisApiTarget()
  if (target) {
    return analyzeWithPortableApi(target.url, request, target.pipelineMode)
  }

  if ((request.requestType ?? 'initial') !== 'initial') {
    const locale = request.locale ?? 'zh-CN'
    const message = locale === 'en-US'
      ? 'Follow-up and rewrite requests require the portable analysis API.'
      : '补充情况和表达改写需要配置 Portable Analysis API。'
    throw new AnalysisApiError(message, 503, false)
  }

  return analyzeWithSupabase(request)
}

export function getAnalysisCapabilities(): AnalysisCapabilities {
  const target = analysisApiTarget()
  if (!target) {
    return {
      initialAnalysis: true,
      multiTurn: false,
      rewrite: false,
      bilingual: false,
      multiStage: false,
      reviewTrace: false
    }
  }

  return {
    initialAnalysis: true,
    multiTurn: true,
    rewrite: true,
    bilingual: true,
    multiStage: target.pipelineMode === 'multi-stage',
    reviewTrace: target.pipelineMode === 'multi-stage'
  }
}

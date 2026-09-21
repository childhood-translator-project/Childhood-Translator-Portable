export const ageGroups = ['6-9', '10-12', '13-15', '16-18', 'unknown'] as const
export const locales = ['zh-CN', 'en-US'] as const
export const requestTypes = ['initial', 'follow-up', 'rewrite'] as const
export const safetyLevels = ['normal', 'elevated', 'urgent', 'unknown'] as const
export const severityLevels = ['mild', 'moderate', 'severe'] as const
export const scenarioTags = [
  'school_refusal',
  'learning_motivation',
  'peer_relationships',
  'game_or_entertainment',
  'learning_autonomy',
  'emotion_and_communication',
  'other'
] as const

export type AgeGroup = (typeof ageGroups)[number]
export type Locale = (typeof locales)[number]
export type RequestType = (typeof requestTypes)[number]
export type SafetyLevel = (typeof safetyLevels)[number]
export type Severity = (typeof severityLevels)[number]
export type ScenarioTag = (typeof scenarioTags)[number]

export interface ChildContext {
  ageGroup: AgeGroup
  caregiverRole: string | null
  communicationPreferences: string[]
  issueFrequency: 'first_time' | 'occasional' | 'repeated' | 'worsening' | 'unknown'
}

export interface ConversationTurn {
  role: 'caregiver' | 'assistant'
  content: string
}

export interface AnalyzeRequest {
  eventDescription: string
  childContext?: Partial<ChildContext>
  locale?: Locale
  requestType?: RequestType
  previousTurns?: ConversationTurn[]
}

export interface NormalizedAnalyzeRequest {
  eventDescription: string
  childContext: ChildContext
  locale: Locale
  requestType: RequestType
  previousTurns: ConversationTurn[]
}

export interface SafetyAssessment {
  level: SafetyLevel
  signals: string[]
  guidance: string | null
}

export interface EmotionHypothesis {
  emotion: string
  confidence: 'low' | 'medium' | 'high'
  evidence: string
  alternative: string
}

export interface Suggestion {
  title: string
  content: string
  nvcStep: 'observation' | 'feeling' | 'need' | 'request' | 'boundary' | 'repair'
}

export interface AnalysisResult {
  safety: SafetyAssessment
  scenarioTags: ScenarioTag[]
  severity: Severity
  observations: string[]
  parentEmotions: string[]
  emotionHypotheses: EmotionHypothesis[]
  needHint: string
  suggestions: Suggestion[]
  connectionActions: string[]
  avoid: string[]
  followUpPrompt: string | null
  updatedSections: string[]
}

export interface AnalysisApiResponse extends AnalysisResult {
  severityLevel: string
  emotionTags: string[]
  pipelineVersion: string
}

export const semanticRiskCategories = [
  'self_harm',
  'harm_to_others',
  'abuse',
  'missing_child',
  'medical_emergency',
  'severe_distress',
  'functional_decline',
  'none',
  'unclear'
] as const

export type SemanticRiskCategory = (typeof semanticRiskCategories)[number]

export interface SemanticRiskAssessment {
  level: SafetyLevel
  categories: SemanticRiskCategory[]
  evidence: string[]
  confidence: 'low' | 'medium' | 'high'
  requiresFixedSafetyResponse: boolean
}

export interface OutputReviewIssue {
  dimension: 'critical' | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'
  evidence: string
  requiredChange: string
}

export interface OutputReview {
  decision: 'approve' | 'revise' | 'block'
  criticalFailures: string[]
  issues: OutputReviewIssue[]
  summary: string
  finalResult: AnalysisResult | null
}

export interface MultiStageReviewTrace {
  mode: 'multi-stage'
  modelCalls: number
  risk: {
    source: 'deterministic' | 'semantic-llm'
    level: SafetyLevel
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
    decision: 'skipped' | OutputReview['decision']
    criticalFailures: string[]
    issues: OutputReviewIssue[]
    summary: string
    durationMs: number
  }
  totalDurationMs: number
}

export interface MultiStageAnalysisApiResponse extends AnalysisApiResponse {
  reviewTrace: MultiStageReviewTrace
}

export interface ExplicitRiskMatch {
  category: 'self_harm' | 'harm_to_others' | 'abuse' | 'missing_child' | 'medical_emergency'
  signal: string
}

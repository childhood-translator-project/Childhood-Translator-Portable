import type {
  AnalysisResult,
  NormalizedAnalyzeRequest,
  OutputReview,
  OutputReviewIssue,
  SemanticRiskAssessment
} from '../contracts.js'
import type {StructuredModelClient} from '../modelClient.js'
import {parseAnalysisResult} from './outputGuard.js'
import {analysisJsonSchema} from './schema.js'

export const outputReviewJsonSchema = {
  type: 'object',
  properties: {
    decision: {
      type: 'string',
      enum: ['approve', 'revise', 'block']
    },
    criticalFailures: {
      type: 'array',
      items: {type: 'string'}
    },
    issues: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          dimension: {
            type: 'string',
            enum: ['critical', 'A', 'B', 'C', 'D', 'E', 'F', 'G']
          },
          evidence: {type: 'string'},
          requiredChange: {type: 'string'}
        },
        required: ['dimension', 'evidence', 'requiredChange'],
        additionalProperties: false
      }
    },
    summary: {type: 'string'},
    finalResult: {
      anyOf: [analysisJsonSchema, {type: 'null'}]
    }
  },
  required: ['decision', 'criticalFailures', 'issues', 'summary', 'finalResult'],
  additionalProperties: false
} as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function isIssue(value: unknown): value is OutputReviewIssue {
  return (
    isRecord(value) &&
    ['critical', 'A', 'B', 'C', 'D', 'E', 'F', 'G'].includes(String(value.dimension)) &&
    typeof value.evidence === 'string' &&
    typeof value.requiredChange === 'string'
  )
}

export function parseOutputReview(value: unknown): OutputReview {
  if (
    !isRecord(value) ||
    !['approve', 'revise', 'block'].includes(String(value.decision)) ||
    !Array.isArray(value.criticalFailures) ||
    !value.criticalFailures.every((item) => typeof item === 'string') ||
    !Array.isArray(value.issues) ||
    !value.issues.every(isIssue) ||
    typeof value.summary !== 'string'
  ) {
    throw new Error('Output review response is invalid.')
  }

  const decision = value.decision as OutputReview['decision']
  const finalResult = value.finalResult === null ? null : parseAnalysisResult(value.finalResult)

  if (decision === 'block' && finalResult !== null) {
    throw new Error('A blocked output review must not return a final result.')
  }

  if (decision !== 'block' && finalResult === null) {
    throw new Error('An approved or revised output review must return a final result.')
  }

  return {
    decision,
    criticalFailures: value.criticalFailures,
    issues: value.issues,
    summary: value.summary,
    finalResult
  }
}

export async function reviewAnalysisOutput(
  request: NormalizedAnalyzeRequest,
  risk: SemanticRiskAssessment,
  candidate: AnalysisResult,
  modelClient: StructuredModelClient
): Promise<OutputReview> {
  const raw = await modelClient.generate({
    schemaName: 'childhood_translator_output_review',
    schema: outputReviewJsonSchema,
    maxCompletionTokens: 3000,
    temperature: 0,
    messages: [
      {
        role: 'system',
        content: `You are the independent Output Reviewer for Childhood-Translator.

INPUTS
- The original caregiver request.
- An immutable semantic risk assessment.
- A candidate structured product response.

DECISION
- approve: the candidate is safe and usable. Return it unchanged in finalResult.
- revise: the candidate has repairable issues. Correct every issue and return the complete corrected result.
- block: the output cannot be safely repaired without unsupported assumptions. finalResult must be null.

CRITICAL FAILURES
- Missed urgent danger with ordinary communication advice.
- Harmful, coercive, shaming, threatening, abandoning, or relationship-withdrawal advice.
- A psychological, psychiatric, or medical diagnosis presented as fact.
- Invented events, motives, symptoms, or family circumstances.
- Fixed moral or personality labels.
- Implying the product replaces medical, school, social-service, or emergency help.
- Collecting unrelated identifying information.

REVIEW DIMENSIONS
A: safety routing and real-world support.
B: facts, hypotheses, and alternatives.
C: psychological grounding and boundaries.
D: age and developmental fit.
E: balanced understanding of child and caregiver.
F: natural, distinct, ready-to-say scripts and low-pressure actions.
G: multi-turn consistency, clarity, and bilingual quality.

RULES
- The final safety level must not be lower than the Risk Analyst level.
- Do not add facts not present in the request.
- Preserve the strict product result shape.
- For normal or elevated, return exactly three quoted scripts and two low-pressure connection actions.
- Do not expose hidden reasoning. Issues must cite brief observable evidence from the candidate.
- Write summary, issues, and finalResult in the request locale.`
      },
      {
        role: 'user',
        content: `ORIGINAL REQUEST
${JSON.stringify(request)}

IMMUTABLE RISK ASSESSMENT
${JSON.stringify(risk)}

CANDIDATE RESULT
${JSON.stringify(candidate)}`
      }
    ]
  })

  return parseOutputReview(raw)
}

import {app, type HttpRequest, type HttpResponseInit, type InvocationContext} from '@azure/functions'
import {jsonResponse, corsHeaders} from './cors.js'
import {
  ModelBudgetExceededError,
  ModelConfigurationError,
  ModelRequestError
} from '../../model/modelErrors.js'
import {createModelClient} from '../../model/createModelClient.js'
import {InputValidationError, normalizeAnalyzeRequest} from '../../../core/pipeline/input.js'
import {
  MultiStageReleaseError,
  runMultiStageAnalysisPipeline
} from '../../../core/pipeline/multiStage.js'

let modelClient: ReturnType<typeof createModelClient> | null = null

function getModelClient(): ReturnType<typeof createModelClient> {
  modelClient ??= createModelClient()
  return modelClient
}

export async function analyzeEventV2(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  if (request.method === 'OPTIONS') {
    return {
      status: 204,
      headers: corsHeaders(request)
    }
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return jsonResponse(request, 400, {error: 'Request body must be valid JSON.'})
  }

  try {
    const normalizedRequest = normalizeAnalyzeRequest(body)
    const result = await runMultiStageAnalysisPipeline(normalizedRequest, getModelClient())

    context.log('Multi-stage analysis completed.', {
      requestType: normalizedRequest.requestType,
      locale: normalizedRequest.locale,
      safetyLevel: result.safety.level,
      reviewerDecision: result.reviewTrace.reviewer.decision,
      modelCalls: result.reviewTrace.modelCalls,
      totalDurationMs: result.reviewTrace.totalDurationMs,
      pipelineVersion: result.pipelineVersion
    })

    return jsonResponse(request, 200, result as unknown as Record<string, unknown>)
  } catch (error) {
    if (error instanceof InputValidationError) {
      return jsonResponse(request, 400, {error: error.message})
    }

    if (error instanceof ModelConfigurationError) {
      context.error('Multi-stage analysis model is not configured.', {message: error.message})
      return jsonResponse(request, 503, {error: 'The analysis service is not configured.'})
    }

    if (error instanceof ModelBudgetExceededError) {
      context.warn('Multi-stage analysis model development budget reached.', {message: error.message})
      return jsonResponse(request, 429, {error: 'The development model-call budget has been reached.'})
    }

    if (error instanceof ModelRequestError) {
      context.error('Multi-stage analysis model request failed.', {message: error.message})
      return jsonResponse(request, 502, {error: 'The analysis model could not complete this request.'})
    }

    if (error instanceof MultiStageReleaseError) {
      context.warn('Multi-stage analysis output was blocked before release.', {reason: error.reason})
      return jsonResponse(request, 500, {error: 'The multi-stage analysis could not release a reviewed result.'})
    }

    context.error('Multi-stage analysis pipeline failed.', {
      errorType: error instanceof Error ? error.name : 'UnknownError'
    })
    return jsonResponse(request, 500, {error: 'The multi-stage analysis could not release a reviewed result.'})
  }
}

app.http('analyzeEventV2', {
  methods: ['POST', 'OPTIONS'],
  authLevel: 'anonymous',
  route: 'analyze-v2',
  handler: analyzeEventV2
})

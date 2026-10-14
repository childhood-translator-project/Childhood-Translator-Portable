import {app, type HttpRequest, type HttpResponseInit, type InvocationContext} from '@azure/functions'
import {jsonResponse, corsHeaders} from './cors.js'
import {
  ModelBudgetExceededError,
  ModelConfigurationError,
  ModelRequestError
} from '../../model/modelErrors.js'
import {createModelClient} from '../../model/createModelClient.js'
import {runAnalysisPipeline} from '../../../core/pipeline/analyze.js'
import {InputValidationError, normalizeAnalyzeRequest} from '../../../core/pipeline/input.js'

let modelClient: ReturnType<typeof createModelClient> | null = null

function getModelClient(): ReturnType<typeof createModelClient> {
  modelClient ??= createModelClient()
  return modelClient
}

export async function analyzeEvent(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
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
    const result = await runAnalysisPipeline(normalizedRequest, getModelClient())

    context.log('Analysis completed.', {
      requestType: normalizedRequest.requestType,
      locale: normalizedRequest.locale,
      safetyLevel: result.safety.level,
      pipelineVersion: result.pipelineVersion
    })

    return jsonResponse(request, 200, result as unknown as Record<string, unknown>)
  } catch (error) {
    if (error instanceof InputValidationError) {
      return jsonResponse(request, 400, {error: error.message})
    }

    if (error instanceof ModelConfigurationError) {
      context.error('Analysis model is not configured.', {message: error.message})
      return jsonResponse(request, 503, {error: 'The analysis service is not configured.'})
    }

    if (error instanceof ModelBudgetExceededError) {
      context.warn('Analysis model development budget reached.', {message: error.message})
      return jsonResponse(request, 429, {error: 'The development model-call budget has been reached.'})
    }

    if (error instanceof ModelRequestError) {
      context.error('Analysis model request failed.', {message: error.message})
      return jsonResponse(request, 502, {error: 'The analysis model could not complete this request.'})
    }

    context.error('Analysis pipeline failed.', {
      message: error instanceof Error ? error.message : 'Unknown error'
    })
    return jsonResponse(request, 500, {error: 'The analysis service encountered an unexpected error.'})
  }
}

app.http('analyzeEvent', {
  methods: ['POST', 'OPTIONS'],
  authLevel: 'anonymous',
  route: 'analyze',
  handler: analyzeEvent
})

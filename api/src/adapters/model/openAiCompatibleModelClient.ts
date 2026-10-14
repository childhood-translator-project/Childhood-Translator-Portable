import type {
  StructuredModelClient,
  StructuredModelRequest
} from '../../core/modelClient.js'
import {
  ModelBudgetExceededError,
  ModelConfigurationError,
  ModelRequestError
} from './modelErrors.js'

type FetchImplementation = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>

interface OpenAiCompatibleResponse {
  choices?: Array<{
    finish_reason?: string
    message?: {
      content?: string
      refusal?: string | null
    }
  }>
  error?: {
    code?: string
    message?: string
  }
  usage?: {
    prompt_tokens?: number
    completion_tokens?: number
    total_tokens?: number
  }
}

export interface OpenAiCompatibleModelClientOptions {
  provider: string
  baseUrl: string
  apiKey: string
  model: string
  timeoutMs?: number
  maxRequestsPerProcess?: number | null
  maxTotalTokensPerProcess?: number | null
  fetchImplementation?: FetchImplementation
}

function normalizePositiveInteger(value: number | null | undefined): number | null {
  return Number.isFinite(value) && (value ?? 0) > 0 ? Math.floor(value as number) : null
}

function chatCompletionsUrl(baseUrl: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/chat/completions`
}

export class OpenAiCompatibleModelClient implements StructuredModelClient {
  private readonly timeoutMs: number
  private readonly maxRequestsPerProcess: number | null
  private readonly maxTotalTokensPerProcess: number | null
  private readonly fetchImplementation: FetchImplementation
  private requestCount = 0
  private tokenCount = 0

  constructor(private readonly options: OpenAiCompatibleModelClientOptions) {
    if (!options.provider.trim()) {
      throw new ModelConfigurationError('Model provider name is required.')
    }
    if (!options.baseUrl.trim()) {
      throw new ModelConfigurationError('Model base URL is required.')
    }
    if (!options.apiKey.trim()) {
      throw new ModelConfigurationError('Model API key is required.')
    }
    if (!options.model.trim()) {
      throw new ModelConfigurationError('Model name is required.')
    }

    this.timeoutMs = Math.min(Math.max(options.timeoutMs ?? 30000, 5000), 60000)
    this.maxRequestsPerProcess = normalizePositiveInteger(options.maxRequestsPerProcess)
    this.maxTotalTokensPerProcess = normalizePositiveInteger(options.maxTotalTokensPerProcess)
    this.fetchImplementation = options.fetchImplementation ?? fetch
  }

  private reserveRequest(): void {
    if (
      this.maxRequestsPerProcess !== null &&
      this.requestCount >= this.maxRequestsPerProcess
    ) {
      throw new ModelBudgetExceededError(
        `${this.options.provider} development request limit reached ` +
        `(${this.maxRequestsPerProcess} requests per process).`
      )
    }

    if (
      this.maxTotalTokensPerProcess !== null &&
      this.tokenCount >= this.maxTotalTokensPerProcess
    ) {
      throw new ModelBudgetExceededError(
        `${this.options.provider} development token limit reached ` +
        `(${this.maxTotalTokensPerProcess} tokens per process).`
      )
    }

    this.requestCount += 1
  }

  private recordUsage(usage: OpenAiCompatibleResponse['usage']): void {
    const promptTokens = usage?.prompt_tokens ?? 0
    const completionTokens = usage?.completion_tokens ?? 0
    const totalTokens = usage?.total_tokens ?? promptTokens + completionTokens
    this.tokenCount += totalTokens

    console.info('Analysis model usage.', {
      provider: this.options.provider,
      model: this.options.model,
      requestCount: this.requestCount,
      promptTokens,
      completionTokens,
      totalTokens,
      processTokenCount: this.tokenCount
    })
  }

  async generate({
    messages,
    schemaName,
    schema,
    maxCompletionTokens,
    temperature = 0.1
  }: StructuredModelRequest): Promise<unknown> {
    this.reserveRequest()

    let response: Response
    try {
      response = await this.fetchImplementation(chatCompletionsUrl(this.options.baseUrl), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.options.apiKey}`
        },
        signal: AbortSignal.timeout(this.timeoutMs),
        body: JSON.stringify({
          model: this.options.model,
          messages,
          temperature,
          max_completion_tokens: maxCompletionTokens,
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: schemaName,
              strict: true,
              schema
            }
          }
        })
      })
    } catch (error) {
      const timedOut = error instanceof Error &&
        (error.name === 'TimeoutError' || error.name === 'AbortError')
      throw new ModelRequestError(
        timedOut
          ? `${this.options.provider} request timed out.`
          : `${this.options.provider} request could not be sent.`,
        null,
        true
      )
    }

    const rawResponseBody = await response.text()
    let responseBody: OpenAiCompatibleResponse
    try {
      responseBody = JSON.parse(rawResponseBody) as OpenAiCompatibleResponse
    } catch {
      throw new ModelRequestError(
        response.ok
          ? `${this.options.provider} returned a non-JSON success response.`
          : `${this.options.provider} request failed: HTTP_${response.status}`,
        response.status,
        response.status === 429 || response.status >= 500
      )
    }

    if (!response.ok) {
      const code = responseBody.error?.code ?? `HTTP_${response.status}`
      throw new ModelRequestError(
        `${this.options.provider} request failed: ${code}`,
        response.status,
        response.status === 429 || response.status >= 500
      )
    }

    this.recordUsage(responseBody.usage)

    const choice = responseBody.choices?.[0]
    if (choice?.message?.refusal) {
      throw new ModelRequestError(`${this.options.provider} refused the analysis request.`, 200, false)
    }
    if (choice?.finish_reason && choice.finish_reason !== 'stop') {
      throw new ModelRequestError(
        `${this.options.provider} returned an incomplete response: ${choice.finish_reason}`,
        200,
        true
      )
    }

    const content = choice?.message?.content
    if (!content) {
      throw new ModelRequestError(`${this.options.provider} returned an empty response.`, 200, true)
    }

    try {
      return JSON.parse(content)
    } catch {
      throw new ModelRequestError(`${this.options.provider} returned invalid JSON.`, 200, true)
    }
  }
}

import {DefaultAzureCredential} from '@azure/identity'
import type {
  StructuredModelClient,
  StructuredModelRequest
} from '../../core/modelClient.js'
import {
  ModelBudgetExceededError,
  ModelConfigurationError,
  ModelRequestError
} from './modelErrors.js'

export {
  ModelBudgetExceededError,
  ModelConfigurationError,
  ModelRequestError
} from './modelErrors.js'

const credential = new DefaultAzureCredential()
// Microsoft Foundry OpenAI v1 endpoints use the Azure AI data-plane audience.
const tokenScope = 'https://ai.azure.com/.default'

interface AzureOpenAiResponse {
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

let modelRequestCount = 0
let modelTokenCount = 0

function optionalPositiveInteger(name: string): number | null {
  const configured = Number.parseInt(process.env[name] ?? '', 10)
  return Number.isFinite(configured) && configured > 0 ? configured : null
}

function reserveModelRequest(): void {
  const maxRequests = optionalPositiveInteger('AZURE_OPENAI_MAX_REQUESTS_PER_PROCESS')
  const maxTokens = optionalPositiveInteger('AZURE_OPENAI_MAX_TOTAL_TOKENS_PER_PROCESS')

  if (maxRequests !== null && modelRequestCount >= maxRequests) {
    throw new ModelBudgetExceededError(
      `Azure OpenAI development request limit reached (${maxRequests} requests per process).`
    )
  }

  if (maxTokens !== null && modelTokenCount >= maxTokens) {
    throw new ModelBudgetExceededError(
      `Azure OpenAI development token limit reached (${maxTokens} tokens per process).`
    )
  }

  modelRequestCount += 1
}

function recordModelUsage(usage: AzureOpenAiResponse['usage']): void {
  const promptTokens = usage?.prompt_tokens ?? 0
  const completionTokens = usage?.completion_tokens ?? 0
  const totalTokens = usage?.total_tokens ?? promptTokens + completionTokens
  modelTokenCount += totalTokens

  console.info('Azure OpenAI usage.', {
    requestCount: modelRequestCount,
    promptTokens,
    completionTokens,
    totalTokens,
    processTokenCount: modelTokenCount
  })
}

function requestTimeoutMs(): number {
  const configured = Number.parseInt(process.env.AZURE_OPENAI_TIMEOUT_MS ?? '', 10)
  return Number.isFinite(configured) ? Math.min(Math.max(configured, 5000), 60000) : 30000
}

function requireSetting(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) {
    throw new ModelConfigurationError(`Missing required setting: ${name}`)
  }
  return value
}

function buildUrl(endpoint: string): string {
  return `${endpoint.replace(/\/+$/, '')}/openai/v1/chat/completions`
}

async function buildHeaders(): Promise<Record<string, string>> {
  const apiKey = process.env.AZURE_OPENAI_API_KEY?.trim()
  if (apiKey) {
    return {
      'Content-Type': 'application/json',
      'api-key': apiKey
    }
  }

  const accessToken = await credential.getToken(tokenScope)
  if (!accessToken) {
    throw new ModelConfigurationError('Managed identity did not return an Azure OpenAI access token.')
  }

  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${accessToken.token}`
  }
}

export async function generateStructuredResponse({
  messages,
  schemaName,
  schema,
  maxCompletionTokens,
  temperature = 0.1
}: StructuredModelRequest): Promise<unknown> {
  const endpoint = requireSetting('AZURE_OPENAI_ENDPOINT')
  const deployment = requireSetting('AZURE_OPENAI_DEPLOYMENT')
  reserveModelRequest()

  let response: Response
  try {
    response = await fetch(buildUrl(endpoint), {
      method: 'POST',
      headers: await buildHeaders(),
      signal: AbortSignal.timeout(requestTimeoutMs()),
      body: JSON.stringify({
        model: deployment,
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
    throw new ModelRequestError(
      error instanceof Error && error.name === 'TimeoutError'
        ? 'Azure OpenAI request timed out.'
        : 'Azure OpenAI request could not be sent.'
    )
  }

  const rawResponseBody = await response.text()
  let responseBody: AzureOpenAiResponse
  try {
    responseBody = JSON.parse(rawResponseBody) as AzureOpenAiResponse
  } catch {
    throw new ModelRequestError(
      response.ok
        ? 'Azure OpenAI returned a non-JSON success response.'
        : `Azure OpenAI request failed: HTTP_${response.status}`
    )
  }

  if (!response.ok) {
    const code = responseBody.error?.code ?? `HTTP_${response.status}`
    throw new ModelRequestError(`Azure OpenAI request failed: ${code}`)
  }

  recordModelUsage(responseBody.usage)

  const choice = responseBody.choices?.[0]
  if (choice?.message?.refusal) {
    throw new ModelRequestError('Azure OpenAI refused the analysis request.')
  }
  if (choice?.finish_reason && choice.finish_reason !== 'stop') {
    throw new ModelRequestError(`Azure OpenAI returned an incomplete response: ${choice.finish_reason}`)
  }

  const content = choice?.message?.content
  if (!content) {
    throw new ModelRequestError('Azure OpenAI returned an empty response.')
  }

  try {
    return JSON.parse(content)
  } catch {
    throw new ModelRequestError('Azure OpenAI returned invalid JSON.')
  }
}

export class AzureOpenAiModelClient implements StructuredModelClient {
  generate(request: StructuredModelRequest): Promise<unknown> {
    return generateStructuredResponse(request)
  }
}

export const azureOpenAiModelClient = new AzureOpenAiModelClient()

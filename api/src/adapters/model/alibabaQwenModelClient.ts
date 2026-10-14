import type {StructuredModelClient} from '../../core/modelClient.js'
import {ModelConfigurationError} from './modelErrors.js'
import {OpenAiCompatibleModelClient} from './openAiCompatibleModelClient.js'

type Environment = NodeJS.ProcessEnv

function requireSetting(environment: Environment, name: string): string {
  const value = environment[name]?.trim()
  if (!value) {
    throw new ModelConfigurationError(`Missing required setting: ${name}`)
  }
  return value
}

function optionalPositiveInteger(environment: Environment, name: string): number | null {
  const configured = Number.parseInt(environment[name] ?? '', 10)
  return Number.isFinite(configured) && configured > 0 ? configured : null
}

export function createAlibabaQwenModelClient(
  environment: Environment = process.env
): StructuredModelClient {
  return new OpenAiCompatibleModelClient({
    provider: 'alibaba-qwen',
    baseUrl: requireSetting(environment, 'MODEL_BASE_URL'),
    apiKey: requireSetting(environment, 'MODEL_API_KEY'),
    model: requireSetting(environment, 'MODEL_NAME'),
    timeoutMs: optionalPositiveInteger(environment, 'MODEL_TIMEOUT_MS') ?? 30000,
    maxRequestsPerProcess: optionalPositiveInteger(
      environment,
      'MODEL_MAX_REQUESTS_PER_PROCESS'
    ),
    maxTotalTokensPerProcess: optionalPositiveInteger(
      environment,
      'MODEL_MAX_TOTAL_TOKENS_PER_PROCESS'
    )
  })
}

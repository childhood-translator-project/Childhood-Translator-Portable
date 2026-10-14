import type {StructuredModelClient} from '../../core/modelClient.js'
import {createAlibabaQwenModelClient} from './alibabaQwenModelClient.js'
import {azureOpenAiModelClient} from './azureOpenAiModelClient.js'
import {ModelConfigurationError} from './modelErrors.js'

type Environment = NodeJS.ProcessEnv

export function createModelClient(
  environment: Environment = process.env
): StructuredModelClient {
  const provider = environment.MODEL_PROVIDER?.trim()

  if (provider === 'alibaba-qwen') {
    return createAlibabaQwenModelClient(environment)
  }

  if (provider === 'azure-openai') {
    return azureOpenAiModelClient
  }

  if (!provider) {
    throw new ModelConfigurationError('Missing required setting: MODEL_PROVIDER')
  }

  throw new ModelConfigurationError(`Unsupported MODEL_PROVIDER: ${provider}`)
}

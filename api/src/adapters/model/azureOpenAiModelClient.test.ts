import assert from 'node:assert/strict'
import test from 'node:test'
import {
  azureOpenAiModelClient,
  ModelBudgetExceededError,
  ModelRequestError
} from './azureOpenAiModelClient.js'

function testRequest() {
  return {
    messages: [{role: 'user', content: 'test'}],
    schemaName: 'test_response',
    schema: {
      type: 'object',
      properties: {ok: {type: 'boolean'}},
      required: ['ok'],
      additionalProperties: false
    },
    maxCompletionTokens: 100,
    temperature: 0
  }
}

test('wraps a non-JSON upstream failure as a model request error', async () => {
  const originalFetch = globalThis.fetch
  const originalEndpoint = process.env.AZURE_OPENAI_ENDPOINT
  const originalDeployment = process.env.AZURE_OPENAI_DEPLOYMENT
  const originalApiKey = process.env.AZURE_OPENAI_API_KEY

  process.env.AZURE_OPENAI_ENDPOINT = 'https://example.openai.azure.com'
  process.env.AZURE_OPENAI_DEPLOYMENT = 'test-deployment'
  process.env.AZURE_OPENAI_API_KEY = 'test-key'
  globalThis.fetch = Object.assign(
    async () =>
      new Response('<html>gateway error</html>', {
        status: 502,
        headers: {'Content-Type': 'text/html'}
      }),
    {preconnect: originalFetch.preconnect}
  )

  try {
    await assert.rejects(
      () => azureOpenAiModelClient.generate(testRequest()),
      (error: unknown) => error instanceof ModelRequestError && /HTTP_502/.test(error.message)
    )
  } finally {
    globalThis.fetch = originalFetch
    process.env.AZURE_OPENAI_ENDPOINT = originalEndpoint
    process.env.AZURE_OPENAI_DEPLOYMENT = originalDeployment
    process.env.AZURE_OPENAI_API_KEY = originalApiKey
  }
})

test('stops new requests when the process-local development call limit is reached', async () => {
  const originalEndpoint = process.env.AZURE_OPENAI_ENDPOINT
  const originalDeployment = process.env.AZURE_OPENAI_DEPLOYMENT
  const originalApiKey = process.env.AZURE_OPENAI_API_KEY
  const originalMaxRequests = process.env.AZURE_OPENAI_MAX_REQUESTS_PER_PROCESS

  process.env.AZURE_OPENAI_ENDPOINT = 'https://example.openai.azure.com'
  process.env.AZURE_OPENAI_DEPLOYMENT = 'test-deployment'
  process.env.AZURE_OPENAI_API_KEY = 'test-key'
  process.env.AZURE_OPENAI_MAX_REQUESTS_PER_PROCESS = '1'

  try {
    await assert.rejects(
      () => azureOpenAiModelClient.generate(testRequest()),
      (error: unknown) => error instanceof ModelBudgetExceededError
    )
  } finally {
    process.env.AZURE_OPENAI_ENDPOINT = originalEndpoint
    process.env.AZURE_OPENAI_DEPLOYMENT = originalDeployment
    process.env.AZURE_OPENAI_API_KEY = originalApiKey
    process.env.AZURE_OPENAI_MAX_REQUESTS_PER_PROCESS = originalMaxRequests
  }
})

import assert from 'node:assert/strict'
import test from 'node:test'
import {createModelClient} from './createModelClient.js'
import {ModelConfigurationError} from './modelErrors.js'
import {OpenAiCompatibleModelClient} from './openAiCompatibleModelClient.js'

test('creates an Alibaba Qwen client from provider-neutral settings', () => {
  const client = createModelClient({
    MODEL_PROVIDER: 'alibaba-qwen',
    MODEL_BASE_URL: 'https://example.com/compatible-mode/v1',
    MODEL_API_KEY: 'test-key',
    MODEL_NAME: 'qwen3.7-plus'
  })

  assert.ok(client instanceof OpenAiCompatibleModelClient)
})

test('fails closed for an unsupported provider', () => {
  assert.throws(
    () => createModelClient({MODEL_PROVIDER: 'unknown-provider'}),
    (error: unknown) =>
      error instanceof ModelConfigurationError &&
      /Unsupported MODEL_PROVIDER/.test(error.message)
  )
})

test('requires an explicit provider selection', () => {
  assert.throws(
    () => createModelClient({}),
    (error: unknown) =>
      error instanceof ModelConfigurationError &&
      /MODEL_PROVIDER/.test(error.message)
  )
})

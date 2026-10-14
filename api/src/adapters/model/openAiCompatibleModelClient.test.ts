import assert from 'node:assert/strict'
import test from 'node:test'
import {ModelBudgetExceededError, ModelRequestError} from './modelErrors.js'
import {OpenAiCompatibleModelClient} from './openAiCompatibleModelClient.js'

function testRequest() {
  return {
    messages: [{role: 'user', content: 'Return JSON.'}],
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

function clientWithResponse(
  response: Response,
  maxRequestsPerProcess: number | null = null
): OpenAiCompatibleModelClient {
  return new OpenAiCompatibleModelClient({
    provider: 'test-provider',
    baseUrl: 'https://example.com/compatible-mode/v1',
    apiKey: 'test-key',
    model: 'test-model',
    maxRequestsPerProcess,
    fetchImplementation: async () => response
  })
}

test('sends strict JSON Schema and parses the structured response', async () => {
  const requestBodies: Array<Record<string, unknown>> = []
  const client = new OpenAiCompatibleModelClient({
    provider: 'alibaba-qwen',
    baseUrl: 'https://example.com/compatible-mode/v1/',
    apiKey: 'test-key',
    model: 'qwen3.7-plus',
    fetchImplementation: async (_input, init) => {
      requestBodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>)
      return Response.json({
        choices: [{finish_reason: 'stop', message: {content: '{"ok":true}'}}],
        usage: {prompt_tokens: 10, completion_tokens: 2, total_tokens: 12}
      })
    }
  })

  const result = await client.generate(testRequest())
  const requestBody = requestBodies[0]

  assert.deepEqual(result, {ok: true})
  assert.ok(requestBody)
  assert.equal(requestBody?.model, 'qwen3.7-plus')
  assert.deepEqual(requestBody?.response_format, {
    type: 'json_schema',
    json_schema: {
      name: 'test_response',
      strict: true,
      schema: testRequest().schema
    }
  })
})

test('marks upstream throttling as retryable', async () => {
  const client = clientWithResponse(
    Response.json({error: {code: 'Throttling'}}, {status: 429})
  )

  await assert.rejects(
    () => client.generate(testRequest()),
    (error: unknown) =>
      error instanceof ModelRequestError &&
      error.status === 429 &&
      error.retryable
  )
})

test('rejects incomplete model output', async () => {
  const client = clientWithResponse(
    Response.json({
      choices: [{finish_reason: 'length', message: {content: '{"ok":'}}]
    })
  )

  await assert.rejects(
    () => client.generate(testRequest()),
    (error: unknown) =>
      error instanceof ModelRequestError &&
      error.retryable &&
      /incomplete response/.test(error.message)
  )
})

test('enforces the process-local request budget', async () => {
  const client = clientWithResponse(
    Response.json({
      choices: [{finish_reason: 'stop', message: {content: '{"ok":true}'}}]
    }),
    1
  )

  await client.generate(testRequest())
  await assert.rejects(
    () => client.generate(testRequest()),
    (error: unknown) => error instanceof ModelBudgetExceededError
  )
})

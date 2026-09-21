import type {HttpRequest, HttpResponseInit} from '@azure/functions'

function configuredOrigins(): string[] {
  return (process.env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
}

export function corsHeaders(request: HttpRequest): Record<string, string> {
  const requestOrigin = request.headers.get('origin')
  const allowedOrigins = configuredOrigins()
  const allowsAnyOrigin = allowedOrigins.includes('*')
  const origin =
    allowsAnyOrigin || (requestOrigin && allowedOrigins.includes(requestOrigin)) ? (requestOrigin ?? '*') : ''

  return {
    ...(origin ? {'Access-Control-Allow-Origin': origin} : {}),
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
    Vary: 'Origin'
  }
}

export function jsonResponse(
  request: HttpRequest,
  status: number,
  body: Record<string, unknown>
): HttpResponseInit {
  return {
    status,
    headers: corsHeaders(request),
    jsonBody: body
  }
}

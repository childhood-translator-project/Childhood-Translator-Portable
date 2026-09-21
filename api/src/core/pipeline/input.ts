import {
  ageGroups,
  locales,
  requestTypes,
  type AgeGroup,
  type AnalyzeRequest,
  type ChildContext,
  type ConversationTurn,
  type Locale,
  type NormalizedAnalyzeRequest,
  type RequestType
} from '../contracts.js'

const MAX_EVENT_LENGTH = 3000
const MAX_TURNS = 8
const MAX_TURN_LENGTH = 1200

export class InputValidationError extends Error {}

function includesValue<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && values.some((candidate) => candidate === value)
}

function cleanText(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
}

function normalizeAgeGroup(value: unknown): AgeGroup {
  return includesValue(ageGroups, value) ? value : 'unknown'
}

function normalizeLocale(value: unknown): Locale {
  return includesValue(locales, value) ? value : 'zh-CN'
}

function normalizeRequestType(value: unknown): RequestType {
  return includesValue(requestTypes, value) ? value : 'initial'
}

function normalizeChildContext(value: AnalyzeRequest['childContext']): ChildContext {
  const communicationPreferences = Array.isArray(value?.communicationPreferences)
    ? value.communicationPreferences
        .map((item) => cleanText(item, 120))
        .filter(Boolean)
        .slice(0, 5)
    : []

  const issueFrequencyValues = ['first_time', 'occasional', 'repeated', 'worsening', 'unknown'] as const
  const issueFrequency = includesValue(issueFrequencyValues, value?.issueFrequency)
    ? value.issueFrequency
    : 'unknown'

  return {
    ageGroup: normalizeAgeGroup(value?.ageGroup),
    caregiverRole: cleanText(value?.caregiverRole, 80) || null,
    communicationPreferences,
    issueFrequency
  }
}

function normalizeTurns(value: AnalyzeRequest['previousTurns']): ConversationTurn[] {
  if (!Array.isArray(value)) {
    return []
  }

  return value
    .filter(
      (turn): turn is ConversationTurn =>
        Boolean(turn) &&
        (turn.role === 'caregiver' || turn.role === 'assistant') &&
        typeof turn.content === 'string'
    )
    .slice(-MAX_TURNS)
    .map((turn) => ({
      role: turn.role,
      content: cleanText(turn.content, MAX_TURN_LENGTH)
    }))
    .filter((turn) => turn.content.length > 0)
}

export function normalizeAnalyzeRequest(value: unknown): NormalizedAnalyzeRequest {
  if (!value || typeof value !== 'object') {
    throw new InputValidationError('Request body must be a JSON object.')
  }

  const request = value as AnalyzeRequest
  const eventDescription = cleanText(request.eventDescription, MAX_EVENT_LENGTH)

  if (eventDescription.length < 5) {
    throw new InputValidationError('Please provide at least five characters describing the situation.')
  }

  return {
    eventDescription,
    childContext: normalizeChildContext(request.childContext),
    locale: normalizeLocale(request.locale),
    requestType: normalizeRequestType(request.requestType),
    previousTurns: normalizeTurns(request.previousTurns)
  }
}

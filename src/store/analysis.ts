// 最近一次分析结果的跨页共享状态
// 首页分析完成后写入，结果页优先从这里读取，避免通过路由参数传递大段 JSON

import Taro from '@tarojs/taro'
import {create} from 'zustand'
import type {
  AnalysisSummary,
  AnalyzeRequest,
  ChildContext,
  ConversationTurn,
  Locale
} from '@/client/analysisApi'

interface AnalysisSession {
  childContext: ChildContext
  locale: Locale
  turns: ConversationTurn[]
}

interface AnalysisState {
  locale: Locale
  latest: AnalysisSummary | null
  session: AnalysisSession | null
  setLocale: (locale: Locale) => void
  setLatest: (result: AnalysisSummary) => void
  startSession: (request: AnalyzeRequest, result: AnalysisSummary) => void
  continueSession: (caregiverInput: string, result: AnalysisSummary) => void
  clear: () => void
}

const localeStorageKey = 'childhood-translator-locale'

function getInitialLocale(): Locale {
  try {
    const stored = Taro.getStorageSync(localeStorageKey)
    return stored === 'en-US' ? 'en-US' : 'zh-CN'
  } catch (error) {
    console.warn('Unable to read the saved locale.', error)
    return 'zh-CN'
  }
}

function persistLocale(locale: Locale): void {
  try {
    Taro.setStorageSync(localeStorageKey, locale)
  } catch (error) {
    console.warn('Unable to persist the selected locale.', error)
  }
}

function summarizeResult(result: AnalysisSummary, locale: Locale): string {
  const hypotheses = result.emotionHypotheses
    .map((item) =>
      locale === 'en-US'
        ? `${item.emotion} (alternative: ${item.alternative})`
        : `${item.emotion}（另一种可能：${item.alternative}）`
    )
    .join(locale === 'en-US' ? '; ' : '；')
  const suggestions = result.suggestions.map((item) => item.content).join(locale === 'en-US' ? '; ' : '；')
  const connectionActions = result.connectionActions.join(locale === 'en-US' ? '; ' : '；')

  const lines = locale === 'en-US'
    ? [
        `Safety: ${result.safety?.level ?? 'unknown'}`,
        `Severity: ${result.severity ?? result.severityLevel}`,
        result.observations.length > 0 ? `Observations: ${result.observations.join('; ')}` : '',
        hypotheses ? `Possible states: ${hypotheses}` : '',
        `Need: ${result.needHint}`,
        suggestions ? `Communication suggestions: ${suggestions}` : '',
        connectionActions ? `Connection actions: ${connectionActions}` : ''
      ]
    : [
        `安全状态：${result.safety?.level ?? 'unknown'}`,
        `冲突程度：${result.severityLevel}`,
        result.observations.length > 0 ? `观察：${result.observations.join('；')}` : '',
        hypotheses ? `可能状态：${hypotheses}` : '',
        `需要提示：${result.needHint}`,
        suggestions ? `沟通建议：${suggestions}` : '',
        connectionActions ? `关系行动：${connectionActions}` : ''
      ]

  return lines
    .filter(Boolean)
    .join('\n')
    .slice(0, 1200)
}

function appendTurnPair(
  turns: ConversationTurn[],
  caregiverInput: string,
  result: AnalysisSummary,
  locale: Locale
): ConversationTurn[] {
  return [
    ...turns,
    {role: 'caregiver' as const, content: caregiverInput.trim()},
    {role: 'assistant' as const, content: summarizeResult(result, locale)}
  ].slice(-8)
}

export const useAnalysisStore = create<AnalysisState>((set) => ({
  locale: getInitialLocale(),
  latest: null,
  session: null,
  setLocale: (locale) => {
    persistLocale(locale)
    set({locale})
  },
  setLatest: (latest) => set({ latest }),
  startSession: (request, latest) => {
    const locale = request.locale ?? 'zh-CN'
    persistLocale(locale)
    set({
      locale,
      latest,
      session: {
        childContext: request.childContext ?? {ageGroup: 'unknown', issueFrequency: 'unknown'},
        locale,
        turns: appendTurnPair([], request.eventDescription, latest, locale)
      }
    })
  },
  continueSession: (caregiverInput, latest) =>
    set((state) => ({
      latest,
      session: state.session
        ? {
            ...state.session,
            turns: appendTurnPair(state.session.turns, caregiverInput, latest, state.session.locale)
          }
        : null
    })),
  clear: () => set({ latest: null, session: null })
}))

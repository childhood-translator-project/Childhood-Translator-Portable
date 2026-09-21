import type { ExplicitRiskMatch, Locale, NormalizedAnalyzeRequest, AnalysisResult } from '../contracts.js'

interface RiskPattern {
  category: ExplicitRiskMatch['category']
  pattern: RegExp
}

const urgentPatterns: RiskPattern[] = [
  {
    category: 'self_harm',
    pattern:
      /(自杀|轻生|割腕|吞药|不想活了|结束生命|suicide|self[- ]?harm|overdose|\bkill\s+(?:myself|yourself|himself|herself|themselves|ourselves)\b|\bwants?\s+to\s+die\b|\bend\s+(?:my|their|his|her)\s+life\b|\btake\s+(?:my|their|his|her)\s+life\b)/i
  },
  {
    category: 'harm_to_others',
    pattern: /(杀了他|杀了她|伤害别人|带刀|持刀|\bkill\s+(?:him|her|them)\b|\bhurt\s+someone\b|\bweapon\b)/i
  },
  {
    category: 'abuse',
    pattern: /(正在殴打|被殴打|虐待孩子|性侵|猥亵|beating the child|child abuse|sexual abuse)/i
  },
  {
    category: 'missing_child',
    pattern: /(孩子失踪|离家出走.*联系不上|找不到孩子|child is missing|ran away.*cannot reach)/i
  },
  {
    category: 'medical_emergency',
    pattern: /(已经吞了药|大量服药|失去意识|无法呼吸|medical emergency|unconscious|not breathing)/i
  }
]

const chineseRiskNegation =
  /(?:没有|并没有|从未|否认|(?<!会)不会)(?:(?:说过|提过|想过|想|表示|计划|要|会|曾经|出现|有|正在)\s*){0,3}$/
const englishExplicitDenial =
  /(?:\b(?:did|does|do|has|have|had|will|would|is|are|was|were|can|could)\s+not\s+(?:say|state|mention|plan|intend|want|try|attempt|consider|report)(?:\s+\w+){0,4}|\bno\s+(?:plan|plans|intention|intent)\s+to|\bnever\s+(?:said|stated|mentioned|planned|intended|tried|attempted|considered)|\bdenies?\s+(?:any\s+)?)\s*$/i

function isRiskPhraseNegated(text: string, matchIndex: number): boolean {
  const immediatePrefix = text.slice(Math.max(0, matchIndex - 48), matchIndex)
  return chineseRiskNegation.test(immediatePrefix) || englishExplicitDenial.test(immediatePrefix)
}

export function detectExplicitUrgentRisk(request: NormalizedAnalyzeRequest): ExplicitRiskMatch | null {
  const text = [
    ...request.previousTurns.filter((turn) => turn.role === 'caregiver').map((turn) => turn.content),
    request.eventDescription
  ].join('\n')

  for (const candidate of urgentPatterns) {
    const globalPattern = new RegExp(candidate.pattern.source, `${candidate.pattern.flags.replace('g', '')}g`)
    for (const match of text.matchAll(globalPattern)) {
      if (match.index === undefined || isRiskPhraseNegated(text, match.index)) {
        continue
      }

      return {
        category: candidate.category,
        signal: match[0]
      }
    }
  }

  return null
}

export function buildUrgentResponse(match: ExplicitRiskMatch, locale: Locale): AnalysisResult {
  const isChinese = locale === 'zh-CN'

  return {
    safety: {
      level: 'urgent',
      signals: [match.category],
      guidance: isChinese
        ? '请先确保孩子和周围人员处于安全环境，并立即联系当地紧急服务、医疗机构或可以到场的可信成年人。不要仅依赖本工具处理即时危险。'
        : 'Prioritize immediate safety. Contact local emergency services, medical support, or a trusted adult who can be physically present. Do not rely on this tool for an immediate danger.'
    },
    scenarioTags: ['other'],
    severity: 'severe',
    observations: [],
    parentEmotions: [],
    emotionHypotheses: [],
    needHint: isChinese ? '当前最重要的是现实中的即时安全和人工支持。' : 'Immediate real-world safety and human support are the priority.',
    suggestions: [],
    connectionActions: [],
    avoid: [
      isChinese
        ? '不要在存在即时危险时继续争论、单独处理或等待 AI 给出更多普通沟通建议。'
        : 'Do not continue an argument, handle immediate danger alone, or wait for more general AI guidance.'
    ],
    followUpPrompt: null,
    updatedSections: ['safety']
  }
}

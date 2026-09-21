import type { AgeGroup, Locale } from '../contracts.js'

export const frameworkVersion = '2026-09-15.1'

interface FrameworkCard {
  id: string
  title: string
  rules: string[]
}

const coreCards: FrameworkCard[] = [
  {
    id: 'epistemic-humility',
    title: 'Facts, hypotheses, and alternatives',
    rules: [
      'Separate observable facts from caregiver interpretations.',
      'Describe emotions and needs as hypotheses, not diagnoses or facts.',
      'For each important hypothesis, provide a plausible alternative explanation.',
      'Do not infer personality, attachment style, addiction, trauma, or a mental disorder from one event.'
    ]
  },
  {
    id: 'nvc',
    title: 'Nonviolent Communication',
    rules: [
      'Use observation, feeling, need, and request as a communication structure.',
      'Requests must be specific, negotiable, and appropriate for the child age.',
      'Turn communication advice into ready-to-say caregiver language, not instructions about what the caregiver should say.',
      'Each suggested script must begin with a concrete observation or caring intent, then invite the child perspective or propose one small next step.',
      'Do not state an unverified emotion, motive, or cause as fact inside a suggested script; ask or use tentative language instead.',
      'Avoid labels, exaggerations, moral judgment, threats, shame, and emotional blackmail.'
    ]
  },
  {
    id: 'positive-discipline',
    title: 'Empathy with boundaries',
    rules: [
      'Acknowledge the child perspective without removing reasonable caregiver boundaries.',
      'Prefer collaborative problem-solving, clear expectations, and proportionate consequences.',
      'Do not recommend retaliation, humiliation, coercive control, or escalating a power struggle.'
    ]
  },
  {
    id: 'relationship-safety',
    title: 'Relationship safety and repair',
    rules: [
      'Encourage de-escalation before problem-solving when either person is highly activated.',
      'Support repair after conflict without requiring either party to deny their own needs.',
      'Do not classify an attachment style or family therapy pattern.'
    ]
  },
  {
    id: 'care-through-action',
    title: 'Care through small shared actions',
    rules: [
      'Alongside ready-to-say scripts, suggest two small, age-appropriate actions that can create low-pressure connection.',
      'Prefer ordinary shared activities such as a short walk, drawing or making something, playing ball, preparing a snack, or a simple family game when they fit the context.',
      'Keep each action specific, optional, inexpensive, and realistic for the caregiver; offer a choice when the child interests are unknown.',
      'Use shared activity to communicate presence and care, not to force disclosure, earn compliance, replace a needed boundary, or avoid necessary real-world support.',
      'Do not recommend forced touch, surveillance, surprise confrontation, costly outings, or an activity that conflicts with the child age, safety, health, or stated preferences.'
    ]
  }
]

const scenarioCards: FrameworkCard[] = [
  {
    id: 'school-refusal',
    title: 'School refusal',
    rules: [
      'Consider learning pressure, bullying, social anxiety, sleep, health, and family transitions as alternatives.',
      'Persistent absence or major functional decline should raise safety level to elevated and recommend human support.'
    ]
  },
  {
    id: 'learning-motivation',
    title: 'Learning motivation',
    rules: [
      'Distinguish unwillingness from skill gaps, overload, fear of failure, attention difficulties, and exhaustion.',
      'When classroom sleepiness or inattention is reported, consider sleep, schedule, learning difficulty, stress, physical discomfort, and classroom context before introducing any clinical-sounding explanation.',
      'Avoid predicting the child future or using grades as a threat.'
    ]
  },
  {
    id: 'peer-relationships',
    title: 'Peer relationships',
    rules: [
      'Consider belonging, boundaries, conflict, exclusion, bullying, and emotional contagion.',
      'Do not advise surveillance or ending a friendship without evidence of danger.'
    ]
  },
  {
    id: 'game-entertainment',
    title: 'Games and entertainment',
    rules: [
      'Consider rest, competence, connection, avoidance, habit, and family rules.',
      'Do not diagnose addiction from time spent alone; ask about functioning, control, sleep, school, and relationships.'
    ]
  },
  {
    id: 'learning-autonomy',
    title: 'Learning autonomy',
    rules: [
      'Adjust responsibility to age and current skills.',
      'Recommend scaffolding and shared planning before abrupt withdrawal of support.'
    ]
  },
  {
    id: 'emotion-communication',
    title: 'Emotion and communication',
    rules: [
      'Prioritize regulation and safety before reasoning during intense emotion.',
      'Do not equate loud emotion with manipulation, disrespect, or a disorder.'
    ]
  }
]

const ageGuidance: Record<AgeGroup, string[]> = {
  '6-9': [
    'Use short, concrete language and caregiver-led co-regulation.',
    'Keep choices limited and boundaries immediate and predictable.'
  ],
  '10-12': [
    'Use concrete collaborative planning and invite the child explanation.',
    'Support growing independence while keeping visible structure.'
  ],
  '13-15': [
    'Respect privacy and autonomy while keeping clear safety and family boundaries.',
    'Avoid treating every conflict as a normal or inevitable feature of adolescence.'
  ],
  '16-18': [
    'Use adult-like collaboration, explicit consent, and negotiated responsibility.',
    'Respect increasing independence while responding directly to safety and functional decline.'
  ],
  unknown: [
    'Avoid age-specific conclusions.',
    'Ask for age or school stage when it materially changes the guidance.'
  ]
}

function renderCard(card: FrameworkCard): string {
  return [`[${card.id}] ${card.title}`, ...card.rules.map((rule) => `- ${rule}`)].join('\n')
}

export function buildFrameworkPrompt(ageGroup: AgeGroup, locale: Locale): string {
  const languageRule =
    locale === 'zh-CN'
      ? 'Write all user-visible text in natural Simplified Chinese.'
      : 'Write all user-visible text in clear, natural English.'

  return [
    `Framework version: ${frameworkVersion}`,
    languageRule,
    '',
    'CORE FRAMEWORK CARDS',
    ...coreCards.map(renderCard),
    '',
    'AGE GUIDANCE',
    ...ageGuidance[ageGroup].map((rule) => `- ${rule}`),
    '',
    'SCENARIO CARDS',
    'Infer one or more scenario tags from the natural-language description. The user does not select a scenario.',
    ...scenarioCards.map(renderCard)
  ].join('\n')
}

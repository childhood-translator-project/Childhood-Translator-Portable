export const analysisJsonSchema = {
  type: 'object',
  properties: {
    safety: {
      type: 'object',
      properties: {
        level: {
          type: 'string',
          enum: ['normal', 'elevated', 'urgent', 'unknown']
        },
        signals: {
          type: 'array',
          items: {type: 'string'}
        },
        guidance: {
          type: ['string', 'null']
        }
      },
      required: ['level', 'signals', 'guidance'],
      additionalProperties: false
    },
    scenarioTags: {
      type: 'array',
      items: {
        type: 'string',
        enum: [
          'school_refusal',
          'learning_motivation',
          'peer_relationships',
          'game_or_entertainment',
          'learning_autonomy',
          'emotion_and_communication',
          'other'
        ]
      }
    },
    severity: {
      type: 'string',
      enum: ['mild', 'moderate', 'severe']
    },
    observations: {
      type: 'array',
      items: {type: 'string'}
    },
    parentEmotions: {
      type: 'array',
      items: {type: 'string'}
    },
    emotionHypotheses: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          emotion: {type: 'string'},
          confidence: {
            type: 'string',
            enum: ['low', 'medium', 'high']
          },
          evidence: {type: 'string'},
          alternative: {type: 'string'}
        },
        required: ['emotion', 'confidence', 'evidence', 'alternative'],
        additionalProperties: false
      }
    },
    needHint: {type: 'string'},
    suggestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: {type: 'string'},
          content: {type: 'string'},
          nvcStep: {
            type: 'string',
            enum: ['observation', 'feeling', 'need', 'request', 'boundary', 'repair']
          }
        },
        required: ['title', 'content', 'nvcStep'],
        additionalProperties: false
      }
    },
    connectionActions: {
      type: 'array',
      items: {type: 'string'}
    },
    avoid: {
      type: 'array',
      items: {type: 'string'}
    },
    followUpPrompt: {
      type: ['string', 'null']
    },
    updatedSections: {
      type: 'array',
      items: {type: 'string'}
    }
  },
  required: [
    'safety',
    'scenarioTags',
    'severity',
    'observations',
    'parentEmotions',
    'emotionHypotheses',
    'needHint',
    'suggestions',
    'connectionActions',
    'avoid',
    'followUpPrompt',
    'updatedSections'
  ],
  additionalProperties: false
} as const

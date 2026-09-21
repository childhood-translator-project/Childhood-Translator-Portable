import type {AgeGroup, IssueFrequency, Locale} from '@/client/analysisApi'

const translations = {
  'zh-CN': {
    appName: '童年翻译器',
    tagline: '理解孩子的情绪，改善亲子沟通',
    languageLabel: '语言',
    collaboration: {
      label: '合作出品',
      ngoName: '童年翻译器项目组 · 昆山鹿城安星青少年社会工作服务中心',
      ngoDescription: '一家服务青少年及其家庭的社工机构，由社工与教师共同关注生命教育、社会实践和身心健康。',
      hackathonName: 'Microsoft Hackathon 2026',
      hackathonTheme: 'AI for Good in a Responsible Way'
    },
    feedback: {
      title: '告诉我们你的体验',
      description: '反馈不会自动附带你输入的家庭描述',
      copied: '反馈链接已复制'
    },
    home: {
      childAge: '孩子的年龄',
      frequency: '类似情况多久发生一次',
      whatHappened: '发生了什么',
      descriptionPlaceholder: '请描述一下与孩子发生的冲突，例如：孩子不愿意写作业，一直拖延……',
      voicePrompt: '或者用语音描述',
      analyzing: '分析中……',
      startAnalysis: '开始分析',
      retryableErrorTitle: '暂时无法完成分析',
      inputErrorTitle: '请检查输入',
      retry: '手动重试',
      detailTip: '描述越具体，分析越有帮助。可以包括孩子的表现、当时的场景和您的感受。',
      principlesTitle: '我们如何守护这次对话',
      principles: [
        '先理解，再判断：区分已经发生的事实和仍需确认的可能性。',
        '同时尊重孩子与家长：不诊断、不贴标签，也不取消合理边界。',
        '保护家庭隐私：请勿输入姓名、学校、电话或地址；Demo 默认不把原始描述写入产品数据库。'
      ],
      minimumDescription: '请至少输入 5 个字，描述发生了什么。',
      genericError: '分析遇到了问题，请稍后手动重试。'
    },
    ageOptions: {
      '6-9': '6–9 岁',
      '10-12': '10–12 岁',
      '13-15': '13–15 岁',
      '16-18': '16–18 岁',
      unknown: '暂不填写'
    } satisfies Record<AgeGroup, string>,
    frequencyOptions: {
      first_time: '第一次',
      occasional: '偶尔发生',
      repeated: '反复发生',
      worsening: '正在加重',
      unknown: '不确定'
    } satisfies Record<IssueFrequency, string>,
    voice: {
      permissionDenied: '麦克风授权被拒绝',
      tooFast: '操作太快了，请稍候',
      startFailed: '录音启动失败，请重试',
      permissionTitle: '录音权限未开启',
      permissionContent: '请在设置中允许小程序使用麦克风',
      openSettings: '去开启',
      cancel: '取消',
      startError: '录音启动异常',
      microphoneUnavailable: '无法访问麦克风',
      recognitionFailed: '语音识别失败',
      recognitionSucceeded: '识别成功',
      noSpeech: '未识别到有效内容',
      readFailed: '读取录音失败，请重试',
      retryOrType: '识别失败，请重试或手动输入',
      processing: '识别中……',
      stop: '点击结束录音',
      start: '点击开始说话'
    },
    result: {
      pageTitle: '分析结果',
      loading: '正在加载分析结果……',
      playFailed: '播放失败',
      speechLoading: '语音合成中……',
      speechUnavailable: '未获取到音频数据',
      playerUnavailable: '播放器未初始化',
      audioWriteFailed: '写入音频文件失败',
      playRetry: '播放失败，请稍后重试',
      resultNotFound: '未找到分析结果',
      loadFailed: '数据加载失败，请返回重试',
      sessionUnavailable: '当前会话信息不可用，请返回首页重新开始。',
      followUpRequired: '请再补充一些具体情况。',
      rewriteRequired: '请输入你准备对孩子说的话。',
      updateFailed: '暂时无法更新分析，请稍后手动重试。',
      inputPreserved: '你输入的内容已经保留。',
      safetyCheck: '安全检查',
      safetyLabels: {
        normal: '未发现明确安全风险',
        elevated: '建议增加关注并考虑人工支持',
        urgent: '请优先处理现实安全',
        unknown: '现有信息不足以判断风险'
      },
      severityTitle: '冲突程度分析',
      currentAssessment: '当前判断',
      severityLabels: {
        mild: '轻微',
        moderate: '中度',
        severe: '严重'
      },
      severityDescriptions: {
        mild: '日常摩擦，可以先温和了解情况',
        moderate: '情况反复或影响明显，需要耐心沟通',
        severe: '情绪或安全影响较强，建议优先提供支持'
      },
      quickUnderstanding: '快速理解',
      possibleFeelings: '孩子此刻可能有这些感受',
      possibleNeeds: '可能需要',
      readyToSay: '可以这样说',
      connectionActionsTitle: '也可以用行动表达关心',
      connectionActionsSubtitle: '选择一个轻松、适合当下的小行动，不要求孩子马上开口',
      avoid: '此刻尽量避免',
      continue: '继续完善',
      addContext: '补充情况',
      improveWording: '帮我更好地说',
      followUpPlaceholder: '例如：这种情况已经持续两周了，昨晚她告诉我最近总是睡不好。',
      rewritePlaceholder: '输入你准备说的话，例如：你再这样上课睡觉，我就没收你的手机。',
      followUpHelp: '补充内容会和前面的情况一起重新分析',
      rewriteHelp: '系统会提供更清楚、同时保留合理边界的表达',
      cancel: '取消',
      updating: '更新中……',
      analyzeAgain: '重新分析',
      generateAlternatives: '生成替代表达',
      evidenceTitle: '分析依据',
      evidenceSubtitle: '查看事实、可能解释和安全判断',
      confirmedFacts: '我们确认发生的事',
      hypotheses: '可能的状态，仍需确认',
      alternative: '另一种可能',
      caregiverFeelings: '也看见家长的感受',
      disclaimer: '每个孩子都是独特的，建议仅供参考。请根据实际情况调整，并继续倾听孩子。',
      analysisVersion: '分析版本',
      backHome: '返回首页'
    }
  },
  'en-US': {
    appName: 'Childhood Translator',
    tagline: 'Understand the moment. Start a better conversation.',
    languageLabel: 'Language',
    collaboration: {
      label: 'Co-created by',
      ngoName: 'Childhood Translator Team · Kunshan Lucheng Anxing Youth Social Work Service Center',
      ngoDescription: 'A social work organization supporting young people and their families through life education, social learning, and well-being programs.',
      hackathonName: 'Microsoft Hackathon 2026',
      hackathonTheme: 'AI for Good in a Responsible Way'
    },
    feedback: {
      title: 'Tell us about your experience',
      description: 'Your family description is not attached to feedback automatically',
      copied: 'Feedback link copied'
    },
    home: {
      childAge: "Child's age",
      frequency: 'How often has this happened?',
      whatHappened: 'What happened?',
      descriptionPlaceholder: 'Describe the situation, for example: My child keeps delaying homework and refuses to talk about it...',
      voicePrompt: 'Or describe it by voice',
      analyzing: 'Analyzing...',
      startAnalysis: 'Start analysis',
      retryableErrorTitle: 'Unable to complete the analysis',
      inputErrorTitle: 'Check your input',
      retry: 'Try again',
      detailTip: "Specific details make the analysis more useful. Include what your child did, the setting, and how you felt.",
      principlesTitle: 'How we care for this conversation',
      principles: [
        'Understand before judging: separate what happened from possibilities that still need checking.',
        'Respect both child and caregiver: no diagnosis or labels, and reasonable boundaries still matter.',
        'Protect family privacy: do not enter names, schools, phone numbers, or addresses. The demo does not save the raw description to its product database by default.'
      ],
      minimumDescription: 'Please enter at least 5 characters describing what happened.',
      genericError: 'The analysis could not be completed. Please try again manually.'
    },
    ageOptions: {
      '6-9': 'Ages 6–9',
      '10-12': 'Ages 10–12',
      '13-15': 'Ages 13–15',
      '16-18': 'Ages 16–18',
      unknown: 'Prefer not to say'
    } satisfies Record<AgeGroup, string>,
    frequencyOptions: {
      first_time: 'First time',
      occasional: 'Occasionally',
      repeated: 'Repeatedly',
      worsening: 'Getting worse',
      unknown: 'Not sure'
    } satisfies Record<IssueFrequency, string>,
    voice: {
      permissionDenied: 'Microphone permission was denied',
      tooFast: 'Please wait a moment and try again',
      startFailed: 'Unable to start recording',
      permissionTitle: 'Microphone access is off',
      permissionContent: 'Allow microphone access in Settings to use voice input.',
      openSettings: 'Open Settings',
      cancel: 'Cancel',
      startError: 'Unable to start recording',
      microphoneUnavailable: 'Unable to access the microphone',
      recognitionFailed: 'Speech recognition failed',
      recognitionSucceeded: 'Speech recognized',
      noSpeech: 'No clear speech was recognized',
      readFailed: 'Unable to read the recording',
      retryOrType: 'Recognition failed. Try again or type your description.',
      processing: 'Recognizing...',
      stop: 'Tap to stop',
      start: 'Tap to speak'
    },
    result: {
      pageTitle: 'Analysis',
      loading: 'Loading the analysis...',
      playFailed: 'Playback failed',
      speechLoading: 'Preparing audio...',
      speechUnavailable: 'No audio was returned',
      playerUnavailable: 'The audio player is unavailable',
      audioWriteFailed: 'Unable to prepare the audio file',
      playRetry: 'Playback failed. Please try again.',
      resultNotFound: 'The analysis result could not be found',
      loadFailed: 'Unable to load the result. Please go back and try again.',
      sessionUnavailable: 'This conversation is no longer available. Return home to start again.',
      followUpRequired: 'Add a little more detail about what happened.',
      rewriteRequired: 'Enter what you are planning to say to your child.',
      updateFailed: 'Unable to update the analysis. Please try again manually.',
      inputPreserved: 'Your input has been kept.',
      safetyCheck: 'Safety check',
      safetyLabels: {
        normal: 'No explicit safety risk was identified',
        elevated: 'Closer attention and human support may help',
        urgent: 'Prioritize immediate real-world safety',
        unknown: 'There is not enough information to assess risk'
      },
      severityTitle: 'Conflict intensity',
      currentAssessment: 'Current assessment',
      severityLabels: {
        mild: 'Mild',
        moderate: 'Moderate',
        severe: 'Severe'
      },
      severityDescriptions: {
        mild: 'An everyday friction point that may respond to a calm check-in',
        moderate: 'Repeated or meaningful impact that calls for patient conversation',
        severe: 'Stronger emotional or safety impact that should be addressed first'
      },
      quickUnderstanding: 'A quick understanding',
      possibleFeelings: 'What your child may be feeling',
      possibleNeeds: 'What they may need',
      readyToSay: 'You could say',
      connectionActionsTitle: 'You could also show care through action',
      connectionActionsSubtitle: 'Choose one simple, low-pressure activity without requiring your child to talk right away',
      avoid: 'Try to avoid for now',
      continue: 'Continue',
      addContext: 'Add context',
      improveWording: 'Improve my wording',
      followUpPlaceholder: 'For example: This has continued for two weeks, and last night she said she has not been sleeping well.',
      rewritePlaceholder: 'Enter what you plan to say, for example: If you sleep in class again, I will take your phone away.',
      followUpHelp: 'The new detail will be analyzed with the earlier context',
      rewriteHelp: 'The system will keep the boundary while making the wording clearer',
      cancel: 'Cancel',
      updating: 'Updating...',
      analyzeAgain: 'Analyze again',
      generateAlternatives: 'Generate alternatives',
      evidenceTitle: 'Why this analysis',
      evidenceSubtitle: 'Review facts, possible explanations, and the safety assessment',
      confirmedFacts: 'What we can confirm',
      hypotheses: 'Possible states to check',
      alternative: 'Another possibility',
      caregiverFeelings: "The caregiver's feelings also matter",
      disclaimer: 'Every child is different. Treat these suggestions as a starting point, adapt them to the situation, and keep listening.',
      analysisVersion: 'Analysis version',
      backHome: 'Back to home'
    }
  }
} as const

export function getUiCopy(locale: Locale) {
  return translations[locale]
}

export function getAnalysisErrorCopy(locale: Locale) {
  const isEnglish = locale === 'en-US'
  return {
    invalidResponse: isEnglish ? 'The analysis service returned an unrecognized result.' : '新分析服务返回了无法识别的结果。',
    network: isEnglish ? 'Unable to reach the analysis service. Check your connection and try again.' : '无法连接分析服务，请检查网络后手动重试。',
    invalidInput: isEnglish ? 'The input could not be processed. Review it and submit again.' : '输入内容无法处理，请检查后重新提交。',
    budget: isEnglish ? 'The current development model-call limit has been reached.' : '已达到当前开发测试的模型调用上限。',
    modelUnavailable: isEnglish ? 'The model could not complete the analysis. Please try again later.' : '模型暂时无法完成分析，请稍后手动重试。',
    serviceUnavailable: isEnglish ? 'The analysis service is temporarily unavailable. Please try again later.' : '分析服务暂时不可用，请稍后手动重试。',
    serviceError: isEnglish ? 'The analysis service encountered a problem. Please try again later.' : '分析服务遇到问题，请稍后手动重试。',
    requestFailed: (status: number) => isEnglish ? `The analysis request was not completed (${status}).` : `分析请求未完成 (${status})。`,
    legacyError: isEnglish ? 'The original analysis service returned an unrecognized result.' : '原分析服务返回了无法识别的结果。',
    generic: isEnglish ? 'The analysis could not be completed.' : '分析遇到了问题。'
  }
}

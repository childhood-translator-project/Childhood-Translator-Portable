// 数据库类型定义

export interface AnalysisRecord {
  id: string;
  event_description: string;
  severity_level: '轻微' | '中度' | '严重';
  emotion_tags: string[];
  need_hint: string;
  suggestions: Suggestion[];
  created_at: string;
}

export interface Suggestion {
  title: string;
  content: string;
}

export interface CreateAnalysisRecordParams {
  eventDescription: string;
  severityLevel: '轻微' | '中度' | '严重';
  emotionTags: string[];
  needHint: string;
  suggestions: Suggestion[];
}

// 数据库API - 分析记录相关操作

import { supabase } from '@/client/supabase';
import type { AnalysisRecord, CreateAnalysisRecordParams } from './types';

/**
 * 创建分析记录
 */
export async function createAnalysisRecord(params: CreateAnalysisRecordParams): Promise<AnalysisRecord | null> {
  try {
    const { data, error } = await supabase
      .from('analysis_records')
      .insert({
        event_description: params.eventDescription,
        severity_level: params.severityLevel,
        emotion_tags: params.emotionTags,
        need_hint: params.needHint,
        suggestions: params.suggestions
      })
      .select()
      .maybeSingle();

    if (error) {
      console.error('创建分析记录失败:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('创建分析记录异常:', error);
    return null;
  }
}

/**
 * 获取最近的分析记录列表
 */
export async function getRecentAnalysisRecords(limit = 10): Promise<AnalysisRecord[]> {
  try {
    const { data, error } = await supabase
      .from('analysis_records')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('获取分析记录失败:', error);
      return [];
    }

    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('获取分析记录异常:', error);
    return [];
  }
}

/**
 * 根据ID获取分析记录
 */
export async function getAnalysisRecordById(id: string): Promise<AnalysisRecord | null> {
  try {
    const { data, error } = await supabase
      .from('analysis_records')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      console.error('获取分析记录失败:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('获取分析记录异常:', error);
    return null;
  }
}

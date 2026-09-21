// 首页 - 事件输入页

import { useEffect, useState } from 'react';
import Taro from '@tarojs/taro';
import { Image } from '@tarojs/components';
import VoiceRecorder from '@/components/VoiceRecorder';
import CollaborationCredit from '@/components/CollaborationCredit';
import FeedbackEntry from '@/components/FeedbackEntry';
import {
  AnalysisApiError,
  analyzeEvent,
  getConfiguredPipelineMode,
  type AgeGroup,
  type IssueFrequency
} from '@/client/analysisApi';
import { useAnalysisStore } from '@/store/analysis';
import {getUiCopy} from '@/i18n';
import {toLegacySeverity} from '@/severity';
import illustration from '@/assets/illustration.png';

const ageOptions: AgeGroup[] = ['6-9', '10-12', '13-15', '16-18', 'unknown'];
const frequencyOptions: IssueFrequency[] = ['first_time', 'occasional', 'repeated', 'worsening', 'unknown'];

export default function Home() {
  const locale = useAnalysisStore((state) => state.locale);
  const setLocale = useAnalysisStore((state) => state.setLocale);
  const copy = getUiCopy(locale);
  const pipelineMode = getConfiguredPipelineMode();
  const [eventDescription, setEventDescription] = useState('');
  const [ageGroup, setAgeGroup] = useState<AgeGroup>('unknown');
  const [issueFrequency, setIssueFrequency] = useState<IssueFrequency>('unknown');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [submitError, setSubmitError] = useState<{message: string; retryable: boolean} | null>(null);

  useEffect(() => {
    Taro.setNavigationBarTitle({title: copy.appName});
  }, [copy.appName]);

  // 处理语音识别结果
  const handleVoiceText = (text: string) => {
    // 如果已有内容，追加；否则直接设置
    if (eventDescription.trim()) {
      setEventDescription(eventDescription + ' ' + text);
    } else {
      setEventDescription(text);
    }
  };

  // 提交分析
  const handleSubmit = async () => {
    // 验证输入
    if (!eventDescription || eventDescription.trim().length < 5) {
      setSubmitError({message: copy.home.minimumDescription, retryable: false});
      return;
    }

    setIsAnalyzing(true);
    setSubmitError(null);

    try {
      const request = {
        eventDescription: eventDescription.trim(),
        locale,
        requestType: 'initial' as const,
        childContext: {
          ageGroup,
          caregiverRole: 'parent',
          issueFrequency,
          communicationPreferences: []
        },
        previousTurns: []
      };
      const result = await analyzeEvent(request);

      let recordId = '';
      const {isSupabaseConfigured} = await import('@/client/supabaseConfig');
      if (isSupabaseConfigured()) {
        const { createAnalysisRecord } = await import('@/db/api');
        const record = await createAnalysisRecord({
          eventDescription: eventDescription.trim(),
          severityLevel: toLegacySeverity(result.severity ?? result.severityLevel),
          emotionTags: result.emotionTags,
          needHint: result.needHint,
          suggestions: result.suggestions
        });
        recordId = record?.id || '';
      }

      // 结果写入全局 store，跳转只带 recordId，避免 URL 参数过长被截断
      useAnalysisStore.getState().startSession(request, result);

      // 跳转到结果页（recordId 用于 store 数据不可用时回查数据库，例如 H5 刷新）
      Taro.navigateTo({
        url: `/pages/result/index?recordId=${recordId}`
      });
    } catch (err) {
      console.error('提交分析失败:', err);
      setSubmitError({
        message: err instanceof Error ? err.message : copy.home.genericError,
        retryable: err instanceof AnalysisApiError ? err.retryable : true
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-subtle px-6 py-8">
      <div className="flex justify-end mb-3">
        <fieldset
          className="m-0 inline-flex rounded-full border-0 bg-card p-1 shadow-soft"
          aria-label={copy.languageLabel}
        >
          {(['zh-CN', 'en-US'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={locale === option}
              disabled={isAnalyzing}
              onClick={() => {
                setLocale(option);
                setSubmitError(null);
              }}
              className={`px-4 py-2 rounded-full text-sm font-medium ${
                locale === option ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
              } ${isAnalyzing ? 'opacity-60' : ''}`}
            >
              {option === 'zh-CN' ? '中文' : 'EN'}
            </button>
          ))}
        </fieldset>
      </div>
      {/* 头部标题区 */}
      <div className="mb-8 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-secondary/15 text-secondary-foreground text-sm font-bold mb-4">
          <div className="i-mdi-graph-outline text-lg" />
          <span>
            {pipelineMode === 'multi-stage'
              ? (locale === 'zh-CN' ? 'Multi-Stage AI 模式' : 'Multi-Stage AI Mode')
              : (locale === 'zh-CN' ? 'Single-Call AI 模式' : 'Single-Call AI Mode')}
          </span>
        </div>
        <h1 className="text-4xl font-bold gradient-text mb-3">{copy.appName}</h1>
        <p className="text-xl text-muted-foreground">{copy.tagline}</p>
        
        {/* 温馨插图 */}
        <div className="mt-6 flex justify-center">
          <div className="w-48 h-48 rounded-3xl overflow-hidden shadow-soft">
            <Image
              src={illustration}
              mode="aspectFill"
              className="w-full h-full"
            />
          </div>
        </div>
      </div>
      {/* 主要内容卡片 */}
      <div className="bg-card rounded-3xl shadow-elegant p-6 mb-6">
        <div className="mb-7">
          <div className="text-xl text-foreground font-medium mb-3">{copy.home.childAge}</div>
          <div className="flex flex-wrap gap-2">
            {ageOptions.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setAgeGroup(option)}
                className={`px-4 py-3 rounded-2xl text-base transition-all ${
                  ageGroup === option
                    ? 'bg-primary text-primary-foreground shadow-soft'
                    : 'bg-primary/10 text-foreground'
                }`}
              >
                {copy.ageOptions[option]}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-7">
          <div className="text-xl text-foreground font-medium mb-3">{copy.home.frequency}</div>
          <div className="flex flex-wrap gap-2">
            {frequencyOptions.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setIssueFrequency(option)}
                className={`px-4 py-3 rounded-2xl text-base transition-all ${
                  issueFrequency === option
                    ? 'bg-secondary text-secondary-foreground shadow-soft'
                    : 'bg-secondary/10 text-foreground'
                }`}
              >
                {copy.frequencyOptions[option]}
              </button>
            ))}
          </div>
        </div>

        {/* 事件描述输入 */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-xl text-foreground font-medium">{copy.home.whatHappened}</span>
            <span className="text-destructive text-xl">*</span>
          </div>
          <div className="border-2 border-input rounded-2xl px-4 py-3 bg-background overflow-hidden">
            <textarea
              value={eventDescription}
              onInput={(e) => {
                const ev = e as any;
                setEventDescription(ev.detail?.value ?? ev.target?.value ?? '');
                setSubmitError(null);
              }}
              placeholder={copy.home.descriptionPlaceholder}
              className="w-full text-xl text-foreground bg-transparent outline-none min-h-32"
              maxLength={500}
            />
          </div>
          <div className="text-right mt-2">
            <span className="text-base text-muted-foreground">{eventDescription.length}/500</span>
          </div>
        </div>

        {/* 语音输入 */}
        <div className="mb-8">
          <div className="text-xl text-foreground font-medium mb-4">{copy.home.voicePrompt}</div>
          <VoiceRecorder onTextReceived={handleVoiceText} locale={locale} />
        </div>

        {/* 提交按钮 */}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={isAnalyzing}
          className={`
            w-full py-6 rounded-3xl flex items-center justify-center gap-3 leading-none text-2xl font-medium
            transition-all duration-300
            ${isAnalyzing
              ? 'bg-muted text-muted-foreground'
              : 'bg-gradient-accent text-accent-foreground shadow-soft hover:shadow-elegant hover:scale-105'
            }
          `}
        >
          <div className={`i-mdi-brain text-3xl ${isAnalyzing ? 'animate-pulse' : ''}`} />
          <span>{isAnalyzing ? copy.home.analyzing : copy.home.startAnalysis}</span>
        </button>

        {submitError && (
          <div role="alert" className="mt-5 rounded-2xl bg-destructive/10 p-5">
            <div className="flex items-start gap-3">
              <div className="i-mdi-alert-circle-outline text-2xl text-destructive flex-shrink-0 mt-1" />
              <div className="flex-1">
                <p className="text-lg font-medium text-foreground">
                  {submitError.retryable ? copy.home.retryableErrorTitle : copy.home.inputErrorTitle}
                </p>
                <p className="text-base text-foreground mt-1">{submitError.message}</p>
                {submitError.retryable && (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={isAnalyzing}
                    className="mt-4 px-5 py-3 rounded-xl bg-card text-foreground font-medium shadow-soft"
                  >
                    {copy.home.retry}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="bg-card rounded-2xl shadow-soft p-5 mb-6">
        <div className="flex items-center gap-2 mb-3">
          <div className="i-mdi-shield-heart-outline text-2xl text-primary" />
          <h2 className="text-xl font-bold text-foreground">{copy.home.principlesTitle}</h2>
        </div>
        <div className="flex flex-col gap-2">
          {copy.home.principles.map((principle) => (
            <p key={principle} className="text-base text-muted-foreground leading-relaxed">• {principle}</p>
          ))}
        </div>
      </div>
      <div className="mb-6">
        <CollaborationCredit locale={locale} />
      </div>
      <div className="mb-6">
        <FeedbackEntry locale={locale} />
      </div>
      {/* 温馨提示 */}
      <div className="bg-primary/10 rounded-2xl p-5">
        <div className="flex items-start gap-3">
          <div className="i-mdi-lightbulb-outline text-2xl text-primary flex-shrink-0 mt-1" />
          <div className="flex-1">
            <p className="text-lg text-foreground leading-relaxed">
              {copy.home.detailTip}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

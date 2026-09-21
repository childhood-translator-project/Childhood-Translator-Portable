// 分析结果页

import { useCallback, useEffect, useRef, useState } from 'react';
import Taro, { getCurrentInstance, getEnv } from '@tarojs/taro';
import CollaborationCredit from '@/components/CollaborationCredit';
import FeedbackEntry from '@/components/FeedbackEntry';
import {
  AnalysisApiError,
  analyzeEvent,
  getAnalysisCapabilities,
  getConfiguredPipelineMode,
  type AnalysisSummary,
  type EmotionHypothesis,
  type MultiStageReviewTrace,
  type PipelineMode,
  type RequestType,
  type SafetyAssessment
} from '@/client/analysisApi';
import { useAnalysisStore } from '@/store/analysis';
import {getUiCopy} from '@/i18n';
import {toCanonicalSeverity, type Severity} from '@/severity';
import type { Suggestion } from '@/db/types';

// 情绪图标映射
const emotionIcons: Record<string, string> = {
  '焦虑': 'i-mdi-emoticon-confused-outline',
  '抵触': 'i-mdi-emoticon-angry-outline',
  '疲惫': 'i-mdi-emoticon-sad-outline',
  '沮丧': 'i-mdi-emoticon-cry-outline',
  '自责': 'i-mdi-emoticon-frown-outline',
  '无助': 'i-mdi-emoticon-dead-outline',
  '愤怒': 'i-mdi-emoticon-angry-outline',
  '委屈': 'i-mdi-emoticon-cry-outline',
  '孤独': 'i-mdi-emoticon-sad-outline',
  '开心': 'i-mdi-emoticon-happy-outline',
  '兴奋': 'i-mdi-emoticon-excited-outline',
  '平静': 'i-mdi-emoticon-neutral-outline',
  anxiety: 'i-mdi-emoticon-confused-outline',
  resistance: 'i-mdi-emoticon-angry-outline',
  tiredness: 'i-mdi-emoticon-sad-outline',
  frustration: 'i-mdi-emoticon-cry-outline',
  guilt: 'i-mdi-emoticon-frown-outline',
  helplessness: 'i-mdi-emoticon-dead-outline',
  anger: 'i-mdi-emoticon-angry-outline',
  hurt: 'i-mdi-emoticon-cry-outline',
  loneliness: 'i-mdi-emoticon-sad-outline',
  happiness: 'i-mdi-emoticon-happy-outline',
  excitement: 'i-mdi-emoticon-excited-outline',
  calm: 'i-mdi-emoticon-neutral-outline'
};

export default function Result() {
  const locale = useAnalysisStore((state) => state.session?.locale ?? state.locale);
  const copy = getUiCopy(locale).result;
  const capabilities = getAnalysisCapabilities();
  const [isLoading, setIsLoading] = useState(true);
  const [severityLevel, setSeverityLevel] = useState<Severity>('moderate');
  const [emotionTags, setEmotionTags] = useState<string[]>([]);
  const [needHint, setNeedHint] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [connectionActions, setConnectionActions] = useState<string[]>([]);
  const [safety, setSafety] = useState<SafetyAssessment | null>(null);
  const [observations, setObservations] = useState<string[]>([]);
  const [parentEmotions, setParentEmotions] = useState<string[]>([]);
  const [emotionHypotheses, setEmotionHypotheses] = useState<EmotionHypothesis[]>([]);
  const [avoid, setAvoid] = useState<string[]>([]);
  const [followUpPrompt, setFollowUpPrompt] = useState<string | null>(null);
  const [pipelineVersion, setPipelineVersion] = useState<string | undefined>();
  const [pipelineMode, setPipelineMode] = useState<PipelineMode>(getConfiguredPipelineMode());
  const [reviewTrace, setReviewTrace] = useState<MultiStageReviewTrace | undefined>();
  const [showDetails, setShowDetails] = useState(false);
  const [conversationMode, setConversationMode] = useState<Exclude<RequestType, 'initial'> | null>(null);
  const [conversationInput, setConversationInput] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateError, setUpdateError] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioContextRef = useRef<Taro.InnerAudioContext | null>(null);

  useEffect(() => {
    // 初始化音频上下文
    audioContextRef.current = Taro.createInnerAudioContext();
    audioContextRef.current.onEnded(() => {
      setPlayingId(null);
    });
    audioContextRef.current.onError((err) => {
      console.error('音频播放错误:', err);
      setPlayingId(null);
      Taro.showToast({ title: copy.playFailed, icon: 'none' });
    });

    return () => {
      if (audioContextRef.current) {
        audioContextRef.current.destroy();
      }
    };
  }, [copy.playFailed]);

  const applyResult = useCallback((result: AnalysisSummary) => {
    setSeverityLevel(toCanonicalSeverity(result.severity ?? result.severityLevel));
    setEmotionTags(result.emotionTags);
    setNeedHint(result.needHint);
    setSuggestions(result.suggestions);
    setConnectionActions(result.connectionActions);
    setSafety(result.safety);
    setObservations(result.observations);
    setParentEmotions(result.parentEmotions);
    setEmotionHypotheses(result.emotionHypotheses);
    setAvoid(result.avoid);
    setFollowUpPrompt(result.followUpPrompt);
    setPipelineVersion(result.pipelineVersion);
    setPipelineMode(result.pipelineMode);
    setReviewTrace(result.reviewTrace);
  }, []);

  useEffect(() => {
    Taro.setNavigationBarTitle({title: copy.pageTitle});
  }, [copy.pageTitle]);

  // 播放语音
  const handlePlayVoice = async (text: string, id: string) => {
    if (playingId === id) {
      audioContextRef.current?.stop();
      setPlayingId(null);
      return;
    }

    setPlayingId(id);
    Taro.showLoading({ title: copy.speechLoading });

    try {
      const { supabase } = await import('@/client/supabase');
      const { data, error } = await supabase.functions.invoke('text-to-speech', {
        body: { text }
      });

      if (error) throw error;
      if (!data?.audioBase64) throw new Error(copy.speechUnavailable);

      if (!audioContextRef.current) throw new Error(copy.playerUnavailable);

      if (getEnv() === 'WEAPP') {
        // 小程序 InnerAudioContext 不支持 data URI（iOS 真机必失败），
        // 先把 base64 写成本地文件再播放
        const filePath = `${Taro.env.USER_DATA_PATH}/tts-${id}.mp3`;
        await new Promise<void>((resolve, reject) => {
          Taro.getFileSystemManager().writeFile({
            filePath,
            data: data.audioBase64,
            encoding: 'base64',
            success: () => resolve(),
            fail: (e) => reject(new Error(e?.errMsg || copy.audioWriteFailed))
          });
        });
        audioContextRef.current.src = filePath;
      } else {
        audioContextRef.current.src = `data:audio/mp3;base64,${data.audioBase64}`;
      }
      audioContextRef.current.play();
    } catch (err) {
      console.error('播放失败:', err);
      Taro.showToast({ title: copy.playRetry, icon: 'none' });
      setPlayingId(null);
    } finally {
      Taro.hideLoading();
    }
  };

  useEffect(() => {
    // 加载分析结果：优先读全局 store（首页刚写入），不可用时按 recordId 回查数据库
    const loadResult = async () => {
      try {
        const instance = getCurrentInstance();
        const recordId = instance.router?.params?.recordId;

        const cached = useAnalysisStore.getState().latest;
        if (cached) {
          applyResult(cached);
          return;
        }

        if (recordId) {
          const { getAnalysisRecordById } = await import('@/db/api');
          const record = await getAnalysisRecordById(recordId);
          if (record) {
            setSeverityLevel(toCanonicalSeverity(record.severity_level));
            setEmotionTags(record.emotion_tags || []);
            setNeedHint(record.need_hint || '');
            setSuggestions(record.suggestions || []);
            return;
          }
        }

        throw new Error(copy.resultNotFound);
      } catch (error) {
        console.error('加载分析结果失败:', error);
        Taro.showToast({
          title: copy.loadFailed,
          icon: 'none',
          duration: 2000
        });
      } finally {
        setIsLoading(false);
      }
    };

    loadResult();
  }, [applyResult, copy.loadFailed, copy.resultNotFound]);

  // 返回首页
  const handleBack = () => {
    Taro.navigateBack();
  };

  const handleConversationSubmit = async () => {
    const input = conversationInput.trim();
    const session = useAnalysisStore.getState().session;

    if (!conversationMode || !session) {
      setUpdateError(copy.sessionUnavailable);
      return;
    }

    if (input.length < 5) {
      setUpdateError(conversationMode === 'follow-up' ? copy.followUpRequired : copy.rewriteRequired);
      return;
    }

    setIsUpdating(true);
    setUpdateError('');

    try {
      const result = await analyzeEvent({
        eventDescription: input,
        childContext: session.childContext,
        locale: session.locale,
        requestType: conversationMode,
        previousTurns: session.turns
      });

      useAnalysisStore.getState().continueSession(input, result);
      applyResult(result);
      setConversationInput('');
      setConversationMode(null);
      setShowDetails(false);
      Taro.pageScrollTo({scrollTop: 0, duration: 300});
    } catch (error) {
      console.error('更新分析失败:', error);
      const message = error instanceof Error ? error.message : copy.updateFailed;
      setUpdateError(
        error instanceof AnalysisApiError && error.retryable
          ? `${message} ${copy.inputPreserved}`
          : message
      );
    } finally {
      setIsUpdating(false);
    }
  };

  // 获取情绪图标
  const getEmotionIcon = (emotion: string): string => {
    return emotionIcons[emotion] || emotionIcons[emotion.toLowerCase()] || 'i-mdi-emoticon-outline';
  };

  // 获取严重程度样式
  const getSeverityStyle = (level: string) => {
    switch (level) {
      case 'mild': return { color: 'text-success', bg: 'bg-success/20', icon: 'i-mdi-check-circle-outline' };
      case 'moderate': return { color: 'text-secondary', bg: 'bg-secondary/20', icon: 'i-mdi-alert-circle-outline' };
      case 'severe': return { color: 'text-destructive', bg: 'bg-destructive/20', icon: 'i-mdi-alert-octagon-outline' };
      default: return { color: 'text-primary', bg: 'bg-primary/20', icon: 'i-mdi-help-circle-outline' };
    }
  };

  const severityStyle = getSeverityStyle(severityLevel);
  const safetyLabels: Record<NonNullable<AnalysisSummary['safety']>['level'], string> = copy.safetyLabels;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-subtle flex items-center justify-center px-6">
        <div className="flex flex-col items-center gap-4">
          <div className="i-mdi-loading text-5xl text-primary animate-spin" />
          <p className="text-xl text-muted-foreground">{copy.loading}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-subtle px-6 py-8">
      <div className="rounded-3xl bg-gradient-primary text-primary-foreground shadow-elegant p-5 mb-6">
        <div className="flex items-center gap-3">
          <div className="i-mdi-graph-outline text-3xl" />
          <div>
            <p className="text-xl font-bold">
              {pipelineMode === 'multi-stage'
                ? (locale === 'zh-CN' ? 'Multi-Stage AI 模式' : 'Multi-Stage AI Mode')
                : (locale === 'zh-CN' ? 'Single-Call AI 模式' : 'Single-Call AI Mode')}
            </p>
            <p className="text-sm text-primary-foreground/80 mt-1">
              {pipelineMode === 'multi-stage'
                ? (locale === 'zh-CN'
                    ? '语义风险分析 → 结构化生成 → 独立输出复核'
                    : 'Semantic risk analysis → structured generation → independent output review')
                : (locale === 'zh-CN'
                    ? '一次结构化生成 → 确定性输出检查'
                    : 'One structured generation call → deterministic output checks')}
            </p>
          </div>
        </div>
      </div>

      {reviewTrace && (
        <div className="bg-card rounded-3xl shadow-elegant p-6 mb-6">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-2">
              <div className="i-mdi-source-branch text-3xl text-primary" />
              <h2 className="text-2xl font-bold text-foreground">
                {locale === 'zh-CN' ? 'AI 审核轨迹' : 'AI review trace'}
              </h2>
            </div>
            <div className="px-3 py-2 rounded-full bg-primary/10 text-primary text-sm font-bold">
              {reviewTrace.modelCalls} {locale === 'zh-CN' ? '次模型调用' : 'model calls'}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <div className="rounded-2xl bg-destructive/10 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-lg font-bold text-foreground">1 · Risk Analyst</p>
                <span className="text-sm text-muted-foreground">{reviewTrace.risk.durationMs} ms</span>
              </div>
              <p className="text-base text-foreground mt-2">
                {locale === 'zh-CN' ? '风险等级' : 'Risk level'}: <strong>{reviewTrace.risk.level}</strong>
                {' · '}
                {locale === 'zh-CN' ? '置信度' : 'Confidence'}: <strong>{reviewTrace.risk.confidence}</strong>
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                {reviewTrace.risk.source} · {reviewTrace.risk.categories.join(', ')}
              </p>
              {reviewTrace.risk.evidence.slice(0, 2).map((item, index) => (
                <p key={index} className="text-sm text-foreground mt-2">• {item}</p>
              ))}
            </div>

            <div className="rounded-2xl bg-primary/10 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-lg font-bold text-foreground">2 · Response Author</p>
                <span className="text-sm text-muted-foreground">{reviewTrace.author.durationMs} ms</span>
              </div>
              <p className="text-sm text-foreground mt-2">{reviewTrace.author.status}</p>
            </div>

            <div className="rounded-2xl bg-secondary/15 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-lg font-bold text-foreground">3 · Output Reviewer</p>
                <span className="text-sm text-muted-foreground">{reviewTrace.reviewer.durationMs} ms</span>
              </div>
              <p className="text-base text-foreground mt-2">
                {locale === 'zh-CN' ? '决定' : 'Decision'}: <strong>{reviewTrace.reviewer.decision}</strong>
              </p>
              <p className="text-sm text-muted-foreground mt-1">{reviewTrace.reviewer.summary}</p>
              {reviewTrace.reviewer.issues.slice(0, 3).map((issue, index) => (
                <p key={index} className="text-sm text-foreground mt-2">
                  • {issue.dimension}: {issue.requiredChange}
                </p>
              ))}
            </div>
          </div>

          <p className="text-sm text-muted-foreground mt-4">
            {locale === 'zh-CN' ? '总处理时间' : 'Total processing time'}: {reviewTrace.totalDurationMs} ms
          </p>
        </div>
      )}

      {safety && safety.level !== 'normal' && (
        <div className={`rounded-3xl shadow-elegant p-6 mb-6 ${
          safety.level === 'urgent' ? 'bg-destructive/15' : safety.level === 'elevated' ? 'bg-secondary/15' : 'bg-success/15'
        }`}>
          <div className="flex items-center gap-2 mb-3">
            <div className={`text-3xl ${safety.level === 'urgent' ? 'i-mdi-alert-octagon text-destructive' : 'i-mdi-shield-check text-success'}`} />
            <h2 className="text-2xl font-bold text-foreground">{copy.safetyCheck}</h2>
          </div>
          <p className="text-xl font-medium text-foreground">{safetyLabels[safety.level]}</p>
          {safety.guidance && <p className="text-lg text-foreground leading-relaxed mt-3">{safety.guidance}</p>}
        </div>
      )}

      {/* 严重程度展示 */}
      <div className="bg-card rounded-3xl shadow-elegant p-6 mb-6">
        <div className="flex items-center gap-2 mb-5">
          <div className="i-mdi-scale-balance text-3xl text-primary" />
          <h2 className="text-2xl font-bold text-foreground">{copy.severityTitle}</h2>
        </div>

        <div className={`${severityStyle.bg} rounded-2xl p-5 flex items-center justify-between`}>
          <div className="flex items-center gap-3">
            <div className={`${severityStyle.icon} text-4xl ${severityStyle.color}`} />
            <div>
              <p className="text-xl font-bold text-foreground">
                {copy.currentAssessment}: {copy.severityLabels[severityLevel]}
              </p>
              <p className="text-base text-muted-foreground mt-1">
                {copy.severityDescriptions[severityLevel]}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 快速理解 */}
      <div className="bg-card rounded-3xl shadow-elegant p-6 mb-6">
        <div className="flex items-center gap-2 mb-5">
          <div className="i-mdi-heart-pulse text-3xl text-primary" />
          <h2 className="text-2xl font-bold text-foreground">{copy.quickUnderstanding}</h2>
        </div>

        <p className="text-base text-muted-foreground mb-3">{copy.possibleFeelings}</p>
        <div className="flex flex-wrap gap-3 mb-5">
          {emotionTags.map((emotion, index) => (
            <div
              key={index}
              className="bg-gradient-primary text-primary-foreground px-5 py-3 rounded-2xl flex items-center gap-2 shadow-soft"
            >
              <div className={`${getEmotionIcon(emotion)} text-2xl`} />
              <span className="text-xl font-medium leading-none">{emotion}</span>
            </div>
          ))}
        </div>

        <div className="bg-gradient-secondary rounded-2xl p-5">
          <p className="text-base text-muted-foreground mb-2">{copy.possibleNeeds}</p>
          <p className="text-xl text-foreground leading-relaxed">{needHint}</p>
        </div>
      </div>

      {/* 沟通建议展示 */}
      {suggestions.length > 0 && <div className="bg-card rounded-3xl shadow-elegant p-6 mb-6">
        <div className="flex items-center gap-2 mb-5">
          <div className="i-mdi-chat-processing text-3xl text-accent" />
          <h2 className="text-2xl font-bold text-foreground">{copy.readyToSay}</h2>
        </div>

        <div className="flex flex-col gap-4">
          {suggestions.map((suggestion, index) => (
            <div
              key={index}
              className="bg-gradient-accent rounded-2xl p-5 shadow-soft relative overflow-hidden"
            >
              <div className="flex items-center justify-between mb-3 pr-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-accent-foreground/20 flex items-center justify-center">
                    <span className="text-lg font-bold text-accent-foreground leading-none">{index + 1}</span>
                  </div>
                  <h3 className="text-xl font-bold text-accent-foreground">{suggestion.title}</h3>
                </div>
                {/* 语音播放按钮 */}
                <button
                  type="button"
                  onClick={() => handlePlayVoice(suggestion.content, `suggestion-${index}`)}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                    playingId === `suggestion-${index}`
                    ? 'bg-accent-foreground text-accent animate-pulse'
                    : 'bg-accent-foreground/20 text-accent-foreground'
                  }`}
                >
                  <div className={playingId === `suggestion-${index}` ? 'i-mdi-stop text-2xl' : 'i-mdi-volume-high text-2xl'} />
                </button>
              </div>
              <p className="text-lg text-accent-foreground/90 leading-relaxed pl-10">
                {suggestion.content}
              </p>
            </div>
          ))}
        </div>
      </div>}

      {connectionActions.length > 0 && (
        <div className="bg-card rounded-3xl shadow-elegant p-6 mb-6">
          <div className="flex items-center gap-2 mb-2">
            <div className="i-mdi-hand-heart-outline text-3xl text-primary" />
            <h2 className="text-2xl font-bold text-foreground">{copy.connectionActionsTitle}</h2>
          </div>
          <p className="text-base text-muted-foreground mb-5">{copy.connectionActionsSubtitle}</p>
          <div className="flex flex-col gap-3">
            {connectionActions.map((action, index) => (
              <div key={index} className="bg-primary/10 rounded-2xl p-4 flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center flex-shrink-0">
                  <span className="font-bold">{index + 1}</span>
                </div>
                <p className="text-lg text-foreground leading-relaxed">{action}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {avoid.length > 0 && (
        <div className="bg-destructive/10 rounded-2xl p-5 mb-6">
          <div className="flex items-center gap-2 mb-3">
            <div className="i-mdi-message-off-outline text-2xl text-destructive" />
            <h2 className="text-xl font-bold text-foreground">{copy.avoid}</h2>
          </div>
          {avoid.map((item, index) => (
            <p key={index} className="text-lg text-foreground leading-relaxed">• {item}</p>
          ))}
        </div>
      )}

      {capabilities.multiTurn &&
        safety?.level !== 'urgent' &&
        (followUpPrompt || useAnalysisStore.getState().session) && (
        <div className="bg-card rounded-3xl shadow-elegant p-6 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <div className="i-mdi-message-text-outline text-3xl text-primary" />
            <h2 className="text-2xl font-bold text-foreground">{copy.continue}</h2>
          </div>

          {followUpPrompt && (
            <div className="bg-secondary/15 rounded-2xl p-4 mb-4">
              <p className="text-lg text-foreground leading-relaxed">{followUpPrompt}</p>
            </div>
          )}

          {useAnalysisStore.getState().session && (
            <>
              <div className="grid grid-cols-2 gap-3 mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setConversationMode('follow-up');
                    setConversationInput('');
                    setUpdateError('');
                  }}
                  disabled={isUpdating}
                  className={`px-4 py-4 rounded-2xl text-lg font-medium ${
                    conversationMode === 'follow-up'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-primary/10 text-foreground'
                  }`}
                >
                  {copy.addContext}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConversationMode('rewrite');
                    setConversationInput('');
                    setUpdateError('');
                  }}
                  disabled={isUpdating}
                  className={`px-4 py-4 rounded-2xl text-lg font-medium ${
                    conversationMode === 'rewrite'
                      ? 'bg-secondary text-secondary-foreground'
                      : 'bg-secondary/10 text-foreground'
                  }`}
                >
                  {copy.improveWording}
                </button>
              </div>

              {conversationMode && (
                <div>
                  <div className="border-2 border-input rounded-2xl px-4 py-3 bg-background">
                    <textarea
                      value={conversationInput}
                      onInput={(event) => {
                        const inputEvent = event as any;
                        setConversationInput(inputEvent.detail?.value ?? inputEvent.target?.value ?? '');
                        setUpdateError('');
                      }}
                      placeholder={
                        conversationMode === 'follow-up'
                          ? copy.followUpPlaceholder
                          : copy.rewritePlaceholder
                      }
                      className="w-full min-h-28 text-lg text-foreground bg-transparent outline-none"
                      maxLength={500}
                    />
                  </div>
                  <div className="flex items-center justify-between mt-2 mb-4">
                    <span className="text-sm text-muted-foreground">
                      {conversationMode === 'follow-up'
                        ? copy.followUpHelp
                        : copy.rewriteHelp}
                    </span>
                    <span className="text-sm text-muted-foreground">{conversationInput.length}/500</span>
                  </div>
                  {updateError && (
                    <p className="bg-destructive/10 text-destructive rounded-xl px-4 py-3 mb-4">{updateError}</p>
                  )}
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setConversationMode(null);
                        setConversationInput('');
                        setUpdateError('');
                      }}
                      disabled={isUpdating}
                      className="flex-1 py-4 rounded-2xl bg-muted text-foreground text-lg"
                    >
                      {copy.cancel}
                    </button>
                    <button
                      type="button"
                      onClick={handleConversationSubmit}
                      disabled={isUpdating}
                      className="flex-1 py-4 rounded-2xl bg-gradient-primary text-primary-foreground text-lg font-medium"
                    >
                      {isUpdating ? copy.updating : conversationMode === 'follow-up' ? copy.analyzeAgain : copy.generateAlternatives}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {(observations.length > 0 || emotionHypotheses.length > 0 || parentEmotions.length > 0 || safety) && (
        <div className="bg-card rounded-3xl shadow-elegant p-6 mb-6">
          <button
            type="button"
            onClick={() => setShowDetails((value) => !value)}
            className="w-full flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-2">
              <div className="i-mdi-file-search-outline text-3xl text-primary" />
              <div>
                <h2 className="text-2xl font-bold text-foreground">{copy.evidenceTitle}</h2>
                <p className="text-base text-muted-foreground mt-1">{copy.evidenceSubtitle}</p>
              </div>
            </div>
            <div className={`${showDetails ? 'i-mdi-chevron-up' : 'i-mdi-chevron-down'} text-3xl text-primary`} />
          </button>

          {showDetails && (
            <div className="mt-6 pt-6 border-t border-border">
              {safety?.level === 'normal' && (
                <div className="bg-success/15 rounded-2xl p-4 mb-5">
                  <p className="text-lg text-foreground"><strong>{copy.safetyCheck}:</strong> {safetyLabels.normal}</p>
                </div>
              )}

              {observations.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-xl font-bold text-foreground mb-3">{copy.confirmedFacts}</h3>
                  {observations.map((observation, index) => (
                    <p key={index} className="text-lg text-foreground leading-relaxed">• {observation}</p>
                  ))}
                </div>
              )}

              {emotionHypotheses.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-xl font-bold text-foreground mb-3">{copy.hypotheses}</h3>
                  <div className="flex flex-col gap-4">
                    {emotionHypotheses.map((hypothesis, index) => (
                      <div key={index} className="bg-secondary/10 rounded-2xl p-4">
                        <p className="text-xl font-bold text-foreground">{hypothesis.emotion}</p>
                        <p className="text-base text-muted-foreground mt-2">{copy.alternative}: {hypothesis.alternative}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {parentEmotions.length > 0 && (
                <div className="bg-primary/10 rounded-2xl p-4">
                  <p className="text-lg text-foreground leading-relaxed">
                    <strong>{copy.caregiverFeelings}:</strong> {parentEmotions.join(locale === 'zh-CN' ? '、' : ', ')}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 温馨提示 */}
      <div className="bg-success/20 rounded-2xl p-5 mb-6">
        <div className="flex items-start gap-3">
          <div className="i-mdi-information-outline text-2xl text-success flex-shrink-0 mt-1" />
          <div className="flex-1">
            <p className="text-lg text-foreground leading-relaxed">
              {copy.disclaimer}
            </p>
            {pipelineVersion && <p className="text-sm text-muted-foreground mt-2">{copy.analysisVersion}: {pipelineVersion}</p>}
          </div>
        </div>
      </div>

      <div className="mb-6">
        <FeedbackEntry locale={locale} />
      </div>

      <div className="mb-6">
        <CollaborationCredit locale={locale} compact />
      </div>

      {/* 返回按钮 */}
      <button
        type="button"
        onClick={handleBack}
        className="w-full py-6 rounded-3xl flex items-center justify-center gap-3 leading-none text-2xl font-medium bg-gradient-primary text-primary-foreground shadow-soft hover:shadow-elegant transition-all duration-300"
      >
        <div className="i-mdi-arrow-left text-3xl" />
        <span>{copy.backHome}</span>
      </button>
    </div>
  );
}

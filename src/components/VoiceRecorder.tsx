// 语音录制组件

import { useState, useRef } from 'react';
import Taro, { getEnv } from '@tarojs/taro';
import type {Locale} from '@/client/analysisApi';
import {getUiCopy} from '@/i18n';

interface VoiceRecorderProps {
  onTextReceived: (text: string) => void;
  locale: Locale;
}

export default function VoiceRecorder({ onTextReceived, locale }: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const recorderManagerRef = useRef<Taro.RecorderManager | null>(null);
  const copy = getUiCopy(locale).voice;

  // 检查是否为微信小程序环境
  const isWeApp = getEnv() === 'WEAPP';

  // 初始化录音管理器（仅小程序）
  const initRecorder = () => {
    if (!isWeApp) return null;
    
    if (!recorderManagerRef.current) {
      console.log('初始化 RecorderManager');
      const recorderManager = Taro.getRecorderManager();
      
      recorderManager.onStart(() => {
        console.log('录音已正式开始');
        setIsRecording(true);
      });

      recorderManager.onStop(async (res) => {
        console.log('录音已停止', res);
        setIsRecording(false);
        
        if (res.tempFilePath) {
          await processAudio(res.tempFilePath);
        } else {
          console.warn('录音停止，但没有文件路径');
        }
      });

      recorderManager.onError((error) => {
        console.error('RecorderManager 报错:', error);
        setIsRecording(false);
        
        const errMsg = (error as any)?.errMsg || '';
        if (errMsg.includes('auth')) {
          Taro.showToast({ title: copy.permissionDenied, icon: 'none' });
        } else if (errMsg.includes('operate too fast')) {
          Taro.showToast({ title: copy.tooFast, icon: 'none' });
        } else {
          Taro.showToast({ title: copy.startFailed, icon: 'none' });
        }
      });

      recorderManagerRef.current = recorderManager;
    }
    return recorderManagerRef.current;
  };

  // 开始录音（小程序）
  const startRecordingWeApp = async () => {
    console.log('尝试开始微信录音');
    try {
      const setting = await Taro.getSetting();
      if (!setting.authSetting['scope.record']) {
        console.log('未获得授权，尝试申请授权');
        await Taro.authorize({ scope: 'scope.record' });
      }
    } catch (authErr) {
      console.error('授权申请失败:', authErr);
      Taro.showModal({
        title: copy.permissionTitle,
        content: copy.permissionContent,
        confirmText: copy.openSettings,
        cancelText: copy.cancel,
        success: (res) => {
          if (res.confirm) {
            Taro.openSetting();
          }
        }
      });
      return;
    }

    const recorder = initRecorder();
    if (recorder) {
      try {
        console.log('调用 recorder.start');
        recorder.start({
          duration: 60000,
          sampleRate: 16000,
          numberOfChannels: 1,
          encodeBitRate: 48000,
          format: 'wav' as any // 使用 wav 格式，对识别引擎更友好
        });
      } catch (startErr) {
        console.error('recorder.start 直接抛错:', startErr);
        Taro.showToast({ title: copy.startError, icon: 'none' });
      }
    }
  };

  // 停止录音（小程序）
  const stopRecordingWeApp = () => {
    console.log('手动停止录音');
    if (recorderManagerRef.current) {
      recorderManagerRef.current.stop();
    }
  };

  // 开始录音（H5）- 录制WAV格式
  const startRecordingH5 = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const source = audioContext.createMediaStreamSource(stream);
      const processor = audioContext.createScriptProcessor(4096, 1, 1);

      const pcmData: Float32Array[] = [];
      processor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);
        pcmData.push(new Float32Array(inputData));
      };

      source.connect(processor);
      // 经过 0 增益节点接入 destination：既满足部分浏览器"必须连通输出"才触发采集的要求，
      // 又避免把麦克风声音直接回放到扬声器造成回声
      const silentGain = audioContext.createGain();
      silentGain.gain.value = 0;
      processor.connect(silentGain);
      silentGain.connect(audioContext.destination);

      const stopRecording = () => {
        source.disconnect();
        processor.disconnect();
        stream.getTracks().forEach((track) => {
          track.stop();
        });
        audioContext.close();

        // 合并PCM数据并转换为WAV
        const totalLength = pcmData.reduce((acc, data) => acc + data.length, 0);
        const result = new Float32Array(totalLength);
        let offset = 0;
        for (const data of pcmData) {
          result.set(data, offset);
          offset += data.length;
        }

        // 转换为Int16并添加WAV头
        const wavBuffer = encodeWAV(result, 16000);
        const audioBlob = new Blob([wavBuffer], { type: 'audio/wav' });
        processAudioH5(audioBlob);
        setIsRecording(false);
      };

      (window as any).stopH5Recording = stopRecording;
      setIsRecording(true);
      console.log('H5录音开始(WAV)');
    } catch (error) {
      console.error('H5录音失败:', error);
      Taro.showToast({ title: copy.microphoneUnavailable, icon: 'none' });
    }
  };

  // 停止录音（H5）
  const stopRecordingH5 = () => {
    if ((window as any).stopH5Recording) {
      (window as any).stopH5Recording();
      (window as any).stopH5Recording = null;
    }
  };

  // WAV编码器
  const encodeWAV = (samples: Float32Array, sampleRate: number) => {
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);

    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };

    writeString(0, 'RIFF');
    view.setUint32(4, 32 + samples.length * 2, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, samples.length * 2, true);

    let offset = 44;
    for (let i = 0; i < samples.length; i++, offset += 2) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }

    return buffer;
  };

  // 调用 Edge Function 做语音识别（小程序/H5 共用）
  const recognizeAudio = async (audioBase64: string) => {
    setIsProcessing(true);
    try {
      const { supabase } = await import('@/client/supabase');
      const { data, error } = await supabase.functions.invoke('speech-to-text', {
        body: { audioBase64, format: 'wav' }
      });

      if (error) {
        const errorMsg = await error?.context?.text?.();
        console.error('语音识别错误:', errorMsg || error?.message);
        throw new Error(copy.recognitionFailed);
      }

      if (data?.text) {
        onTextReceived(data.text);
        Taro.showToast({
          title: copy.recognitionSucceeded,
          icon: 'success',
          duration: 1500
        });
      } else {
        throw new Error(copy.noSpeech);
      }
    } catch (err) {
      console.error('处理音频失败:', err);
      Taro.showToast({
        title: err instanceof Error ? err.message : copy.recognitionFailed,
        icon: 'none',
        duration: 2500
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // 处理音频文件（小程序）
  const processAudio = async (tempFilePath: string) => {
    try {
      // 读取音频文件并转 base64
      const fileSystemManager = Taro.getFileSystemManager();
      const audioData = fileSystemManager.readFileSync(tempFilePath, 'base64') as string;
      await recognizeAudio(audioData);
    } catch (err) {
      console.error('读取录音文件失败:', err);
      Taro.showToast({ title: copy.readFailed, icon: 'none' });
    }
  };

  // 处理音频文件（H5）
  const processAudioH5 = async (audioBlob: Blob) => {
    try {
      // 将Blob转换为base64
      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve, reject) => {
        reader.onloadend = () => {
          const base64String = reader.result as string;
          // 移除 data:audio/wav;base64, 前缀
          const base64Data = base64String.split(',')[1];
          resolve(base64Data);
        };
        reader.onerror = reject;
      });

      reader.readAsDataURL(audioBlob);
      const audioData = await base64Promise;
      await recognizeAudio(audioData);
    } catch (err) {
      console.error('处理音频失败:', err);
      Taro.showToast({ title: copy.retryOrType, icon: 'none' });
    }
  };

  // 处理按钮点击
  const handlePress = () => {
    if (isRecording) {
      if (isWeApp) {
        stopRecordingWeApp();
      } else {
        stopRecordingH5();
      }
    } else {
      if (isWeApp) {
        startRecordingWeApp();
      } else {
        startRecordingH5();
      }
    }
  };

  return (
    <button
      type="button"
      onClick={handlePress}
      disabled={isProcessing}
      className={`
        w-full py-6 rounded-3xl flex items-center justify-center gap-3 leading-none text-2xl font-medium
        transition-all duration-300
        ${isRecording 
          ? 'bg-destructive text-destructive-foreground shadow-elegant scale-105' 
          : isProcessing
          ? 'bg-muted text-muted-foreground'
          : 'bg-gradient-primary text-primary-foreground shadow-soft hover:shadow-elegant'
        }
      `}
    >
      <div className={`i-mdi-microphone text-3xl ${isRecording ? 'animate-pulse' : ''}`} />
      <span>
        {isProcessing ? copy.processing : isRecording ? copy.stop : copy.start}
      </span>
    </button>
  );
}

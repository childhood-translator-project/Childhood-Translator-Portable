// 童年翻译器 - 语音合成 Edge Function
// 把 AI 生成的沟通建议合成为语音，方便家长照着说
//
// 需要配置的环境变量（Supabase Dashboard → Edge Functions → Secrets）：
//   TTS_API_KEY      必填，语音合成服务的 API Key
//   TTS_API_URL      可选，默认指向 MiniMax 国内站语音合成接口。
//                    Token Plan 订阅 Key 换成 https://api.minimax.chat/v1/t2a_v2，
//                    国际站 Key 换成 https://api.minimax.io/v1/t2a_v2
//   TTS_AUTH_HEADER  可选，鉴权头名称，默认 Authorization
//   TTS_MODEL        可选，语音模型名，默认 speech-2.8-hd
//   ALLOWED_ORIGIN   可选，CORS 允许来源，默认 *（生产环境建议收紧）

const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? '*'

const corsHeaders = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface TTSRequest {
  text: string;
  voiceId?: string;
}

interface TTSResponse {
  // mp3 音频的 base64 编码。小程序端写入本地文件后播放，H5 端直接拼 data URI
  audioBase64: string;
}

// hex 字符串转 base64（分块处理，避免长音频触发调用栈限制）
function hexToBase64(hex: string): string {
  let binary = '';
  const chunkSize = 0x8000; // 32K 字符一批
  for (let i = 0; i < hex.length; i += chunkSize * 2) {
    const chunk = hex.slice(i, i + chunkSize * 2);
    let part = '';
    for (let j = 0; j < chunk.length; j += 2) {
      part += String.fromCharCode(parseInt(chunk.slice(j, j + 2), 16));
    }
    binary += part;
  }
  return btoa(binary);
}

Deno.serve(async (req) => {
  // 处理CORS预检请求
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { text, voiceId = 'male-qn-qingse' }: TTSRequest = await req.json();

    // 验证输入
    if (!text || text.trim().length === 0) {
      return new Response(
        JSON.stringify({ error: '文本内容不能为空' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 读取上游配置
    const apiKey = Deno.env.get('TTS_API_KEY');
    if (!apiKey) {
      throw new Error('API密钥未配置，请在 Edge Function Secrets 中设置 TTS_API_KEY');
    }
    const apiUrl = Deno.env.get('TTS_API_URL') ?? 'https://api.minimax.cn/v1/t2a_v2'
    const authHeader = Deno.env.get('TTS_AUTH_HEADER') ?? 'Authorization'

    // 构建语音合成请求
    const ttsRequest = {
      model: Deno.env.get('TTS_MODEL') ?? 'speech-2.8-hd',
      text: text,
      stream: false,
      voice_setting: {
        voice_id: voiceId,
        speed: 1,
        vol: 1,
        pitch: 0,
        emotion: 'happy'
      },
      audio_setting: {
        sample_rate: 16000,
        bitrate: 128000,
        format: 'mp3',
        channel: 1
      },
      output_format: 'hex'
    };

    // 调用上游语音合成接口
    const ttsResponse = await fetch(
      apiUrl,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [authHeader]: `Bearer ${apiKey}`
        },
        body: JSON.stringify(ttsRequest)
      }
    );

    if (!ttsResponse.ok) {
      const errorText = await ttsResponse.text();
      console.error('MiniMax TTS API错误:', errorText);
      
      // 处理特定错误码
      if (ttsResponse.status === 429) {
        throw new Error('请求过于频繁，请稍后再试');
      } else if (ttsResponse.status === 402) {
        throw new Error('API额度不足，请联系管理员');
      }
      
      throw new Error(`语音合成接口调用失败: ${errorText}`);
    }

    const ttsData = await ttsResponse.json();

    // 检查响应状态
    if (ttsData.base_resp?.status_code !== 0) {
      throw new Error(ttsData.base_resp?.status_msg || 'MiniMax返回错误');
    }

    // 提取音频hex并转为base64
    const audioHex = ttsData.data?.audio;
    if (!audioHex || typeof audioHex !== 'string') {
      throw new Error('MiniMax未返回有效音频');
    }

    return new Response(
      JSON.stringify({ audioBase64: hexToBase64(audioHex) } as TTSResponse),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('语音合成时出错:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : '语音合成失败，请稍后重试'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

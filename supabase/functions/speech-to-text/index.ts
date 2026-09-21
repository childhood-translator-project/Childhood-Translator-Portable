// 童年翻译器 - 语音转文字 Edge Function
// 调用短语音识别接口，将录音转为文字
//
// 需要配置的环境变量（Supabase Dashboard → Edge Functions → Secrets）：
//   ASR_API_KEY      必填。默认（百度官方接口）时填 access_token；
//                    若同时配置了 ASR_API_SECRET，则此处填百度 API Key，函数自动换取并缓存 access_token
//   ASR_API_SECRET   可选，百度智能云的 Secret Key，与 ASR_API_KEY 配合自动换取 access_token
//   ASR_API_URL      可选，默认指向百度短语音识别接口
//   ASR_AUTH_HEADER  可选。设置后走网关模式：鉴权改为该请求头（Bearer），用于自建网关/中转
//   ALLOWED_ORIGIN   可选，CORS 允许来源，默认 *（生产环境建议收紧）

const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? '*'

const corsHeaders = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// access_token 内存缓存（百度 token 有效期一般为 30 天）
let tokenCache: { token: string; expiresAt: number } | null = null;

async function getBaiduAccessToken(apiKey: string, apiSecret: string): Promise<string> {
  const now = Date.now();
  if (tokenCache && tokenCache.expiresAt > now + 60_000) {
    return tokenCache.token;
  }

  const url = `https://aip.baidubce.com/oauth/2.0/token?grant_type=client_credentials&client_id=${encodeURIComponent(apiKey)}&client_secret=${encodeURIComponent(apiSecret)}`;
  const resp = await fetch(url);
  const data = await resp.json();

  if (!data.access_token) {
    throw new Error(`获取百度 access_token 失败: ${data.error_description || data.error || '未知错误'}`);
  }

  tokenCache = {
    token: data.access_token,
    expiresAt: now + (Number(data.expires_in) || 2592000) * 1000
  };
  return tokenCache.token;
}

interface SpeechRequest {
  audioBase64: string;
  format: 'wav' | 'm4a';
}

interface SpeechResponse {
  text: string;
}

Deno.serve(async (req) => {
  // 处理CORS预检请求
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { audioBase64, format }: SpeechRequest = await req.json();

    // 验证输入
    if (!audioBase64 || typeof audioBase64 !== 'string') {
      return new Response(
        JSON.stringify({ error: '音频数据无效' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!['wav', 'm4a'].includes(format)) {
      return new Response(
        JSON.stringify({ error: '音频格式不支持，仅支持wav和m4a' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 读取上游配置
    const apiKey = Deno.env.get('ASR_API_KEY');
    if (!apiKey) {
      throw new Error('API密钥未配置，请在 Edge Function Secrets 中设置 ASR_API_KEY');
    }
    const apiUrl = Deno.env.get('ASR_API_URL') ?? 'https://vop.baidu.com/server_api'
    // 网关模式：显式配置 ASR_AUTH_HEADER 时用请求头鉴权；默认走百度官方的 access_token 查询参数鉴权
    const authHeader = Deno.env.get('ASR_AUTH_HEADER')

    // 精确计算音频字节数
    let audioBuffer;
    try {
      const binaryString = atob(audioBase64);
      audioBuffer = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        audioBuffer[i] = binaryString.charCodeAt(i);
      }
    } catch (e) {
      console.error('Base64解码错误:', e);
      throw new Error('音频数据Base64解码失败');
    }
    
    const audioLen = audioBuffer.byteLength;

    // 构建语音识别请求（字段与百度短语音识别接口一致）
    const speechRequest = {
      format: format === 'm4a' ? 'm4a' : 'wav', // 百度支持 wav, pcm, amr, m4a
      rate: 16000,
      pid: 1537, // 1537 = 普通话（支持简单英文混合）
      cuid: 'childhood-translator-unified',
      channel: 1,
      speech: audioBase64,
      len: audioLen
    };

    // 调用上游语音识别接口
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    let requestUrl = apiUrl;
    if (authHeader) {
      headers[authHeader] = `Bearer ${apiKey}`;
    } else {
      // 百度官方协议：access_token 放查询参数
      const apiSecret = Deno.env.get('ASR_API_SECRET');
      const accessToken = apiSecret
        ? await getBaiduAccessToken(apiKey, apiSecret)
        : apiKey;
      requestUrl = `${apiUrl}${apiUrl.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(accessToken)}`;
    }

    const speechResponse = await fetch(
      requestUrl,
      {
        method: 'POST',
        headers,
        body: JSON.stringify(speechRequest)
      }
    );

    if (!speechResponse.ok) {
      const errorText = await speechResponse.text();
      console.error('语音识别API错误:', errorText);
      
      // 处理特定错误码
      if (speechResponse.status === 429) {
        throw new Error('请求过于频繁，请稍后再试');
      } else if (speechResponse.status === 402) {
        throw new Error('API额度不足，请联系管理员');
      }
      
      throw new Error(`语音识别API调用失败: ${errorText}`);
    }

    const speechData = await speechResponse.json();

    // 检查响应状态
    if (speechData.err_no !== 0) {
      console.error('语音识别错误:', speechData.err_msg);
      throw new Error(speechData.err_msg || '语音识别失败');
    }

    // 提取识别结果
    const result = speechData.result;
    if (!result || !Array.isArray(result) || result.length === 0) {
      throw new Error('未识别到有效语音内容，请重新录制');
    }

    // 返回识别的文本（取第一个结果）
    const text = result[0];

    return new Response(
      JSON.stringify({ text } as SpeechResponse),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('语音识别时出错:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : '语音识别失败，请重试或手动输入'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

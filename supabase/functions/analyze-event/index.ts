// 童年翻译器 - 事件分析 Edge Function
// 调用 MiniMax 大模型进行情绪识别、需求分析和沟通建议生成
//
// 需要配置的环境变量（Supabase Dashboard → Edge Functions → Secrets）：
//   MINIMAX_API_KEY   必填，上游服务的 API Key
//   MINIMAX_API_URL   可选，默认指向 MiniMax 国内站 OpenAI 兼容接口。
//                     Token Plan 订阅 Key 换成 https://api.minimax.chat/v1/chat/completions，
//                     国际站 Key 换成 https://api.minimax.io/v1/chat/completions
//   MINIMAX_MODEL     可选，默认 MiniMax-M2.5
//   MINIMAX_AUTH_HEADER 可选，鉴权头名称，默认 Authorization
//   ALLOWED_ORIGIN    可选，CORS 允许来源，默认 *（生产环境建议收紧）

const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? '*'

const corsHeaders = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface AnalyzeRequest {
  eventDescription: string;
}

interface AnalyzeResponse {
  severityLevel: '轻微' | '中度' | '严重';
  emotionTags: string[];
  needHint: string;
  suggestions: Array<{
    title: string;
    content: string;
  }>;
}

Deno.serve(async (req) => {
  // 处理CORS预检请求
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { eventDescription }: AnalyzeRequest = await req.json();

    // 验证输入
    if (!eventDescription || eventDescription.trim().length < 5) {
      return new Response(
        JSON.stringify({ error: '描述再详细一点,分析会更准确哦' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 读取上游配置
    const apiKey = Deno.env.get('MINIMAX_API_KEY');
    if (!apiKey) {
      throw new Error('API密钥未配置，请在 Edge Function Secrets 中设置 MINIMAX_API_KEY');
    }
    const apiUrl = Deno.env.get('MINIMAX_API_URL') ?? 'https://api.minimax.cn/v1/chat/completions'
    const authHeader = Deno.env.get('MINIMAX_AUTH_HEADER') ?? 'Authorization'

    // 构建上游请求
    const minimaxRequest = {
      model: Deno.env.get('MINIMAX_MODEL') ?? 'MiniMax-M2.5',
      messages: [
        {
          role: 'system',
          content: '你是一位经验丰富的儿童心理专家。你的任务是分析家长描述的亲子冲突事件，判断其严重程度，识别孩子的情绪和需求，并提供温和、有效的沟通建议。'
        },
        {
          role: 'user',
          content: `请分析以下亲子冲突事件，并按照JSON格式返回结果：

事件描述：${eventDescription}

请返回以下JSON格式（不要包含其他文字说明）：
{
  "severityLevel": "轻微/中度/严重",
  "emotionTags": ["情绪1", "情绪2", "情绪3"],
  "needHint": "孩子可能需要...",
  "suggestions": [
    {"title": "建议标题1", "content": "具体建议内容1"},
    {"title": "建议标题2", "content": "具体建议内容2"},
    {"title": "建议标题3", "content": "具体建议内容3"}
  ]
}

判断标准：
1. 轻微：日常小摩擦，孩子情绪波动小，易于沟通解决。
2. 中度：有明显的对立情绪，冲突持续时间较长，需要耐心引导。
3. 严重：剧烈的情绪爆发，拒绝沟通，可能涉及心理创伤或长期积怨，需要极度的温和与专业支持。

要求：
1. severityLevel：根据你的专业判断，给出严重程度。
2. emotionTags：识别2-4个孩子的核心情绪。
3. needHint：用一句话概括孩子的核心需求。
4. suggestions：提供3条具体的沟通建议。建议内容要具体、可操作，使用第一人称。
5. 反馈针对性：生成的建议应严格对应判断出的严重程度。严重程度越高，语气应越温和、越具支持性。`
        }
      ],
      temperature: 0.7,
      max_completion_tokens: 2000
    };

    // 调用上游大模型接口
    const minimaxResponse = await fetch(
      apiUrl,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [authHeader]: `Bearer ${apiKey}`
        },
        body: JSON.stringify(minimaxRequest)
      }
    );

    if (!minimaxResponse.ok) {
      const errorText = await minimaxResponse.text();
      console.error('MiniMax API错误:', errorText);
      
      // 处理特定错误码
      if (minimaxResponse.status === 429) {
        throw new Error('请求过于频繁，请稍后再试');
      } else if (minimaxResponse.status === 402) {
        throw new Error('API额度不足，请联系管理员');
      }
      
      throw new Error(`大模型接口调用失败: ${errorText}`);
    }

    const minimaxData = await minimaxResponse.json();

    // 检查响应状态（原生接口返回 base_resp；OpenAI 兼容接口无该字段，跳过检查）
    if (minimaxData.base_resp && minimaxData.base_resp.status_code !== 0) {
      throw new Error(minimaxData.base_resp.status_msg || 'MiniMax返回错误');
    }

    // 提取AI生成的内容
    const aiContent = minimaxData.choices?.[0]?.message?.content;
    if (!aiContent) {
      throw new Error('MiniMax未返回有效内容');
    }

    // 解析JSON响应
    let result: AnalyzeResponse;
    try {
      // 尝试提取JSON（可能包含在markdown代码块中）
      const jsonMatch = aiContent.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        result = JSON.parse(jsonMatch[0]);
      } else {
        result = JSON.parse(aiContent);
      }
    } catch {
      console.error('JSON解析失败:', aiContent);
      throw new Error('AI返回格式错误，请重试');
    }

    // 验证返回数据结构
    if (!result.severityLevel || !['轻微', '中度', '严重'].includes(result.severityLevel)) {
      throw new Error('严重程度数据无效');
    }
    if (!result.emotionTags || !Array.isArray(result.emotionTags) || result.emotionTags.length === 0) {
      throw new Error('情绪标签数据无效');
    }
    if (!result.needHint || typeof result.needHint !== 'string') {
      throw new Error('需求提示数据无效');
    }
    if (!result.suggestions || !Array.isArray(result.suggestions) || result.suggestions.length === 0) {
      throw new Error('沟通建议数据无效');
    }

    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('分析事件时出错:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : '分析遇到了问题，请稍后重试'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

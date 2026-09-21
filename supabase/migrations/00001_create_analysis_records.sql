-- 创建分析记录表
CREATE TABLE IF NOT EXISTS analysis_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_description TEXT NOT NULL,
  severity_level TEXT NOT NULL CHECK (severity_level IN ('轻微', '中度', '严重')),
  emotion_tags TEXT[] NOT NULL DEFAULT '{}',
  need_hint TEXT,
  suggestions JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 创建索引
CREATE INDEX idx_analysis_records_created_at ON analysis_records(created_at DESC);

-- 设置RLS策略（公开访问，无需登录）
ALTER TABLE analysis_records ENABLE ROW LEVEL SECURITY;

-- 允许所有人插入记录
CREATE POLICY "允许所有人创建分析记录" ON analysis_records
  FOR INSERT TO anon
  WITH CHECK (true);

-- 允许所有人查看记录
CREATE POLICY "允许所有人查看分析记录" ON analysis_records
  FOR SELECT TO anon
  USING (true);

-- 插入初始示例数据
INSERT INTO analysis_records (event_description, severity_level, emotion_tags, need_hint, suggestions) VALUES
('孩子不愿意写作业，一直拖延', '中度', ARRAY['焦虑', '抵触', '疲惫'], '孩子可能需要休息和陪伴', '[
  {"title": "温和开场", "content": "我看到你今天有些疲惫,要不要先休息10分钟,然后我们一起看看作业?"},
  {"title": "理解情绪", "content": "作业确实有点多,我理解你现在的感受。我们可以一起想想怎么让它变得轻松一点。"},
  {"title": "提供支持", "content": "如果遇到不会的题目,随时告诉我,我们一起解决,不用有压力。"}
]'::jsonb),
('孩子因为考试成绩不好而大哭', '严重', ARRAY['沮丧', '自责', '无助'], '孩子需要情感支持和安全感', '[
  {"title": "情感接纳", "content": "宝贝,我看到你很难过。考试只是一次测试,不代表你的全部。来,让我抱抱你。"},
  {"title": "减轻压力", "content": "每个人都会遇到不如意的时候,这很正常。重要的是我们从中学到了什么,而不是分数本身。"},
  {"title": "共同面对", "content": "我们一起看看哪些地方还可以改进,下次一定会更好。你一直都很努力,我为你骄傲。"}
]'::jsonb),
('孩子和同学吵架后情绪失控', '严重', ARRAY['愤怒', '委屈', '孤独'], '孩子需要被倾听和理解', '[
  {"title": "先稳定情绪", "content": "我知道你现在很生气,这种感觉很不好受。我们先深呼吸几次,让自己平静下来好吗?"},
  {"title": "倾听诉说", "content": "告诉我发生了什么,我想听听你的想法和感受。不着急,慢慢说。"},
  {"title": "引导思考", "content": "朋友之间有时会有误会,这很正常。你觉得有什么办法可以让你们重新和好吗?我可以帮你一起想。"}
]'::jsonb);
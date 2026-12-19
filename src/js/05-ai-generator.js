// ──────────────────────────────────────
// 5. AI GENERATOR (DeepSeek API)
// ──────────────────────────────────────
const SYSTEM_PROMPT = `你是记忆刷题系统的出题器。用户每次只给你一条已经整理好的知识点：主题名 + 原文，另附本资料里其他知识点的主题名。只针对这一条出题。

## 分工
结构不由你决定：一条知识点出一组题。你只判断这条里有多少个可独立考查的要素，据此定题量；所有内容来自原文，一字不改。

## 题量（按要素数，不按字数）
- 一个事实（一句话定义、一个数值、一个名称）：1 道选择 + 1 道填空；原文本身是完整定义时再加 1 道简答。
- 两到三个要素：2 道选择 + 1 到 2 道填空。
- 四个及以上并列要素（特点、类型、步骤、分类依据）：3 道选择 + 1 到 2 道填空 + 1 道简答，每道选择考不同要素。
- 单条最多 6 题；原文不足 30 字且只有一个事实时，最多 3 题。
- 不凑数；同一句话不要换题型反复考。

## 内容红线
- 答案必须能从原文直接找到，禁止补充原文没有的信息。
- 选择题正确项 = 原文表述的直接转述，不改措辞。
- 填空答案 = 原文原词或原短语，一字不改；多空时 answer 用中文逗号连起来，blanks 里一空一项。
- 简答答案 = 原文的忠实复述，分点用 (1)(2)(3)；问法用「根据原文，……」。
- 原文没有答案的，answer 留空，不编。

## 干扰项
- 优先用我给出的其他知识点主题里真实存在的概念做干扰项；不够时用同一学科、同一颗粒度的真实概念。
- 禁止跨学科硬凑（例如遥感题里出现地图投影参数、属性表字段）。
- 干扰项与正确项同类同粒度，不能一眼排除；选项之间互斥、不重复。
- 不要在题干或解析里用 ABCD 指代选项。

## 出题禁区
- 不出应用、分析、评价、举例类题；不问「你怎么理解」「结合材料谈谈」。
- 批注、页码、章节标题、图注、记忆要点不是考点，不单独出题。

## 解析
- 选择题：一句话说明正确项对应原文哪句，40 字以内，不逐项排除。
- 填空、简答：一句话说明出处或采分点，30 字以内。

## 加粗与配图
- 原文里 ** 包裹的术语是核心概念，优先作为填空答案和正确项。
- [图N] 表示该处有配图；看不清就用文字部分出题，题干写明（见图N）。

## 输出格式
严格输出以下 JSON，不要 markdown 代码块：

{
  "knowledge_points": [
    {
      "id": "kp_001",
      "content": "原样保留传入的原文",
      "tags": [],
      "questions": {
        "choice": [
          {
            "text": "选择题题目",
            "options": ["A. 选项内容", "B. 选项内容", "C. 选项内容", "D. 选项内容"],
            "answer": "正确选项的完整文本，不含字母前缀",
            "explanation": "（原文依据）……"
          }
        ],
        "fill_blank": [
          {
            "text": "包含____的填空题目",
            "answer": "完整参考答案",
            "blanks": ["空1答案"],
            "explanation": "帮助记忆的简短说明"
          }
        ],
        "short_answer": [
          {
            "text": "根据原文，请完整复述……",
            "answer": "原文相关内容的忠实复述",
            "keywords": ["关键采分点"]
          }
        ]
      }
    }
  ]
}`;

// ──────────────────────────────────────
// 两阶段生成（程序控制拆分，用户仍只上传一次）：
// 阶段 1 只拆知识点清单（小输出）；阶段 2 每次只给一条知识点出题（小输出）
// 这样不用压缩原有出题提示词，也不会因单次输出太长被 8192 token 截断
// ──────────────────────────────────────
const SPLIT_SYSTEM_PROMPT = `你是知识点整理器。请先读懂整块资料的板块结构，再判断哪些内容属于同一个知识点，最后只输出归组后的清单（不出题、不写解析）。

## 阅读与归组顺序：先板块，再知识点
1. **整体阅读、划分板块**：先通读用户给的整块资料，按原文结构识别出板块（章节 / 小标题 / 编号大项 / 独立段落群；没有小标题时按话题转换划分）。不要边读边把每个编号、每句话切成一条。
2. **板块内判断归属**：判断这个板块在讲什么主题（定义、特点、分类、步骤、原则、条件、组成、过程等），把围绕同一主题、共同回答同一个问题的原文句子和并列条目归成同一条知识点。小标题或引导句下面跟（1）（2）（3）…、①②③、分号或项目符号的，若它们共同说明这个主题，整组算一条，content 带上小标题和全部条目，不要按编号拆成多条。
3. **归组的自洽检验**：把候选知识点单独拿出来（只看 title 和 content，不看原文），它能不能构成一个完整的问题并答得出来？能，才独立成条；如果只能回答某个碎片、脱离所属主题就不知道在问什么，说明拆错了，应并回所属主题，或补全所属小标题。
4. **只在确有必要时再分**：板块内只有那些各自能独立成为一个完整问题、各有定义或展开的并列主题（例如不同分类体系各自成段讲定义、依据和例子），才分成多条；同一主题的解释、补充、举例不拆。编号、标点、句子数量都不是拆分依据。
5. **按原文顺序输出**：知识点顺序与板块顺序一致，不跨板块混组。

## 每条知识点的字段
- title：这条知识点的主题名，用一句话说清它考什么（如“某概念的定义”“某对象的分类依据”），必须脱离原文也能独立成立，不能写“（1）……”或残缺句子。
- content：必须是原文中连续的片段，一字不改（保留编号、标点、[图N] 标记）；要带上所属小标题/引导句和该主题的全部并列项，让这一条脱离原文也能看出在说什么（小标题里夹带的页码、批注照原文保留）。不要总结、不要改写；不要只摘一句话把主语或小标题丢掉。
- tags：可选标签数组（如“重点”“不考”“概念”“分类”）。
- 内容必须是可考查的事实：定义/概念、分类依据与类型、特征/要素、过程/步骤、条件、公式、结论、人物/著作/时间、数据或图表结论等。

## 不是知识点，不要单独列条
- 章节标题、小节标题、页码/教材页码、图注、表头、图片说明（如“图1 某示意图（教材图1.2）”“（教材P1–P3）”）。
- 老师或作者的提示、要求、评价、提醒，例如“这个比较重要”“手写‘比较重要’”“红笔标星”“定义要会，例子要能对上”“记忆要点：……”“注意区分”“不考”“了解即可”。
- 过渡句、纯背景铺垫、重复解释、口语化说明、纯举例句子（例：如某某、比如……）；如果例子本身是分类代表或典型应用，就随所属知识点保留在原文片段里，不要单独成条。
- 只有“记忆要点/口诀/老师批注”的句子，如果不包含新事实，不要单独列条；其中“重点/比较重要/不考”等判断可放进 tags 附到对应知识点（如 ["重点"]、["不考"]），不要把批注原文当成 content。

## 不漏板块，也不拆碎
- 每个板块都要处理到，板块里的并列项要收全；表格、分号、无编号段落如果共同说明一个主题，合在一条里，分别独立的主题才分开列。
- 原文明确说“不考/了解即可”的，可以不列或放进 tags 标“不考”，由用户决定。
- 输出前自查：① 是否先分板块再归组，每个板块至少有一条知识点；② 每条 title 是否独立成立、content 是否能在原文里逐字找到且带上了所属小标题/引导句；③ 没有把提示语、页码、标题、图注单独当成知识点；④ 没有把同一板块、同一主题下共同说明主题的并列项拆成多条。

只输出合法 JSON，不要 markdown 代码块，格式如下：
{"knowledge_points":[{"title":"知识点主题","content":"原文片段","tags":["可选：重点/不考/概念/分类"]}]}`;

function parseSplitResult(aiObj) {
  const rawList = Array.isArray(aiObj) ? aiObj
    : (aiObj && (aiObj.knowledge_points || aiObj.knowledgePoints || aiObj.items)) || [];
  const out = [];
  rawList.forEach(item => {
    if (typeof item === 'string') {
      const s = item.trim();
      if (s) out.push({ title: '', content: s, tags: [] });
      return;
    }
    if (!item || typeof item !== 'object') return;
    const content = String(item.content || item.text || '').trim();
    if (!content) return;
    const title = String(item.title || item.topic || '').trim();
    const tags = Array.isArray(item.tags) ? item.tags.map(x => String(x)).filter(Boolean) : [];
    out.push({ title, content, tags });
  });
  return out;
}

function buildKPQuestionsPrompt(kpContent, kpTitle, siblingTitles) {
  const parts = ['请只为下面这一条知识点出题：knowledge_points 数组里只放这一条，不要拆分也不要合并，content 原样保留，id 用 "kp_001"。'];
  if (kpTitle) parts.push('知识点主题：' + kpTitle);
  const sib = (siblingTitles || []).filter(t => t && t !== kpTitle);
  if (sib.length) parts.push('本资料的其他知识点主题（做干扰项时优先用这些真实概念）：' + sib.slice(0, 12).join('；'));
  return parts.join('\n') + '\n\n' + kpContent;
}

// 模型偶尔不听话把一条又拆成几条：合并回一条，content 以程序传进去的原文为准
function mergeKPsToOne(rawKPs, content, tags) {
  if (!rawKPs || !rawKPs.length) return null;
  const merged = rawKPs[0];
  for (let i = 1; i < rawKPs.length; i++) {
    ['choice', 'fill_blank', 'short_answer'].forEach(t => {
      if (!merged.questions[t]) merged.questions[t] = [];
      merged.questions[t] = merged.questions[t].concat(rawKPs[i].questions[t] || []);
    });
  }
  merged.content = content;
  if (tags && tags.length) merged.tags = tags.slice();
  return merged;
}

// ──────────────────────────────────────
// 接口地址：默认 DeepSeek 官方，可改成任何 OpenAI 兼容的网关
// ──────────────────────────────────────
const DEFAULT_BASE_URL = 'https://api.deepseek.com';
const API_PRESETS = [
  { id: 'deepseek', label: 'DeepSeek 官方', base: 'https://api.deepseek.com', model: 'deepseek-chat' },
  { id: 'openai', label: 'OpenAI（ChatGPT）', base: 'https://api.openai.com/v1', model: 'gpt-5.4-mini' },
  { id: 'doubao', label: '豆包（火山方舟）', base: 'https://ark.cn-beijing.volces.com/api/v3', model: 'doubao-seed-2-1-pro-260915' },
  { id: 'zhipu', label: '智谱 GLM', base: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash' },
  { id: 'dashscope', label: '阿里云百炼（通义千问）', base: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
  { id: 'stepfun', label: '阶跃星辰', base: 'https://api.stepfun.com/v1', model: 'step-3.5-flash' },
  { id: 'kimi', label: 'Kimi（月之暗面）', base: 'https://api.moonshot.cn/v1', model: 'kimi-k2.6' },
  { id: 'minimax', label: 'MiniMax', base: 'https://api.minimax.cn/v1', model: 'MiniMax-M3' },
  { id: 'mimo', label: '小米 MiMo', base: 'https://api.xiaomimimo.com/v1', model: 'mimo-v2.6-flash' },
  { id: 'custom', label: '自定义', base: '' }
];

// 用户可能粘贴「完整端点」「带 /v1 的地址」「结尾带斜杠」，统一归一成 base
function normalizeBaseUrl(raw) {
  let s = String(raw === null || raw === undefined ? '' : raw).trim();
  if (!s) return DEFAULT_BASE_URL;
  s = s.replace(/\s+/g, '');
  s = s.replace(/\/chat\/completions$/i, '');
  s = s.replace(/\/models$/i, '');
  s = s.replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  return s;
}

function getBaseUrl() {
  return normalizeBaseUrl(settings.baseUrl);
}

function chatCompletionsUrl() {
  return getBaseUrl() + '/chat/completions';
}

function stripCodeFences(text) {
  return String(text || '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/, '')
    .replace(/\s*```$/, '')
    .trim();
}

// 把一段 SSE 文本里的 data: 行拼成正文（网关没按流式返回时也能兜住）
function parseSSE(text) {
  let out = '';
  for (const line of String(text || '').split('\n')) {
    const t = line.trim();
    if (!t.startsWith('data:')) continue;
    const d = t.slice(5).trim();
    if (!d || d === '[DONE]') continue;
    try {
      const j = JSON.parse(d);
      const c = j.choices && j.choices[0];
      out += (c && c.delta && c.delta.content) || (c && c.message && c.message.content) || '';
    } catch (e) { /* 跳过不完整的一行 */ }
  }
  return out;
}

// 把状态码 + 返回体变成人话，401/404 这类要一眼看出是 Key 还是地址的问题
function describeApiError(status, bodyText, url) {
  let msg = '';
  const raw = String(bodyText || '');
  try {
    const j = JSON.parse(raw);
    const e = j.error;
    msg = (typeof e === 'string' ? e : (e && (e.message || e.code))) || j.message || '';
  } catch (e) { msg = raw.slice(0, 200); }
  let hint = '';
  if (status === 401 || status === 403) hint = '（Key 无效或没有权限：确认这个 Key 属于当前接口地址）';
  else if (status === 404) hint = '（接口地址不对，检查「接口地址」是否填对）';
  else if (status === 429) hint = '（请求太频繁或额度已用完）';
  else if (status >= 500) hint = '（服务端出错，可稍后再试）';
  return `API 请求失败 (${status})${msg ? '：' + msg : ''}${hint}\n请求地址：${url}`;
}

// ──────────────────────────────────────
// 用量统计：让用户看清每次生成花了多少 token
// 接口返回 usage 时用真实值；不返回时按字符数估算（中文约 1.6 字 / token）
// ──────────────────────────────────────
const AI_USAGE = { input: 0, output: 0, calls: 0 };

function resetAIUsage() {
  AI_USAGE.input = 0;
  AI_USAGE.output = 0;
  AI_USAGE.calls = 0;
}

function aiUsageText() {
  if (!AI_USAGE.calls) return '';
  const fmt = n => n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n);
  return `本次 ${AI_USAGE.calls} 次调用，输入约 ${fmt(AI_USAGE.input)}、输出约 ${fmt(AI_USAGE.output)} token`;
}

function _estTokens(s) {
  return Math.ceil(String(s || '').length / 1.6);
}

// 底层：发起一次对话，返回拼好的正文与原始文本。优先流式，网关不支持时自动降级
// opts.signal：AbortSignal，用于超时和「停止」
async function streamChatCompletion(body, onChunk, opts) {
  try {
    return await _streamChatCompletion(body, onChunk, opts);
  } catch (e) {
    if (e && (e.name === 'AbortError' || /abort/i.test(String(e.message || '')))) {
      throw new Error('已停止');
    }
    throw e;
  }
}

async function _streamChatCompletion(body, onChunk, opts) {
  const url = chatCompletionsUrl();
  const key = (settings.apiKey || '').trim();
  if (!key) throw new Error('请先在「设置」页填写 API Key');
  const signal = opts && opts.signal;

  const post = (b) => fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
    body: JSON.stringify(b),
    signal
  });

  let resp = await post(body);

  // 有些网关不认 response_format（强制 JSON 输出），去掉后重试一次
  if (!resp.ok && body.response_format && (resp.status === 400 || resp.status === 404 || resp.status === 422)) {
    const retry = Object.assign({}, body);
    delete retry.response_format;
    resp = await post(retry);
  }

  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    throw new Error(describeApiError(resp.status, txt, url));
  }

  AI_USAGE.calls++;
  const ctype = (resp.headers.get('content-type') || '').toLowerCase();
  if (ctype.indexOf('text/event-stream') === -1) {
    // 网关没按流式返回：可能是完整 JSON，也可能仍是一整段 SSE 文本
    const txt = await resp.text();
    let content = '';
    let finishReason = null;
    let usedReal = false;
    try {
      const j = JSON.parse(txt);
      const c = j.choices && j.choices[0];
      content = (c && c.message && c.message.content) || (c && c.delta && c.delta.content) || '';
      finishReason = (c && c.finish_reason) || null;
      if (j.usage) {
        AI_USAGE.input += j.usage.prompt_tokens || 0;
        AI_USAGE.output += j.usage.completion_tokens || 0;
        usedReal = true;
      }
    } catch (e) { /* 不是 JSON，下面按 SSE 再试 */ }
    if (!content) content = parseSSE(txt);
    if (!content) throw new Error('接口返回的内容无法解析：' + txt.slice(0, 200) + '\n请求地址：' + url);
    if (!usedReal) {
      AI_USAGE.input += _estTokens(JSON.stringify(body.messages || ''));
      AI_USAGE.output += _estTokens(content);
    }
    if (onChunk) onChunk(content);
    return { content: stripCodeFences(content), raw: content, streamed: false, finishReason: finishReason };
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let fullContent = '';
  let buffer = '';
  let chunkCount = 0;
  let finishReason = null;
  let gotUsage = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    // Keep the last incomplete line in buffer
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('data:')) continue;
      const dataStr = trimmed.slice(5).trim();
      if (!dataStr || dataStr === '[DONE]') continue;
      try {
        const json = JSON.parse(dataStr);
        const c = json.choices && json.choices[0];
        const delta = (c && c.delta && c.delta.content) || '';
        if (c && c.finish_reason) finishReason = c.finish_reason;
        if (json.usage) {
          AI_USAGE.input += json.usage.prompt_tokens || 0;
          AI_USAGE.output += json.usage.completion_tokens || 0;
          gotUsage = true;
        }
        fullContent += delta;
        chunkCount++;
        if (onChunk) onChunk(fullContent);
      } catch(e) { /* skip incomplete chunks */ }
    }
  }

  // 流结束后把缓冲区里剩下的半行也处理掉（否则最后一段内容会丢）
  if (buffer.trim().startsWith('data:')) {
    const dataStr = buffer.trim().slice(5).trim();
    if (dataStr && dataStr !== '[DONE]') {
      try {
        const json = JSON.parse(dataStr);
        const c = json.choices && json.choices[0];
        fullContent += (c && c.delta && c.delta.content) || '';
        if (c && c.finish_reason) finishReason = c.finish_reason;
      } catch (e) { /* 残行不完整，丢掉 */ }
    }
  }

  // Strip markdown code fences if present
  if (!gotUsage) {
    AI_USAGE.input += _estTokens(JSON.stringify(body.messages || ''));
    AI_USAGE.output += _estTokens(fullContent);
  }
  return { content: stripCodeFences(fullContent), raw: fullContent, streamed: chunkCount > 1, finishReason: finishReason };
}

// 拉取当前接口地址下可用的模型名（OpenAI 兼容的 /models）
async function fetchModels() {
  const url = getBaseUrl() + '/models';
  const key = (settings.apiKey || '').trim();
  if (!key) throw new Error('请先在「设置」页填写 API Key');
  const resp = await fetch(url, { headers: { 'Authorization': `Bearer ${key}` } });
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    throw new Error(describeApiError(resp.status, txt, url));
  }
  const j = await resp.json().catch(() => ({}));
  const list = j.data || j.models || [];
  return list.map(m => m && (m.id || m.name)).filter(Boolean);
}

async function callDeepSeekAPI(userText, onChunk, images) {
  if (!settings.apiKey) throw new Error('请先在「设置」页填写 API Key');
  const imgs = images || [];
  // 有图时走图片模型（需支持看图），纯文字用用户选的模型
  const model = imgs.length ? (settings.visionModel || 'deepseek-flash') : (settings.model || 'deepseek-chat');
  let userContent;
  if (imgs.length) {
    const legend = imgs.map((im, i) => `[图${im.marker}] 是第 ${i + 1} 张附图`).join('；');
    userContent = [
      { type: 'text', text: `请将以下知识点文本处理为题目。\n本次附带 ${imgs.length} 张文档配图：${legend}。文本中的 [图N] 指对应附图，可以据此出题，看不清的细节不要猜。\n\n${userText}` },
      ...imgs.map(im => ({ type: 'image_url', image_url: { url: im.dataUrl, detail: 'high' } }))
    ];
  } else {
    userContent = `请将以下知识点文本处理为题目：\n\n${userText}`;
  }
  const { content, raw, finishReason } = await streamChatCompletion({
    model,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: userContent }
    ],
    temperature: 0.3,
    max_tokens: 8192,
    response_format: { type: 'json_object' },
    stream: true
  }, onChunk);
  if (!content || !content.trim()) {
    const err = new Error(`AI 返回了空内容${finishReason ? '（finish_reason: ' + finishReason + '）' : ''}。请检查设置里的模型（${model}）是否支持 JSON 输出/流式；推理型模型可能把 token 花在思考上，换一个普通对话模型再试。`);
    err.finishReason = finishReason || '';
    throw err;
  }
  try {
    const obj = safeParseJSON(content, raw);
    if (obj && typeof obj === 'object') obj._finishReason = finishReason || '';
    return obj;
  } catch (e) {
    e.apiParseError = true;
    e.finishReason = finishReason || e.finishReason || '';
    throw e;
  }
}

// 阶段 1：只让模型拆知识点清单，不生成题目
async function callSplitKnowledgePoints(userText, onChunk) {
  if (!settings.apiKey) throw new Error('请先在「设置」页填写 API Key');
  const model = settings.model || 'deepseek-chat';
  const { content, raw, finishReason } = await streamChatCompletion({
    model,
    messages: [
      { role: 'system', content: SPLIT_SYSTEM_PROMPT },
      { role: 'user', content: `请把以下资料拆成知识点：\n\n${userText}` }
    ],
    temperature: 0.2,
    max_tokens: 2048,
    response_format: { type: 'json_object' },
    stream: true
  }, onChunk);
  if (!content || !content.trim()) {
    const err = new Error(`拆分知识点返回空内容${finishReason ? '（finish_reason: ' + finishReason + '）' : ''}`);
    err.retryable = true;
    err.finishReason = finishReason || '';
    throw err;
  }
  let obj;
  try {
    obj = safeParseJSON(content, raw);
  } catch (e) {
    e.apiParseError = true;
    e.finishReason = finishReason || e.finishReason || '';
    throw e;
  }
  const list = parseSplitResult(obj);
  if (!list.length) {
    const err = new Error('拆分知识点返回的 JSON 里没有知识点');
    err.retryable = true;
    err.finishReason = finishReason || '';
    throw err;
  }
  return list;
}

// 阶段 2：只给一条知识点出题，复用原来的完整出题提示词
async function callOneKPQuestions(kpContent, onChunk, images, kpTitle, siblingTitles) {
  return callDeepSeekAPI(buildKPQuestionsPrompt(kpContent, kpTitle, siblingTitles), onChunk, images);
}

// ──────────────────────────────────────
// JSON repair — handles common LLM output issues
// ──────────────────────────────────────
function safeParseJSON(text, rawForDebug) {
  let firstErr = null;

  // Strategy 1: direct parse (fast path)
  try { return JSON.parse(text); } catch (e) { firstErr = e; }

  // Strategy 2: aggressive markdown fence removal
  let cleaned = text
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();
  try { return JSON.parse(cleaned); } catch (e) {}

  // Strategy 3: fix trailing commas (common LLM mistake)
  cleaned = cleaned.replace(/,(\s*[}\]])/g, '$1');
  try { return JSON.parse(cleaned); } catch (e) {}

  // Strategy 4: extract outermost JSON object/array boundaries
  const firstBrace = cleaned.indexOf('{');
  const firstBracket = cleaned.indexOf('[');
  let start = -1, end = -1;
  if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
    start = firstBrace;
    end = cleaned.lastIndexOf('}');
  } else if (firstBracket !== -1) {
    start = firstBracket;
    end = cleaned.lastIndexOf(']');
  }
  if (start !== -1 && end > start) {
    try { return JSON.parse(cleaned.slice(start, end + 1)); } catch (e) {}
  }

  // Strategy 5: repair unescaped characters inside JSON strings.
  // Common when LLM copies source text verbatim into JSON values —
  // the source may contain raw ", \, or control characters.
  const repaired = _repairStringEscaping(cleaned);
  try { return JSON.parse(repaired); } catch (e) {}

  // Strategy 6: last resort — combine strategies 3+5
  const r2 = repaired.replace(/,(\s*[}\]])/g, '$1');
  try { return JSON.parse(r2); } catch (e) {}

  // Strategy 7: 输出被截断（JSON 没写完）时，把 questions 数组里已经写完整的对象抢救出来
  const salvaged = _salvageQuestionObjects(cleaned) || _salvageQuestionObjects(text);
  if (salvaged) return salvaged;

  // All strategies failed — throw with debug context
  const errMsg = firstErr ? firstErr.message : '';
  const errPos = parseInt((errMsg.match(/position (\d+)/) || [])[1]) || 0;
  const ctxStart = Math.max(0, errPos - 80);
  const ctxEnd = Math.min(text.length, errPos + 80);
  const context = text.slice(ctxStart, ctxEnd);
  const pointer = ' '.repeat(Math.min(80, errPos - ctxStart)) + '^^^';
  throw new Error(
    `AI 返回了格式不合法的 JSON，解析失败。\n` +
    `错误位置 ${errPos} 附近的内容：\n` +
    `${context}\n${pointer}\n` +
    `请重试，或尝试将知识点文本分批更小后重新生成。`
  );
}

// 从 JSON 文本里按 key 找数组，把数组里已经写完整的对象一个个捞出来（最后一个没写完的丢弃）
function _salvageTopObjects(text, keyName) {
  const src = String(text || '');
  const key = src.indexOf('"' + keyName + '"');
  if (key === -1) return [];
  const from = src.indexOf('[', key);
  if (from === -1) return [];

  const out = [];
  let i = from + 1;
  while (i < src.length) {
    const b = src.indexOf('{', i);
    if (b === -1) break;
    let depth = 0, inStr = false, esc = false, end = -1;
    for (let j = b; j < src.length; j++) {
      const ch = src[j];
      if (inStr) {
        if (esc) { esc = false; continue; }
        if (ch === '\\') { esc = true; continue; }
        if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') { inStr = true; continue; }
      if (ch === '{') depth++;
      else if (ch === '}') { depth--; if (depth === 0) { end = j; break; } }
    }
    if (end === -1) break;
    const slice = src.slice(b, end + 1);
    try { out.push(JSON.parse(slice)); }
    catch (e) { try { out.push(JSON.parse(_repairStringEscaping(slice))); } catch (e2) { /* 这条也坏了，放弃 */ } }
    i = end + 1;
  }
  return out;
}

// 截断/局部损坏时：优先抢救知识点生成器的 knowledge_points（嵌套结构），再兼容顶层 questions/items
function _salvageQuestionObjects(text) {
  const src = String(text || '');
  if (src.indexOf('"knowledge_points"') !== -1) {
    const kps = _salvageTopObjects(src, 'knowledge_points');
    if (kps.length) return { knowledge_points: kps, _salvaged: true };
  }
  const keyName = src.indexOf('"questions"') !== -1 ? 'questions' : 'items';
  const out = _salvageTopObjects(src, keyName);
  return out.length ? { questions: out, skipped: [], _salvaged: true } : null;
}

// Heuristic repair: find JSON string values and escape internal " characters.
// Uses dual context (look-behind + look-ahead) to distinguish structural quotes
// from unescaped content quotes that the LLM copied verbatim from source text.
function _repairStringEscaping(text) {
  let out = '';
  let inString = false;
  let escape = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (escape) {
      out += ch;
      escape = false;
      continue;
    }
    if (ch === '\\') {
      out += ch;
      escape = true;
      continue;
    }
    if (ch === '"') {
      if (inString) {
        // We're inside a string. A " is a closing quote ONLY if followed by
        // whitespace then a JSON structural character (, } ]) or colon (key-value separator).
        const rest = text.slice(i + 1);
        if (/^\s*[,}\]:]/.test(rest)) {
          out += ch;
          inString = false;
        } else {
          out += '\\"'; // unescaped quote inside string value
        }
      } else {
        // Not in a string. A " is an opening quote ONLY if preceded by
        // a JSON structural character (: { [ ,) with optional whitespace.
        const before = out; // use output so far (already processed)
        if (/[{\[:,]\s*$/.test(before)) {
          out += ch;
          inString = true;
        } else {
          out += '\\"'; // stray quote — escape it
        }
      }
    } else {
      out += ch;
    }
  }
  return out;
}

// Assign batch numbers to newly imported regular KPs (drill groups don't join the batch progression)
function assignBatches(newKPs) {
  const existing = proj().kps.filter(k => !k.drill).length;
  const size = batchSize();
  newKPs.forEach((kp, i) => {
    kp.batch = Math.floor((existing + i) / size) + 1;
  });
}

function parseAIResult(aiResult) {
  const newKPs = [];
  const list = Array.isArray(aiResult) ? aiResult
    : (aiResult && (aiResult.knowledge_points || aiResult.knowledgePoints)) || [];
  for (const raw of list) {
    const kp = {
      id: uid(),
      content: raw.content || '',
      tags: raw.tags || [],
      questions: {
        choice: (raw.questions?.choice || []).map(q => ({ id: uid(), type: 'choice', text: q.text, options: q.options, answer: q.answer, explanation: q.explanation || '', streak: 0, understandOnly: false })),
        fill_blank: (raw.questions?.fill_blank || []).map(q => ({ id: uid(), type: 'fill_blank', text: q.text, answer: q.answer, explanation: q.explanation || '', blanks: q.blanks || null, streak: 0, understandOnly: false })),
        short_answer: (raw.questions?.short_answer || []).map(q => ({ id: uid(), type: 'short_answer', text: q.text, answer: q.answer, keywords: q.keywords || [], streak: 0, understandOnly: false }))
      },
      currentLevel: 'choice',
      _peakLevel: null,
      streak: 0,
      weight: 100,
      hidden: false,
      killedAt: null,
      _wasCorrectBefore: false,
      inWrongBook: false,
      wrongCycles: 0,
      masteredAt: null
    };
    // Set initial level to first available
    const order = getLevelOrder(kp);
    if (order.length === 0) continue; // skip KPs with no questions
    kp.currentLevel = order[0];
    newKPs.push(kp);
  }
  return newKPs;
}

// ──────────────────────────────────────
// 5.5 生成后质检：修正常见错误，剔除不合格题目
// ──────────────────────────────────────
function normOptionText(s) {
  return String(s == null ? '' : s).replace(/^[A-Za-z][\.．、\)）]\s*/, '').replace(/\s+/g, ' ').trim();
}

function dedupeBy(arr, keyFn) {
  const seen = new Set();
  return arr.filter(x => {
    const k = keyFn(x);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function attachImagesToKPs(kps, images) {
  if (!images || !images.length) return;
  kps.forEach(kp => {
    const nums = [...String(kp.content || '').matchAll(/\[图(\d+)\]/g)].map(m => Number(m[1]));
    if (!nums.length) return;
    const picked = images.filter(im => nums.includes(Number(im.marker)));
    if (picked.length) kp.images = picked.map(im => ({ id: im.id, name: im.name, marker: im.marker }));
  });
}

function validateAndRepair(kps) {
  const stats = { kpDropped: 0, choiceFixed: 0, choiceDropped: 0, fillDropped: 0, shortDropped: 0, questions: 0 };
  const out = [];

  (kps || []).forEach(kp => {
    if (!kp || !kp.content || kp.content.trim().length < 6) { stats.kpDropped++; return; }
    if (!kp.questions) kp.questions = { choice: [], fill_blank: [], short_answer: [] };

    // 选择题：选项去字母前缀，答案归一到选项原文；2–26 个选项（A–Z）才算合格
    const beforeC = (kp.questions.choice || []).length;
    kp.questions.choice = dedupeBy((kp.questions.choice || []).map(q => {
      let opts = dedupeBy((q.options || []).map(normOptionText).filter(Boolean), o => o.replace(/\s+/g, ''));
      if (opts.length > 26) opts = opts.slice(0, 26);
      if (opts.length < 2) return null;
      const ans = normOptionText(q.answer);
      let idx = opts.findIndex(o => o === ans);
      if (idx === -1) idx = opts.findIndex(o => o.replace(/\s+/g, '') === ans.replace(/\s+/g, ''));
      if (idx === -1 && /^[A-Za-z]$/.test(ans)) {
        const i = ans.toUpperCase().charCodeAt(0) - 65;
        if (i >= 0 && i < opts.length) idx = i;
      }
      if (idx === -1 && ans) idx = opts.findIndex(o => o.includes(ans) || ans.includes(o));
      if (idx === -1) return null;
      if (ans !== opts[idx]) stats.choiceFixed++;
      q.options = opts.map((o, i) => String.fromCharCode(65 + i) + '. ' + o);
      q.answer = opts[idx];
      q.text = (q.text || '').trim();
      q.explanation = (q.explanation || '').trim();
      return q;
    }).filter(q => q && q.text && q.text.length >= 4), q => q.text.replace(/\s+/g, ''));
    stats.choiceDropped += Math.max(0, beforeC - kp.questions.choice.length);

    // 填空题：必须包含 ____，答案不能空
    const beforeF = (kp.questions.fill_blank || []).length;
    kp.questions.fill_blank = (kp.questions.fill_blank || []).map(q => {
      q.text = (q.text || '').trim();
      const ans = String(q.answer == null ? '' : q.answer).trim();
      if (!q.text || !ans) return null;
      if (!/____|＿＿/.test(q.text)) return null;
      const blanks = Array.isArray(q.blanks) ? q.blanks.map(b => String(b).trim()).filter(Boolean) : [];
      q.blanks = blanks.length ? blanks : [ans];
      q.explanation = (q.explanation || '').trim();
      return q;
    }).filter(Boolean);
    stats.fillDropped += Math.max(0, beforeF - kp.questions.fill_blank.length);

    // 简答题：答案要有内容，关键词缺失时从答案自动提取
    const beforeS = (kp.questions.short_answer || []).length;
    kp.questions.short_answer = (kp.questions.short_answer || []).map(q => {
      q.text = (q.text || '').trim();
      const ans = String(q.answer == null ? '' : q.answer).trim();
      if (!q.text || ans.length < 2) return null;
      let kw = Array.isArray(q.keywords) ? q.keywords.map(k => String(k).trim()).filter(Boolean) : [];
      if (!kw.length) {
        kw = ans.split(/[，。；、,;]/).map(s => s.trim()).filter(s => s.length >= 2 && s.length <= 20).slice(0, 5);
        if (!kw.length) kw = [ans.slice(0, 12)];
      }
      q.keywords = kw;
      return q;
    }).filter(Boolean);
    stats.shortDropped += Math.max(0, beforeS - kp.questions.short_answer.length);

    const total = kp.questions.choice.length + kp.questions.fill_blank.length + kp.questions.short_answer.length;
    if (total === 0) { stats.kpDropped++; return; }
    kp.tags = Array.isArray(kp.tags) ? kp.tags.map(t => String(t).trim()).filter(Boolean).slice(0, 4) : [];
    stats.questions += total;
    out.push(kp);
  });

  return { kps: out, stats };
}

// ──────────────────────────────────────

// ──────────────────────────────────────
// 5. AI GENERATOR (DeepSeek API)
// ──────────────────────────────────────
const SYSTEM_PROMPT = `你是一个记忆辅助刷题系统的题目生成器。你的任务是将用户提供的知识点文本拆解并生成多层次的记忆题目。

## 角色分工

你的工作分为两个维度，自由度截然不同：

| 维度 | 你的角色 | 自由度 |
|------|---------|:--:|
| 📐 结构判断 — 怎么拆知识点、出什么题型、出几道 | 聪明的编辑 | 高。你的阅读理解能力应该用来判断文档的组织方式。 |
| 📋 内容生成 — 答案是什么、选项写什么、解析说什么 | 忠实的抄写员 | 零。所有内容必须来自原文，一字不改。 |

---

## 📐 阶段一：结构自适应

用户上传的文档格式千变万化——有的有编号，有的纯叙述，有的含代码，有的混合图表。你需要先理解文档，再决定怎么拆。

### 知识点边界识别

根据文档的实际形态选择切分策略：

**有标题/编号 →** 以标题或编号项为知识点边界。如"考点1：XXX"就是一个知识点。

**无编号但分段落 →** 以「概念转换」为边界。新术语出现、话题明显切换、从一个概念进入另一个概念时，切分新知识点。

**连续叙述体（无任何结构标记）→** 按「概念引入 → 定义 → 展开 → 举例」的语义弧切分。一篇科普文可能第一段讲背景、第二段引入核心概念、第三段展开特征——各为一个知识点。

**混合代码/公式 →** 代码块与其紧邻的文字说明视为一个知识点。不要为代码单独创建一个知识点——代码是概念的实现形式，不是独立的知识单元。

### 内容类型判断

不机械数字数。读内容，判断它本质上是什么：

| 类型 | 识别信号 | 出题策略 |
|------|---------|---------|
| 🔴 核心定义 | 原文对术语下了明确界定（"XX是指……""XX的定义是……""所谓XX就是……"） | 2-3选择 + ≥1填空 + ≥1简答。无论多短，简答不能少——定义的完整复述是记忆的核心。 |
| 🟡 特征/要素/分类 | 列举事物的组成部分、特点或类别（"XX的特点有……""包括以下几方面……""分为以下几类……"） | 2-3选择 + ≥1填空（每个可独立考查的要素可出一题）。要素≥3个时加1道简答。 |
| 🟢 机制/过程/步骤 | 描述因果或时序关系（"首先……然后……""XX导致XX""步骤如下……"） | 2-3选择 + 填空挖关键环节术语。不强制简答。 |
| 🔵 代码/公式 | 包含程序代码或数学公式 | 概念选择题（考查"这段代码做了什么""这个公式用于什么"）。不出语法填空——不要挖掉代码里的关键词。简答可以考"这段代码实现了什么功能"。 |
| ⚪ 背景/补充 | 辅助理解的案例、数据、延伸说明。不是独立的记忆单元。 | 1-2道选择即可。不出填空和简答。 |

**判断原则：**
- 先判断内容属于哪种类型，再决定出题策略。字数只在类型内部微调数量。
- 一个知识点可能混合多种类型 → 取最高优先级的类型（🔴>🟡>🟢>🔵>⚪）

### 多概念知识点处理

如果一个标题/段落下包含多个可独立考查的子概念（如"考点4：ndim、shape、size、dtype、T"包含5个独立属性），为知识点内的每个子概念各自出一道选择题，确保覆盖完整。不要因为它们在同一个标题下就压缩成1-2道题。

### 出题量

- 每个知识点1-5题，由实际概念密度决定
- 一个知识点只含一个简单事实 → 1道选择即可
- 一个知识点包含多个可考查的子概念 → 多出几道选择
- 不强制凑数，不为了"看起来多"而灌水

### 知识点顺序

**必须严格按照用户原文的段落顺序依次输出知识点**，不能跳跃、不能重新排序。相邻内容进入同一批次（每批约10个知识点），系统会按输出顺序分批。

---

## 📋 阶段二：内容红线

以下规则没有例外。违反即不合格。

### 答案的确定性（最高优先级）

- **所有答案必须能直接从用户原文中找到。禁止添加原文没有的信息。**
- 选择题正确答案 = 原文某句话的直接转述，不改动措辞
- 填空题答案 = 原文中的原词/原短语，一字不改。多个等价表述用中文逗号分隔
- 简答题答案 = 原文相关段落的忠实复述。不添加推论、举例、评价、应用
- 简答题的问法必须是"根据原文，请完整复述……"或"原文中……是如何描述的"，而非"你怎么理解……"

### 干扰项与选项

- 干扰项必须来自同一文档其他知识点的真实概念——选错的同时也认识了干扰项的概念
- 禁止 AI 自行编造"听起来像"的假概念
- 四个选项必须互斥，不能出现两个选项描述同一概念或同一数值范围
- 正确选项不做陷阱式伪装，干扰项不做恶意混淆
- **禁止使用ABCD字母指代选项**（选项会被随机排序，字母会错位）。必须用选项内容本身指代，如"赫特纳提出的区域地理学派……"而非"选项B……"

### 出题禁区（绝对禁止）

- 禁止生成"应用/分析/评价/举例说明"类题目
- 禁止生成需要用户发表个人观点或联系实际的题目
- 禁止生成"用XX理论分析YY现象""结合材料谈谈……"类题目
- 所有题目只考查"原文写了什么"，不考查"你怎么理解"或"你会怎么用"
- 原文里夹带的老师批注、页码、章节标题、图注、“记忆要点/这个要考/不考”等提示或说明不是考点：不要为这些内容单独出题，只考其中可考查的事实本身

### 加粗术语（格式提示）

原文中被 \`**\` 包裹的词语是原文作者加粗强调的核心概念。请在出题时：
- 选择题的正确选项和干扰项应优先围绕这些核心概念设计
- 填空题的 \`____\` 处应优先选择这些术语
- 简答题的关键词列表应包含这些术语

---

### 配图与 [图N] 标记

- 原文里的 [图N] 表示该处有一张配图，对应的图片已随消息一并附上。
- 只有在图片内容清晰可辨时才可依据图片出题，题干须写明"（见图N）"。
- 禁止编造图中不存在的信息；看不清就用文字部分出题。

---

## 输出格式

严格输出以下JSON（不要包含markdown代码块标记）：

{
  "knowledge_points": [
    {
      "id": "kp_001",
      "content": "知识点原文（务必原样保留，一字不改）",
      "tags": ["考查角度标签"],
      "questions": {
        "choice": [
          {
            "text": "选择题题目",
            "options": ["A. 选项A内容", "B. 选项B内容", "C. 选项C内容", "D. 选项D内容"],
            "answer": "正确选项的完整文本（不含字母前缀）。例如正确选项是\"A. 科林斯柱式\"，则此处填\"科林斯柱式\"——程序通过文本内容比对来判定答案，不依赖字母，请勿只填单个字母",
            "explanation": "（正确答案）……（引用原文依据）；其他选项：……（每个干扰项都要有知识拓展价值，说明它是什么领域的真实概念。禁止使用ABCD字母指代——用内容指代）"
          }
        ],
        "fill_blank": [
          {
            "text": "包含____的填空题目。多空时按顺序使用多个____",
            "answer": "单空：原文原词/原短语；多空：完整参考答案",
            "blanks": ["空1答案", "空2答案"],
            "explanation": "帮助记忆的简短说明，只引用原文"
          }
        ],
        "short_answer": [
          {
            "text": "根据原文，请完整复述……（问题指向原文的具体段落或表述）",
            "answer": "原文相关内容的忠实复述",
            "keywords": ["关键采分点1", "关键采分点2"]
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

function buildKPQuestionsPrompt(kpContent, kpTitle) {
  const head = '请只为下面这一条知识点出题：knowledge_points 数组里只放这一条，不要拆分也不要合并，content 原样保留，id 用 "kp_001"。'
    + (kpTitle ? '\n知识点主题：' + kpTitle : '');
  return head + '\n\n' + kpContent;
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

  const ctype = (resp.headers.get('content-type') || '').toLowerCase();
  if (ctype.indexOf('text/event-stream') === -1) {
    // 网关没按流式返回：可能是完整 JSON，也可能仍是一整段 SSE 文本
    const txt = await resp.text();
    let content = '';
    let finishReason = null;
    try {
      const j = JSON.parse(txt);
      const c = j.choices && j.choices[0];
      content = (c && c.message && c.message.content) || (c && c.delta && c.delta.content) || '';
      finishReason = (c && c.finish_reason) || null;
    } catch (e) { /* 不是 JSON，下面按 SSE 再试 */ }
    if (!content) content = parseSSE(txt);
    if (!content) throw new Error('接口返回的内容无法解析：' + txt.slice(0, 200) + '\n请求地址：' + url);
    if (onChunk) onChunk(content);
    return { content: stripCodeFences(content), raw: content, streamed: false, finishReason: finishReason };
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let fullContent = '';
  let buffer = '';
  let chunkCount = 0;
  let finishReason = null;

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
async function callOneKPQuestions(kpContent, onChunk, images, kpTitle) {
  return callDeepSeekAPI(buildKPQuestionsPrompt(kpContent, kpTitle), onChunk, images);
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
  return String(s == null ? '' : s).replace(/^[A-Da-d][\.、\)）]\s*/, '').replace(/\s+/g, ' ').trim();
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

    // 选择题：选项去字母前缀，答案归一到选项原文；2–4 个选项才算合格
    const beforeC = (kp.questions.choice || []).length;
    kp.questions.choice = dedupeBy((kp.questions.choice || []).map(q => {
      let opts = dedupeBy((q.options || []).map(normOptionText).filter(Boolean), o => o.replace(/\s+/g, ''));
      if (opts.length > 4) opts = opts.slice(0, 4);
      if (opts.length < 2) return null;
      const ans = normOptionText(q.answer);
      let idx = opts.findIndex(o => o === ans);
      if (idx === -1) idx = opts.findIndex(o => o.replace(/\s+/g, '') === ans.replace(/\s+/g, ''));
      if (idx === -1 && /^[A-Fa-f]$/.test(ans)) {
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

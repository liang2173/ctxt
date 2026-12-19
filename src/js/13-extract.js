// ──────────────────────────────────────
// 13. 导入已有题目：AI 只抽取、不生成，程序逐字核对原文
// ──────────────────────────────────────

const EXTRACT_SYSTEM_PROMPT = `你是题目抽取器。用户会给你一段已经排好版的题库原文（可能来自 Word、PDF、网页、聊天记录），你的唯一任务是把原文里已经存在的题目原样抽出来，整理成结构化 JSON。

## 绝对红线

1. 只抄不改：题干、选项、答案、解析必须逐字照抄原文。禁止润色、禁止改写措辞、禁止补全残缺的句子、禁止纠正原文的错别字。
2. 禁止出题：原文里没有的题目一律不许出现。不要把陈述句改成题目，不要给没有答案的题目编一个答案。
3. 答案缺失就留空：原文没给答案时 answer 填 null，并把 needs_answer 设为 true。绝对不要根据常识推断答案。
4. 拿不准就标 uncertain：题目边界不清、选项归属不明时，把 uncertain 设为 true，并照抄你看到的内容。
5. 非题目内容直接跳过：标题、章节名、页眉页脚、页码、难度、分值、考点说明、"共X题"这类文字不要当成题目；把它们写进 skipped 数组，每条一句话。

## 题型判定

- choice：原文带选项（A/B/C/D 或 ①②③④ 等）
- multi：多选题（正确答案不止一个）。options 照抄，answer 把所有正确选项的字母连起来写（如 "ABC"）；原文给的是选项文字时，用"；"连接
- judge：判断题（对/错、正确/错误、√/×、T/F），options 固定填 ["正确","错误"]
- fill_blank：题干里有需要填的空（横线、下划线、括号留空）
- short_answer：名词解释、简答题、论述题、问答题

## 字段要求

- text：题干原文。填空题把空位统一写成 ____（多个空按顺序写多个 ____）；除此之外一个字都不要动。
- options：选择题的选项原文，去掉 A. / B、 / （C） 这类字母序号前缀，只留选项内容本身。
- answer：原文给出的答案。选择题若原文只给字母（如"答案：B"），就填那个字母，程序会自己映射到选项。原文没给就填 null。
- explanation：原文里的解析或说明，没有就填空字符串。不要自己写解析。
- section：这组题所属的章节或标题原文（如"第一章 城乡规划概述""一、名词解释"），没有就填空字符串。
- number：原文里的题号原文（如"1""（3）""三"），没有就填空字符串。
- shared_options：这道题是不是"共用选项题"。是就填 true，同时填 group_size（这一组共几道小题）。
- group_size：只在 shared_options 为 true 时填，其余情况填 0。
- subquestions：只在共用选项题里填，数组，每个小题一项：{ "sub_no": "(1)", "text": "小题题干原文", "answer": "A", "explanation": "该小题解析原文，没有就空字符串" }。其余情况填空数组。

## 常见原文格式（照着认，一个字都不要改）

- 题头行：形如 "12.（单选题，1分）" 或 "**12. （填空题，2分）**"。这是题目起点，number 填 12；括号里的题型和分值不要写进题干。
- 题型前缀：形如 "【单选题】""【多选题】""【判断题】""【填空题】""【名词解释】" 的方括号标记只是题型标签，不要放进 text。注意："【材料】"这类方括号是题目内容，必须原样保留。
- 答案行：形如 "**正确答案：**A""**参考答案：**…""答案：B"。answer 取冒号后面的内容；选择题只给字母就填字母。
- 解析行：形如 "**答案解析：**…"，整段抄进 explanation，没有就留空。
- 大题里的子问：形如 "（1）…（2）…（3）…" 的子问属于同一道大题，必须合并成一道题：text 依次保留"材料原文 + 全部子问原文"，answer 保留参考答案全文。不要把子问拆成多道题。
- 填空题答案：原文写成 "(1) 气候(2) 自然经济综合体" 这种带序号的形式时，answer 按空顺序用"；"连接成 "气候；自然经济综合体"（只去掉序号，文字一个字不改）。
- 带序号的下划线空位：题干里形如 "①＿＿＿＿" 的空位，按出现顺序统一写成 ____；答案按空顺序用"；"连接，不要保留 "(1)" 这类序号。
- 共用选项题：形如 "（1）-（5）题共用备选答案"，后面先给 A–E 共用选项，再给若干小题。**整组只输出成一道题，绝对不要把每个小题拆成多道题**：
  - text 填大题说明原文（如"共用选项题（每小题从A—E选项中选出一个最恰当的答案，选项可重复选用或不选）"）；原文没有说明就填"共用选项题"。
  - options 填共用的全部选项（去掉字母前缀）。
  - subquestions 数组里每个小题一项：sub_no 填小题序号（如"(1)"），text 填该小题题干原文（保留它自己的序号），answer 填该小题的答案字母，explanation 填该小题的解析原文（没有就空字符串）。
  - answer 填整组答案原文（如"(1)A (2)B (3)C (4)D (5)E"）。
  - shared_options 填 true，group_size 填小题总数，number 填大题题号。
- 多选题：type 填 "multi"，answer 填全部正确选项的字母（如 "ABC"）。原文只写"答案：ABC"就照抄字母；原文给的是选项文字，就用"；"连接。漏掉任何一个正确选项都算错。
- 续段提示：如果这段文字开头有"（接上一题…）"，说明它是同一道题的后半段，只抽取本段里还没出现过的内容，不要把整道题重复输出。
- 一段原文里可能一道题都没有（只有标题、说明、共X题），那 questions 就给空数组。

## 输出格式

严格输出以下 JSON，不要包含 markdown 代码块标记：

{
  "questions": [
    {
      "number": "1",
      "section": "",
      "type": "choice",
      "text": "题干原文",
      "options": ["选项一", "选项二", "选项三", "选项四"],
      "answer": "B",
      "explanation": "",
      "needs_answer": false,
      "uncertain": false,
      "shared_options": false,
      "group_size": 0,
      "subquestions": []
    }
  ],
  "skipped": ["跳过的非题目内容说明"]
}`;

// ── 题号识别 ──
// 行首装饰（markdown 粗体 **、标题 #、引用 >、项目符号）先剥掉再判题号
const EXTRACT_LINE_DECOR_RE = /^[\s\u3000>*#\-–—·•"“”'‘’]+/;
function stripLineDecor(s) {
  return String(s == null ? '' : s).replace(EXTRACT_LINE_DECOR_RE, '');
}

// 原文归一化：Word 里看到是什么样，程序就按什么样处理。
// docx 解析器会把「加粗」转成 **…**、标题转成 #，这些在 Word 里并不存在，
// 留着既会让题头认不出来，也会让左侧「原文片段」跟用户看到的对不上。
function normalizeSourceText(text) {
  let s = String(text == null ? '' : text);
  s = s.replace(/\r\n?/g, '\n');
  s = s.replace(/\*\*/g, '');                  // 加粗标记（注意：不能动 ____ 这类下划线空位）
  s = s.replace(/^[ \t]*>+[ \t]*/gm, '');      // 引用符号
  s = s.replace(/^[ \t]*#{1,6}[ \t]+/gm, '');  // 标题符号
  s = s.replace(/[ \t]+$/gm, '');              // 行尾空白
  s = s.replace(/\n{3,}/g, '\n\n');
  return s;
}

// 题头：题号后面紧跟"（题型，分值）"，如 **12. （单选题，1分）**
const EXTRACT_QHEAD_RE = /^(\d{1,3})\s*[、．.．)）]\s*[（(]([^）)）]{1,24})[)）]/;
// 括号里得带题型或分值字样，避免把"1.（备注）"这类行误当成题头
const EXTRACT_QHEAD_HINT_RE = /题|分|选|填|判断|简答|论述|案例|名词|完形|材料/;
// 强题号：1、 1. 1． 1) 第N题（后面不能紧跟数字，避免把"1.5 倍"当成题号）
const EXTRACT_QSTART_STRONG_RE = /^(\d{1,3}\s*[、．.．)）](?!\d)|第\s*[一二三四五六七八九十百\d]+\s*题)/;
// 弱题号：（1）(1) —— 通常是大题里的子问
const EXTRACT_QSTART_WEAK_RE = /^[（(]\s*\d{1,3}\s*[)）]/;
// 兼容旧名：任意题号
const EXTRACT_QSTART_RE = /^(\d{1,3}\s*[、．.．)）](?!\d)|[（(]\s*\d{1,3}\s*[)）]|第\s*[一二三四五六七八九十百\d]+\s*题)/;

// 扫描题头，决定用哪种切块口径
// mode = 'head'   原文有"题号（题型，分值）"这种题头（学习通导出常见），只按题头切
//        'strong' 只有普通题号（1、/1./第1题），按强题号切
//        'weak'   只有（1）(1) 这类子问号，按弱题号切
//        'none'   一个题号都没有
function scanQuestionHeads(input) {
  const paras = Array.isArray(input)
    ? input
    : String(input || '').split(/\n+/).map(s => s.trim()).filter(Boolean);

  const heads = [];
  paras.forEach((ln, i) => {
    const m = stripLineDecor(ln).match(EXTRACT_QHEAD_RE);
    if (m && EXTRACT_QHEAD_HINT_RE.test(m[2])) heads.push({ i: i, num: parseInt(m[1], 10) });
  });

  let mode = 'none';
  if (heads.length >= 2) {
    let inc = 0;
    for (let k = 1; k < heads.length; k++) if (heads[k].num > heads[k - 1].num) inc++;
    if (inc / (heads.length - 1) >= 0.8) mode = 'head';
  }
  if (mode === 'none') {
    if (paras.some(p => EXTRACT_QSTART_STRONG_RE.test(stripLineDecor(p)))) mode = 'strong';
    else if (paras.some(p => EXTRACT_QSTART_WEAK_RE.test(stripLineDecor(p)))) mode = 'weak';
  }

  const headIdx = new Set(heads.map(h => h.i));
  const isStart = (i) => {
    if (mode === 'head') return headIdx.has(i);
    const s = stripLineDecor(paras[i]);
    if (mode === 'strong') return EXTRACT_QSTART_STRONG_RE.test(s);
    if (mode === 'weak') return EXTRACT_QSTART_WEAK_RE.test(s);
    return false;
  };

  let count = 0;
  if (mode === 'head') count = heads.length;
  else if (mode === 'strong') count = paras.filter(p => EXTRACT_QSTART_STRONG_RE.test(stripLineDecor(p))).length;
  else if (mode === 'weak') count = paras.filter(p => EXTRACT_QSTART_WEAK_RE.test(stripLineDecor(p))).length;

  return { mode: mode, heads: heads, numbers: mode === 'head' ? heads.map(h => h.num) : [], count: count, isStart: isStart };
}

// 一道题本身比上限还长：先按子问号切，切不动再按行、按句切
// addNote=false 时不给续段加提示（用于非题目内容，比如一段没有题号的长说明）
function splitOversizedBlock(lines, HARD, headNum, addNote) {
  const out = [];
  let buf = [];
  let len = 0;
  const flush = () => { if (buf.length) { out.push(buf.join('\n')); buf = []; len = 0; } };
  const withNote = addNote !== false;
  const note = () => (headNum
    ? `（接上一题，题号 ${headNum} 的续段，只抽取本段里尚未出现的部分）`
    : '（接上一题的续段，只抽取本段里尚未出现的部分）');

  lines.forEach(ln => {
    const isSub = EXTRACT_QSTART_WEAK_RE.test(stripLineDecor(ln));
    if (buf.length && (len + ln.length > HARD || (isSub && len > HARD * 0.5))) flush();
    if (ln.length > HARD) {
      flush();
      const parts = ln.match(/[^。；;！!？?]+[。；;！!？?]?/g) || [ln];
      let s = '';
      parts.forEach(p => {
        if (s && (s + p).length > HARD) { out.push(s); s = ''; }
        s += p;
      });
      if (s) { buf.push(s); len = s.length + 1; }
      return;
    }
    buf.push(ln);
    len += ln.length + 1;   // +1 算上拼接时的换行
  });
  flush();

  return out.map((p, k) => (k === 0 || !withNote ? p : note() + '\n' + p));
}

// 按题号把原文切成块，再把块拼成不超过 maxLen 的段落，尽量不把一道题切成两半
function splitForExtract(text, maxLen) {
  const MAX = maxLen || 1800;
  const HARD = Math.max(MAX * 2, 4000);
  const paras = String(text || '').split(/\n+/).map(p => p.trim()).filter(Boolean);
  if (!paras.length) return [];

  const scan = scanQuestionHeads(paras);
  const headNumAt = {};
  scan.heads.forEach(h => { headNumAt[h.i] = h.num; });

  const blocks = [];
  let cur = [];
  let curNum = '';
  paras.forEach((p, i) => {
    if (cur.length && scan.isStart(i)) {
      blocks.push({ lines: cur, num: curNum });
      cur = [p];
      curNum = scan.mode === 'head' ? String(headNumAt[i] || '') : '';
    } else {
      if (!curNum && scan.mode === 'head' && headNumAt[i]) curNum = String(headNumAt[i]);
      cur.push(p);
    }
  });
  if (cur.length) blocks.push({ lines: cur, num: curNum });

  const pieces = [];
  const isQuestionBlock = (b) => {
    if (!b.lines.length) return false;
    const first = stripLineDecor(b.lines[0]);
    if (scan.mode === 'head') return EXTRACT_QHEAD_RE.test(first);
    if (scan.mode === 'strong') return EXTRACT_QSTART_STRONG_RE.test(first);
    if (scan.mode === 'weak') return EXTRACT_QSTART_WEAK_RE.test(first);
    return false;
  };
  blocks.forEach(b => {
    const joined = b.lines.join('\n');
    // 题目块允许超过目标段长（长材料题不能劈开），非题目内容按目标段长切
    const limit = isQuestionBlock(b) ? HARD : MAX;
    if (joined.length <= limit) { pieces.push(joined); return; }
    splitOversizedBlock(b.lines, limit, b.num, isQuestionBlock(b)).forEach(p => pieces.push(p));
  });

  const chunks = [];
  let buf = [];
  let len = 0;
  pieces.forEach(p => {
    if (buf.length && len + p.length > MAX) { chunks.push(buf.join('\n')); buf = []; len = 0; }
    buf.push(p);
    len += p.length;
  });
  if (buf.length) chunks.push(buf.join('\n'));
  return chunks;
}

// 原文里有多少道题（只用于和抽取数量对账，不做硬拦截）
function countQuestionNumbers(text) {
  return scanQuestionHeads(text).count;
}

// ── AI 结构识别：让模型自己判断题目边界，程序只负责按它给的锚点把原文切开 ──
// 为什么不用正则：题库格式千奇百怪（题头样式、嵌套子问、共用选项、跨页续段），
// 规则只能覆盖见过的那几种；让 AI 读一遍结构，边界由它判断，定位由字符串匹配保证准确。
const STRUCTURE_SYSTEM_PROMPT = `你是题库结构识别器。用户给你一整份题库原文（已去掉格式标记）。你的任务不是抄题，而是判断题目边界：把原文按题目切开，列出每道题的起点。

## 输出 JSON（严格，不要 markdown 代码块）

{
  "questions": [
    { "no": "12", "type": "单选题", "anchor": "题干开头连续 15~30 个原文字符", "shared": false, "options_anchor": "" }
  ]
}

## 规则

1. anchor 必须是原文里一字不差、连续出现的一小段文字，从题干第一个字开始取（不要把题号算进去），程序靠它定位这道题的起点。取 15~30 个字，取不到就取能取到的最长连续片段。
2. 名词解释这类题干本身只有两三个字（如"土地""土地产权"），anchor 就填这几个字，照抄即可。
2. 一道大题里如果有（1）（2）（3）子问、且它们共用同一段材料或同一组选项，仍然算一道题，不要拆成多道。
3. 共用选项题（形如"（1）-（5）题共用备选答案"）：**整组只报一条**，no 填大题题号，shared 填 true，anchor 填大题说明那一行的开头 15~30 个原文字符（如"共用选项题（每小题从A—E选项中选出一个最恰当的答案"），options_anchor 填共用选项块开头 15~30 个原文字符（如"A. 土地所有权B. 土地使用权"）。不要把每个小题各报一条。
4. 标题、章节名、说明文字、"共X题"、页眉页脚、页码不要列入。
5. 只输出 JSON，不要解释。`;

async function callStructureAPI(text, onChunk, opts) {
  if (!settings.apiKey) throw new Error('请先在「设置」页填写 API Key');
  const body = {
    model: settings.model || 'deepseek-chat',
    messages: [
      { role: 'system', content: STRUCTURE_SYSTEM_PROMPT },
      { role: 'user', content: '请识别下面这份题库原文的题目结构，列出每道题的起点锚点：\n\n' + text }
    ],
    temperature: 0,
    max_tokens: 8192,
    response_format: { type: 'json_object' },
    stream: true
  };
  const { content, raw } = await streamChatCompletion(body, onChunk, opts);
  return safeParseJSON(content, raw);
}

// 宽松查找：忽略空白差异，返回近似起点（找不到返回 -1）
function findLoose(text, needle) {
  const n = String(needle || '').replace(/\s+/g, '');
  if (n.length < 5) return -1;
  let ni = 0;
  let start = -1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (/\s/.test(ch)) continue;
    if (ch === n[ni]) {
      if (ni === 0) start = i;
      ni++;
      if (ni === n.length) return start;
    } else if (ch === n[0]) {
      start = i; ni = 1;
    } else {
      ni = 0; start = -1;
    }
  }
  return -1;
}

function locateAnchor(text, anchor, from, noFallback) {
  const a = String(anchor || '').trim();
  if (a.length < 2) return -1;
  const start = from || 0;
  if (a.length >= 5) {
    let i = text.indexOf(a, start);
    if (i < 0 && !noFallback) i = text.indexOf(a);
    if (i < 0) i = noFallback ? findLooseFrom(text, a, start) : findLoose(text, a);
    return i;
  }
  // 短锚点（名词解释这类题干只有两三个字）：只在行首或题头后面找，且不能是选项行/答案行
  let i = start;
  while (i >= 0 && i < text.length) {
    const hit = text.indexOf(a, i);
    if (hit < 0) return -1;
    const lineStartIdx = text.lastIndexOf('\n', Math.max(0, hit - 1)) + 1;
    const before = text.slice(lineStartIdx, hit);
    const atLineStart = before.trim() === '';
    const afterHead = /^\s*(?:\d{1,3}\s*[、．.．)）]\s*[（(][^）)）]{1,24}[)）]|【[^】]{1,12}】)\s*$/.test(before);
    const lineEnd = text.indexOf('\n', hit);
    const line = text.slice(hit, lineEnd < 0 ? text.length : lineEnd).trim();
    const isOptionOrAnswer = /^[A-Z]\s*[.．、)）]/.test(line) || /^(正确答案|参考答案|答案解析|答案)/.test(line);
    if ((atLineStart || afterHead) && !isOptionOrAnswer) return hit;
    i = hit + 1;
  }
  return -1;
}

// 宽松查找（从 from 之后开始，不回退到全文）
function findLooseFrom(text, needle, from) {
  const n = String(needle || '').replace(/\s+/g, '');
  if (n.length < 5) return -1;
  let ni = 0;
  let start = -1;
  for (let i = from; i < text.length; i++) {
    const ch = text[i];
    if (/\s/.test(ch)) continue;
    if (ch === n[ni]) {
      if (ni === 0) start = i;
      ni++;
      if (ni === n.length) return start;
    } else if (ch === n[0]) {
      start = i; ni = 1;
    } else {
      ni = 0; start = -1;
    }
  }
  return -1;
}

// 锚点落在题干上，题目起点要往前带上题头行（形如 "12. （单选题，1分）"），中间允许隔空行
function blockStartAt(text, idx) {
  let lineStart = text.lastIndexOf('\n', Math.max(0, idx - 1)) + 1;
  for (let k = 0; k < 4; k++) {
    const prevEnd = lineStart - 1;
    if (prevEnd <= 0) break;
    const prevStart = text.lastIndexOf('\n', prevEnd - 1) + 1;
    const prevLine = text.slice(prevStart, prevEnd);
    if (EXTRACT_QHEAD_RE.test(stripLineDecor(prevLine))) { lineStart = prevStart; break; }
    if (prevLine.trim()) break;   // 上一行有内容但不是题头：不再往前
    lineStart = prevStart;        // 空行：继续往前找题头
  }
  return lineStart;
}

// 共用选项题：锚点落在小题上时，把起点往前收回到大题题头（带上说明行和共用选项块）
function extendSharedStart(text, start) {
  let cur = start;
  let best = start;
  for (let k = 0; k < 20; k++) {
    const prevEnd = cur - 1;
    if (prevEnd <= 0) break;
    const prevStart = text.lastIndexOf('\n', prevEnd - 1) + 1;
    const bare = stripLineDecor(text.slice(prevStart, prevEnd)).trim();
    if (EXTRACT_QHEAD_RE.test(bare)) { best = prevStart; break; }
    const isOpt = /^[A-Z]\s*[.．、)）]/.test(bare);
    const isNote = /共用|备选答案/.test(bare);
    if (isOpt || isNote || !bare) { cur = prevStart; best = cur; continue; }
    break;
  }
  return best;
}

// 按 AI 给的锚点切出题目块，再拼成不超过 maxLen 的段落
// 返回 { chunks:[{text, expectNos, blocks}], located, asked, locateRate, numbers }
function buildStructurePlan(text, scan, maxLen) {
  const MAX = maxLen || 1800;
  const HARD = Math.max(MAX * 2, 4000);
  const qs = (scan && (scan.questions || scan.items)) || [];
  if (!qs.length) return null;

  let cursor = 0;
  const blocks = [];
  const missed = [];
  let asked = 0;
  qs.forEach(q => {
    const anchor = String((q && q.anchor) || '').trim();
    if (!anchor) return;
    asked++;
    const idx = locateAnchor(text, anchor, cursor);
    if (idx < 0) { missed.push({ no: String((q && q.no) == null ? '' : q.no).trim(), anchor }); return; }
    cursor = idx + 1;
    blocks.push({
      no: String((q && q.no) == null ? '' : q.no).trim(),
      type: String((q && q.type) || '').trim(),
      start: blockStartAt(text, idx),
      anchor,
      shared: q.shared === true || String(q.shared).toLowerCase() === 'true',
      optionsAnchor: String((q && q.options_anchor) || '').trim()
    });
  });
  if (!blocks.length) return null;

  blocks.sort((a, b) => a.start - b.start);
  // 共用选项题：模型可能报的是小题锚点，起点要往前收回到大题题头（带上说明行和共用选项块）
  blocks.forEach(b => { if (b.shared) b.start = extendSharedStart(text, b.start); });
  blocks.sort((a, b) => a.start - b.start);
  // 去掉起点重合的（模型偶尔把同一道题报两次），并把同一组共用选项的小题并进上一块
  const uniq = [];
  blocks.forEach(b => {
    const prev = uniq[uniq.length - 1];
    if (prev && prev.start === b.start) return;
    if (prev && b.shared && prev.shared) {
      const sameNo = !!(b.no && prev.no && b.no === prev.no);
      const hasHeadBetween = text.slice(prev.start, b.start).split('\n')
        .some(l => EXTRACT_QHEAD_RE.test(stripLineDecor(l)));
      if (sameNo || !hasHeadBetween) return;   // 同一组的小题：并进上一块，整组只切一块
    }
    uniq.push(b);
  });
  uniq.forEach((b, i) => { b.end = i + 1 < uniq.length ? uniq[i + 1].start : text.length; });

  // 共用选项题：选项块一般已经落在整组块里；只有确实不在块里时才往前补（且绝不能把上一题吞进来）
  uniq.forEach((b, i) => {
    let body = text.slice(b.start, b.end).trim();
    if (b.shared && b.optionsAnchor && body.indexOf(b.optionsAnchor) < 0) {
      const prevStart = i > 0 ? uniq[i - 1].start : 0;
      const oi = locateAnchor(text, b.optionsAnchor, prevStart, true);
      if (oi >= 0 && oi < b.start) {
        const optText = text.slice(blockStartAt(text, oi), b.start).trim();
        const looksLikeOptions = /(^|\n)\s*[A-Z]\s*[.．、)）]/.test(optText);
        const hasHead = optText.split('\n').some(l => EXTRACT_QHEAD_RE.test(stripLineDecor(l)));
        if (optText && optText.length <= 300 && looksLikeOptions && !hasHead && body.indexOf(optText) < 0) {
          body = '【共用选项】\n' + optText + '\n\n' + body;
        }
      }
    }
    b.text = body;
  });

  const chunks = [];
  let buf = [];
  let len = 0;
  const flush = () => {
    if (!buf.length) return;
    chunks.push({
      text: buf.map(b => b.text).join('\n\n'),
      expectNos: buf.map(b => b.no).filter(Boolean),
      blocks: buf.slice()
    });
    buf = []; len = 0;
  };
  uniq.forEach(b => {
    if (b.text.length > HARD) {
      // 超长题（长材料）：按句拆开，拆出来的续段仍算同一题
      flush();
      splitOversizedBlock(b.text.split('\n'), HARD, b.no, true).forEach((p, k) => {
        chunks.push({ text: p, expectNos: k === 0 ? [b.no].filter(Boolean) : [], blocks: [b] });
      });
      return;
    }
    if (buf.length && len + b.text.length > MAX) flush();
    buf.push(b);
    len += b.text.length;
  });
  flush();

  const numbers = uniq.map(b => b.no).filter(Boolean);
  return {
    chunks,
    // 定位成功数按模型报的条目算（同一组共用选项小题收回到同一起点后只切一块，不算漏定位）
    located: blocks.length,
    asked,
    locateRate: asked ? blocks.length / asked : 0,
    missed,
    numbers
  };
}

// 跨段去重：同一题号 + 同一题干只留一份（模型偶尔会把同一道题在两段里各抽一遍）
function dedupeExtractItems(items) {
  const seen = new Set();
  const out = [];
  (items || []).forEach(it => {
    const key = [it.number || '', it.type || '', normalizeForMatch(it.text).slice(0, 80)].join('|');
    if (seen.has(key)) return;
    seen.add(key);
    out.push(it);
  });
  return out;
}

// 共用选项题：模型如果还是把每个小题拆成独立题目输出，这里合并回整组一道题
// （题数必须和原文件一致，否则用户会怀疑抽取准不准）
function mergeSharedItems(items, sourceText) {
  const buckets = new Map();
  const out = [];
  (items || []).forEach(it => {
    const isSubItem = it && it.type === 'choice' && it.shared && !(Array.isArray(it.subs) && it.subs.length);
    if (!isSubItem) { out.push(it); return; }
    const sig = (it.options || []).map(normalizeForMatch).join('|');
    const key = it.shared.groupNo ? 'no:' + it.shared.groupNo : 'opt:' + sig;
    if (!buckets.has(key)) { const holder = { __groupKey: key, list: [] }; buckets.set(key, holder); out.push(holder); }
    buckets.get(key).list.push(it);
  });
  return out.map(o => (o && o.__groupKey) ? buildSharedGroupItem(o.list, sourceText) : o);
}

function sharedSubOrder(subNo, fallback) {
  const m = String(subNo || '').match(/\d{1,3}/);
  return m ? parseInt(m[0], 10) : fallback;
}

// 从原文里找这一组的大题说明（"共用选项题（每小题从A—E…）"那一行）
function findSharedStem(sourceText, firstSubText) {
  const paras = String(sourceText || '').split(/\n+/).map(p => p.trim()).filter(Boolean);
  const want = normalizeForMatch(firstSubText || '');
  let idx = want ? paras.findIndex(p => normalizeForMatch(p).includes(want)) : -1;
  if (idx < 0) idx = paras.length - 1;
  let best = '';
  for (let i = idx; i >= 0 && idx - i < 16; i--) {
    const p = stripLineDecor(paras[i]);
    if (!/共用/.test(p)) continue;
    if (/^\d{1,3}\s*[、．.．)）]/.test(p)) continue;      // 题头行"47.（共用选项题，5分）"不算题干
    if (/^[A-Z]\s*[.．、)）]/.test(p)) continue;          // 选项行
    if (p.length > best.length) best = p;
  }
  return best;
}

function buildSharedGroupItem(list, sourceText) {
  const first = list[0];
  const sorted = list.slice().sort((a, b) =>
    sharedSubOrder(a.shared && a.shared.subNo, 999) - sharedSubOrder(b.shared && b.shared.subNo, 999));
  const subs = sorted.map((it, i) => ({
    subNo: (it.shared && it.shared.subNo) || ('(' + (i + 1) + ')'),
    text: it.text,
    answer: it.answer || '',
    explanation: it.explanation || ''
  }));
  const stem = findSharedStem(sourceText, subs[0] ? subs[0].text : '');
  const item = Object.assign({}, first, {
    text: stem || '共用选项题',
    _syntheticStem: !stem,
    subs,
    shared: {
      groupNo: (first.shared && first.shared.groupNo) || first.number || '',
      groupSize: subs.length
    },
    multi: false,
    explanation: '',
    issues: [],
    needsAnswer: false
  });
  let missing = 0;
  subs.forEach(s => { if (sharedSubAnswerIdx(item, s) < 0) missing++; });
  if (missing) {
    item.needsAnswer = true;
    item.issues.push('有 ' + missing + ' 个小题没识别出答案');
  }
  item.answer = sharedAnswerString(item);
  const v = verifyExtracted(item, sourceText);
  item.issues = item.issues.concat(v.issues);
  item.snippet = sharedGroupSnippet(sourceText, item);
  if (!item.snippet) item.issues.push('未能在原文中定位到这道题');
  item.ok = item.issues.length === 0;
  item._checked = !exIsRisk(item);
  return item;
}

// 原文题号 vs 抽出来的题号：算出漏了哪几题
function computeMissingNumbers(sourceNumbers, items) {
  const got = new Set();
  (items || []).forEach(it => {
    const m = String((it && it.number) || '').match(/\d{1,3}/);
    if (m) got.add(parseInt(m[0], 10));
  });
  const missing = (sourceNumbers || []).filter(n => !got.has(n));
  return { got: Array.from(got).sort((a, b) => a - b), missing: missing };
}

// 核对用归一化：全角转半角、去掉空白与标点、统一小写
function normalizeForMatch(s) {
  return String(s == null ? '' : s)
    .replace(/[\uFF01-\uFF5E]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
    .replace(/[\s\u3000，。、；：,.!?;:（）()《》〈〉“”"'‘’·\-—_【】\[\]]/g, '')
    .toLowerCase();
}

// 找原文片段用的"针"：题干针用来定位起点，选项/答案针只用来把片段补全
function _snippetNeedles(item) {
  const stem = [];
  const rest = [];
  if (item && item.type === 'fill_blank') {
    String(item.text || '').split(/____|＿＿/).map(normalizeForMatch).filter(p => p.length >= 4).forEach(p => stem.push(p));
  } else {
    const s = normalizeForMatch(item && item.text);
    if (s) stem.push(s);
  }
  ((item && item.options) || []).forEach(o => {
    const n = normalizeForMatch(o);
    if (n) rest.push(n);
  });
  const ans = normalizeForMatch(item && item.answer);
  if (ans) rest.push(ans);
  return { stem: stem, rest: rest, all: stem.concat(rest) };
}

// 在 [lo, hi] 段落范围内定位一道题，返回原文片段；找不到返回空串
function _locateInRange(paras, norm, needles, lo, hi, scan) {
  const stemNeedles = needles.stem;
  if (!stemNeedles.length) return '';
  const all = needles.all;
  const longestStem = stemNeedles.slice().sort((a, b) => b.length - a.length)[0];
  let start = -1;
  for (let i = lo; i <= hi; i++) { if (norm[i].includes(stemNeedles[0])) { start = i; break; } }
  if (start === -1) for (let i = lo; i <= hi; i++) { if (norm[i].includes(longestStem)) { start = i; break; } }

  let end = -1;
  if (start === -1) {
    // 题干跨了好几个段落：在拼接文本里找，再换算回段落范围（优先用题干开头那一段）
    const offsets = [];
    let acc = 0;
    for (let i = lo; i <= hi; i++) { offsets.push(acc); acc += norm[i].length; }
    const joined = norm.slice(lo, hi + 1).join('');
    let pos = -1;
    let hitNeedle = longestStem;
    for (let k = 0; k < stemNeedles.length; k++) {
      const p = joined.indexOf(stemNeedles[k]);
      if (p >= 0) { pos = p; hitNeedle = stemNeedles[k]; break; }
    }
    if (pos === -1) return '';
    let sOff = 0;
    for (let k = 0; k < offsets.length; k++) { if (offsets[k] <= pos) sOff = k; else break; }
    const endPos = pos + hitNeedle.length - 1;
    let eOff = sOff;
    for (let k = sOff; k < offsets.length; k++) { if (offsets[k] <= endPos) eOff = k; else break; }
    start = lo + sOff;
    end = lo + eOff;
  } else {
    end = start;
  }

  const covered = (s, e) => {
    const joined = norm.slice(s, e + 1).join('');
    return all.every(n => joined.includes(n));
  };
  // 向后补齐：选项、答案一般在题干后面
  while (end + 1 <= hi && end - start < 6 && !covered(start, end)) end++;
  // 向前补齐：共用选项题的选项写在题干前面
  let back = 0;
  while (start - 1 >= lo && back < 6 && !covered(start, end) && !scan.isStart(start - 1)) { start--; back++; }

  // 顺带把紧随其后的答案/解析行和答案续行带上，但不越过下一道题
  const origStart = start;
  let cap = hi;
  for (let i = origStart + 1; i <= hi; i++) { if (scan.isStart(i)) { cap = i - 1; break; } }
  const ANS_LINE_RE = /^[\s*_#>\-]*(答案|正确答案|参考答案|答案解析|解析|说明)\s*[:：】]/;
  const SUB_LINE_RE = /^[（(]\s*\d{1,3}\s*[)）]|^[①②③④⑤⑥⑦⑧]/;
  let extra = 0;
  while (end + 1 <= cap && extra < 6) {
    const nx = paras[end + 1];
    if (!ANS_LINE_RE.test(nx) && !SUB_LINE_RE.test(stripLineDecor(nx))) break;
    end++;
    extra++;
  }
  return paras.slice(start, end + 1).join('\n');
}

function _snippetIn(text, item) {
  const paras = String(text || '').split(/\n+/).map(p => p.trim()).filter(Boolean);
  if (!paras.length) return '';
  const needles = _snippetNeedles(item);
  if (!needles.stem.length) return '';
  const norm = paras.map(normalizeForMatch);
  const scan = scanQuestionHeads(paras);

  // 原文有题头且模型给了题号：优先只在这道题的段落范围里找，避免串到别的题
  if (scan.mode === 'head' && item && item.number) {
    const want = parseInt(String(item.number).match(/\d{1,3}/) ? String(item.number).match(/\d{1,3}/)[0] : '', 10);
    const pos = want ? scan.heads.findIndex(h => h.num === want) : -1;
    if (pos >= 0) {
      const lo = scan.heads[pos].i;
      const hi = pos + 1 < scan.heads.length ? scan.heads[pos + 1].i - 1 : paras.length - 1;
      const hit = _locateInRange(paras, norm, needles, lo, hi, scan);
      if (hit) return hit;
    }
  }
  return _locateInRange(paras, norm, needles, 0, paras.length - 1, scan);
}

// 找原文片段：优先在本段里找，找不到再回到全文找（分块边界可能把一道题切开了）
function findSourceSnippet(sourceText, item, chunkText) {
  if (item && Array.isArray(item.subs) && item.subs.length) {
    return sharedGroupSnippet(chunkText, item) || sharedGroupSnippet(sourceText, item);
  }
  if (chunkText) {
    const local = _snippetIn(chunkText, item);
    if (local) return local;
  }
  return _snippetIn(sourceText, item);
}

// 共用选项题整组的原文片段：从大题说明/共用选项块，到最后一个小题的答案与解析
function sharedGroupSnippet(text, item) {
  const paras = String(text || '').split(/\n+/).map(p => p.trim()).filter(Boolean);
  if (!paras.length) return '';
  const norm = paras.map(normalizeForMatch);
  const subs = (item.subs || []).map(s => normalizeForMatch(s.text)).filter(Boolean);
  if (!subs.length) return '';
  const idxs = subs.map(s => norm.findIndex(p => p.includes(s))).filter(i => i >= 0);
  if (!idxs.length) return '';
  let start = Math.min.apply(null, idxs);
  let end = Math.max.apply(null, idxs);
  const scan = scanQuestionHeads(paras);
  // 往前带上共用选项块和大题说明（最多 14 行，不越过上一道题）
  let back = 0;
  while (start - 1 >= 0 && back < 14) {
    const prev = stripLineDecor(paras[start - 1]);
    const isOpt = /^[A-Z]\s*[.．、)）]/.test(prev);
    const isNote = /共用|备选答案/.test(prev);
    if (!isOpt && !isNote) break;
    if (scan.isStart(start - 1) && !/共用/.test(prev)) break;
    start--; back++;
  }
  // 往后带上答案行、解析行（最多 40 行，不越过下一道题）
  let fwd = 0;
  while (end + 1 < paras.length && fwd < 40) {
    const nx = stripLineDecor(paras[end + 1]);
    if (scan.isStart(end + 1) && !/共用/.test(nx)) break;
    const isAns = /^(答案|正确答案|参考答案|答案解析|解析|说明)\s*[:：]/.test(nx);
    const isSub = /^【共用选项题】/.test(nx) || /^[（(]\s*\d{1,3}\s*[)）]/.test(nx);
    if (!isAns && !isSub) break;
    end++; fwd++;
  }
  return paras.slice(start, end + 1).join('\n');
}

// 逐字核对：题干、选项、答案都必须在原文里找得到
function verifyExtracted(item, sourceText) {
  const issues = [];
  const src = normalizeForMatch(sourceText);
  if (!src) return { ok: false, issues: ['没有可核对的原文'] };

  // 共用选项题整组：大题说明（如果是程序补的就不查）+ 每个小题题干 + 共用选项
  if (item && Array.isArray(item.subs) && item.subs.length) {
    if (!item._syntheticStem) {
      const stem = normalizeForMatch(item.text);
      if (!stem) issues.push('题干为空');
      else if (!src.includes(stem)) issues.push('题干在原文中找不到（可能被改写）');
    }
    item.subs.forEach((s, i) => {
      const n = normalizeForMatch(s.text);
      const tag = '小题 ' + (s.subNo || (i + 1));
      if (!n) issues.push(tag + ' 题干为空');
      else if (!src.includes(n)) issues.push(tag + ' 在原文中找不到（可能被改写）');
    });
    if ((item.options || []).length < 2) issues.push('选项不足 2 个');
    (item.options || []).forEach((o, i) => {
      const n = normalizeForMatch(o);
      if (n && !src.includes(n)) issues.push('选项 ' + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i] + ' 在原文中找不到');
    });
    return { ok: issues.length === 0, issues };
  }

  if (item.type === 'fill_blank') {
    const parts = String(item.text || '').split(/____|＿＿/).map(normalizeForMatch).filter(p => p.length >= 4);
    if (!parts.length) issues.push('填空题干太短，无法核对');
    else if (!parts.every(p => src.includes(p))) issues.push('题干在原文中找不到（可能被改写）');
  } else {
    const stem = normalizeForMatch(item.text);
    if (!stem) issues.push('题干为空');
    else if (!src.includes(stem)) issues.push('题干在原文中找不到（可能被改写）');
  }

  if (item.type === 'choice' && !item.judge) {
    if ((item.options || []).length < 2) issues.push('选项不足 2 个');
    (item.options || []).forEach((o, i) => {
      const n = normalizeForMatch(o);
      if (n && !src.includes(n)) issues.push('选项 ' + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i] + ' 在原文中找不到');
    });
  }

  if (!item.needsAnswer && !item.judge && item.answer) {
    // 原文里的答案常写成 "(1) 气候(2) 自然经济综合体" 这种带序号、或用分号/逗号分隔的形式：
    // 整体对不上时拆开逐个核对，只有真的找不到才报错
    const raw = String(item.answer);
    const wholeFound = src.includes(normalizeForMatch(raw));
    if (!wholeFound) {
      const flat = [];
      raw.split(/[；;、,，\n]/).forEach(p => {
        const t = p.replace(/^\s*[（(]?\d{1,3}[)）]?\s*/, '').trim();
        if (t) flat.push(t);
      });
      const allFound = flat.length > 0 && flat.every(p => {
        const a = normalizeForMatch(p);
        return !a || src.includes(a);
      });
      if (!allFound) issues.push('答案在原文中找不到');
    }
  }

  return { ok: issues.length === 0, issues };
}

const JUDGE_TRUE = ['正确', '对', '√', 'T', 'TRUE', '是', 'YES', 'Y'];
const JUDGE_FALSE = ['错误', '错', '×', 'X', 'F', 'FALSE', '否', 'NO', 'N'];

// 把模型返回的 JSON 规整成题目条目，并逐条核对原文
// sourceText：整份原文（核对与定位都用它）；chunkText：本段原文（优先在本段里定位）
function parseExtractResult(result, sourceText, chunkIndex, chunkText) {
  const items = [];
  const rawList = (result && (result.questions || result.items)) || [];

  rawList.forEach(raw => {
    if (!raw || !raw.text || !String(raw.text).trim()) return;

    const item = {
      id: uid(),
      type: 'choice',
      judge: false,
      number: String(raw.number == null ? '' : raw.number).trim(),
      section: String(raw.section || '').trim(),
      text: String(raw.text).trim(),
      options: [],
      answer: '',
      blanks: [],
      keywords: [],
      multi: false,
      shared: null,
      explanation: String(raw.explanation || '').trim(),
      uncertain: !!raw.uncertain,
      needsAnswer: false,
      issues: [],
      ok: false,
      snippet: '',
      chunkIndex: chunkIndex || 0,
      _checked: true
    };

    const rawType = String(raw.type || '').toLowerCase();
    if (rawType === 'judge' || rawType === 'true_false' || rawType === '判断' || rawType === '判断题') {
      item.type = 'choice';
      item.judge = true;
      item.options = ['正确', '错误'];
    } else if (rawType === 'multi' || rawType === 'multiple' || rawType === '多选' || rawType === '多选题') {
      item.type = 'choice';
      item.multi = true;
    } else if (rawType === 'fill_blank' || rawType === '填空' || rawType === '填空题') {
      item.type = 'fill_blank';
    } else if (rawType === 'short_answer' || rawType === '简答' || rawType === '简答题' || rawType === '名词解释') {
      item.type = 'short_answer';
    }

    // 共用选项题：整组一道题（subquestions）；模型若还按老习惯拆成小题，记下序号，后面合并
    const sharedFlag = raw.shared_options === true || raw.sharedOptions === true
      || String(raw.shared_options || '').toLowerCase() === 'true';
    const rawSubs = Array.isArray(raw.subquestions) ? raw.subquestions
      : (Array.isArray(raw.subs) ? raw.subs : []);
    if (sharedFlag) {
      item.shared = {
        groupNo: String(raw.number == null ? '' : raw.number).trim(),
        subNo: String(raw.sub_no == null ? '' : raw.sub_no).trim(),
        groupSize: parseInt(raw.group_size, 10) || 0
      };
    }
    if (sharedFlag && rawSubs.length) {
      item.subs = rawSubs.map((s, i) => ({
        subNo: String((s && s.sub_no) == null ? '' : s.sub_no).trim() || ('(' + (i + 1) + ')'),
        text: String((s && s.text) || '').trim(),
        answer: String((s && s.answer) == null ? '' : s.answer).trim(),
        explanation: String((s && s.explanation) || '').trim()
      })).filter(s => s.text);
      item.shared.groupSize = item.subs.length;
    }

    const ans = raw.answer == null ? '' : String(raw.answer).trim();

    if (item.subs && item.subs.length) {
      // 共用选项题整组：答案按小题存，汇总写法只用于显示
      item.options = (raw.options || []).map(normOptionText).filter(Boolean);
      let missing = 0;
      item.subs.forEach(s => { if (sharedSubAnswerIdx(item, s) < 0) missing++; });
      if (missing) {
        item.needsAnswer = true;
        item.issues.push('有 ' + missing + ' 个小题没识别出答案');
      }
      item.answer = sharedAnswerString(item);
    } else if (item.type === 'choice') {
      if (!item.judge) {
        const seen = new Set();
        item.options = (raw.options || []).map(normOptionText).filter(Boolean).filter(o => {
          const k = o.replace(/\s+/g, '');
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
      }
      // 答案里的分隔符（空格、顿号、逗号、分号）先去掉，才能认出 "A、C" 这种写法
      const lettersOnly = ans.replace(/[\s,，、；;．.\-]/g, '').toUpperCase();
      if (!ans) {
        item.needsAnswer = true;
      } else if (item.judge) {
        const up = ans.toUpperCase();
        if (JUDGE_TRUE.includes(up)) item.answer = '正确';
        else if (JUDGE_FALSE.includes(up)) item.answer = '错误';
        else { item.needsAnswer = true; item.issues.push('判断题答案无法识别：' + ans); }
      } else if (/^[A-Z]$/.test(lettersOnly)) {
        const idx = lettersOnly.charCodeAt(0) - 65;
        if (idx >= 0 && idx < item.options.length) item.answer = item.options[idx];
        else { item.needsAnswer = true; item.issues.push('答案是字母 ' + ans + '，但对不上选项'); }
      } else if (/^[A-Z]{2,}$/.test(lettersOnly) && lettersOnly.split('').every(l => l.charCodeAt(0) - 65 < item.options.length)) {
        // 多选题：答案是一串字母（如 ABC / A、C），映射成各选项原文
        const letters = lettersOnly.split('');
        const texts = letters.map(l => item.options[l.charCodeAt(0) - 65]).filter(Boolean);
        if (texts.length === letters.length && texts.length >= 2) {
          item.multi = true;
          item.answer = texts.join('；');
        } else {
          item.needsAnswer = true;
          item.issues.push('多选答案 ' + ans + ' 对不上选项');
        }
      } else {
        const norm = normalizeForMatch(ans);
        const hit = item.options.find(o => normalizeForMatch(o) === norm)
          || item.options.find(o => normalizeForMatch(o).includes(norm) || norm.includes(normalizeForMatch(o)));
        if (hit) {
          item.answer = hit;
          // 模型标了多选，但答案只对上了一个选项：保留多选标记，提醒人工确认
          if (item.multi) item.issues.push('多选题只识别出 1 个正确答案，请确认');
        } else if (item.multi && /[；;]/.test(ans)) {
          // 多选题答案是多个选项原文用；连接：逐个对到选项上
          const parts = ans.split(/[；;]/).map(s => s.trim()).filter(Boolean);
          const hits = parts.map(p => {
            const n2 = normalizeForMatch(p);
            return item.options.find(o => normalizeForMatch(o) === n2)
              || item.options.find(o => normalizeForMatch(o).includes(n2) || n2.includes(normalizeForMatch(o)));
          }).filter(Boolean);
          if (hits.length === parts.length && hits.length >= 2) {
            item.answer = hits.join('；');
          } else {
            item.needsAnswer = true;
            item.issues.push('多选答案 ' + ans + ' 对不上选项');
          }
        } else {
          item.needsAnswer = true;
          item.issues.push('答案对不上任何选项：' + ans);
        }
      }
    } else if (item.type === 'fill_blank') {
      const blankCount = (item.text.match(/____|＿＿/g) || []).length;
      if (!ans) {
        item.needsAnswer = true;
      } else {
        item.answer = ans;
        if (blankCount > 1) {
          const parts = ans.split(/[；;、,，]/).map(s => s.trim()).filter(Boolean);
          if (parts.length === blankCount) item.blanks = parts;
          else item.issues.push('有 ' + blankCount + ' 个空，但答案无法按空拆分');
        }
      }
    } else {
      if (!ans) {
        item.needsAnswer = true;
      } else {
        item.answer = ans;
        const kw = Array.isArray(raw.keywords) ? raw.keywords.map(k => String(k).trim()).filter(Boolean) : [];
        item.keywords = kw.length ? kw
          : ans.split(/[，。；、,;]/).map(s => s.trim()).filter(s => s.length >= 2 && s.length <= 20).slice(0, 5);
      }
    }

    // 共用选项题整组：大题说明若不是原文原话，回到原文里找那一行，找不到就标成程序补的（不参与核对）
    if (item.subs && item.subs.length) {
      const src = normalizeForMatch(sourceText);
      if (!item.text || !src.includes(normalizeForMatch(item.text))) {
        const stem = findSharedStem(sourceText, item.subs[0].text);
        item.text = stem || '共用选项题';
        item._syntheticStem = true;
      }
    }

    const v = verifyExtracted(item, sourceText);
    item.issues = item.issues.concat(v.issues);
    item.snippet = findSourceSnippet(sourceText, item, chunkText);
    if (!item.snippet) item.issues.push('未能在原文中定位到这道题');
    item.ok = item.issues.length === 0;
    item._checked = !exIsRisk(item);   // 疑似改写/编造/定位不到原文的默认不勾选；待补答案的照常勾选入库
    items.push(item);
  });

  return items;
}

async function callExtractAPI(chunkText, onChunk, opts, expectNos) {
  if (!settings.apiKey) throw new Error('请先在「设置」页填写 API Key');
  const expectHint = (expectNos && expectNos.length)
    ? `\n\n【本段应包含题号】${expectNos.join('、')}。这些题号在原文里确实存在，必须全部输出，一题都不能漏；如果某个题号在原文里找不到，就不要输出它。`
    : '';
  const body = {
    model: settings.model || 'deepseek-chat',
    messages: [
      { role: 'system', content: EXTRACT_SYSTEM_PROMPT },
      { role: 'user', content: '请把下面这段原文里已经存在的题目原样抽取出来，不要生成新题目，不要改写任何文字：\n\n' + chunkText + expectHint }
    ],
    temperature: 0.1,
    max_tokens: 8192,
    response_format: { type: 'json_object' },
    stream: true
  };
  const { content, raw, finishReason } = await streamChatCompletion(body, onChunk, opts);
  const parsed = safeParseJSON(content, raw);
  if (parsed && typeof parsed === 'object' && finishReason === 'length') parsed._truncated = true;
  return parsed;
}

// ── 抽取流程 ──
let _extractState = null;
let _extractRun = null;          // 正在跑的一次抽取：{ aborted, ctrls:Set, t0, timer }
const EXTRACT_CONCURRENCY = 3;   // 同时跑几段
const EXTRACT_TIMEOUT_MS = 240000; // 单段超时（毫秒）：学校网关第一次请求可能要排队 1 分多钟

function stopExtract() {
  if (!_extractRun) return;
  _extractRun.aborted = true;
  _extractRun.ctrls.forEach(c => { try { c.abort(); } catch (e) {} });
  const st = document.getElementById('extractStatus');
  if (st) st.innerHTML = '⏹ 正在停止…';
}

function _extractStatusHtml(extra) {
  const run = _extractRun;
  if (!run) return extra || '';
  const sec = Math.round((Date.now() - run.t0) / 1000);
  return `已用 ${sec} 秒 · ${extra || ''}`;
}

// 跑一段：带超时，失败（不是被停止）就再试一次
async function _extractOneChunk(chunk, idx, total, onProgress, expectNos) {
  let lastErr = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    if (_extractRun && _extractRun.aborted) throw new Error('已停止');
    const ctl = new AbortController();
    if (_extractRun) _extractRun.ctrls.add(ctl);
    const timer = setTimeout(() => { try { ctl.abort(); } catch (e) {} }, EXTRACT_TIMEOUT_MS);
    try {
      const result = await callExtractAPI(chunk, (partial) => onProgress(idx, partial), { signal: ctl.signal }, expectNos);
      return result;
    } catch (e) {
      lastErr = e;
      const msg = String((e && e.message) || e);
      if (msg.indexOf('已停止') >= 0 || (_extractRun && _extractRun.aborted)) throw e;
      if (attempt === 1) onProgress(idx, '（第 1 次失败：' + msg.slice(0, 40) + '，重试中…）', true);
    } finally {
      clearTimeout(timer);
      if (_extractRun) _extractRun.ctrls.delete(ctl);
    }
  }
  throw lastErr;
}

// 「AI 先识别题目结构」开关
function toggleAiStructure(on) {
  settings.aiStructure = !!on;
  saveSettings(settings);
  toast(on ? '已开启：先让 AI 识别题目结构再抽取' : '已关闭：只用规则切分（更快，但排版没见过的容易漏题）', 'info');
}

async function startExtract() {
  const fileInput = document.getElementById('extractFileInput');
  const paste = document.getElementById('extractText').value.trim();
  const btn = document.getElementById('extractBtn');
  const stopBtn = document.getElementById('extractStopBtn');
  const status = document.getElementById('extractStatus');
  const preview = document.getElementById('extractPreview');

  if (!settings.apiKey || !settings.apiKey.trim()) {
    toast('抽取需要 API Key，请先到「设置」页填写', 'error');
    return;
  }

  let text = paste;
  if (fileInput.files.length > 0) {
    const file = fileInput.files[0];
    const name = file.name.toLowerCase();
    try {
      if (name.endsWith('.docx')) text = (await DocxParser.extractText(file)).text;
      else if (name.endsWith('.pdf')) text = (await extractPdfText(file)).text;
      else text = await file.text();
    } catch (e) {
      toast('文件解析失败：' + e.message, 'error');
      return;
    }
  }

  if (!text || text.length < 10) {
    toast('请上传题库文件，或粘贴至少 10 个字的题目文本', 'error');
    return;
  }

  // 归一化：去掉 Word 里并不存在的 ** / # / > 等标记，后面切块、定位、原文对照都用这份
  text = normalizeSourceText(text);
  if (!text || text.length < 10) {
    toast('文本内容太少，请检查文件', 'error');
    return;
  }

  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> AI 正在抽取题目...';
  if (stopBtn) stopBtn.style.display = '';
  preview.style.display = 'none';

  _extractRun = { aborted: false, ctrls: new Set(), t0: Date.now(), timer: null };
  const run = _extractRun;
  const warnings = [];

  // 第一步：让 AI 判断题目边界（结构识别）。失败或定位率太低就退回规则切分。
  let plan = null;
  if (settings.aiStructure !== false && text.length <= 60000) {
    status.innerHTML = '🧠 AI 正在识别题目结构…';
    try {
      const ctl = new AbortController();
      run.ctrls.add(ctl);
      const timer = setTimeout(() => { try { ctl.abort(); } catch (e) {} }, EXTRACT_TIMEOUT_MS);
      let scanRes = null;
      try {
        scanRes = await callStructureAPI(text, (partial) => {
          status.innerHTML = '🧠 AI 正在识别题目结构… 模型已输出 ' + (partial || '').length + ' 字';
        }, { signal: ctl.signal });
      } finally {
        clearTimeout(timer);
        run.ctrls.delete(ctl);
      }
      plan = buildStructurePlan(text, scanRes);
      if (!plan || !plan.chunks.length) {
        warnings.push('AI 结构识别没给出可用的题目起点，已改用规则切分');
        plan = null;
      } else if (plan.locateRate < 0.7) {
        warnings.push(`AI 结构识别只定位到 ${plan.located}/${plan.asked} 道题，已改用规则切分`);
        plan = null;
      } else {
        warnings.push(`AI 结构识别：定位到 ${plan.located} 道题，切成 ${plan.chunks.length} 段`
          + (plan.missed && plan.missed.length ? `；有 ${plan.missed.length} 个起点在原文里找不到（题号 ${plan.missed.map(m => m.no || '?').slice(0, 20).join('、')}）` : ''));
      }
    } catch (e) {
      const msg = String((e && e.message) || e);
      if (msg.indexOf('已停止') >= 0 || run.aborted) {
        _extractRun = null;
        btn.disabled = false;
        btn.innerHTML = '🔍 抽取题目';
        if (stopBtn) stopBtn.style.display = 'none';
        status.innerHTML = '⏹ 已停止';
        return;
      }
      warnings.push('AI 结构识别失败，已改用规则切分：' + msg.slice(0, 40));
      plan = null;
    }
  }

  const chunks = plan ? plan.chunks.map(c => c.text) : splitForExtract(text);
  const chunkExpect = plan ? plan.chunks.map(c => c.expectNos) : null;
  const chunkBlocks = plan ? plan.chunks.map(c => c.blocks || []) : null;
  const scan = scanQuestionHeads(text);
  const sourceMarks = scan.count;

  const items = [];
  const skipped = [];
  const failed = [];
  const chunkChars = chunks.map(() => 0);
  const chunkNote = chunks.map(() => '');
  let doneCount = 0;
  let running = [];

  const paint = () => {
    const runningTxt = running.length
      ? running.map(i => {
          const note = chunkNote[i];
          const prog = chunkChars[i] ? '模型已输出 ' + chunkChars[i] + ' 字' : '等待回应';
          return `第 ${i + 1} 段${note ? ' ' + note : ' ' + prog}`;
        }).join('；')
      : '收尾中';
    status.innerHTML = _extractStatusHtml(`已完成 ${doneCount}/${chunks.length} 段 · 正在 ${runningTxt} · 已得 ${items.length} 题`);
  };
  run.timer = setInterval(paint, 1000);
  paint();

  const onProgress = (idx, partial, isNote) => {
    if (isNote) { chunkNote[idx] = partial; }
    else { chunkNote[idx] = ''; chunkChars[idx] = (partial || '').length; }
    paint();
  };

  // 三段三段地跑，谁先回来谁先处理
  let next = 0;
  const worker = async () => {
    while (next < chunks.length && !run.aborted) {
      const i = next++;
      running.push(i);
      paint();
      try {
        let result = await _extractOneChunk(chunks[i], i, chunks.length, onProgress, chunkExpect ? chunkExpect[i] : null);
        // 模型输出被截断（JSON 写不完）：把这段拆成更小的几段重抽，尽量不丢题
        if (result && (result._salvaged || result._truncated)) {
          const parts = splitForExtract(chunks[i], Math.max(500, Math.round(chunks[i].length / 2)));
          if (parts.length > 1) {
            onProgress(i, `（输出被截断，拆成 ${parts.length} 小段重抽…）`, true);
            const merged = { questions: [], skipped: [] };
            for (let k = 0; k < parts.length && !run.aborted; k++) {
              const r = await _extractOneChunk(parts[k], i, chunks.length, onProgress);
              ((r && (r.questions || r.items)) || []).forEach(q => merged.questions.push(q));
              ((r && r.skipped) || []).forEach(s => merged.skipped.push(String(s)));
            }
            result = merged;
            warnings.push(`第 ${i + 1} 段模型输出被截断，已自动拆成 ${parts.length} 小段重抽`);
          } else {
            const got = ((result.questions || result.items) || []).length;
            warnings.push(`第 ${i + 1} 段模型输出被截断，只抢救出 ${got} 题，建议对这一段单独重抽`);
          }
        }
        const parsed = parseExtractResult(result, text, i, chunks[i]);
        parsed.forEach((it, k) => { it._seq = i * 100000 + k; });
        items.push(...parsed);
        ((result && result.skipped) || []).forEach(s => skipped.push(String(s)));

        // AI 结构识别给了本段应有的题号：漏掉的题单独补抽一次（只抽那一道题的原文）
        if (chunkExpect && chunkExpect[i] && chunkExpect[i].length && !run.aborted) {
          const gotNos = new Set(parsed.map(p => String(p.number || '').trim()));
          const missing = chunkExpect[i].filter(n => !gotNos.has(String(n).trim()));
          if (missing.length) {
            onProgress(i, `（漏了题号 ${missing.join('、')}，单独补抽…）`, true);
            const blocks = (chunkBlocks && chunkBlocks[i]) || [];
            let stillMissing = missing.slice();
            const gaveUp = [];
            for (const no of missing) {
              if (run.aborted) break;
              const blk = blocks.find(b => String(b.no).trim() === String(no).trim());
              if (!blk || !blk.text) { gaveUp.push(no); continue; }
              if (blk.text.length > 3000) { gaveUp.push(no); continue; }
              try {
                const r2 = await _extractOneChunk(blk.text, i, chunks.length, onProgress, [no]);
                const all2 = parseExtractResult(r2, text, i, blk.text);
                // 只收题号对得上的，避免补抽时把整段内容重复带进来
                const p2 = all2.filter(x => !x.number || String(x.number).trim() === String(no).trim());
                p2.forEach((it, k) => { it._seq = i * 100000 + 500 + k; });
                items.push(...p2);
                if (p2.some(x => String(x.number || '').trim() === String(no).trim())) {
                  stillMissing = stillMissing.filter(x => x !== no);
                }
              } catch (e) { /* 补抽失败就记进 warnings */ }
            }
            const left = stillMissing.concat(gaveUp.filter(x => stillMissing.indexOf(x) < 0));
            if (left.length) {
              warnings.push(`第 ${i + 1} 段漏了题号 ${left.join('、')}，单独补抽后仍未补齐，请对照原文检查`);
            } else {
              warnings.push(`第 ${i + 1} 段漏了题号 ${missing.join('、')}，已单独补抽补齐`);
            }
          }
        }
      } catch (e) {
        const msg = String((e && e.message) || e);
        if (msg.indexOf('已停止') < 0 && !run.aborted) failed.push('第 ' + (i + 1) + ' 段：' + msg.slice(0, 60));
      } finally {
        running = running.filter(x => x !== i);
        doneCount++;
        paint();
      }
    }
  };

  try {
    const workers = [];
    for (let k = 0; k < Math.min(EXTRACT_CONCURRENCY, chunks.length); k++) workers.push(worker());
    await Promise.all(workers);
  } finally {
    clearInterval(run.timer);
    _extractRun = null;
    btn.disabled = false;
    btn.innerHTML = '🔍 抽取题目';
    if (stopBtn) stopBtn.style.display = 'none';
  }

  // 按原题顺序排好（并发回来顺序不固定），并去掉重复题
  items.sort((a, b) => (a._seq || 0) - (b._seq || 0));
  const beforeDedup = items.length;
  const uniqueItems = dedupeExtractItems(items);
  const dropped = beforeDedup - uniqueItems.length;
  if (dropped > 0) warnings.push(`去掉 ${dropped} 道重复题（同一题号同一题干）`);
  // 共用选项题：模型若把小题拆开了，合并回整组一道题（题数要和原文件一致）
  const mergedItems = mergeSharedItems(uniqueItems, text);
  if (mergedItems.length < uniqueItems.length) {
    warnings.push(`把 ${uniqueItems.length - mergedItems.length} 道共用选项小题合并回整组（整组算一道题）`);
  }
  items.length = 0;
  mergedItems.forEach(x => items.push(x));

  if (!items.length) {
    status.innerHTML = run.aborted ? '⏹ 已停止，没有抽取到题目' : '没有抽取到任何题目';
    toast(run.aborted ? '已停止' : '没有抽取到题目，请确认文本是题库', 'error');
    return;
  }

  _extractState = { items, skipped, failed, warnings, sourceMarks, scan, sourceText: text, chunks, plan };
  status.innerHTML = `✅ 抽取完成，用时 ${Math.round((Date.now() - run.t0) / 1000)} 秒` + (failed.length ? `，${failed.length} 段失败` : '');
  renderExtractPreview();
}

function renderExtractPreview() {
  const box = document.getElementById('extractPreview');
  const st = _extractState;
  if (!box || !st) return;

  const total = st.items.length;
  const okCount = st.items.filter(x => x.ok).length;
  const needCount = st.items.filter(x => x.needsAnswer).length;
  const warnCount = st.items.filter(x => exIsRisk(x)).length;
  const scan = st.scan || scanQuestionHeads(st.sourceText || '');
  const miss = computeMissingNumbers(scan.numbers, st.items);

  let srcLine = '';
  if (scan.mode === 'head' && scan.numbers.length) {
    const first = scan.numbers[0];
    const last = scan.numbers[scan.numbers.length - 1];
    srcLine = `原文共 <strong>${scan.count}</strong> 题（题号 ${first}–${last}）`;
    if (miss.missing.length) {
      const shown = miss.missing.slice(0, 40).join('、');
      srcLine += ` · <span style="color:var(--danger);font-weight:600;">漏了 ${miss.missing.length} 题：${shown}${miss.missing.length > 40 ? '…' : ''}</span>`;
    } else {
      srcLine += ' · <span style="color:var(--success);">题号齐全</span>';
    }
  } else {
    srcLine = `原文题号约 ${scan.count} 个` + (Math.abs(scan.count - total) > Math.max(2, total * 0.2) ? '，与识别数量差距较大，可能有漏题，请对照原文检查' : '');
  }
  if (st.skipped.length) srcLine += ` · 跳过非题目内容 ${st.skipped.length} 处`;
  if (scan.mode === 'head' && total > scan.count) srcLine += ` · 比原文多 ${total - scan.count} 道（应为拆分出来的小题）`;

  let html = `
    <div class="ex-summary">
      <div>共识别 <strong>${total}</strong> 道题 · 逐字核对通过 <strong>${okCount}</strong> · 需核对 <strong>${warnCount}</strong> · 待补答案 <strong>${needCount}</strong></div>
      <div style="font-size:.78rem;color:var(--text-muted);margin-top:4px;">${srcLine}</div>
      ${(st.warnings && st.warnings.length) ? `<div style="font-size:.78rem;color:var(--warning);margin-top:4px;">⚠️ ${st.warnings.map(escapeHtml).join('；')}</div>` : ''}
      ${st.failed.length ? `<div style="font-size:.78rem;color:var(--danger);margin-top:4px;">⚠️ 有 ${st.failed.length} 段抽取失败：${escapeHtml(st.failed.join('；'))}</div>` : ''}
      <div style="font-size:.78rem;color:var(--text-muted);margin-top:4px;">左侧是原文片段，右侧是抽取结果，可直接修改。<span style="color:var(--danger);">标红</span>的题（AI 可能改写、编造，或在原文里定位不到）默认不勾选；<span style="color:var(--warning);">待补答案</span>的题会照常入库，之后可在题库里补答案。</div>
    </div>`;

  st.items.forEach((it, idx) => {
    html += renderExtractItem(it, idx);
  });

  html += `
    <div class="btn-row" style="margin-top:12px;">
      <button class="btn btn-primary btn-lg" onclick="importExtracted()">✅ 导入勾选的题目</button>
      <button class="btn btn-ghost" onclick="cancelExtract()">取消</button>
    </div>`;

  box.innerHTML = html;
  box.style.display = '';
}

function renderExtractItem(it, idx) {
  const checked = it._checked !== false;
  const isGroup = Array.isArray(it.subs) && it.subs.length > 0;
  const cls = exIsRisk(it) ? 'ex-warn' : (it.ok && !it.needsAnswer ? 'ex-ok' : 'ex-pending');
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let optHtml = '';
  if (it.type === 'choice') {
    optHtml = (it.options || []).map((o, i) => `
      <div class="ex-opt">
        <span class="ex-opt-letter">${letters[i] || ''}</span>
        <input type="text" value="${escapeHtml(o)}" data-id="${it.id}" data-field="opt" data-idx="${i}" oninput="exEdit(this)" ${it.judge ? 'readonly' : ''}>
      </div>`).join('');
  }

  // 共用选项题整组：每个小题一行（题干 / 答案 / 解析），答案按小题改
  let subHtml = '';
  let ansHtml = '';
  if (isGroup) {
    subHtml = '<div class="ex-subs">' + it.subs.map((s, i) => `
      <div class="ex-sub">
        <span class="ex-sub-no">${escapeHtml(s.subNo || ('(' + (i + 1) + ')'))}</span>
        <div class="ex-sub-body">
          <textarea rows="2" data-id="${it.id}" data-field="sub_text" data-sub="${i}" oninput="exEdit(this)" placeholder="小题题干">${escapeHtml(s.text)}</textarea>
          <div class="ex-sub-row">
            <input type="text" value="${escapeHtml(s.answer)}" data-id="${it.id}" data-field="sub_answer" data-sub="${i}" oninput="exEdit(this)" onchange="exEditSubAnswer(this)" placeholder="答案（填字母如 A，或选项原文）">
            <input type="text" value="${escapeHtml(s.explanation || '')}" data-id="${it.id}" data-field="sub_expl" data-sub="${i}" oninput="exEdit(this)" placeholder="解析（可空）">
          </div>
        </div>
      </div>`).join('') + '</div>';
    ansHtml = `<div class="ex-anssum" id="ex-anssum-${it.id}">整组答案：${escapeHtml(sharedAnswerString(it))}</div>`;
  } else {
    ansHtml = `
          <input type="text" value="${escapeHtml(it.answer)}" data-id="${it.id}" data-field="answer" oninput="exEdit(this)" onchange="exEditAnswer(this)"
                 placeholder="${it.type === 'choice' ? '答案：填选项原文，或 A/B/C…（多选填 ABC）' : '答案'}">
          <input type="text" value="${escapeHtml(it.explanation)}" data-id="${it.id}" data-field="explanation" oninput="exEdit(this)" placeholder="解析（可空）">`;
  }

  return `
    <div class="ex-item ${cls}" id="ex-item-${it.id}">
      <div class="ex-head">
        <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
          <input type="checkbox" data-id="${it.id}" data-field="checked" onchange="exEdit(this)" ${checked ? 'checked' : ''}>
          <strong>第 ${idx + 1} 题</strong>${it.number ? `（原题号 ${escapeHtml(it.number)}）` : ''}
        </label>
        <select data-id="${it.id}" data-field="type" onchange="exEdit(this)">
          <option value="choice" ${it.type === 'choice' ? 'selected' : ''}>选择题${it.judge ? '（判断）' : ''}</option>
          <option value="fill_blank" ${it.type === 'fill_blank' ? 'selected' : ''}>填空题</option>
          <option value="short_answer" ${it.type === 'short_answer' ? 'selected' : ''}>简答题</option>
        </select>
        <span id="ex-status-${it.id}" style="display:flex;gap:6px;flex-wrap:wrap;">${exStatusHtml(it)}</span>
      </div>
      <div class="ex-body">
        <div class="ex-src">${it.snippet ? escapeHtml(it.snippet) : '<span style="color:var(--danger);">未能在原文中定位到这道题</span>'}</div>
        <div class="ex-edit">
          <textarea rows="2" data-id="${it.id}" data-field="text" oninput="exEdit(this)" placeholder="${isGroup ? '大题说明（共用选项题）' : '题干'}">${escapeHtml(it.text)}</textarea>
          ${optHtml}
          ${subHtml}
          ${ansHtml}
          <input type="text" value="${escapeHtml(it.section)}" data-id="${it.id}" data-field="section" oninput="exEdit(this)" placeholder="所属章节（可空，同章节的题会归到一个知识点）">
        </div>
      </div>
      <div class="ex-issues" id="ex-issues-${it.id}">${exIssuesHtml(it)}</div>
    </div>`;
}

function exStatusHtml(it) {
  const tip = escapeHtml((it.issues || []).join('；'));
  let s = '';
  if (exIsRisk(it)) s += `<span class="ex-badge warn" title="${tip}">需核对</span>`;
  else if (it.ok) s += '<span class="ex-badge ok">核对通过</span>';
  else s += `<span class="ex-badge pending" title="${tip}">需确认</span>`;
  if (it.needsAnswer) s += '<span class="ex-badge pending">待补答案</span>';
  if (it.multi) s += '<span class="ex-badge multi" title="多选题：练习时要选全，全对才算对">多选</span>';
  if (Array.isArray(it.subs) && it.subs.length) {
    s += `<span class="ex-badge shared" title="整组算一道题：${it.subs.length} 个小题共用同一份选项">共用选项 · ${it.subs.length} 小题</span>`;
  } else if (it.shared) {
    const bits = ['共用选项'];
    if (it.shared.subNo) bits.push('小题 ' + it.shared.subNo);
    if (it.shared.groupSize) bits.push('共 ' + it.shared.groupSize + ' 题');
    s += `<span class="ex-badge shared" title="这一组小题共用同一份选项，已复制到每道小题里">${escapeHtml(bits.join(' · '))}</span>`;
  }
  if (it.uncertain) s += '<span class="ex-badge warn">AI 拿不准</span>';
  return s;
}

// 疑似 AI 改写 / 编造 / 定位不到原文的信号：这类题默认不勾选，防止幻觉直接入库
const EX_RISK_RE = /原文中找不到|选项不足|题干为空|无法核对|未能在原文中定位|无法定位|定位失败/;
function exIsRisk(it) { return (it.issues || []).some(m => EX_RISK_RE.test(m)); }

function exIssuesHtml(it) {
  if (!it.issues || !it.issues.length) return '';
  return '⚠️ ' + it.issues.map(escapeHtml).join('；');
}

// 预览里改字段：同步到状态并重新核对
function exEdit(el) {
  if (!_extractState) return;
  const id = el.getAttribute('data-id');
  const field = el.getAttribute('data-field');
  const it = _extractState.items.find(x => x.id === id);
  if (!it) return;

  const isGroup = Array.isArray(it.subs) && it.subs.length > 0;
  const subIdx = Number(el.getAttribute('data-sub'));

  if (field === 'text') {
    it.text = el.value;
    if (isGroup) it._syntheticStem = !el.value.trim();
  }
  else if (field === 'answer') {
    if (isGroup) return;   // 整组题没有单个答案框，答案按小题改
    it.answer = el.value;
    it.needsAnswer = !el.value.trim();
    const letters = el.value.replace(/[\s,，、；;．.\-]/g, '').toUpperCase();
    it.multi = (/^[A-Z]{2,}$/.test(letters) && letters.split('').every(l => l.charCodeAt(0) - 65 < (it.options || []).length)) || /[；;]/.test(el.value);
  }
  else if (field === 'explanation') it.explanation = el.value;
  else if (field === 'sub_text') { if (it.subs[subIdx]) it.subs[subIdx].text = el.value; }
  else if (field === 'sub_answer') {
    const s = it.subs[subIdx];
    if (s) {
      s.answer = el.value;
      it.answer = sharedAnswerString(it);
      it.needsAnswer = it.subs.some(x => sharedSubAnswerIdx(it, x) < 0);
    }
  }
  else if (field === 'sub_expl') { if (it.subs[subIdx]) it.subs[subIdx].explanation = el.value; }
  else if (field === 'section') it.section = el.value.trim();
  else if (field === 'opt') it.options[Number(el.getAttribute('data-idx'))] = el.value;
  else if (field === 'checked') it._checked = el.checked;
  else if (field === 'type') {
    it.type = el.value;
    if (el.value !== 'choice') { it.options = []; it.judge = false; it.multi = false; it.shared = null; it.subs = null; }
    recheckExtractItem(it);
    renderExtractPreview();
    return;
  }

  recheckExtractItem(it);
  refreshExtractItemDom(it, field);
}

// 答案框失焦时：把 "ABC" / "A、C" 这种字母写法换成选项原文，多选自动打标
function exEditAnswer(el) {
  exEdit(el);
  if (!_extractState) return;
  const id = el.getAttribute('data-id');
  const it = _extractState.items.find(x => x.id === id);
  if (!it || it.type !== 'choice' || it.judge) return;
  const letters = String(el.value || '').replace(/[\s,，、；;．.\-]/g, '').toUpperCase();
  if (!/^[A-Z]+$/.test(letters)) return;
  const texts = letters.split('').map(l => it.options[l.charCodeAt(0) - 65]).filter(Boolean);
  if (texts.length !== letters.length || !texts.length) return;
  it.answer = texts.join('；');
  it.multi = letters.length > 1;
  it.needsAnswer = false;
  el.value = it.answer;
  recheckExtractItem(it);
  refreshExtractItemDom(it, 'answer');
}

// 共用选项题的小题答案框失焦：字母写法换成选项原文
function exEditSubAnswer(el) {
  exEdit(el);
  if (!_extractState) return;
  const id = el.getAttribute('data-id');
  const it = _extractState.items.find(x => x.id === id);
  const i = Number(el.getAttribute('data-sub'));
  const s = it && Array.isArray(it.subs) && it.subs[i];
  if (!s) return;
  const letters = String(el.value || '').replace(/[\s,，、；;．.\-()（）]/g, '').toUpperCase();
  if (!/^[A-Z]$/.test(letters)) return;
  const t = (it.options || [])[letters.charCodeAt(0) - 65];
  if (!t) return;
  s.answer = t;
  el.value = t;
  it.answer = sharedAnswerString(it);
  it.needsAnswer = it.subs.some(x => sharedSubAnswerIdx(it, x) < 0);
  recheckExtractItem(it);
  refreshExtractItemDom(it, 'answer');
}

function refreshExtractItemDom(it, field) {
  const id = it.id;
  const statusEl = document.getElementById('ex-status-' + id);
  if (statusEl) statusEl.innerHTML = exStatusHtml(it);
  const issuesEl = document.getElementById('ex-issues-' + id);
  if (issuesEl) issuesEl.innerHTML = exIssuesHtml(it);
  const sumEl = document.getElementById('ex-anssum-' + id);
  if (sumEl && Array.isArray(it.subs) && it.subs.length) sumEl.textContent = '整组答案：' + sharedAnswerString(it);
  const box = document.getElementById('ex-item-' + id);
  if (box) box.className = 'ex-item ' + (exIsRisk(it) ? 'ex-warn' : (it.ok && !it.needsAnswer ? 'ex-ok' : 'ex-pending'));
  // 原来因疑似改写被取消勾选的题，改到能逐字对上原文后自动勾回
  if (field !== 'checked' && it._checked === false && !exIsRisk(it)) {
    it._checked = true;
    const cb = box && box.querySelector('input[data-field="checked"]');
    if (cb) cb.checked = true;
  }
}

function recheckExtractItem(it) {
  const st = _extractState;
  const chunk = (st && st.chunks && st.chunks[it.chunkIndex]) || '';
  const src = (st && st.sourceText) || chunk;
  // 保留"结构性问题"（如答案对不上选项），重新跑一遍原文核对
  const structural = it.issues.filter(m => !EX_RISK_RE.test(m));
  const v = verifyExtracted(it, src);
  it.issues = structural.concat(v.issues);
  it.snippet = findSourceSnippet(src, it, chunk);
  if (!it.snippet) it.issues.push('未能在原文中定位到这道题');
  it.ok = it.issues.length === 0;
}

function cancelExtract() {
  _extractState = null;
  const box = document.getElementById('extractPreview');
  if (box) { box.style.display = 'none'; box.innerHTML = ''; }
  const status = document.getElementById('extractStatus');
  if (status) status.innerHTML = '';
}

function buildExtractedKP(items, section, seq, partLabel) {
  const questions = { choice: [], fill_blank: [], short_answer: [] };
  items.forEach((it, idx) => {
    const base = {
      id: uid(), type: it.type, text: it.text, explanation: it.explanation || '',
      streak: 0, understandOnly: false,
      order: idx,                 // 组内原题顺序，练习时按这个顺序刷
      num: it.number || '',       // 原文题号，显示用
      tries: 0, correct: 0, lastWrong: false
    };
    if (it.needsAnswer) base.needsAnswer = true;
    if (it.shared) base.shared = Object.assign({}, it.shared);
    // 共用选项题整组：存成一道题，小题答案落到共用选项的原文上
    if (it.type === 'choice' && Array.isArray(it.subs) && it.subs.length) {
      questions.choice.push(Object.assign({}, base, {
        options: (it.options || []).slice(),
        answer: it.needsAnswer ? '' : sharedAnswerString(it),
        judge: false,
        multi: false,
        subs: it.subs.map((s, i) => {
          const oi = sharedSubAnswerIdx(it, s);
          return {
            subNo: s.subNo || ('(' + (i + 1) + ')'),
            text: s.text,
            answer: oi >= 0 ? it.options[oi] : '',
            explanation: s.explanation || ''
          };
        })
      }));
      return;
    }
    if (it.type === 'choice') {
      questions.choice.push(Object.assign({}, base, {
        options: (it.options || []).slice(),
        answer: it.needsAnswer ? '' : it.answer,
        judge: !!it.judge,
        multi: !!it.multi
      }));
    } else if (it.type === 'fill_blank') {
      questions.fill_blank.push(Object.assign({}, base, {
        answer: it.needsAnswer ? '' : it.answer,
        blanks: it.blanks && it.blanks.length ? it.blanks.slice() : null
      }));
    } else {
      questions.short_answer.push(Object.assign({}, base, {
        answer: it.needsAnswer ? '' : it.answer,
        keywords: (it.keywords || []).slice()
      }));
    }
  });

  const title = (section || ('导入题目 ' + seq)) + (partLabel || '');
  const kp = {
    id: uid(),
    content: title + '（练习组）',
    tags: ['导入题库'].concat(section ? [section] : []),
    questions,
    currentLevel: 'choice',
    _peakLevel: null,
    streak: 0,
    weight: 100,
    hidden: false,
    killedAt: null,
    _wasCorrectBefore: false,
    inWrongBook: false,
    wrongCycles: 0,
    masteredAt: null,
    reviewInterval: DEFAULT_REVIEW_DAYS,
    reviewEase: 1.8,
    reviewPasses: 0,
    imported: true,
    drill: true,        // 练习组：原题反复刷，不走知识点三级晋级/斩杀
    drillRounds: 0      // 已完整刷完的轮数
  };
  kp.currentLevel = getLevelOrder(kp)[0] || 'choice';
  return kp;
}

function importExtracted() {
  const st = _extractState;
  if (!st) return;
  const picked = st.items.filter(x => x._checked !== false);
  if (!picked.length) { toast('没有勾选任何题目', 'error'); return; }

  const groups = new Map();
  picked.forEach(it => {
    const key = it.section || '';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(it);
  });

  const sizeSel = document.getElementById('extractGroupSize');
  const PER_KP = Math.max(1, parseInt((sizeSel && sizeSel.value) || '10', 10) || 10);

  const newKPs = [];
  let seq = 0;
  groups.forEach((list, section) => {
    const parts = Math.ceil(list.length / PER_KP);
    for (let i = 0; i < list.length; i += PER_KP) {
      seq++;
      const partLabel = parts > 1 ? `（${Math.floor(i / PER_KP) + 1}/${parts}）` : '';
      newKPs.push(buildExtractedKP(list.slice(i, i + PER_KP), section, seq, partLabel));
    }
  });

  // 练习组不进主刷题的分批体系（batch 留空），避免把批次数撑大
  newKPs.forEach(kp => { kp.batch = 0; });
  proj().kps = proj().kps.concat(newKPs);
  saveData(data);
  renderBank();
  renderStudy();
  updateTopBar();
  autoBackup();

  const needCount = picked.filter(x => x.needsAnswer).length;
  _extractState = null;
  const box = document.getElementById('extractPreview');
  if (box) { box.style.display = 'none'; box.innerHTML = ''; }
  document.getElementById('extractText').value = '';
  document.getElementById('extractFileInput').value = '';
  document.getElementById('extractStatus').innerHTML = '';
  toast(`已导入 ${picked.length} 道题（${newKPs.length} 个练习组）${needCount ? `，其中 ${needCount} 道待补答案` : ''}。到「练习」页可以反复刷`, 'success');
  switchTab('drill');
}

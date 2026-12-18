// 10. IMPORT / EXPORT
// ──────────────────────────────────────

// Split text into API-sized chunks.
// 有章节/小节标题的文档（如“第1章”“（一）……”）按整节切块，绝不把一节切两半；
// 没有结构的文档沿用按段落贪心合并的老逻辑。
function splitIntoChunks(text) {
  // Split into paragraphs: DOCX uses \n\n, pasted text uses \n
  const rawParas = text.split(/\n\n|\n/).map(p => p.trim()).filter(p => p.length > 0);
  if (rawParas.length === 0) return [text];

  // Detect top-level item boundaries: e.g. "1、…" "26．…" "30.…"
  // Must start with 1-2 digits, then Chinese/JP punctuation, then Chinese char
  const TOP_RE = /^\d{1,2}[、．.]\s*[一-鿿]/;
  const isTop = (p) => TOP_RE.test(p);

  // 章节 / 小节标题（“第1章”“（一）”“## 标题”）
  const isHeading = (p) => /^第[0-9一二三四五六七八九十百]+章/.test(p)
    || /^[（(][一二三四五六七八九十]+[）)]/.test(p)
    || /^#{1,4}\s+/.test(p);

  const chunks = [];
  const pushGreedy = (paras, target) => {
    let current = '';
    for (let i = 0; i < paras.length; i++) {
      const para = paras[i];
      const candidate = current ? current + '\n\n' + para : para;
      if (candidate.length > target && current) {
        // Prefer cutting at a top-level boundary within the next 3 paragraphs
        let cutAt = i; // default: cut before current paragraph
        for (let look = i; look < Math.min(i + 3, paras.length); look++) {
          if (isTop(paras[look])) {
            let extended = current;
            for (let k = i; k < look; k++) {
              extended += '\n\n' + paras[k];
            }
            if (extended.length < target * 1.5) {
              chunks.push(extended.trim());
              current = '';
              i = look - 1;
              cutAt = -1;
              break;
            }
            break;
          }
        }
        if (cutAt >= 0) {
          chunks.push(current.trim());
          current = para;
        }
      } else {
        current = candidate;
      }
    }
    if (current.trim()) chunks.push(current.trim());
  };

  if (rawParas.filter(isHeading).length >= 2) {
    // 有结构的文档：先按标题切成“节”，再把整节拼成块（单节过长才内部再切）
    const MAX_CHUNK = 2500;
    const blocks = [];
    let cur = [];
    for (const p of rawParas) {
      if (isHeading(p) && cur.length) {
        blocks.push(cur.join('\n\n'));
        cur = [];
      }
      cur.push(p);
    }
    if (cur.length) blocks.push(cur.join('\n\n'));

    let current = '';
    for (const b of blocks) {
      if (b.length > MAX_CHUNK) {
        if (current) { chunks.push(current); current = ''; }
        pushGreedy(b.split(/\n\n+/).map(x => x.trim()).filter(Boolean), MAX_CHUNK);
        continue;
      }
      const candidate = current ? current + '\n\n' + b : b;
      if (candidate.length > MAX_CHUNK && current) {
        chunks.push(current);
        current = b;
      } else {
        current = candidate;
      }
    }
    if (current) chunks.push(current);
  } else {
    // 无结构文本：沿用原有“平行短清单不合并”的段落整理逻辑
    const isShortPlain = (p) => {
      const len = p.length;
      return len >= 5 && len <= 60 && !/^[\d(（①②③④⑤⑥⑦⑧⑨⑩第]/.test(p);
    };
    const parallelSet = new Set();
    for (let i = 0; i < rawParas.length; ) {
      if (isShortPlain(rawParas[i])) {
        let j = i + 1;
        while (j < rawParas.length && isShortPlain(rawParas[j])) j++;
        if (j - i >= 2) {
          for (let k = i; k < j; k++) parallelSet.add(k);
        }
        i = j;
      } else {
        i++;
      }
    }

    const paras = [];
    for (let i = 0; i < rawParas.length; ) {
      if (parallelSet.has(i)) {
        let group = rawParas[i];
        i++;
        while (i < rawParas.length && parallelSet.has(i)) {
          group += '；' + rawParas[i];
          i++;
        }
        paras.push(group);
      } else {
        let merged = rawParas[i];
        i++;
        while (i < rawParas.length && !parallelSet.has(i) && merged.length < 60) {
          merged += '\n' + rawParas[i];
          i++;
        }
        paras.push(merged);
      }
    }

    pushGreedy(paras, 2000);
  }

  // Add brief context to chunks after the first
  for (let c = 1; c < chunks.length; c++) {
    chunks[c] = '[接上文，第' + (c + 1) + '/' + chunks.length + '块] ' + chunks[c];
  }

  return chunks.length > 0 ? chunks : [text];
}

// 预检时估算考点数：有明确小节标题时按标题数（比按段落粗略估计准得多）
function estimateKnowledgePoints(text) {
  const lines = String(text || '').split(/\n+/).map(s => s.trim()).filter(Boolean);
  const sections = lines.filter(l => /^[（(][一二三四五六七八九十]+[）)]/.test(l) || /^#{1,4}\s+/.test(l)).length;
  if (sections >= 3) return sections;
  const items = lines.filter(l => /^\d{1,2}[、．.]\s*[一-鿿]/.test(l)).length;
  if (items >= 3) return items;
  return Math.max(1, Math.round(lines.length / 3));
}
// ── PDF 文本提取：按需加载 pdf.js，不拖慢日常打开 ──
let _pdfJsPromise = null;
function loadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (_pdfJsPromise) return _pdfJsPromise;
  _pdfJsPromise = new Promise((resolve, reject) => {
    const urls = [
      'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js',
      'https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.min.js'
    ];
    let i = 0;
    const tryLoad = () => {
      if (i >= urls.length) {
        _pdfJsPromise = null;
        reject(new Error('PDF 解析组件加载失败，请联网后重试，或改用 Word / 直接粘贴文本'));
        return;
      }
      const s = document.createElement('script');
      s.src = urls[i++];
      s.onload = () => {
        if (window.pdfjsLib) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = s.src.replace('pdf.min.js', 'pdf.worker.min.js');
          resolve(window.pdfjsLib);
        } else {
          tryLoad();
        }
      };
      s.onerror = tryLoad;
      document.head.appendChild(s);
    };
    tryLoad();
  });
  return _pdfJsPromise;
}

async function extractPdfText(file) {
  const lib = await loadPdfJs();
  const pdf = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
  const maxPages = Math.min(pdf.numPages, 80);
  const pageTexts = [];
  for (let p = 1; p <= maxPages; p++) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    // 按纵坐标分行，同一行内按横坐标排序，尽量还原阅读顺序
    const rows = new Map();
    (tc.items || []).forEach(it => {
      if (!it.str || !it.str.trim()) return;
      const y = Math.round((it.transform ? it.transform[5] : 0) / 3) * 3;
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push(it);
    });
    const pageText = [...rows.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([, items]) => items.sort((a, b) => (a.transform ? a.transform[4] : 0) - (b.transform ? b.transform[4] : 0))
        .map(it => it.str).join(' ').replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join('\n\n');
    if (pageText) pageTexts.push(pageText);
    if (p < maxPages && p % 10 === 0) await new Promise(r => setTimeout(r, 0));
  }
  return {
    text: pageTexts.join('\n\n'),
    pageCount: pdf.numPages,
    truncated: pdf.numPages > maxPages
  };
}

let _pendingText = null;  // 预检通过待生成的文本

// 估算“有效字数”：去掉空白（换行、缩进、空格）和 docx 解析时加的 ** 加粗标记后再数。
// 上限按这个数算，就不会因为段落间换行、缩进或加粗标记把一份正常字数的文档挡在门外。
function countEffectiveChars(text) {
  return String(text == null ? '' : text).replace(/\s+/g, '').replace(/\*\*/g, '').length;
}

async function aiGenerate() {
  const fileInput = document.getElementById('fileInput');
  const pasteText = document.getElementById('pasteText').value.trim();
  const btn = document.getElementById('aiGenerateBtn');
  const status = document.getElementById('aiStatus');
  const summary = document.getElementById('aiSummary');
  const panel = document.getElementById('aiProgressPanel');

  // Phase 2: user confirmed pre-check, now actually generate
  if (_pendingText) {
    const text = _pendingText;
    _pendingText = null;
    summary.style.display = 'none';
    await doGenerate(text);
    return;
  }

  // Phase 1: parse input, run pre-check
  let text = pasteText;
  let docxImageCount = 0;
  window._pdfMeta = null;
  if (fileInput.files.length === 0) window._pendingImages = [];
  if (fileInput.files.length > 0) {
    const file = fileInput.files[0];
    try {
      if (file.name.endsWith('.docx')) {
        const parsed = await DocxParser.extractText(file);
        text = parsed.text;
        docxImageCount = parsed.imageCount || 0;
        window._pendingImages = parsed.images || [];
        if (docxImageCount > 0 && !saveImageBank()) {
          toast('本地图片存储空间不足，图片可能无法在刷题时显示', 'error');
        }
      } else if (file.name.endsWith('.pdf')) {
        const parsed = await extractPdfText(file);
        text = parsed.text;
        window._pdfMeta = parsed;
      } else {
        text = await file.text();
      }
    } catch (e) {
      toast('文件解析失败：' + e.message, 'error');
      return;
    }
  }

  const charCount = countEffectiveChars(text);
  if (!text || charCount < 10) {
    toast('请上传文件或粘贴至少10个字的知识点文本', 'error');
    return;
  }

  // Detect image-based PDF: text is suspiciously short
  const fileWasPDF = fileInput.files.length > 0 && fileInput.files[0].name.endsWith('.pdf');
  const isImagePDF = fileWasPDF && charCount < 50;

  if (charCount > 30000) {
    toast(`文本过长：有效字数 ${charCount}，上限 30000 字（不计空白与加粗标记）；建议分批导入`, 'error');
    return;
  }

  // Save original for recovery
  const originalText = text;

  // Pre-check: split locally and show preview
  const chunks = splitIntoChunks(text);
  // 有明确小节标题的文档按标题数估算考点；否则沿用段落粗略估计（约 3 段 1 个）
  const estimatedItems = estimateKnowledgePoints(text);
  const paraCount = text.split(/\n\n|\n/).filter(p => p.trim()).length;
  const estimatedTokens = chunks.length * 1200 + Math.max(estimatedItems || 0, chunks.length) * 2200;

  panel.style.display = 'none';
  summary.style.display = '';
  summary.innerHTML = `
    <div class="ai-summary-header">📋 预检结果</div>
    <div class="ai-summary-cards">
      ${isImagePDF ? `<div class="ai-summary-card" style="border-left-color:var(--danger);background:var(--danger-light);margin-bottom:10px;">
        <div class="ai-summary-card-title" style="color:var(--danger);">⚠️ 检测到图片型 PDF</div>
        <div class="ai-summary-card-meta">此 PDF 无法提取文字内容（仅解析出 ${charCount} 字）。请将内容复制到 Word 或直接粘贴文本后重试。</div>
      </div>` : ''}
      ${docxImageCount > 0 ? `<div class="ai-summary-card" style="border-left-color:var(--warning);background:var(--warning-light);margin-bottom:10px;">
        <div class="ai-summary-card-title" style="color:#92400e;">🖼️ 检测到 ${docxImageCount} 张图片（将随文本一起交给视觉模型）</div>
        <div class="ai-summary-card-meta">已自动压缩并标号（[图1]、[图2]…）。生成时若有图片，会临时切换到 deepseek-flash 多模态模型，图片会显示在对应题目上方。</div>
      </div>` : ''}
      <div class="ai-summary-card" style="border-left-color:var(--primary);">
        <div class="ai-summary-card-title">📝 检测到约 <strong>${estimatedItems || '?'}</strong> 个知识点 <span style="font-size:.72rem;color:var(--text-muted);cursor:pointer;font-weight:400;" onclick="togglePreCheckOriginal()">（编辑原文）</span></div>
        <div class="ai-summary-card-meta">
          <span style="font-size:.82rem;color:var(--text-secondary);">输入文本 ${charCount} 字（有效字数，不计空白与加粗标记）${chunks.length > 1 ? `，按小节/标题边界分 ${chunks.length} 批：每批先拆知识点清单，再逐条出题（程序自动完成，只需等结果）` : '：先拆知识点清单，再逐条出题（程序自动完成，只需等结果）'}</span>
        </div>
        <div class="ai-summary-card-meta" style="margin-top:4px;">
          <span style="font-size:.78rem;color:var(--text-muted);">预计消耗约 ${estimatedTokens} token${chunks.length > 1 ? ` · 整个过程约需 ${Math.max(30, Math.round(estimatedTokens / 500))}-${Math.max(60, Math.round(estimatedTokens / 250))} 秒` : ''}</span>
        </div>
        <div id="preCheckOriginal" style="display:none;margin-top:10px;">
          <textarea id="preCheckTextarea" style="width:100%;min-height:150px;max-height:300px;padding:10px;border:2px solid var(--border);border-radius:var(--radius-sm);font-size:.78rem;line-height:1.6;font-family:inherit;resize:vertical;outline:none;">${escapeHtml(text)}</textarea>
          <div style="margin-top:6px;font-size:.72rem;color:var(--text-muted);">💡 可直接在此编辑文本（删除多余内容、修正解析错误），改完后点击"开始生成"即可。 <span style="color:var(--primary);cursor:pointer;" onclick="restoreOriginalText()">恢复原文</span></div>
        </div>
      </div>
    </div>
    <p id="preCheckWarning" style="margin-top:12px;font-size:.8rem;color:var(--warning);display:none;">⚠️ 未检测到清晰的序号结构，AI 可能无法正确拆分知识点。建议为每条知识点添加序号（如"1、""2."）。</p>
    <div class="btn-row" style="margin-top:12px;">
      <button class="btn btn-primary btn-lg" id="confirmGenerateBtn" onclick="confirmGenerate()">🚀 开始生成（${chunks.length} 批）</button>
      ${chunks.length > 1 ? `<button class="btn btn-ghost btn-lg" onclick="trialGenerate()">🧪 先试跑第 1 批（看题质）</button>` : ''}
      <button class="btn btn-ghost" onclick="clearPending()">取消</button>
    </div>
  `;

  // Store original text for recovery
  window._preCheckOriginal = originalText;

  // Warn if text is dense and unstructured (very few paragraphs for its length)
  if (paraCount < 3 && charCount > 1000) {
    document.getElementById('preCheckWarning').style.display = '';
  }

  _pendingText = text;
  btn.disabled = true;
  btn.innerHTML = '⏳ 请先确认预检结果';
  status.innerHTML = '';

  // Clear pending text if user modifies input (cancel pre-check silently)
  document.getElementById('pasteText').addEventListener('input', clearPending, { once: true });
  document.getElementById('fileInput').addEventListener('change', clearPending, { once: true });
}

function clearPending() {
  _pendingText = null;
  window._pendingImages = [];
  window._trialMode = false;
  const btn = document.getElementById('aiGenerateBtn');
  btn.disabled = false;
  btn.innerHTML = '🚀 AI 生成题目';
  document.getElementById('aiSummary').style.display = 'none';
}

function confirmGenerate() {
  // If user edited the pre-check text, use the edited version
  const textarea = document.getElementById('preCheckTextarea');
  if (textarea && textarea.style.display !== 'none') {
    const edited = textarea.value.trim();
    if (edited && edited.length >= 10) {
      _pendingText = edited;
    }
  }
  window._trialMode = false;
  document.getElementById('aiGenerateBtn').disabled = false;
  document.getElementById('aiGenerateBtn').innerHTML = '🚀 AI 生成题目';
  aiGenerate();
}

// 先试跑第 1 批：只生成第一块，确认题质后再继续剩余批次
function trialGenerate() {
  const textarea = document.getElementById('preCheckTextarea');
  if (textarea && textarea.style.display !== 'none') {
    const edited = textarea.value.trim();
    if (edited && edited.length >= 10) {
      _pendingText = edited;
    }
  }
  window._trialMode = true;
  document.getElementById('aiGenerateBtn').disabled = false;
  document.getElementById('aiGenerateBtn').innerHTML = '🚀 AI 生成题目';
  aiGenerate();
}

function continueAfterTrial() {
  const rest = window._trialRemainText;
  window._trialRemainText = null;
  if (!rest) return;
  document.getElementById('aiSummary').style.display = 'none';
  doGenerate(rest);
}

function retryFailedGen() {
  const list = window._failedGenChunks || [];
  window._failedGenChunks = [];
  if (!list.length) return;
  document.getElementById('aiSummary').style.display = 'none';
  doGenerate(list.join('\n\n'));
}

// 把一个过长的分块按段落/句子对半拆开，用于 JSON 截断或解析失败时自动拆小重试
function splitChunkInHalf(text) {
  const s = String(text || '').replace(/^\[接上文[^\]]*\]\s*/, '').trim();
  if (s.length < 200) return [];
  const splitList = (parts) => {
    if (parts.length < 2) return [];
    const total = parts.reduce((n, p) => n + p.length, 0);
    let acc = 0, cut = -1;
    for (let i = 0; i < parts.length - 1; i++) {
      acc += parts[i].length;
      if (acc >= total / 2) { cut = i; break; }
    }
    if (cut < 0) return [];
    const a = parts.slice(0, cut + 1).join('\n\n').trim();
    const b = parts.slice(cut + 1).join('\n\n').trim();
    return (a && b && a.length < s.length && b.length < s.length) ? [a, b] : [];
  };
  const paras = s.split(/\n+/).map(x => x.trim()).filter(Boolean);
  const byPara = splitList(paras);
  if (byPara.length === 2) return byPara;
  const sentences = s.split(/(?<=[。；！？!?;])/).map(x => x.trim()).filter(Boolean);
  return splitList(sentences);
}

function newQAStats() {
  return { choiceFixed: 0, choiceDropped: 0, fillDropped: 0, shortDropped: 0, kpDropped: 0, questions: 0 };
}

function addQAStats(dst, src) {
  Object.keys(dst).forEach(k => { dst[k] += (src && src[k]) || 0; });
}

// 同时处理几条知识点：2 条并发够快，又不容易撞限流
const GEN_CONCURRENCY = 2;

// 生成一条知识点的题目；失败时只对半拆这一条重试，再不行记进 failed
async function genOneKP(item, ki, total, imgs, label, depth, onChunk, onStage, siblingTitles) {
  const out = { kps: [], stats: newQAStats(), failed: [], err: null };
  if (onStage) onStage({ phase: 'kpStart', label, index: ki + 1, total, current: item.content, depth });
  const subImgs = imgs.filter(im => item.content.includes('[图' + im.marker + ']'));
  try {
    const result = await callOneKPQuestions(item.content, onChunk, subImgs, item.title, siblingTitles);
    const rawKPs = parseAIResult(result);
    const one = mergeKPsToOne(rawKPs, item.content, item.tags);
    const checked = validateAndRepair(one ? [one] : []);
    if (!checked.kps || checked.kps.length === 0) {
      const err = new Error('这一条知识点没有生成合格题目（可能输出被截断或格式不对）');
      err.retryable = true;
      throw err;
    }
    attachImagesToKPs(checked.kps, subImgs);
    out.kps.push(...checked.kps);
    addQAStats(out.stats, checked.stats);
    if (onStage) onStage({ phase: 'kpDone', label, index: ki + 1, total, depth });
    return out;
  } catch (e) {
    out.err = e;
    const parts = (depth < 2 && (e.retryable || e.apiParseError || e.finishReason === 'length'))
      ? splitChunkInHalf(item.content) : [];
    if (parts.length === 2) {
      toast(`⚠️ ${label} 的第 ${ki + 1} 条知识点出题异常，已拆成 2 小段重试`, 'info');
      let recovered = false;
      for (let pi = 0; pi < parts.length; pi++) {
        const subImgs2 = imgs.filter(im => parts[pi].includes('[图' + im.marker + ']'));
        try {
          const r = await generateChunkWithFallback(parts[pi], subImgs2, `${label}-知识点${ki + 1}-${pi + 1}`, depth + 1, onChunk, onStage);
          out.kps.push(...r.kps);
          addQAStats(out.stats, r.stats);
          if (r.failedParts) out.failed.push(...r.failedParts);
          recovered = true;
        } catch (e2) { /* 拆小也没成功，记进 failed */ }
      }
      if (recovered) return out;
    }
    out.failed.push({ label: `${label}·第${ki + 1}条知识点`, text: item.content });
    return out;
  }
}

// 生成一块：先单独拆知识点（小输出），再逐条知识点出题（小输出）。
// 解析/截断错误时优先只拆当前知识点；仍不行再对半拆整块（最多 2 层）。
async function generateChunkWithFallback(chunk, imgs, label, depth, onChunk, onStage) {
  let kpList;
  try {
    if (onStage) onStage({ phase: 'split', label, depth });
    kpList = await callSplitKnowledgePoints(chunk, onChunk);
    if (onStage) onStage({ phase: 'splitDone', label, total: kpList.length, depth });
  } catch (e) {
    const parts = (depth < 2 && (e.retryable || e.apiParseError || e.finishReason === 'length'))
      ? splitChunkInHalf(chunk) : [];
    if (parts.length !== 2) throw e;
    toast(`⚠️ ${label} 拆分知识点异常，已拆成 2 小段重试`, 'info');
    const merged = { kps: [], stats: newQAStats(), failedParts: [] };
    let lastErr = null;
    for (let pi = 0; pi < parts.length; pi++) {
      const subImgs = imgs.filter(im => parts[pi].includes('[图' + im.marker + ']'));
      try {
        const r = await generateChunkWithFallback(parts[pi], subImgs, `${label}-${pi + 1}`, depth + 1, onChunk, onStage);
        merged.kps.push(...r.kps);
        addQAStats(merged.stats, r.stats);
        if (r.failedParts) merged.failedParts.push(...r.failedParts);
      } catch (e2) { lastErr = e2; }
    }
    if (merged.kps.length) return merged;
    throw lastErr || e;
  }

  const merged = { kps: [], stats: newQAStats(), failedParts: [] };
  let lastErr = null;
  const total = kpList.length;
  const siblingTitles = kpList.map(k => k.title).filter(Boolean);
  for (let i = 0; i < total; i += GEN_CONCURRENCY) {
    const group = kpList.slice(i, i + GEN_CONCURRENCY);
    const results = await Promise.all(group.map((item, j) =>
      genOneKP(item, i + j, total, imgs, label, depth, onChunk, onStage, siblingTitles)
    ));
    results.forEach(r => {
      merged.kps.push(...r.kps);
      addQAStats(merged.stats, r.stats);
      merged.failedParts.push(...r.failed);
      if (r.err) lastErr = r.err;
    });
  }
  if (merged.kps.length) return merged;
  throw lastErr || new Error('AI 未能生成有效题目（可能输出被截断或格式不对）');
}

function restoreOriginalText() {
  const textarea = document.getElementById('preCheckTextarea');
  if (textarea && window._preCheckOriginal) {
    textarea.value = window._preCheckOriginal;
    _pendingText = window._preCheckOriginal;
    toast('已恢复原文', 'info');
  }
}

async function doGenerate(text) {
  const btn = document.getElementById('aiGenerateBtn');
  const status = document.getElementById('aiStatus');
  const panel = document.getElementById('aiProgressPanel');
  const streamContent = document.getElementById('streamContent');
  const summary = document.getElementById('aiSummary');
  const streamOut = document.getElementById('streamOutput');

  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> AI 正在生成题目...';
  status.innerHTML = '';
  panel.style.display = '';
  summary.style.display = 'none';
  streamContent.textContent = '';
  streamOut.style.display = 'none';
  resetAIUsage();
  document.getElementById('aiProgressFill').style.width = '0%';
  document.getElementById('aiProgressText').textContent = '连接 AI...';
  document.getElementById('aiProgressTitle').textContent = '🤖 AI 正在生成题目...';
  ['stageAnalyze','stageChoice','stageFill','stageShort'].forEach(id => {
    document.getElementById(id).className = 'ai-stage';
    if (id === 'stageAnalyze') document.getElementById(id).className = 'ai-stage active';
  });

  let kpCount = 0;
  const qaTotals = { choiceFixed: 0, choiceDropped: 0, fillDropped: 0, shortDropped: 0, kpDropped: 0, questions: 0 };
  const failedChunks = [];
  let lastChunkErr = null;
  window._failedGenChunks = [];
  let trialMode = false, trialRemain = 0;

  try {
    const docImages = window._pendingImages || [];
    trialMode = !!window._trialMode;
    window._trialMode = false;
    let chunks = splitIntoChunks(text);
    if (trialMode && chunks.length > 1) {
      window._trialRemainText = chunks.slice(1).join('\n\n');
      trialRemain = chunks.length - 1;
      chunks = chunks.slice(0, 1);
    } else {
      window._trialRemainText = null;
    }
    const isChunked = chunks.length > 1;
    if (isChunked) {
      document.getElementById('aiProgressTitle').textContent = `🤖 AI 正在生成题目...（共 ${chunks.length} 批）`;
    }

    let allNewKPs = [];

    for (let ci = 0; ci < chunks.length; ci++) {
      const chunk = chunks[ci];
      const chunkLabel = trialMode ? '试跑第1批' : (isChunked ? `第${ci + 1}/${chunks.length}批` : '');

      let chunkKpCount = 0, chunkHasChoice = false, chunkHasFill = false, chunkHasShort = false;

      let chunkKPs = [];
      const chunkImgs = docImages.filter(im => chunk.includes('[图' + im.marker + ']'));
      const stagePrefix = () => (chunkLabel ? chunkLabel + ' · ' : '');
      const onStage = (info) => {
        const pre = stagePrefix();
        if (info.phase === 'split') {
          document.getElementById('aiProgressText').textContent = pre + '正在拆分知识点...';
          document.getElementById('stageAnalyze').className = 'ai-stage active';
        } else if (info.phase === 'splitDone') {
          document.getElementById('stageAnalyze').className = 'ai-stage done';
          document.getElementById('stageChoice').className = 'ai-stage active';
          document.getElementById('aiProgressText').textContent = pre + `拆出 ${info.total} 个知识点，开始逐条出题...`;
          const pct = Math.round(((ci + 0.15) / chunks.length) * 100);
          document.getElementById('aiProgressFill').style.width = Math.min(95, pct) + '%';
        } else if (info.phase === 'kpStart') {
          const shortText = String(info.current || '').replace(/\s+/g, ' ').slice(0, 20);
          document.getElementById('aiProgressText').textContent = `${pre}出题 ${info.index}/${info.total}：${shortText}${(info.current || '').length > 20 ? '…' : ''}`;
          document.getElementById('stageChoice').className = 'ai-stage active';
          document.getElementById('stageFill').className = 'ai-stage';
          document.getElementById('stageShort').className = 'ai-stage';
        } else if (info.phase === 'kpDone') {
          chunkKpCount = info.index;
          const pct = Math.round(((ci + 0.15 + 0.85 * (info.index / Math.max(1, info.total))) / chunks.length) * 100);
          document.getElementById('aiProgressFill').style.width = Math.min(95, pct) + '%';
        }
      };
      try {
        const checked = await generateChunkWithFallback(chunk, chunkImgs, chunkLabel || '本批', 0, (accumulated) => {
          if (!chunkHasChoice && accumulated.includes('"choice"')) {
            chunkHasChoice = true; document.getElementById('stageChoice').className = 'ai-stage active';
          }
          if (accumulated.includes('"fill_blank"') && !chunkHasFill) {
            chunkHasFill = true; document.getElementById('stageChoice').className = 'ai-stage done';
            document.getElementById('stageFill').className = 'ai-stage active';
          }
          if (accumulated.includes('"short_answer"') && !chunkHasShort) {
            chunkHasShort = true; document.getElementById('stageFill').className = 'ai-stage done';
            document.getElementById('stageShort').className = 'ai-stage active';
          }
          streamContent.textContent = accumulated;
        }, onStage);
        chunkKPs = checked.kps;
        qaTotals.choiceFixed += checked.stats.choiceFixed;
        qaTotals.choiceDropped += checked.stats.choiceDropped;
        qaTotals.fillDropped += checked.stats.fillDropped;
        qaTotals.shortDropped += checked.stats.shortDropped;
        qaTotals.kpDropped += checked.stats.kpDropped;
        qaTotals.questions += checked.stats.questions;
        if (checked.failedParts && checked.failedParts.length) {
          checked.failedParts.forEach(fp => failedChunks.push(fp));
          toast(`⚠️ ${chunkLabel || `第${ci + 1}/${chunks.length}批`}有 ${checked.failedParts.length} 个知识点没生成成功，可结束后重试失败部分`, 'error');
        }
      } catch (e) {
        lastChunkErr = e;
        failedChunks.push({ label: chunkLabel || `第${ci + 1}批`, text: chunk });
        if (chunks.length === 1) throw e;
        toast(`⚠️ ${chunkLabel || `第${ci + 1}/${chunks.length}批`}生成失败（${e.message.slice(0, 50)}...），已跳过，可稍后重试失败批次`, 'error');
        continue;
      }

      if (chunkKPs.length === 0) {
        if (chunks.length === 1) {
          throw new Error('AI 未能生成有效题目，请检查知识点文本格式');
        }
        failedChunks.push({ label: chunkLabel || `第${ci + 1}批`, text: chunk });
        toast(`⚠️ ${chunkLabel || `第${ci + 1}/${chunks.length}批`}未生成有效题目，该批次内容已跳过`, 'error');
        continue;
      }
      allNewKPs = allNewKPs.concat(chunkKPs);
      kpCount += chunkKPs.length;
      // Save partial progress so tokens aren't wasted if later chunks fail
      if (chunkKPs.length > 0 && isChunked) {
        assignBatches(chunkKPs);
        proj().kps = proj().kps.concat(chunkKPs);
        saveData(data);
        document.getElementById('aiProgressText').textContent = `${chunkLabel} 完成，已保存（共 ${kpCount} 个知识点）...`;
      }
    }

    document.getElementById('aiProgressFill').style.width = '100%';
    document.getElementById('aiProgressText').textContent = '生成完成，正在解析...';
    document.getElementById('aiProgressTitle').textContent = '✅ 题目生成完成';
    ['stageAnalyze','stageChoice','stageFill','stageShort'].forEach(id => {
      document.getElementById(id).className = 'ai-stage done';
    });

    if (allNewKPs.length === 0) {
      throw new Error('AI 未能生成有效题目' + (lastChunkErr ? '：' + lastChunkErr.message : '，请检查知识点文本格式'));
    }
    // For chunked generation, KPs were already saved per-chunk; only save here for single-chunk
    if (!isChunked) {
      assignBatches(allNewKPs);
      proj().kps = proj().kps.concat(allNewKPs);
      saveData(data);
    }

    const displayKPs = allNewKPs.slice(0, 15);
    const totalQ = allNewKPs.reduce((s, kp) => s + (kp.questions.choice?.length||0) + (kp.questions.fill_blank?.length||0) + (kp.questions.short_answer?.length||0), 0);
    const batches = [...new Set(allNewKPs.map(kp => kp.batch))];
    const batchInfo = batches.length > 1 ? `，分为第${batches[0]}-${batches[batches.length-1]}批` : `，第${batches[0] || 1}批`;
    const droppedTotal = qaTotals.choiceDropped + qaTotals.fillDropped + qaTotals.shortDropped;
    const qaLine = (qaTotals.choiceFixed || droppedTotal || qaTotals.kpDropped)
      ? `<div style="font-size:.75rem;color:#92400e;background:#fef3c7;border-radius:6px;padding:6px 10px;margin-top:6px;">🧪 质检：修正 ${qaTotals.choiceFixed} 道选择题答案，剔除 ${droppedTotal} 道不合格题目（选择 ${qaTotals.choiceDropped} / 填空 ${qaTotals.fillDropped} / 简答 ${qaTotals.shortDropped}）${qaTotals.kpDropped ? `，另有 ${qaTotals.kpDropped} 个知识点因无合格题目被跳过` : ''}</div>`
      : '';
    let html = `<div class="ai-summary-header">✅ 成功生成 <strong>${allNewKPs.length}</strong> 个知识点，共 <strong>${totalQ}</strong> 道题${batchInfo}，已导入"${escapeHtml(proj().name)}"${trialMode ? `<br><span style="font-size:.75rem;color:var(--text-muted);">（试跑：只生成了第 1 批${trialRemain > 0 ? `，剩余 ${trialRemain} 批未生成` : ''}）</span>` : isChunked ? `<br><span style="font-size:.75rem;color:var(--text-muted);">（分 ${chunks.length} 批：先拆知识点清单，再逐条出题）</span>` : ''}<br><span style="font-size:.75rem;color:var(--text-muted);">📥 备份文件已自动下载，每批${batchSize()}个知识点，逐批解锁刷题</span>${aiUsageText() ? `<br><span style="font-size:.75rem;color:var(--text-muted);">🧮 ${aiUsageText()}</span>` : ''}</div>${qaLine}<div class="ai-summary-cards">`;
    displayKPs.forEach(kp => {
      const cQ = kp.questions.choice?.length || 0;
      const fQ = kp.questions.fill_blank?.length || 0;
      const sQ = kp.questions.short_answer?.length || 0;
      const tags = (kp.tags || []).join(' · ');
      html += `<div class="ai-summary-card">
        <div class="ai-summary-card-title">${escapeHtml(kp.content || tags || '(未命名)')}</div>
        <div class="ai-summary-card-meta">
          ${cQ > 0 ? `<span class="ai-badge-choice">选择题 ×${cQ}</span>` : ''}
          ${fQ > 0 ? `<span class="ai-badge-fill">填空题 ×${fQ}</span>` : ''}
          ${sQ > 0 ? `<span class="ai-badge-short">简答题 ×${sQ}</span>` : ''}
        </div>
        ${tags ? `<div class="ai-summary-card-tags">角度：${escapeHtml(tags)}</div>` : ''}
      </div>`;
    });
    if (allNewKPs.length > 15) {
      html += `<p style="text-align:center;color:var(--text-muted);font-size:.8rem;">...以及其他 ${allNewKPs.length - 15} 个知识点</p>`;
    }
    html += '</div>';
    if (failedChunks.length) {
      window._failedGenChunks = failedChunks.map(f => f.text);
      const failedLabels = failedChunks.map(f => f.label).join('、');
      html += `<div style="margin-top:10px;padding:8px 10px;border-radius:8px;background:var(--warning-light);color:#92400e;font-size:.8rem;">⚠️ 有 ${failedChunks.length} 批没有成功（${escapeHtml(failedLabels)}），已成功的批次都已保存。可以只重试失败部分。</div>
        <div style="margin-top:8px;"><button class="btn btn-ghost" onclick="retryFailedGen()">🔁 重试失败的 ${failedChunks.length} 批</button></div>`;
    }
    if (trialMode && trialRemain > 0) {
      html += `<div style="margin-top:10px;"><button class="btn btn-primary" onclick="continueAfterTrial()">▶ 继续生成剩余 ${trialRemain} 批</button></div>`;
    }
    summary.innerHTML = html;
    summary.style.display = '';
    setTimeout(() => { panel.style.display = 'none'; }, 2500);

    document.getElementById('pasteText').value = '';
    document.getElementById('fileInput').value = '';
    status.innerHTML = '';
    renderBank();
    renderStudy();
    updateTopBar();
    autoBackup();
    toast(`导入完成！${allNewKPs.length} 个知识点已加入"${proj().name}"（已自动备份）`, 'success');
  } catch (e) {
    status.innerHTML = `❌ ${e.message}`;
    status.style.color = 'var(--danger)';
    panel.style.display = 'none';
    summary.style.display = 'none';
    toast('生成失败：' + e.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '🚀 AI 生成题目';
  }
}

function manualImport() {
  const text = document.getElementById('manualText').value.trim();
  if (!text) { toast('请粘贴题目文本', 'error'); return; }
  const sizeSel = document.getElementById('manualGroupSize');
  const newKPs = parseManualText(text, sizeSel ? sizeSel.value : 10);
  if (newKPs.length === 0) { toast('未能识别任何题目，请检查格式', 'error'); return; }
  // 练习组不进主刷题的分批体系
  newKPs.forEach(kp => { kp.batch = 0; });
  proj().kps = proj().kps.concat(newKPs);
  saveData(data);
  const totalQ = newKPs.reduce((s, kp) => s + (kp.questions.choice?.length||0) + (kp.questions.fill_blank?.length||0) + (kp.questions.short_answer?.length||0), 0);
  const needCount = newKPs.reduce((s, kp) => s + ['choice','fill_blank','short_answer'].reduce((n, t) => n + ((kp.questions[t]||[]).filter(q => q.needsAnswer).length), 0), 0);
  document.getElementById('manualText').value = '';
  renderBank();
  renderStudy();
  updateTopBar();
  autoBackup();
  toast(`成功导入 ${totalQ} 道题（${newKPs.length} 个练习组）${needCount ? `，其中 ${needCount} 道待补答案` : ''}。到「练习」页可以反复刷`, 'success');
  switchTab('drill');
}

function exportData() {
  const exportObj = { type: 'full_backup', projects: data.projects, activeProjectId: data.activeProjectId, version: '3.0', exportedAt: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = backupFileName('全部项目', new Date());
  a.click();
  URL.revokeObjectURL(url);
  toast('全部项目已导出，请妥善保存此文件', 'success');
}

function exportCurrentProject() {
  const p = proj();
  if (!p || (p.kps || []).length === 0) { toast('当前项目没有知识点，无需导出', 'error'); return; }
  const exportObj = { type: 'single_project', projectName: p.name, project: p, version: '3.0', exportedAt: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = backupFileName(p.name, new Date());
  a.click();
  URL.revokeObjectURL(url);
  toast('"' + p.name + '" 已导出（不含其他项目进度）', 'success');
}

// ──────────────────────────────────────
// 10.5 进度卡与多设备合并
// ──────────────────────────────────────
const LEVEL_RANK = { choice: 0, fill_blank: 1, short_answer: 2, mastered: 3 };

// 内容指纹：去掉所有空白，取前 200 字。题库重新生成后 id 会变，靠它认领同一条知识点
function kpMatchKey(content) {
  return (content || '').replace(/\s+/g, '').slice(0, 200);
}

function questionStreaks(kp) {
  const out = {};
  ['choice', 'fill_blank', 'short_answer'].forEach(t => {
    ((kp.questions && kp.questions[t]) || []).forEach(q => {
      if (q.id) out[q.id] = q.streak || 0;
    });
  });
  return out;
}

// 练习组的练习记录：每题 [做过次数, 答对次数, 上次是否答错]
function drillStats(kp) {
  const out = {};
  ['choice', 'fill_blank', 'short_answer'].forEach(t => {
    ((kp.questions && kp.questions[t]) || []).forEach(q => {
      if (q.id) out[q.id] = [q.tries || 0, q.correct || 0, q.lastWrong ? 1 : 0];
    });
  });
  return out;
}

// 进度卡：只有进度，没有题干。100 个知识点约 10–20 KB
function buildProgressCard() {
  const p = proj();
  return {
    type: 'progress_card',
    version: '3.2',
    projectId: p.id,
    projectName: p.name,
    exportedAt: new Date().toISOString(),
    itemCount: (p.kps || []).length,
    items: (p.kps || []).map(kp => ({
      id: kp.id,
      key: kpMatchKey(kp.content),
      batch: kp.batch || 1,
      level: kp.currentLevel || 'choice',
      peak: kp._peakLevel || null,
      weight: kp.weight || 100,
      hidden: !!kp.hidden,
      killedAt: kp.killedAt || null,
      masteredAt: kp.masteredAt || null,
      inWrongBook: !!kp.inWrongBook,
      wrongCycles: kp.wrongCycles || 0,
      streaks: questionStreaks(kp),
      // 练习组（导入题库）额外带上练习记录
      drill: kp.drill ? { rounds: kp.drillRounds || 0, stats: drillStats(kp) } : undefined
    }))
  };
}

function downloadJSON(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function safeFileName(name) {
  return (name || '未命名').replace(/[\\/:*?"<>|]/g, '-').slice(0, 30);
}

function exportProgressCard(silent) {
  const p = proj();
  if (!p || (p.kps || []).length === 0) {
    if (!silent) toast('当前项目还没有知识点，无需导出进度', 'error');
    return;
  }
  const ts = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const card = buildProgressCard();
  downloadJSON(card, 'quiz-progress-' + safeFileName(p.name) + '-' + ts + '.json');
  if (!silent) toast('进度卡已导出：' + p.kps.length + ' 条进度（不含题目）', 'success');
}

// 单条进度合并：等级取高、连对取多、掌握时间取晚
function mergeProgressItem(kp, item) {
  const localRank = LEVEL_RANK[kp.currentLevel] || 0;
  const remoteRank = LEVEL_RANK[item.level] || 0;
  if (remoteRank > localRank) {
    kp.currentLevel = item.level;
    if (item.level === 'mastered') kp.masteredAt = item.masteredAt || Date.now();
  } else if (remoteRank === localRank && item.level === 'mastered' && item.masteredAt) {
    if (!kp.masteredAt || item.masteredAt > kp.masteredAt) kp.masteredAt = item.masteredAt;
  }
  kp.weight = Math.max(kp.weight || 100, item.weight || 100);
  if (item.hidden && (!kp.hidden || (item.killedAt || 0) > (kp.killedAt || 0))) {
    kp.hidden = true;
    kp.killedAt = item.killedAt || kp.killedAt || Date.now();
  }
  kp.inWrongBook = !!(kp.inWrongBook || item.inWrongBook);
  kp.wrongCycles = Math.max(kp.wrongCycles || 0, item.wrongCycles || 0);
  ['choice', 'fill_blank', 'short_answer'].forEach(t => {
    ((kp.questions && kp.questions[t]) || []).forEach(q => {
      const s = item.streaks && item.streaks[q.id];
      if (typeof s === 'number' && s > (q.streak || 0)) q.streak = s;
    });
  });
  if (!kp._peakLevel || (LEVEL_RANK[item.peak] || 0) > (LEVEL_RANK[kp._peakLevel] || 0)) {
    if (item.peak) kp._peakLevel = item.peak;
  }
  // 练习组：轮数取多、每题次数取多、错题取并集
  if (kp.drill && item.drill) {
    kp.drillRounds = Math.max(kp.drillRounds || 0, item.drill.rounds || 0);
    const stats = item.drill.stats || {};
    ['choice', 'fill_blank', 'short_answer'].forEach(t => {
      ((kp.questions && kp.questions[t]) || []).forEach(q => {
        const s = stats[q.id];
        if (!s) return;
        q.tries = Math.max(q.tries || 0, s[0] || 0);
        q.correct = Math.max(q.correct || 0, s[1] || 0);
        q.lastWrong = !!(q.lastWrong || s[2]);
      });
    });
  }
}

// 把来源项目的知识点并入目标项目：同一条（先认 id，再认内容）合并进度，新的整体接收
function mergeProjectInto(target, srcProject) {
  if (!target.kps) target.kps = [];
  const byId = new Map(target.kps.map(k => [k.id, k]));
  const byKey = new Map(target.kps.map(k => [kpMatchKey(k.content), k]));
  let added = 0, updated = 0;
  (srcProject.kps || []).forEach(srcKp => {
    const local = byId.get(srcKp.id) || byKey.get(kpMatchKey(srcKp.content));
    if (!local) {
      if (!srcKp.id || byId.has(srcKp.id)) srcKp.id = uid();
      if (!srcKp.batch) {
        srcKp.batch = target.kps.length ? Math.max(...target.kps.map(k => k.batch || 1)) : 1;
      }
      target.kps.push(srcKp);
      byId.set(srcKp.id, srcKp);
      byKey.set(kpMatchKey(srcKp.content), srcKp);
      added++;
      return;
    }
    mergeProgressItem(local, {
      level: srcKp.currentLevel || 'choice',
      peak: srcKp._peakLevel || null,
      weight: srcKp.weight || 100,
      hidden: !!srcKp.hidden,
      killedAt: srcKp.killedAt || null,
      masteredAt: srcKp.masteredAt || null,
      inWrongBook: !!srcKp.inWrongBook,
      wrongCycles: srcKp.wrongCycles || 0,
      streaks: questionStreaks(srcKp)
    });
    updated++;
  });
  return { added, updated };
}

// 整份备份合并：项目先认 id，再认名字；都对不上就作为新项目
function mergeAllProjects(projectList) {
  let addedProjects = 0, mergedProjects = 0, addedKPs = 0, updatedKPs = 0;
  (projectList || []).forEach(src => {
    let local = data.projects.find(p => p.id === src.id)
             || data.projects.find(p => p.name === src.name);
    if (!local) {
      if (!src.id || data.projects.some(p => p.id === src.id)) src.id = uid();
      const names = new Set(data.projects.map(p => p.name));
      let base = src.name || '未命名项目', name = base, n = 1;
      while (names.has(name)) name = base + ' (' + (++n) + ')';
      src.name = name;
      if (!src.kps) src.kps = [];
      data.projects.push(src);
      addedProjects++;
      addedKPs += src.kps.length;
      return;
    }
    const r = mergeProjectInto(local, src);
    mergedProjects++;
    addedKPs += r.added;
    updatedKPs += r.updated;
  });
  return { addedProjects, mergedProjects, addedKPs, updatedKPs };
}

// 应用一张进度卡：只改已有知识点的进度，不新增题目
function applyProgressCard(card) {
  const target = data.projects.find(p => p.id === card.projectId)
              || data.projects.find(p => p.name === card.projectName);
  if (!target) return null;
  const byId = new Map((target.kps || []).map(k => [k.id, k]));
  const byKey = new Map((target.kps || []).map(k => [kpMatchKey(k.content), k]));
  let matched = 0, missing = 0;
  (card.items || []).forEach(item => {
    const kp = byId.get(item.id) || byKey.get(item.key || '');
    if (!kp) { missing++; return; }
    mergeProgressItem(kp, item);
    matched++;
  });
  saveData(data);
  return { matched, missing, project: target };
}

// Silent auto-backup — no toast, just downloads (always full backup for safety)
function autoBackup() {
  try {
    const exportObj = { type: 'full_backup', projects: data.projects, activeProjectId: data.activeProjectId, version: '3.0', exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const cur = data.projects.find(p => p.id === data.activeProjectId) || data.projects[0];
    a.href = url; a.download = backupFileName(cur && cur.name, new Date());
    a.click();
    URL.revokeObjectURL(url);
  } catch(e) { /* silent fail */ }
}

function importData(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function() {
    try {
      const imported = JSON.parse(reader.result);

      // ── Progress card（只带进度，不带题目）──
      if (imported.type === 'progress_card') {
        const res = applyProgressCard(imported);
        if (!res) {
          toast('本机找不到项目「' + (imported.projectName || '未命名') + '」，请先导入它的题库再合并进度', 'error');
          return;
        }
        data.currentKP = null; data.currentQuestion = null;
        renderBank(); renderStudy(); updateTopBar();
        toast('进度已合并：' + res.matched + ' 条更新' + (res.missing ? '，' + res.missing + ' 条本机没有（跳过）' : ''), 'success');
        return;
      }

      // ── Single-project export ──
      if (imported.type === 'single_project' && imported.project) {
        const p = imported.project;
        const pName = imported.projectName || p.name || '未命名';
        const kpCount = (p.kps || []).length;
        const choice = confirm(
          '检测到题库：' + pName + '（' + kpCount + ' 个知识点）\n\n' +
          '"确定" = 合并到当前项目 "' + proj().name + '"（推荐，两边进度逐条取优）\n' +
          '"取消" = 作为独立的新项目添加'
        );
        if (!choice) {
          // Add as new project — preserves all existing projects untouched
          if (!p.id) p.id = uid();
          // Ensure unique name
          const existingNames = data.projects.map(pr => pr.name);
          let finalName = pName;
          let n = 1;
          while (existingNames.includes(finalName)) { finalName = pName + ' (' + (++n) + ')'; }
          p.name = finalName;
          data.projects.push(p);
          data.activeProjectId = p.id;
          data.currentKP = null; data.currentQuestion = null;
          saveData(data);
          renderBank(); renderStudy(); updateTopBar();
          toast('"' + finalName + '" 已添加为新项目', 'success');
          return;
        }
        // Merge into current — 逐条取优，不覆盖
        const mergeRes = mergeProjectInto(proj(), p);
        proj().coolingPool = [];
        data.currentKP = null; data.currentQuestion = null;
        saveData(data);
        renderBank(); renderStudy(); updateTopBar();
        toast('已合并：新增 ' + mergeRes.added + ' 条，更新 ' + mergeRes.updated + ' 条进度', 'success');
        return;
      }

      // ── Full backup (multi-project or explicit full_backup type) ──
      if (imported.projects && (imported.type === 'full_backup' || imported.projects.length > 1)) {
        const doMerge = confirm('检测到 ' + imported.projects.length + ' 个项目的完整备份。\n\n"确定" = 合并（推荐，保留本机进度，逐条取优）\n"取消" = 其他处理方式');
        if (doMerge) {
          const r = mergeAllProjects(imported.projects);
          data.currentKP = null; data.currentQuestion = null;
          saveData(data);
          renderBank(); renderStudy(); updateTopBar();
          toast('已合并：更新 ' + r.updatedKPs + ' 条进度，新增 ' + r.addedKPs + ' 条知识点', 'success');
          return;
        }
        if (confirm('是否改为「覆盖恢复」？\n\n"确定" = 用备份替换本机全部数据（会丢弃本机现有进度）\n"取消" = 不导入')) {
          data.projects = imported.projects;
          data.activeProjectId = imported.activeProjectId || imported.projects[0].id;
          data.currentKP = null; data.currentQuestion = null;
          saveData(data);
          renderBank(); renderStudy(); updateTopBar();
          toast(imported.projects.length + ' 个项目已恢复', 'success');
          return;
        }
        return;  // 取消覆盖，不再进入后面的合并分支
      }

      // ── Legacy / fallback: merge KPs into current project ──
      let importKPs;
      if (imported.projects) {
        importKPs = imported.projects.reduce((s, p) => s.concat(p.kps || []), []);
      } else if (imported.kps) {
        importKPs = imported.kps;
      } else if (imported.project && imported.project.kps) {
        // Old single-project format without type field
        importKPs = imported.project.kps;
      } else {
        throw new Error('格式不正确');
      }
      if (importKPs.length === 0) throw new Error('文件中没有知识点');
      if (!confirm('确认将 ' + importKPs.length + ' 个知识点导入到当前项目 "' + proj().name + '"？')) return;
      assignBatches(importKPs);
      proj().kps = proj().kps.concat(importKPs);
      proj().coolingPool = [];
      saveData(data);
      renderBank(); renderStudy(); updateTopBar();
      toast('已导入 ' + importKPs.length + ' 个知识点', 'success');
    } catch (e) {
      toast('导入失败：' + e.message, 'error');
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}

function clearAll() {
  const p = proj();
  if (!confirm('确定要清空项目"' + p.name + '"的所有题库数据吗？此操作不可恢复！')) return;
  p.kps = [];
  p.coolingPool = [];
  p.lastKilled = null;
  p._celebrated = false;
  p.activeBatch = 1;
  p.stats = { today: todayStr, count: 0, correct: 0, attempts: 0 };
  saveData(data);
  renderBank(); renderStudy(); updateTopBar();
  toast('项目"' + p.name + '"的数据已清空', 'info');
}

// ──────────────────────────────────────

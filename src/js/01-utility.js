// ──────────────────────────────────────
// 1. UTILITY
// ──────────────────────────────────────
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function escapeHtml(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
function shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }

// 自动备份的文件名：一眼看出是哪个项目、什么时候存的（比 iso 时间戳好认）
function backupFileName(projectName, when) {
  const d = when || new Date();
  const pad = n => String(n).padStart(2, '0');
  const safe = String(projectName || '未命名项目')
    .replace(/[\\/:*?"<>|\s]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32) || '未命名项目';
  return 'AI智记题库备份_' + safe + '_' +
    d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' +
    pad(d.getHours()) + pad(d.getMinutes()) + '.json';
}

// ──────────────────────────────────────
// 1.5 图片库：与主数据分开存，避免每次答题都序列化几 MB 的 base64
// ──────────────────────────────────────
const IMG_KEY = 'quiz_app_images';
let imageBank = {};
async function loadImageBank() {
  let local = {};
  try { local = JSON.parse(localStorage.getItem(IMG_KEY) || '{}') || {}; } catch { local = {}; }
  try {
    const rows = await idbEntries('images');
    const fromDb = {};
    rows.forEach(r => { if (r.value && r.value.dataUrl) fromDb[r.key] = r.value; });
    imageBank = Object.assign({}, local, fromDb);
    // 把还留在 localStorage 的旧图片迁进 IDB，然后清掉那份大 JSON
    const missing = Object.keys(local).filter(k => !fromDb[k]);
    for (const k of missing) {
      try { await idbPut('images', k, local[k]); } catch (e) { /* 单张失败不影响其他 */ }
    }
    // IDB 已完整接管后，清掉 localStorage 里那份大 JSON，腾出配额
    const allInDb = Object.keys(local).every(k => fromDb[k]);
    if (Object.keys(fromDb).length && allInDb) {
      try { localStorage.removeItem(IMG_KEY); } catch (e) {}
    }
  } catch (e) {
    imageBank = local;  // IDB 不可用就继续用 localStorage
  }
}
function saveImageBank() {
  Object.keys(imageBank).forEach(k => { idbPut('images', k, imageBank[k]).catch(() => {}); });
  try { localStorage.setItem(IMG_KEY, JSON.stringify(imageBank)); }
  catch (e) { /* 图片总量超过 localStorage 配额就只靠 IndexedDB */ }
  return true;
}

function imageMimeByName(name) {
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'bmp') return 'image/bmp';
  return 'image/jpeg';
}

// ──────────────────────────────────────
// 1.6 多选题 / 共用选项题：判定、答案归一、判分（刷题与练习共用）
// ──────────────────────────────────────
// 这道选择题是不是多选：看 multi 标记；老数据没标记时，从答案写法反推
function isMultiQuestion(q) {
  if (!q || q.type !== 'choice' || q.judge) return false;
  if (q.multi) return true;
  const a = String(q.answer || '').trim();
  const letters = a.replace(/[\s,，、；;．.\-]/g, '').toUpperCase();
  if (/^[A-Z]{2,}$/.test(letters)) {
    const n = (q.options || []).length;
    const idxs = letters.split('').map(l => l.charCodeAt(0) - 65);
    if (idxs.every(i => i >= 0 && i < n) && new Set(idxs).size >= 2) return true;
  }
  if (a && /[；;]/.test(a) && (q.options || []).length > 1) return true;          // 多个选项原文用；连接
  return false;
}

// 把各种写法的答案统一成「正确选项原文数组」
// 兼容：ABC / A、C / "选项原文；选项原文" / 单个选项原文
function multiAnswerTexts(q) {
  const opts = (q.options || []).map(normOptionText);
  const a = String(q.answer || '').trim();
  if (!a) return [];
  const letters = a.replace(/[\s,，、；;．.\-]/g, '').toUpperCase();
  if (/^[A-Z]+$/.test(letters)) {
    const idxs = letters.split('').map(l => l.charCodeAt(0) - 65);
    if (idxs.every(i => i >= 0 && i < opts.length)) return idxs.map(i => opts[i]).filter(Boolean);
  }
  const parts = a.split(/[；;、,，]/).map(s => s.trim()).filter(Boolean);
  const hits = [];
  parts.forEach(p => {
    const norm = normalizeForMatch(p);
    if (!norm) return;
    const hit = opts.find(o => normalizeForMatch(o) === norm)
      || opts.find(o => normalizeForMatch(o).includes(norm) || norm.includes(normalizeForMatch(o)));
    if (hit && !hits.some(x => normalizeForMatch(x) === normalizeForMatch(hit))) hits.push(hit);
  });
  if (hits.length) return hits;
  const whole = opts.find(o => normalizeForMatch(o) === normalizeForMatch(a));
  return whole ? [whole] : [];
}

// 多选判分：全对才算对。返回 { ok, missed（漏选）, extra（错选/多选）, tier }
// tier 是熟练度档位：full 全对 / partial 没选错但漏选 / wrong 选错了或一个都没选
function gradeMulti(pickedTexts, correctTexts) {
  const norm = s => normalizeForMatch(s);
  const c = (correctTexts || []).map(norm).filter(Boolean);
  const p = (pickedTexts || []).map(norm).filter(Boolean);
  const missed = (correctTexts || []).filter((t, i) => c[i] && !p.includes(c[i]));
  const extra = (pickedTexts || []).filter((t, i) => p[i] && !c.includes(p[i]));
  const ok = c.length > 0 && missed.length === 0 && extra.length === 0;
  let tier = 'full';
  if (!ok) tier = (extra.length === 0 && p.length > 0) ? 'partial' : 'wrong';
  return { ok, missed, extra, tier };
}

// 多选答案的字母写法（用于回显"正确答案：A、C"）
function answerLettersOf(q, correctTexts) {
  const opts = (q.options || []).map(normOptionText);
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  return (correctTexts || []).map(t => {
    const i = opts.findIndex(o => normalizeForMatch(o) === normalizeForMatch(t));
    return i >= 0 ? letters[i] : '';
  }).filter(Boolean);
}

// ── 共用选项题：整组就是一道题 ──
// 库里存成：一份共用选项 q.options + 若干小题 q.subs（每小题一个答案），
// 这样抽取出来的题数与原文件一致，不会因为拆小题而多出几道。
// 题组式完型填空也是 q.subs，但每个空自带一组选项，不算共用选项题（见 isClozeGroup）
function isSharedGroup(q) {
  return !!(q && q.type === 'choice' && !q.judge && Array.isArray(q.subs) && q.subs.length > 0
    && !(q.subs[0] && Array.isArray(q.subs[0].options) && q.subs[0].options.length > 0));
}

// ── 题组式完型填空：一篇短文里若干个空，每空各有四个选项（整组算一道题）──
// 库里存成 q.subs[i] = { subNo, options:[...], answer:'B' }，q.options 为空。
// 和共用选项题的区别只有一条：共用选项题所有小题共用一份选项，这里每空各有一组。
function isClozeGroup(q) {
  return !!(q && q.type === 'choice' && !q.judge && Array.isArray(q.subs) && q.subs.length > 0
    && q.subs[0] && Array.isArray(q.subs[0].options) && q.subs[0].options.length > 0);
}

// 某一空的答案在它自己那组选项里的下标。答案兼容 'B' / 'B. 人与自然' / '人与自然'
function clozeSubAnswerIdx(sub) {
  const opts = ((sub && sub.options) || []).map(normOptionText);
  const raw = String((sub && sub.answer) || '').trim();
  if (!raw || !opts.length) return -1;
  const lead = raw.match(/^[（(]?\s*([A-Za-z])\b/);
  if (lead) {
    const i = lead[1].toUpperCase().charCodeAt(0) - 65;
    if (i >= 0 && i < opts.length) return i;
  }
  const n = normalizeForMatch(raw);
  if (!n) return -1;
  let i = opts.findIndex(o => normalizeForMatch(o) === n);
  if (i < 0) i = opts.findIndex(o => normalizeForMatch(o).includes(n) || n.includes(normalizeForMatch(o)));
  return i;
}

// 题组式完型填空判分：pickedIdx 与空一一对应（没选记 -1）
// 返回 { ok, tier, perSub:[{subNo,options,pickedIdx,correctIdx,ok}], right, total }
function gradeClozeGroup(q, pickedIdx) {
  const subs = (q && q.subs) || [];
  const perSub = subs.map((s, i) => {
    const correctIdx = clozeSubAnswerIdx(s);
    const p = Array.isArray(pickedIdx) && pickedIdx[i] !== undefined ? pickedIdx[i] : -1;
    return {
      subNo: s.subNo || ('(' + (i + 1) + ')'),
      options: (s.options || []).map(normOptionText),
      pickedIdx: p,
      correctIdx,
      ok: correctIdx >= 0 && p >= 0 && p === correctIdx
    };
  });
  const total = perSub.length;
  const right = perSub.filter(s => s.ok).length;
  let tier = 'full';
  if (right !== total) tier = (right > 0 && total > 0 && right / total >= 0.5) ? 'partial' : 'wrong';
  return { ok: total > 0 && right === total, tier, perSub, right, total };
}

// 题组式完型填空的答案汇总写法："(1)B (2)C …"（每空用的是它自己那组选项的字母）
function clozeAnswerString(q) {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  return ((q && q.subs) || []).map((s, i) => {
    const idx = clozeSubAnswerIdx(s);
    return (s.subNo || ('(' + (i + 1) + ')')) + (idx >= 0 ? letters[idx] : '?');
  }).join(' ');
}

// 小题答案 → 共用选项里的下标。兼容 "A" / "A. 土地所有权" / "土地所有权"
function sharedSubAnswerIdx(q, sub) {
  const opts = ((q && q.options) || []).map(normOptionText);
  const raw = String((sub && sub.answer) || '').trim();
  if (!raw || !opts.length) return -1;
  const onlyLetter = raw.match(/^[（(]?\s*([A-Za-z])\s*[)）]?\s*[.．、)）]?\s*$/);
  if (onlyLetter) {
    const i = onlyLetter[1].toUpperCase().charCodeAt(0) - 65;
    return i >= 0 && i < opts.length ? i : -1;
  }
  const leadLetter = raw.match(/^[（(]?\s*([A-Za-z])\s*[)）]?\s*[.．、)）]\s*\S/);
  if (leadLetter) {
    const i = leadLetter[1].toUpperCase().charCodeAt(0) - 65;
    if (i >= 0 && i < opts.length) return i;
  }
  const n = normalizeForMatch(raw);
  if (!n) return -1;
  let i = opts.findIndex(o => normalizeForMatch(o) === n);
  if (i < 0) i = opts.findIndex(o => normalizeForMatch(o).includes(n) || n.includes(normalizeForMatch(o)));
  return i;
}

// 共用选项题判分：pickedIdx 与小题一一对应（没选记 -1）
// 返回 { ok, tier, perSub:[{subNo,text,pickedIdx,correctIdx,ok}], right, total, allAnswered }
function gradeSharedGroup(q, pickedIdx) {
  const subs = (q && q.subs) || [];
  const perSub = subs.map((s, i) => {
    const correctIdx = sharedSubAnswerIdx(q, s);
    const p = Array.isArray(pickedIdx) && pickedIdx[i] !== undefined ? pickedIdx[i] : -1;
    return {
      subNo: s.subNo || ('(' + (i + 1) + ')'),
      text: s.text || '',
      pickedIdx: p,
      correctIdx,
      ok: correctIdx >= 0 && p >= 0 && p === correctIdx
    };
  });
  const total = perSub.length;
  const right = perSub.filter(s => s.ok).length;
  const allAnswered = perSub.every(s => s.pickedIdx >= 0);
  let tier = 'full';
  if (right !== total) tier = (right > 0 && total > 0 && right / total >= 0.5) ? 'partial' : 'wrong';
  return { ok: total > 0 && right === total, tier, perSub, right, total, allAnswered };
}

// 整组答案的汇总写法："(1)A (2)B (3)C"，给题库查看器和导出用
function sharedAnswerString(q) {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const subs = (q && q.subs) || [];
  return subs.map((s, i) => {
    const idx = sharedSubAnswerIdx(q, s);
    return (s.subNo || ('(' + (i + 1) + ')')) + (idx >= 0 ? letters[idx] : '?');
  }).join(' ');
}

// 反过来：把 "(1)A (2)B" / "1A 2B" / "A B C" 拆回每小题的答案字母（按小题顺序）
function parseSharedAnswerString(str, count) {
  const s = String(str || '').trim();
  const n = count || 0;
  if (!s) return [];
  const numbered = [];
  const re = /[（(]?\s*(\d{1,3})\s*[)）]?\s*[:：]?\s*([A-Za-z])(?![A-Za-z])/g;
  let m;
  while ((m = re.exec(s))) numbered.push({ no: parseInt(m[1], 10), letter: m[2].toUpperCase() });
  if (numbered.length) {
    const arr = [];
    for (let i = 0; i < (n || numbered.length); i++) arr.push('');
    numbered.forEach(o => { if (o.no >= 1 && o.no <= arr.length) arr[o.no - 1] = o.letter; });
    return arr;
  }
  const letters = s.replace(/[^A-Za-z]/g, '').toUpperCase().split('');
  return letters.slice(0, n || letters.length);
}

// ── 主观题的小问切分（案例分析 / 组合题 / 资料题 / 计算题常见）──
// 只认「(1) (2) (3)…」这种括号编号（全角半角都行），且必须从 1 开始连续递增；
// 不足两问就返回 null —— 宁可整段显示，也不乱切（如答案里 (1)~(9) 分点那种）
function splitSubParts(text) {
  const s = String(text == null ? '' : text).replace(/\r/g, '');
  const re = /[（(]\s*([1-9]\d?)\s*[)）]/g;
  const hits = [];
  let m;
  while ((m = re.exec(s))) hits.push({ n: Number(m[1]), start: m.index, end: m.index + m[0].length });
  if (hits.length < 2) return null;
  let best = null;
  for (let i = 0; i < hits.length; i++) {
    if (hits[i].n !== 1) continue;
    const seq = [hits[i]];
    let want = 2;
    for (let j = i + 1; j < hits.length; j++) {
      if (hits[j].n === want) { seq.push(hits[j]); want++; }
    }
    if (seq.length >= 2 && (!best || seq.length > best.length)) best = seq;
  }
  if (!best) return null;
  const lead = s.slice(0, best[0].start).trim();
  const parts = best.map((h, i) => {
    const to = (i + 1 < best.length) ? best[i + 1].start : s.length;
    return { no: '(' + h.n + ')', text: s.slice(h.end, to).trim() };
  });
  if (!parts.every(p => p.text)) return null;
  return { lead, parts };
}

// 参考答案按同样的小问编号拆开；同一编号出现多次（"(1)" 后又跟 "（1）"）就并进同一问
function splitSubAnswers(answer, count) {
  const s = String(answer == null ? '' : answer).replace(/\r/g, '');
  const n = Math.max(1, Number(count) || 0);
  if (!s || !n) return null;
  const re = /[（(]\s*([1-9]\d?)\s*[)）]/g;
  const hits = [];
  let m;
  while ((m = re.exec(s))) hits.push({ n: Number(m[1]), start: m.index, end: m.index + m[0].length });
  if (!hits.length) return null;
  const seg = {};
  hits.forEach((h, i) => {
    if (h.n < 1 || h.n > n) return;
    const to = (i + 1 < hits.length) ? hits[i + 1].start : s.length;
    const t = s.slice(h.end, to)
      .replace(/^[\s:：、,，;；]+/, '')
      .replace(/\s*答\s*案[：:]\s*$/, '')
      .trim();
    if (!t) return;
    seg[h.n] = seg[h.n] ? (seg[h.n] + ' ' + t).trim() : t;
  });
  const out = [];
  for (let k = 1; k <= n; k++) out.push((seg[k] || '').trim());
  if (!out.some(x => x)) return null;
  return out;
}

// 判分档位的统一说法（刷题、练习、反馈共用）
function tierLabel(tier) {
  return tier === 'full' ? '全对' : tier === 'partial' ? '部分对' : '全错';
}

// 压到最长边 900px 的 JPEG，一张通常 60–120KB，够模型看清，也不至于撑爆本地存储
async function imageBytesToDataUrl(bytes, mime) {
  try {
    const blob = new Blob([bytes], { type: mime });
    const bitmap = await createImageBitmap(blob);
    const max = 900;
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    if (bitmap.close) bitmap.close();
    return canvas.toDataURL('image/jpeg', 0.72);
  } catch (e) {
    return null;  // SVG 等浏览器解不了的格式直接跳过，不阻塞文字解析
  }
}


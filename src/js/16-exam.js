// ──────────────────────────────────────
// 16. EXAM（模拟考试）+ 标准题库 JSON 导入
//
// 和「练习」共用同一套题目渲染与熟练度记账，只换会话策略：
//   练习    ：即时反馈、按熟练度重排、错题当场重做
//   模拟考试：固定题序、计时、交卷后统一看解析、算总分、记成绩历史
// ──────────────────────────────────────

// ── 16.1 题目主体渲染（练习与模拟考试共用）──
// o.ns   元素 id 与处理函数名的前缀（'drill' / 'exam'）
// o.mode 'exam' 时不画提交按钮，输入框实时存答案
// o.kp   题目所属的练习组（题目没绑图时回退用组上的图）
function questionImagesHtml(q, kp) {
  const imgs = (q && q.images && q.images.length) ? q.images : ((kp && kp.images) || []);
  const parts = [];
  imgs.forEach(im => {
    const rec = imageBank[im.id];
    if (rec && rec.dataUrl) {
      parts.push('<img src="' + rec.dataUrl + '" alt="图' + (im.marker || '') + '" title="图' + (im.marker || '') + '">');
    }
  });
  return parts.length ? '<div class="q-images">' + parts.join('') + '</div>' : '';
}

// 主观题：材料（lead）+ 小问。整题仍算一道，题数不变；图片插在材料之后、小问之前
function stemPartsHtml(q, imagesHtml) {
  let h = '';
  if (q.lead) h += `<div class="question-text subq-lead">${escapeHtml(q.lead)}</div>`;
  if (imagesHtml) h += imagesHtml;
  h += '<div class="subq-list">' + (q.parts || []).map(p => `
    <div class="subq-item"><span class="subq-no">${escapeHtml(p.no)}</span><span class="subq-text">${escapeHtml(p.text)}</span></div>`).join('') + '</div>';
  return h;
}

// 逐小问的参考答案；哪一问没从原文拆出来就明说，不假装有答案
function subPartsAnswerHtml(q) {
  const parts = q.parts || [];
  const ans = q.partsAnswers || [];
  return '<div class="subq-ans-list">' + parts.map((p, i) => `
    <div class="subq-ans-item"><span class="subq-no">${escapeHtml(p.no)}</span><span class="subq-ans-text">${escapeHtml(ans[i] || '（这一问的答案没能从原文拆出来，见整题答案）')}</span></div>`).join('') + '</div>';
}

function questionBodyHtml(q, o) {
  const opt = o || {};
  const ns = opt.ns || 'drill';
  const exam = opt.mode === 'exam';
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const typeLabel = questionTypeLabel(q.type, q);
  const shared = q.type === 'choice' && isSharedGroup(q);
  const cloze = q.type === 'choice' && isClozeGroup(q);
  const multi = q.type === 'choice' && !shared && !cloze && isMultiQuestion(q);
  const oninput = exam ? ' oninput="examSaveInput()"' : '';
  const submitLabel = opt.submitLabel || '提交';

  let html = `<div class="question-type-badge ${badgeClass(q.type, q)}" style="display:inline-block;margin-bottom:8px;">${typeLabel}</div>`;
  if (shared) {
    html += `<div><span class="shared-note">🔗 共用选项题 · 共 ${q.subs.length} 小题（整组算一道题）</span></div>`;
  } else if (q.shared) {
    const parts = ['🔗 共用选项题'];
    if (q.shared.subNo) parts.push('小题 ' + q.shared.subNo);
    if (q.shared.groupSize) parts.push('共 ' + q.shared.groupSize + ' 小题');
    html += `<div><span class="shared-note">${escapeHtml(parts.join(' · '))}</span></div>`;
  }
  if (q.num) html += `<div style="font-size:.75rem;color:var(--text-muted);margin-bottom:4px;">原题号 ${escapeHtml(q.num)}</div>`;
  if (exam && q.originType && q.originType !== typeLabel) {
    html += `<div style="font-size:.75rem;color:var(--text-muted);margin-bottom:4px;">原题型 ${escapeHtml(q.originType)}</div>`;
  }
  const parts = (q.type === 'short_answer' && q.parts && q.parts.length) ? q.parts : null;
  if (parts) {
    html += `<div style="font-size:.75rem;color:var(--text-muted);margin-bottom:6px;">共 ${parts.length} 问（整题算一道题）</div>`;
    html += stemPartsHtml(q, questionImagesHtml(q, opt.kp));
  } else {
    html += `<div class="question-text">${escapeHtml(q.text)}</div>`;
    html += questionImagesHtml(q, opt.kp);
  }

  if (shared) {
    const opts = (q.options || []).map(normOptionText);
    html += '<div class="multi-hint">每小题从下面这份共用选项里选一个' + (exam ? '' : '，选完点「提交」') + '</div>';
    html += '<div class="shared-opts">' + opts.map((o2, i) => `
      <div class="shared-opt-line"><span class="shared-opt-letter">${letters[i]}</span><span>${escapeHtml(o2)}</span></div>`
    ).join('') + '</div>';
    q.subs.forEach((s, i) => {
      html += `<div class="shared-sub" data-sub="${i}">
        <div class="shared-sub-text">${escapeHtml((s.subNo || ('(' + (i + 1) + ')')) + ' ' + (s.text || ''))}</div>
        <div class="shared-sub-btns">` + opts.map((o2, k) => `
          <button class="option-btn" data-sub="${i}" data-letter="${letters[k]}" onclick="${ns}PickShared(${i},'${letters[k]}')"><span class="opt-letter">${letters[k]}</span></button>`
        ).join('') + `</div>
        <div class="shared-sub-result" id="${ns}SharedResult-${i}"></div>
      </div>`;
    });
    if (!exam) {
      html += `<div class="btn-row drill-submit-row" style="margin-top:10px;">
        <button class="btn btn-primary" onclick="${ns}Submit()">${submitLabel}</button>
        <button class="btn btn-ghost" onclick="${ns}Submit(true)">我忘了</button>
      </div>`;
    }
  } else if (cloze) {
    const subs = q.subs || [];
    html += `<div><span class="shared-note">🧩 完型填空 · 共 ${subs.length} 空（整组算一道题）</span></div>`;
    html += '<div class="multi-hint">短文里的 1、2、3… 对应下面各空，每个空只能从自己那组选项里选一个' + (exam ? '' : '，选完点「提交」') + '</div>';
    subs.forEach((s, i) => {
      const opts = (s.options || []).map(normOptionText);
      html += `<div class="shared-sub cloze-sub" data-sub="${i}">
        <div class="shared-sub-text">${escapeHtml((s.subNo || ('(' + (i + 1) + ')')) + ' 第 ' + (i + 1) + ' 空')}</div>
        <div class="shared-sub-btns cloze-opts">` + opts.map((o2, k) => `
          <button class="option-btn" data-sub="${i}" data-letter="${letters[k]}" onclick="${ns}PickShared(${i},'${letters[k]}')"><span class="opt-letter">${letters[k]}</span><span>${escapeHtml(o2)}</span></button>`
        ).join('') + `</div>
        <div class="shared-sub-result" id="${ns}SharedResult-${i}"></div>
      </div>`;
    });
    if (!exam) {
      html += `<div class="btn-row drill-submit-row" style="margin-top:10px;">
        <button class="btn btn-primary" onclick="${ns}Submit()">${submitLabel}</button>
        <button class="btn btn-ghost" onclick="${ns}Submit(true)">我忘了</button>
      </div>`;
    }
  } else if (q.type === 'choice') {
    if (multi) html += '<div class="multi-hint">多选题 · 可选多个选项' + (exam ? '' : '，选完点「提交」，全对才算对') + '</div>';
    html += '<div class="options-list">' + (q.options || []).map((o2, i) => `
      <button class="option-btn${multi ? ' multi-opt' : ''}" data-letter="${letters[i]}" onclick="${multi ? ns + "Toggle('" + letters[i] + "')" : ns + "Choose('" + letters[i] + "')"}">
        <span class="opt-letter">${letters[i]}</span><span>${escapeHtml(normOptionText(o2))}</span>
      </button>`).join('') + '</div>';
    if (multi && !exam) {
      html += `<div class="btn-row drill-submit-row" style="margin-top:10px;">
        <button class="btn btn-primary" onclick="${ns}Submit()">${submitLabel}</button>
        <button class="btn btn-ghost" onclick="${ns}Submit(true)">我忘了</button>
      </div>`;
    }
  } else if (q.type === 'fill_blank') {
    const blanks = q.blanks || [];
    if (blanks.length > 1) {
      html += '<div id="' + ns + 'Blanks">' + blanks.map((b, i) => `
        <div class="multi-blank-row">
          <span class="blank-label">空${i + 1}</span>
          <input type="text" class="multi-blank-input" data-index="${i}" placeholder="输入第${i + 1}个空的答案..." autocomplete="off"${oninput}>
        </div>`).join('') + '</div>';
    } else {
      html += `<div class="input-wrap"><input type="text" id="${ns}Text" placeholder="输入答案..." autocomplete="off"${oninput}></div>`;
    }
    if (!exam) {
      html += `<div class="btn-row drill-submit-row" style="margin-top:10px;">
        <button class="btn btn-primary" onclick="${ns}Submit()">${submitLabel}</button>
        <button class="btn btn-ghost" onclick="${ns}Submit(true)">我忘了</button>
      </div>`;
    }
  } else {
    if (parts) {
      // 每问一个小框，整题仍一个总分
      html += '<div class="subq-ans-list">' + parts.map((p, i) => `
        <div class="subq-ans-row"><span class="subq-ans-no">${escapeHtml(p.no)}</span><textarea class="subq-ans-input" data-part="${i}" placeholder="第 ${i + 1} 问作答（可留空）"${oninput}></textarea></div>`).join('') + '</div>';
    } else {
      html += `<div class="input-wrap"><textarea id="${ns}Area" placeholder="先自己写一遍，再看参考答案"${oninput}></textarea></div>`;
    }
    if (!exam) {
      html += `<div class="btn-row drill-submit-row" style="margin-top:10px;">
        <button class="btn btn-primary" onclick="${ns}Submit()">提交并看答案</button>
        <button class="btn btn-ghost" onclick="${ns}Submit(true)">我忘了</button>
      </div>`;
    }
  }
  return html;
}

// ── 16.2 熟练度记账（练习与模拟考试共用）──
// 只动题目自身和全局统计，不碰会话状态（错题重排、当场重做那些归练习管）
// tier：'full' 全对 / 'partial' 部分对 / 'wrong' 全错
function masteryRecord(q, tier) {
  const t = tier || 'wrong';
  q.tries = (q.tries || 0) + 1;
  if (t === 'full') q.correct = (q.correct || 0) + 1;
  if (t === 'partial') q.partial = (q.partial || 0) + 1;
  q.lastWrong = t === 'wrong';
  q.lastPartial = t === 'partial';
  const p = proj();
  p.stats.count = (p.stats.count || 0) + 1;
  p.stats.attempts = (p.stats.attempts || 0) + 1;
  if (t === 'full') p.stats.correct = (p.stats.correct || 0) + 1;
  if (t === 'partial') p.stats.partial = (p.stats.partial || 0) + 1;
  p.lastActiveAt = Date.now();
}

// ── 16.3 标准题库 JSON 解析 ──
// 认得的学习通题型写法 → 内部种类。同义词表放在一起，别人换个平台只要加一行
function jsonTypeKind(type) {
  const t = String(type || '').replace(/\s+/g, '');
  if (!t) return '';
  if (/^单选/.test(t) || t === '选择题' || /^判断/.test(t)) return 'single';
  if (/^多选/.test(t) || t === '不定项') return 'multi';
  if (/共用选项|^题组/.test(t)) return 'shared';
  if (/^填空/.test(t)) return 'fill';
  if (/完型填空|完形填空/.test(t)) return 'cloze';
  if (/案例分析|组合题|资料题|计算题|简答|名词解释|论述|问答/.test(t)) return 'subjective';
  return '';
}

// 填空题答案里的编号拆成多个空："(1) 甲\n(2) 乙"、"(1)\n甲\n(2)\n乙" 都能拆
function parseBlanksFromAnswer(answer) {
  const s = String(answer == null ? '' : answer).replace(/\r/g, '').trim();
  if (!s) return [];
  const re = /[（(]\s*(\d{1,3})\s*[)）]/g;
  const marks = [];
  let m;
  while ((m = re.exec(s))) marks.push({ start: m.index, end: m.index + m[0].length });
  if (marks.length < 2) return [];
  const out = [];
  marks.forEach((mk, i) => {
    const from = mk.end;
    const to = (i + 1 < marks.length) ? marks[i + 1].start : s.length;
    const seg = s.slice(from, to).replace(/^[\s:：、,，;；]+/, '').replace(/[\s。.;；,，]+$/, '').trim();
    if (seg) out.push(seg);
  });
  return out.length >= 2 ? out : [];
}

// 一道原始题目 → 内部统一格式。不分配 id，方便在沙箱里单测
function normalizeQuestionItem(raw, idx) {
  const res = { ok: false, item: null, reason: '' };
  if (!raw || typeof raw !== 'object') { res.reason = '不是题目对象'; return res; }
  const kind = jsonTypeKind(raw.type);
  if (!kind) { res.reason = '不认识的题型：' + (raw.type || '(空)'); return res; }

  // body：字符串直接拼，{img:N} 记成图片占位
  const bodyParts = [];
  const images = [];
  const inlineImages = [];
  const body = Array.isArray(raw.body) ? raw.body : (raw.body == null ? [] : [raw.body]);
  body.forEach(part => {
    if (part && typeof part === 'object') {
      if (part.img !== undefined && part.img !== null) {
        const v = part.img;
        // 图自带 base64（一站式 JSON）：直接收下，不用再配 imgN 文件
        if (typeof v === 'string' && /^data:image\//i.test(v)) {
          inlineImages.push({ dataUrl: v, marker: images.length + inlineImages.length + 1 });
        } else if (v && typeof v === 'object' && typeof v.dataUrl === 'string' && /^data:image\//i.test(v.dataUrl)) {
          inlineImages.push({ dataUrl: v.dataUrl, marker: images.length + inlineImages.length + 1, name: v.name || '' });
        } else {
          images.push(String(v));
        }
      } else if (part.text) bodyParts.push(String(part.text));
    } else if (part != null) {
      bodyParts.push(String(part));
    }
  });
  const text = bodyParts.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const analysis = Array.isArray(raw.analysis) ? raw.analysis.join('\n') : String(raw.analysis || '');
  const knowledge = Array.isArray(raw.knowledge) ? raw.knowledge.join('、') : String(raw.knowledge || '');
  const answer = String(raw.answer == null ? '' : raw.answer).trim();
  const score = parseFloat(raw.score);

  const item = {
    no: raw.no != null ? String(raw.no) : String((idx || 0) + 1),
    originType: String(raw.type || '').trim(),
    kind,
    text,
    images,
    inlineImages,
    score: (isFinite(score) && score > 0) ? score : 0,
    answer,
    explanation: analysis.trim(),
    knowledge: knowledge.trim(),
    options: [],
    subs: null,
    blanks: null,
    multi: false,
    needsAnswer: !answer
  };

  if (kind === 'single' || kind === 'multi') {
    item.options = (raw.options || []).map(o => normOptionText(o)).filter(Boolean);
    item.multi = kind === 'multi';
    if (!item.options.length) { res.reason = '选择题没有选项'; return res; }
  } else if (kind === 'shared') {
    const subs = (raw.subquestions || []).map(s => String(s == null ? '' : s).trim()).filter(Boolean);
    item.options = (raw.options || []).map(o => normOptionText(o)).filter(Boolean);
    if (!subs.length) { res.reason = '共用选项题没有小题'; return res; }
    if (!item.options.length) { res.reason = '共用选项题没有选项'; return res; }
    const letters = parseSharedAnswerString(answer, subs.length);
    item.subs = subs.map((s, i) => {
      const m = s.match(/^[（(]\s*(\d{1,3})\s*[)）]\s*/);
      return {
        subNo: m ? '(' + m[1] + ')' : ('(' + (i + 1) + ')'),
        text: m ? s.slice(m[0].length).trim() : s,
        answer: letters[i] || ''
      };
    });
    if (answer && letters.some(x => !x)) item.needsAnswer = true;
  } else if (kind === 'fill') {
    const blanks = parseBlanksFromAnswer(answer);
    if (blanks.length) item.blanks = blanks;
  } else if (kind === 'cloze') {
    // 题组式完型填空：短文里若干空，每空自带一组选项（gestalt）
    const gestalt = (Array.isArray(raw.gestalt) ? raw.gestalt : [])
      .filter(g => g && Array.isArray(g.options) && g.options.length);
    if (gestalt.length) {
      const ansLetters = parseSharedAnswerString(answer, gestalt.length);
      item.subs = gestalt.map((g, i) => ({
        subNo: String(g.no || ('(' + (i + 1) + ')')),
        text: '',
        options: g.options.map(o => normOptionText(o)).filter(Boolean),
        answer: ansLetters[i] || ''
      }));
      if (!item.subs.every(s => s.answer)) item.needsAnswer = true;
    } else {
      const blanks = parseBlanksFromAnswer(answer);
      if (blanks.length) item.blanks = blanks;
    }
  } else if (kind === 'subjective') {
    // 案例分析 / 组合题 / 资料题 / 计算题：题干里有 (1)(2)(3) 的切成小问，整题仍算一道
    const sp = splitSubParts(text);
    if (sp) {
      item.lead = sp.lead;
      item.parts = sp.parts;
      const pa = splitSubAnswers(answer, sp.parts.length);
      if (pa) item.partsAnswers = pa;
    }
  }

  res.ok = true;
  res.item = item;
  return res;
}

// 整份 JSON → { ok, total, items, unsupported, kinds, err }
function parseQuestionJSON(text) {
  let raw;
  try { raw = JSON.parse(text); }
  catch (e) { return { ok: false, err: '不是合法的 JSON：' + String(e && e.message || e) }; }
  let list = null;
  if (Array.isArray(raw)) list = raw;
  else if (raw && typeof raw === 'object') {
    if (Array.isArray(raw.questions)) list = raw.questions;
    else if (Array.isArray(raw.items)) list = raw.items;
    else if (Array.isArray(raw.data)) list = raw.data;
  }
  if (!list) return { ok: false, err: '没找到题目数组（需要顶层就是数组，或带 questions / items / data 字段）' };

  const items = [];
  const unsupported = [];
  const kinds = {};
  list.forEach((r, i) => {
    const res = normalizeQuestionItem(r, i);
    if (!res.ok) {
      unsupported.push({
        no: (r && r.no != null) ? String(r.no) : String(i + 1),
        type: (r && r.type) ? String(r.type) : '',
        reason: res.reason
      });
      return;
    }
    items.push(res.item);
    kinds[res.item.kind] = (kinds[res.item.kind] || 0) + 1;
  });
  return { ok: true, total: list.length, items, unsupported, kinds };
}

// 一道内部统一格式的题 → 可放进 questions.choice / fill_blank / short_answer 的题目对象
// bindImage(images) 由导入器提供：把 ["1","2"] 换成 [{id,name,marker}]
function buildJSONQuestion(it, idx, title, bindImage) {
  const base = {
    id: uid(), type: '', text: it.text, explanation: it.explanation || '',
    streak: 0, understandOnly: false,
    order: idx,
    num: it.no,
    tries: 0, correct: 0, lastWrong: false, lastPartial: false,
    score: it.score || 0,
    originType: it.originType || '',
    knowledge: it.knowledge || ''
  };
  if (it.needsAnswer) base.needsAnswer = true;
  const imgs = bindImage ? bindImage(it.images || []) : null;
  const allImgs = (imgs || []).slice();
  // 自带 base64 的图：直接进图片库，一个 JSON 就够，不用再选图
  (it.inlineImages || []).forEach((im, k) => {
    const id = 'json:' + (title || 'inline') + ':inline' + (k + 1) + ':' + uid();
    const nm = im.name || ('图' + (im.marker || k + 1));
    imageBank[id] = { dataUrl: im.dataUrl, name: nm };
    allImgs.push({ id, name: nm, marker: im.marker || (k + 1) });
  });
  if (allImgs.length) base.images = allImgs;

  if (it.kind === 'single' || it.kind === 'multi') {
    return {
      type: 'choice',
      q: Object.assign({}, base, {
        type: 'choice',
        options: it.options.slice(),
        answer: it.needsAnswer ? '' : it.answer,
        judge: false,
        multi: it.kind === 'multi'
      })
    };
  }
  if (it.kind === 'shared') {
    const q = Object.assign({}, base, {
      type: 'choice',
      options: it.options.slice(),
      answer: '',
      judge: false,
      multi: false,
      subs: it.subs.map(s => ({ subNo: s.subNo, text: s.text, answer: s.answer, explanation: '' }))
    });
    q.answer = it.needsAnswer ? '' : sharedAnswerString(q);
    return { type: 'choice', q };
  }
  if (it.kind === 'cloze' && it.subs && it.subs.length) {
    // 题组式完型填空：整组算一道题，每空各有一组选项
    const q = Object.assign({}, base, {
      type: 'choice',
      options: [],
      answer: '',
      judge: false,
      multi: false,
      subs: it.subs.map(s => ({
        subNo: s.subNo, text: '', options: (s.options || []).slice(),
        answer: s.answer, explanation: ''
      }))
    });
    q.answer = it.needsAnswer ? '' : clozeAnswerString(q);
    return { type: 'choice', q };
  }
  if (it.kind === 'fill' || it.kind === 'cloze') {
    return {
      type: 'fill_blank',
      q: Object.assign({}, base, {
        type: 'fill_blank',
        answer: it.needsAnswer ? '' : it.answer,
        blanks: (it.blanks && it.blanks.length) ? it.blanks.slice() : null
      })
    };
  }
  const q = Object.assign({}, base, {
    type: 'short_answer',
    answer: it.needsAnswer ? '' : it.answer,
    keywords: []
  });
  if (it.parts && it.parts.length) {
    q.lead = it.lead || '';
    q.parts = it.parts.map(p => ({ no: p.no, text: p.text }));
    if (it.partsAnswers && it.partsAnswers.length === it.parts.length) q.partsAnswers = it.partsAnswers.slice();
  }
  return { type: 'short_answer', q };
}

function jsonHasKnowledge(items) {
  return (items || []).some(it => String((it && it.knowledge) || '').trim());
}

// 按 knowledge 分组，保留题目在原文件里首次出现的顺序
function jsonKnowledgeGroups(items) {
  const map = new Map();
  (items || []).forEach((it, idx) => {
    const knowledge = String((it && it.knowledge) || '').trim();
    const key = knowledge || '__unlabeled__';
    if (!map.has(key)) map.set(key, { knowledge, items: [] });
    map.get(key).items.push({ it, idx });
  });
  return Array.from(map.values());
}

function jsonKnowledgeGroupCount(items) {
  return jsonHasKnowledge(items) ? jsonKnowledgeGroups(items).length : 0;
}

// 内部统一格式 → 一个练习组（一份作业一个组，不晋级、不斩杀，方便整份重做/模拟考）
function buildJSONKP(items, title, bindImage) {
  const questions = { choice: [], fill_blank: [], short_answer: [] };
  (items || []).forEach((it, idx) => {
    const built = buildJSONQuestion(it, idx, title, bindImage);
    questions[built.type].push(built.q);
  });

  const kp = {
    id: uid(),
    content: title + '（练习组）',
    tags: ['导入题库', 'JSON'],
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
    drill: true,
    drillRounds: 0,
    examHistory: []
  };
  kp.currentLevel = getLevelOrder(kp)[0] || 'choice';
  return kp;
}

// 带 knowledge 出处的知识点题库 → 按知识点拆成常规 KP，进入「刷题」走选择→填空→简答晋级
function buildJSONKPs(items, title, bindImage) {
  const out = [];
  jsonKnowledgeGroups(items).forEach(group => {
    const questions = { choice: [], fill_blank: [], short_answer: [] };
    group.items.forEach(({ it, idx }) => {
      const built = buildJSONQuestion(it, idx, title, bindImage);
      questions[built.type].push(built.q);
    });
    const order = getLevelOrder({ questions });
    if (!order.length) return;
    out.push({
      id: uid(),
      content: group.knowledge || (title + ' · 未标注出处'),
      tags: ['导入题库', 'JSON'],
      source: title,
      questions,
      currentLevel: order[0],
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
      examHistory: []
    });
  });
  return out;
}

// ── 16.4 JSON 导入界面 ──
let _jsonState = { files: [], images: {} };

function jsonReset() {
  _jsonState = { files: [], images: {} };
  const a = document.getElementById('jsonFileInput');
  const b = document.getElementById('jsonImgInput');
  if (a) a.value = '';
  if (b) b.value = '';
  const pv = document.getElementById('jsonPreview');
  if (pv) pv.innerHTML = '';
  const st = document.getElementById('jsonStatus');
  if (st) st.textContent = '';
}

async function jsonFilesChosen(ev) {
  const files = Array.from((ev && ev.target && ev.target.files) || []);
  if (!files.length) return;
  _jsonState.files = [];
  for (const f of files) {
    const base = f.name.replace(/\.[^.]+$/, '');
    let parsed;
    try { parsed = parseQuestionJSON(await f.text()); }
    catch (e) { parsed = { ok: false, err: '读取失败：' + String(e && e.message || e) }; }
    _jsonState.files.push({ name: f.name, base, parsed });
  }
  renderJsonPreview();
}

async function jsonImagesChosen(ev) {
  const files = Array.from((ev && ev.target && ev.target.files) || []);
  if (!files.length) return;
  let ok = 0;
  let bad = 0;
  for (const f of files) {
    const key = f.name.replace(/\.[^.]+$/, '').replace(/^.*[_\-]/, '');
    try {
      const buf = await f.arrayBuffer();
      const dataUrl = await imageBytesToDataUrl(new Uint8Array(buf), imageMimeByName(f.name));
      if (dataUrl) { _jsonState.images[key] = { dataUrl, name: f.name }; ok++; }
      else bad++;
    } catch (e) { bad++; }
  }
  const st = document.getElementById('jsonStatus');
  if (st) st.textContent = `图片读入 ${ok} 张` + (bad ? `，${bad} 张读不了（格式不支持）` : '') + '。图片按文件名 imgN 配对题目里的 {img:N}。';
  renderJsonPreview();
}

function jsonImageKey(fileBase, n) {
  return _jsonState.images[fileBase + '_img' + n] ? fileBase + '_img' + n
    : (_jsonState.images['img' + n] ? 'img' + n : '');
}

// 给 AI Agent 的出题提示词：没有 API Key 时，把它连同资料发给任意 Agent，按仓库里的 AGENTS.md 规范出 JSON
function agentPromptText() {
  return [
    '请先读这两份项目说明（工作流程和完整 JSON 字段规范）：',
    'SKILL.md：https://raw.githubusercontent.com/liang2173/ctxt/master/SKILL.md',
    'AGENTS.md：https://raw.githubusercontent.com/liang2173/ctxt/master/AGENTS.md',
    '（仓库主页 https://github.com/liang2173/ctxt ，在线使用 https://liang2173.github.io/ctxt/ ）',
    '',
    '我是这个刷题应用的用户。请按 SKILL.md / AGENTS.md 里「把用户的资料出成题库 JSON」的规范，把我接下来发给你的资料（课堂录音/转写稿、带划记批注的 PDF 教材、讲义、课件、作业、思考题、往年题或截图）整理成可以直接导入的标准题库 JSON。',
    '要求：',
    '1. 只依据我给的内容出题；资料里找不到答案就留空，绝不编答案；老师批注、页码、标题、图注、记忆要点等提示语不是考点，不要为它们出题，也不要漏掉真正考点；',
    '2. 先列一份简短的考点清单（考点、出处章节/页码/原文句或录音时间点、依据、建议题型）给我确认，听不清或没覆盖到的标“待核对”；我确认后再出题，我说“直接出”就跳过这步；',
    '3. 每道题用 knowledge 字段标注出处，同一考点用完全相同的 knowledge 字符串，并尽量配齐 单选 / 填空 / 简答 三级题型（缺哪级就按已有题型出）；',
    '4. 最后输出一个合法 JSON（放在代码块里），并提醒我保存为 .json 后在「导入 → 导入题库 JSON」里选文件导入；',
    '5. 出完自己核对一遍：单选只有一个正确项、多选至少两个正确项、答案能对上选项原文、题型用词符合规范。',
    '',
    '我的资料如下：'
  ].join('\n');
}

function copyAgentPrompt() {
  const txt = agentPromptText();
  const okMsg = '已复制。把它和讲义/作业一起发给任意 AI Agent，拿到 JSON 再回来导入';
  const fallback = () => {
    let copied = false;
    try {
      const ta = document.createElement('textarea');
      ta.value = txt;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      copied = !!(document.execCommand && document.execCommand('copy'));
      ta.remove();
    } catch (e) {}
    if (copied) { toast(okMsg, 'success'); return; }
    if (typeof window.prompt === 'function') window.prompt('浏览器不支持一键复制，请手动全选复制下面这段提示词：', txt);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(() => toast(okMsg, 'success'), fallback);
  } else {
    fallback();
  }
}

function renderJsonPreview() {
  const box = document.getElementById('jsonPreview');
  if (!box) return;
  const files = _jsonState.files;
  if (!files.length) { box.innerHTML = ''; return; }

  const kindName = { single: '单选', multi: '多选', shared: '共用选项', fill: '填空', cloze: '完型填空', subjective: '主观题' };
  const rows = files.map(f => {
    const p = f.parsed;
    if (!p.ok) return `<div class="json-file-row"><strong>${escapeHtml(f.name)}</strong> · <span style="color:var(--danger);">${escapeHtml(p.err)}</span></div>`;
    const kinds = Object.keys(p.kinds).map(k => `${kindName[k] || k} ${p.kinds[k]}`).join('、');
    const needAns = p.items.filter(x => x.needsAnswer).length;
    let missImg = 0;
    p.items.forEach(it => (it.images || []).forEach(n => { if (!jsonImageKey(f.base, n)) missImg++; }));
    const unsup = p.unsupported.length
      ? `<details style="margin-top:4px;"><summary style="font-size:.78rem;cursor:pointer;">暂不支持 ${p.unsupported.length} 题（点开看原因）</summary>` +
        p.unsupported.map(u => `<div style="font-size:.78rem;color:var(--text-muted);">第 ${escapeHtml(u.no)} 题 · ${escapeHtml(u.type || '无题型')} · ${escapeHtml(u.reason)}</div>`).join('') +
        '</details>'
      : '';
    const kGroups = jsonKnowledgeGroupCount(p.items);
    return `<div class="json-file-row">
      <div><strong>${escapeHtml(f.name)}</strong> · 识别 ${p.items.length}/${p.total} 题</div>
      <div style="font-size:.8rem;color:var(--text-secondary);">${escapeHtml(kinds || '—')}</div>
      <div style="font-size:.8rem;color:var(--text-secondary);">${kGroups ? `按 knowledge 拆成 ${kGroups} 个知识点 → 刷题（选择→填空→简答晋级）` : '没有 knowledge 出处字段 → 整份作为练习组（不晋级）'}</div>
      ${needAns ? `<div style="font-size:.8rem;color:var(--warning);">待补答案 ${needAns} 题（导入后可在题库里补）</div>` : ''}
      ${missImg ? `<div style="font-size:.8rem;color:var(--warning);">有 ${missImg} 张图没找到对应图片文件（题干里会缺图）</div>` : ''}
      ${unsup}
    </div>`;
  }).join('');

  const total = files.reduce((s, f) => s + (f.parsed.ok ? f.parsed.items.length : 0), 0);
  const studyFiles = files.filter(f => f.parsed.ok && jsonHasKnowledge(f.parsed.items));
  const studyGroups = studyFiles.reduce((s, f) => s + jsonKnowledgeGroupCount(f.parsed.items), 0);
  const studyTotal = studyFiles.reduce((s, f) => s + f.parsed.items.length, 0);
  const importBtns = studyGroups > 0
    ? `<button class="btn btn-primary" onclick="importJsonToBank('study')">按知识点导入刷题（${studyGroups} 个知识点 · ${studyTotal} 题 · 三级晋级）</button>
       <button class="btn btn-ghost" onclick="importJsonToBank('drill')" title="不拆知识点、不晋级，整份原题反复刷和模拟考试">作为整份练习组导入（不晋级）</button>`
    : `<button class="btn btn-primary" onclick="importJsonToBank('drill')">导入为练习组（共 ${total} 题）</button>`;
  box.innerHTML = rows + `<div style="margin-top:10px;">
    ${importBtns}
    <button class="btn btn-ghost" onclick="jsonReset()">清空</button>
  </div>`;
}

function importJsonToBank(mode) {
  const files = _jsonState.files.filter(f => f.parsed.ok && f.parsed.items.length);
  if (!files.length) { toast('没有可导入的题目', 'error'); return; }
  const p = proj();
  const forceDrill = mode === 'drill';
  const studyKPs = [];
  const drillKPs = [];
  files.forEach(f => {
    const bindImage = nums => {
      const out = [];
      (nums || []).forEach(n => {
        const key = jsonImageKey(f.base, n);
        if (!key) return;
        const rec = _jsonState.images[key];
        const id = 'json:' + f.base + ':img' + n;
        imageBank[id] = { dataUrl: rec.dataUrl, name: rec.name };
        out.push({ id, name: rec.name, marker: n });
      });
      return out;
    };
    if (!forceDrill && jsonHasKnowledge(f.parsed.items)) {
      buildJSONKPs(f.parsed.items, f.base, bindImage).forEach(kp => studyKPs.push(kp));
    } else {
      drillKPs.push(buildJSONKP(f.parsed.items, f.base, bindImage));
    }
  });
  saveImageBank();
  const hadRegular = p.kps.some(k => !k.drill);
  if (studyKPs.length) {
    assignBatches(studyKPs);
    studyKPs.forEach(kp => p.kps.push(kp));
    if (!hadRegular) p.activeBatch = studyKPs[0].batch || 1;
  }
  drillKPs.forEach(kp => p.kps.push(kp));
  saveData(data);
  const parts = [];
  if (studyKPs.length) {
    const n = studyKPs.reduce((s, kp) => s + (kp.questions.choice?.length || 0) + (kp.questions.fill_blank?.length || 0) + (kp.questions.short_answer?.length || 0), 0);
    parts.push(`已按知识点导入 ${studyKPs.length} 个知识点（${n} 题）到刷题`);
  }
  if (drillKPs.length) {
    const n = drillKPs.reduce((s, k) => s + drillAllQuestions(k).length, 0);
    parts.push(`已导入 ${drillKPs.length} 个练习组（${n} 题）`);
  }
  toast(parts.join('；'), 'success');
  jsonReset();
  renderBank();
  renderDrillList();
  if (studyKPs.length) {
    if (typeof updateBatchSelect === 'function') updateBatchSelect();
    if (typeof renderStudy === 'function') renderStudy();
  }
}

// ── 16.5 模拟考试会话 ──
let examState = null;

// 这道题在模拟考试里值多少分：题目自带分值优先，没有就按题型给默认分
function examFullScore(q) {
  const s = parseFloat(q && q.score);
  if (isFinite(s) && s > 0) return s;
  if (q && q.type === 'choice') {
    if (isClozeGroup(q)) return Math.max(1, (q.subs || []).length);
    if (isSharedGroup(q)) return 3;
    return isMultiQuestion(q) ? 2 : 1;
  }
  if (q && q.type === 'fill_blank') return 2;
  return 5;
}

// 一道题的得分。ans = { picked:[字母], shared:[下标], text:'', blanks:[] }
// 客观题：多选漏选（没选错）给一半分、错选 0 分；共用选项按答对小题数比例给分；多空按空数比例给分
// 主观题：不自动判分，返回 auto:false，等交卷后自评
function examScoreQuestion(q, ans) {
  const a = ans || {};
  const full = examFullScore(q);
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const out = { earned: 0, full, tier: 'wrong', auto: true, note: '' };

  if (q.type === 'choice' && isClozeGroup(q)) {
    const g = gradeClozeGroup(q, a.shared || []);
    out.tier = g.tier;
    out.earned = g.total ? full * g.right / g.total : 0;
    out.note = `答对 ${g.right}/${g.total} 空`;
    out.detail = g;
    return out;
  }

  if (q.type === 'choice' && isSharedGroup(q)) {
    const g = gradeSharedGroup(q, a.shared || []);
    out.tier = g.tier;
    out.earned = g.total ? full * g.right / g.total : 0;
    out.note = `答对 ${g.right}/${g.total} 小题`;
    out.detail = g;
    return out;
  }

  if (q.type === 'choice' && isMultiQuestion(q)) {
    const opts = (q.options || []).map(normOptionText);
    const correctTexts = multiAnswerTexts(q);
    const pickedTexts = (a.picked || []).map(L => opts[letters.indexOf(L)]).filter(Boolean);
    const g = gradeMulti(pickedTexts, correctTexts);
    out.tier = g.tier;
    out.earned = g.ok ? full : ((g.extra.length === 0 && pickedTexts.length > 0) ? full / 2 : 0);
    out.detail = g;
    out.note = g.ok ? '全对' : (g.extra.length === 0 && pickedTexts.length > 0 ? '漏选，给一半分' : '有错选，0 分');
    return out;
  }

  if (q.type === 'choice') {
    const opts = (q.options || []).map(normOptionText);
    const answerContent = normOptionText(q.answer);
    let correctIdx = opts.findIndex(o => o === answerContent);
    if (correctIdx === -1) correctIdx = letters.indexOf(String(q.answer || '').trim().charAt(0).toUpperCase());
    // 没选就是没选：不能拿 '' 去 indexOf，否则会被当成 A
    const pickedLetter = String((a.picked || [])[0] || '').trim();
    const pickedIdx = pickedLetter ? letters.indexOf(pickedLetter) : -1;
    const ok = correctIdx >= 0 && pickedIdx >= 0 && pickedIdx === correctIdx;
    out.tier = ok ? 'full' : 'wrong';
    out.earned = ok ? full : 0;
    out.correctIdx = correctIdx;
    out.pickedIdx = pickedIdx;
    return out;
  }

  if (q.type === 'fill_blank') {
    const blanks = q.blanks || [];
    if (blanks.length > 1) {
      const user = (a.blanks || []);
      const results = blanks.map((c, i) => checkFillAnswer(user[i] || '', c));
      const right = results.filter(Boolean).length;
      out.tier = right === blanks.length ? 'full' : (right > 0 ? 'partial' : 'wrong');
      out.earned = full * right / blanks.length;
      out.note = `答对 ${right}/${blanks.length} 空`;
      out.blankResults = results;
      return out;
    }
    const ok = checkFillAnswer(a.text || '', q.answer);
    out.tier = ok ? 'full' : 'wrong';
    out.earned = ok ? full : 0;
    return out;
  }

  out.auto = false;
  out.tier = null;
  out.earned = null;
  return out;
}

function examAnswerEmpty(a, q) {
  if (!a) return true;
  if (q.type === 'choice' && (isSharedGroup(q) || isClozeGroup(q))) return !(a.shared || []).some(x => x >= 0);
  if (q.type === 'choice') return !(a.picked || []).length;
  if (q.type === 'fill_blank') {
    const blanks = q.blanks || [];
    if (blanks.length > 1) return !(a.blanks || []).some(x => String(x || '').trim());
    return !String(a.text || '').trim();
  }
  if (q.type === 'short_answer' && q.parts && q.parts.length) {
    return !(a.parts || []).some(x => String(x || '').trim());
  }
  return !String(a.text || '').trim();
}

function examAnswerText(q, a) {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const ans = a || {};
  if (q.type === 'choice' && isClozeGroup(q)) {
    return (q.subs || []).map((s, i) => {
      const opts = (s.options || []).map(normOptionText);
      const idx = (ans.shared || [])[i];
      return (s.subNo || ('(' + (i + 1) + ')')) + (idx >= 0 ? letters[idx] + '（' + (opts[idx] || '') + '）' : ' 没选');
    }).join('；');
  }
  if (q.type === 'choice' && isSharedGroup(q)) {
    const opts = (q.options || []).map(normOptionText);
    const parts = (q.subs || []).map((s, i) => {
      const idx = (ans.shared || [])[i];
      return (s.subNo || ('(' + (i + 1) + ')')) + (idx >= 0 ? letters[idx] + '（' + (opts[idx] || '') + '）' : ' 没选');
    });
    return parts.join('；');
  }
  if (q.type === 'choice') {
    const opts = (q.options || []).map(normOptionText);
    const picked = (ans.picked || []).map(L => L + '（' + (opts[letters.indexOf(L)] || '') + '）');
    return picked.length ? picked.join('、') : '没选';
  }
  if (q.type === 'fill_blank') {
    const blanks = q.blanks || [];
    if (blanks.length > 1) return (ans.blanks || []).map((v, i) => `空${i + 1}：${String(v || '').trim() || '未作答'}`).join('；');
    return String(ans.text || '').trim() || '未作答';
  }
  if (q.type === 'short_answer' && q.parts && q.parts.length) {
    return (q.parts || []).map((p, i) => {
      const v = String(((ans.parts) || [])[i] || '').trim();
      return (p.no || ('(' + (i + 1) + ')')) + (v || '未作答');
    }).join('；');
  }
  return String(ans.text || '').trim() || '未作答';
}

// 某一道题属于哪个练习组。单组考试整卷同一个组；随机卷每道题各回各家
function examKpOf(item) {
  const st = examState;
  if (!st) return null;
  const id = (item && item.kpId) || st.kpId;
  return proj().kps.find(k => k.id === id) || null;
}

function examKp() {
  return examKpOf(examState && examState.list[examState.idx]);
}

function startExam(kpId) {
  const kp = proj().kps.find(k => k.id === kpId);
  if (!kp) return;
  const list = drillAllQuestions(kp).filter(x => !x.q.needsAnswer);
  if (!list.length) { toast('这组没有能判分的题（可能都待补答案）', 'error'); return; }
  if (examState && examState.timer) clearInterval(examState.timer);
  if (drillState && drillHasProgress(drillState)) drillSaveProgress();   // 去考试前把练习进度留住
  drillState = null;
  examState = {
    kpId, list, idx: 0, answers: {},
    startedAt: Date.now(), submitted: false, result: null, timer: null
  };
  document.getElementById('drillCard').style.display = 'none';
  document.getElementById('drillDone').style.display = 'none';
  document.getElementById('drillListCard').style.display = 'none';
  showExamCard();
  examState.timer = setInterval(examTick, 1000);
  renderExamQuestion();
}

function showExamCard() {
  document.getElementById('drillListCard').style.display = 'none';
  document.getElementById('drillCard').style.display = 'none';
  document.getElementById('drillDone').style.display = 'none';
  document.getElementById('examResult').style.display = 'none';
  document.getElementById('examCard').style.display = '';
  paperHistShow(false);
}

function showExamResultCard() {
  document.getElementById('drillListCard').style.display = 'none';
  document.getElementById('drillCard').style.display = 'none';
  document.getElementById('drillDone').style.display = 'none';
  document.getElementById('examCard').style.display = 'none';
  document.getElementById('examResult').style.display = '';
  paperHistShow(false);
}

function exitExam() {
  const st = examState;
  if (st && st.paper && !st.submitted) {
    try { if (document.getElementById('examBody')) examSaveInput(); } catch (e) {}
    if (typeof paperSaveDraft === 'function') paperSaveDraft();
  }
  if (st && st.timer) clearInterval(st.timer);
  examState = null;
  document.getElementById('examCard').style.display = 'none';
  document.getElementById('examResult').style.display = 'none';
  document.getElementById('drillListCard').style.display = '';
  renderDrillList();
  renderPaperHist();
  if (st && st.paper && !st.submitted) toast('已保存随机卷草稿，可在列表里继续作答', 'info');
}

function examFmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
}

// 计时：不限时正着数；设了总时长就倒数，到点自动交卷
function examTimerText() {
  const st = examState;
  if (!st) return '00:00';
  const elapsed = (Date.now() - st.startedAt) / 1000;
  if (st.limitMs > 0) return '剩余 ' + examFmtTime(Math.max(0, Math.ceil(st.limitMs / 1000 - elapsed)));
  return examFmtTime(elapsed);
}

function examTick() {
  const st = examState;
  if (!st || st.submitted) return;
  const el = document.getElementById('examTimer');
  if (el) el.textContent = examTimerText();
  if (st.limitMs > 0 && Date.now() - st.startedAt >= st.limitMs) {
    toast('时间到，自动交卷', 'info');
    examSubmit(true);
  }
}

function renderExamQuestion() {
  const st = examState;
  if (!st) { exitExam(); return; }
  const kp = examKp();
  const cur = st.list[st.idx];
  const view = cur.view || cur.q;
  const q = cur.q;
  const answered = st.list.filter(x => !examAnswerEmpty(st.answers[x.q.id], x.q)).length;
  const headName = st.paper
    ? '🎲 ' + escapeHtml(st.paper.title || (st.paper.cfg && st.paper.cfg.title) || '随机卷')
    : escapeHtml((kp && kp.content) || '练习组');

  document.getElementById('examHead').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
      <div style="font-size:.82rem;color:var(--text-secondary);">
        <strong class="exam-kp-name">${headName}</strong><span class="exam-kp-sep"> · </span>第 ${st.idx + 1}/${st.list.length} 题<span class="exam-answered"> · 已答 ${answered}/${st.list.length}</span>
        · ⏱ <span id="examTimer">${examTimerText()}</span>
      </div>
      <span class="exam-head-btns" style="display:inline-flex;gap:6px;flex-wrap:wrap;align-items:center;">
        ${st.paper ? `<button class="btn btn-sm btn-ghost" onclick="paperPrintWindow(false)" title="按这份卷子的题序和选项顺序打印空白卷，可用纸笔作答">🖨 打印空白卷</button>` : ''}
        <button class="btn btn-sm btn-primary" onclick="examSubmit()">交卷</button>
        <button class="btn btn-sm btn-ghost" onclick="exitExam()">退出（不交卷）</button>
      </span>
    </div>`;

  document.getElementById('examBody').innerHTML = questionBodyHtml(view, { ns: 'exam', mode: 'exam', kp });
  examRestoreAnswer();

  const last = st.idx >= st.list.length - 1;
  document.getElementById('examNav').innerHTML = `
    <button class="btn btn-ghost" onclick="examPrev()" ${st.idx === 0 ? 'disabled' : ''}>← 上一题</button>
    <button class="btn" onclick="examNext()" ${last ? 'disabled' : ''}>下一题 →</button>`;

  document.getElementById('examSheet').innerHTML = st.list.map((x, i) => {
    const done = !examAnswerEmpty(st.answers[x.q.id], x.q);
    return `<button class="exam-dot${done ? ' done' : ''}${i === st.idx ? ' cur' : ''}" onclick="examJump(${i})" title="第 ${i + 1} 题">${i + 1}</button>`;
  }).join('');
}

function examBlankAnswer(q) {
  const a = { picked: [], shared: [], text: '', blanks: [] };
  if (q.type === 'choice' && (isSharedGroup(q) || isClozeGroup(q))) a.shared = new Array(q.subs.length).fill(-1);
  if (q.type === 'fill_blank' && (q.blanks || []).length > 1) a.blanks = new Array(q.blanks.length).fill('');
  if (q.type === 'short_answer' && q.parts && q.parts.length) a.parts = new Array(q.parts.length).fill('');
  return a;
}

function examAnswerOf(q) {
  const st = examState;
  if (!st.answers[q.id]) st.answers[q.id] = examBlankAnswer(q);
  return st.answers[q.id];
}

function examRestoreAnswer() {
  const st = examState;
  if (!st) return;
  const q = st.list[st.idx].q;
  const a = st.answers[q.id];
  if (!a) return;
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (q.type === 'choice' && (isSharedGroup(q) || isClozeGroup(q))) {
    (a.shared || []).forEach((idx, i) => {
      if (idx < 0) return;
      const row = document.querySelector('#examBody .shared-sub[data-sub="' + i + '"]');
      if (!row) return;
      row.querySelectorAll('.option-btn').forEach(b => {
        b.classList.toggle('selected', b.getAttribute('data-letter') === letters[idx]);
      });
    });
  } else if (q.type === 'choice') {
    (a.picked || []).forEach(L => {
      const b = document.querySelector('#examBody .option-btn[data-letter="' + L + '"]');
      if (b) b.classList.add('selected');
    });
  } else if (q.type === 'fill_blank' && (q.blanks || []).length > 1) {
    const inputs = document.querySelectorAll('#examBlanks .multi-blank-input');
    (a.blanks || []).forEach((v, i) => { if (inputs[i]) inputs[i].value = v || ''; });
  } else if (q.type === 'short_answer' && q.parts && q.parts.length) {
    const boxes = document.querySelectorAll('#examBody .subq-ans-input');
    (a.parts || []).forEach((v, i) => { if (boxes[i]) boxes[i].value = v || ''; });
  } else {
    const el = document.getElementById(q.type === 'fill_blank' ? 'examText' : 'examArea');
    if (el) el.value = a.text || '';
  }
}

function examChoose(letter) {
  const st = examState;
  if (!st || st.submitted) return;
  const q = st.list[st.idx].q;
  const a = examAnswerOf(q);
  a.picked = [letter];
  document.querySelectorAll('#examBody .option-btn').forEach(b => {
    b.classList.toggle('selected', b.getAttribute('data-letter') === letter);
  });
  renderExamSheet();
  if (typeof paperScheduleDraftSave === 'function') paperScheduleDraftSave();
}

function examToggle(letter) {
  const st = examState;
  if (!st || st.submitted) return;
  const q = st.list[st.idx].q;
  const a = examAnswerOf(q);
  const i = a.picked.indexOf(letter);
  if (i >= 0) a.picked.splice(i, 1); else a.picked.push(letter);
  a.picked.sort();
  const b = document.querySelector('#examBody .option-btn[data-letter="' + letter + '"]');
  if (b) b.classList.toggle('selected', i < 0);
  renderExamSheet();
  if (typeof paperScheduleDraftSave === 'function') paperScheduleDraftSave();
}

function examPickShared(subIdx, letter) {
  const st = examState;
  if (!st || st.submitted) return;
  const q = st.list[st.idx].q;
  if (!isSharedGroup(q) && !isClozeGroup(q)) return;
  const a = examAnswerOf(q);
  const row = document.querySelector('#examBody .shared-sub[data-sub="' + subIdx + '"]');
  if (!row) return;
  const btn = row.querySelector('.option-btn[data-letter="' + letter + '"]');
  if (!btn) return;
  const already = btn.classList.contains('selected');
  row.querySelectorAll('.option-btn').forEach(b => b.classList.remove('selected'));
  if (!already) btn.classList.add('selected');
  a.shared[subIdx] = already ? -1 : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(letter);
  renderExamSheet();
  if (typeof paperScheduleDraftSave === 'function') paperScheduleDraftSave();
}

function examSaveInput() {
  const st = examState;
  if (!st || st.submitted) return;
  const q = st.list[st.idx].q;
  const a = examAnswerOf(q);
  if (q.type === 'fill_blank' && (q.blanks || []).length > 1) {
    const inputs = document.querySelectorAll('#examBlanks .multi-blank-input');
    a.blanks = Array.from(inputs).map(i => i.value);
  } else if (q.type === 'short_answer' && q.parts && q.parts.length) {
    const boxes = document.querySelectorAll('#examBody .subq-ans-input');
    a.parts = Array.from(boxes).map(b => b.value);
    a.text = a.parts.join('\n');
  } else {
    const el = document.getElementById(q.type === 'fill_blank' ? 'examText' : 'examArea');
    a.text = el ? el.value : '';
  }
  renderExamSheet();
  if (typeof paperScheduleDraftSave === 'function') paperScheduleDraftSave();
}

function renderExamSheet() {
  const st = examState;
  if (!st) return;
  const box = document.getElementById('examSheet');
  if (!box) return;
  const answered = st.list.filter(x => !examAnswerEmpty(st.answers[x.q.id], x.q)).length;
  const head = document.getElementById('examHead');
  if (head) {
    const m = head.querySelector('div');
    if (m) m.innerHTML = m.innerHTML.replace(/已答 \d+\/\d+/, `已答 ${answered}/${st.list.length}`);
  }
  box.innerHTML = st.list.map((x, i) => {
    const done = !examAnswerEmpty(st.answers[x.q.id], x.q);
    return `<button class="exam-dot${done ? ' done' : ''}${i === st.idx ? ' cur' : ''}" onclick="examJump(${i})" title="第 ${i + 1} 题">${i + 1}</button>`;
  }).join('');
}

function examJump(i) {
  const st = examState;
  if (!st || st.submitted) return;
  if (i < 0 || i >= st.list.length) return;
  st.idx = i;
  renderExamQuestion();
  if (typeof paperScheduleDraftSave === 'function') paperScheduleDraftSave();
}

function examPrev() { const st = examState; if (st) examJump(st.idx - 1); }
function examNext() { const st = examState; if (st) examJump(st.idx + 1); }

function examSubmit(force) {
  const st = examState;
  if (!st || st.submitted) return;
  const kp = examKp();
  examSaveInput();
  const blank = st.list.filter(x => examAnswerEmpty(st.answers[x.q.id], x.q)).length;
  if (!force && blank > 0) {
    if (!confirm(`还有 ${blank} 题没作答，确定交卷吗？`)) return;
  }
  if (st.timer) clearInterval(st.timer);
  st.submitted = true;

  const rows = st.list.map(x => {
    const view = x.view || x.q;
    const a = st.answers[x.q.id] || examBlankAnswer(view);
    const sc = examScoreQuestion(view, a);
    return { q: x.q, view: x.view || null, kpId: x.kpId || st.kpId, a, sc, selfTier: null };
  });
  // 记账写回原题（随机卷用的是选项乱序的副本，不能记到副本上）
  rows.forEach(r => { if (r.sc.auto) masteryRecord(r.q, r.sc.tier); });

  st.result = {
    at: Date.now(),
    seconds: Math.floor((Date.now() - st.startedAt) / 1000),
    rows,
    totalFull: rows.reduce((s, r) => s + r.sc.full, 0),
    selfPending: rows.filter(r => !r.sc.auto).length
  };
  if (st.paper) {
    paperSaveResult(st.paper, st.result);
    if (typeof paperClearDraftAfterSubmit === 'function') paperClearDraftAfterSubmit(st.paper.id);
  } else if (kp) pushExamHistory(kp, st.result);
  saveData(data);
  updateTopBar();
  showExamResultCard();
  renderExamResult();
}

function examResultScore(res) {
  let earned = 0;
  res.rows.forEach(r => {
    if (r.sc.auto) earned += r.sc.earned || 0;
    else if (r.selfTier) earned += r.sc.earned || 0;
  });
  return earned;
}

function pushExamHistory(kp, res) {
  if (!Array.isArray(kp.examHistory)) kp.examHistory = [];
  kp.examHistory.push({
    id: uid(),
    at: res.at,
    seconds: res.seconds,
    full: res.totalFull,
    score: examResultScore(res),
    selfPending: res.selfPending
  });
  while (kp.examHistory.length > 20) kp.examHistory.shift();
}

function syncExamHistory() {
  const st = examState;
  if (!st || !st.result) return;
  if (st.paper) { paperSaveResult(st.paper, st.result); return; }
  const kp = examKp();
  if (!kp || !Array.isArray(kp.examHistory) || !kp.examHistory.length) return;
  const last = kp.examHistory[kp.examHistory.length - 1];
  last.score = examResultScore(st.result);
  last.selfPending = st.result.rows.filter(r => !r.sc.auto && !r.selfTier).length;
}

function renderExamResult() {
  const st = examState;
  const kp = examKp();
  const box = document.getElementById('examResult');
  if (!st || !st.result || !box) return;
  const isPaper = !!st.paper;
  const res = st.result;
  const score = examResultScore(res);
  const autoRows = res.rows.filter(r => r.sc.auto);
  const autoRight = autoRows.filter(r => r.sc.tier === 'full').length;
  const pending = res.rows.filter(r => !r.sc.auto && !r.selfTier).length;
  const badCount = res.rows.filter(r => {
    const t = r.selfTier || (r.sc && r.sc.tier);
    return t === 'wrong' || t === 'partial';
  }).length;

  const rowsHtml = res.rows.map((r, i) => {
    const q = r.view || r.q;   // 随机卷的选项可能乱序过，展示按实际给你的那份
    const rkp = examKpOf(r) || kp;
    const typeLabel = questionTypeLabel(q.type, q);
    const mine = examAnswerText(q, r.a);
    const right = q.type === 'choice' && isClozeGroup(q)
      ? clozeAnswerString(q)
      : (q.type === 'choice' && isSharedGroup(q)
        ? sharedAnswerString(q)
        : (q.type === 'choice' && isMultiQuestion(q)
          ? (answerLettersOf(q, multiAnswerTexts(q)).join('、') || q.answer)
          : (q.answer || '（原文没给答案）')));
    const rightHtml = (q.type === 'short_answer' && q.parts && q.parts.length && q.partsAnswers)
      ? subPartsAnswerHtml(q)
      : escapeHtml(right);
    const scoreLine = r.sc.auto
      ? `<span class="exam-score ${r.sc.tier}">${fmtScore(r.sc.earned)} / ${fmtScore(r.sc.full)} 分</span>`
      : (r.selfTier
        ? `<span class="exam-score ${r.selfTier}">已给分（${tierLabel(r.selfTier)}）· ${fmtScore(r.sc.earned)} / ${fmtScore(r.sc.full)} 分</span>`
        : `<span class="exam-score pending">待给分 · 满分 ${fmtScore(r.sc.full)}</span>`);
    const selfBtns = r.sc.auto ? '' : `
      <div class="btn-row" style="margin-top:8px;align-items:center;">
        <span style="font-size:.82rem;color:var(--text-muted);">对照参考答案给自己填分（0 ~ ${fmtScore(r.sc.full)} 分，踩中得分点就给分，答错不倒扣）：</span>
        <input type="number" id="examSelf-${q.id}" class="exam-self-input" min="0" max="${fmtScore(r.sc.full)}" step="0.5" value="${r.selfTier ? fmtScore(r.sc.earned) : ''}" placeholder="0~${fmtScore(r.sc.full)}" onchange="examSelfCustom('${q.id}')">
        <span style="font-size:.82rem;color:var(--text-muted);">/ ${fmtScore(r.sc.full)} 分</span>
      </div>`;
    return `<div class="exam-row">
      <div class="exam-row-head">
        <span class="question-type-badge ${badgeClass(q.type, q)}">${typeLabel}</span>
        <span style="font-size:.8rem;color:var(--text-muted);">第 ${i + 1} 题${q.num ? ' · 原题号 ' + escapeHtml(q.num) : ''}</span>
        ${scoreLine}
      </div>
      ${(q.type === 'short_answer' && q.parts && q.parts.length) ? stemPartsHtml(q, questionImagesHtml(q, rkp)) : `<div class="question-text">${escapeHtml(q.text)}</div>${questionImagesHtml(q, rkp)}`}
      <div class="exam-ans"><span class="exam-ans-label">我的作答</span>${escapeHtml(mine)}</div>
      <div class="exam-ans"><span class="exam-ans-label">参考答案</span>${rightHtml}</div>
      ${r.sc.note ? `<div style="font-size:.8rem;color:var(--text-muted);">${escapeHtml(r.sc.note)}</div>` : ''}
      ${q.explanation ? `<div style="font-size:.85rem;color:var(--text-secondary);margin-top:4px;">解析：${escapeHtml(q.explanation)}</div>` : ''}
      ${q.knowledge ? `<div style="font-size:.8rem;color:var(--text-muted);margin-top:4px;">知识点：${escapeHtml(q.knowledge)}</div>` : ''}
      ${selfBtns}
    </div>`;
  }).join('');

  const hist = (!isPaper && kp ? (kp.examHistory || []) : []).slice(-10).reverse().map(h => {
    const d = new Date(h.at);
    const when = (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    return `<div class="exam-hist-row">
      <span>${when}</span>
      <span><strong>${fmtScore(h.score)}</strong> / ${fmtScore(h.full)} 分</span>
      <span>用时 ${examFmtTime(h.seconds)}</span>
      ${h.selfPending ? `<span style="color:var(--warning);">还有 ${h.selfPending} 题未给分</span>` : ''}
    </div>`;
  }).join('');

  box.innerHTML = `
    <h3 style="margin-bottom:6px;">📝 交卷完成</h3>
    <p style="color:var(--text-secondary);font-size:.9rem;margin-bottom:10px;">
      ${isPaper ? '🎲 ' + escapeHtml(st.paper.title || (st.paper.cfg && st.paper.cfg.title) || '随机卷') : escapeHtml((kp && kp.content) || '练习组')} · 共 ${res.rows.length} 题 · 用时 ${examFmtTime(res.seconds)}
    </p>
    <div class="exam-summary">
      <div class="exam-sum-item"><div class="num">${fmtScore(score)}</div><div class="lbl">得分 / ${fmtScore(res.totalFull)}</div></div>
      <div class="exam-sum-item"><div class="num">${autoRows.length ? Math.round(autoRight / autoRows.length * 100) + '%' : '-'}</div><div class="lbl">客观题全对率</div></div>
      <div class="exam-sum-item"><div class="num">${pending}</div><div class="lbl">待给分</div></div>
    </div>
    ${pending ? `<p style="font-size:.85rem;color:var(--warning);margin-bottom:10px;">还有 ${pending} 道主观题没填分：往下翻，对照参考答案直接在输入框里填写得分（0 ~ 满分）。踩中得分点就给分，答错不倒扣；填完会记进熟练度。</p>` : ''}
    <div class="btn-row" style="margin-bottom:14px;">
      ${isPaper
        ? `<button class="btn btn-primary" onclick="paperAgain()">🎲 再抽一份</button>
           <button class="btn btn-ghost" onclick="exitExam()">返回列表</button>
           ${badCount ? `<button class="btn" onclick="paperRetry('${st.paper.id}', true)">🎯 只重做错的（${badCount} 题）</button>` : ''}`
        : `<button class="btn btn-primary" onclick="startExam('${kp.id}')">🔁 再做一遍</button>
           <button class="btn btn-ghost" onclick="exitExam()">返回列表</button>
           <button class="btn btn-ghost" onclick="startDrill('${kp.id}','weak')">🎯 去练没全对的</button>`}
      <button class="btn btn-ghost" onclick="paperPrintWindow(false)" title="按这份卷子的题序和选项顺序打印空白卷">🖨 打印空白卷</button>
      <button class="btn btn-ghost" onclick="paperPrintWindow(true)" title="卷子后面另起一页附参考答案与解析">🖨 打印答案版</button>
    </div>
    <h4 style="margin:6px 0;">逐题解析</h4>
    ${rowsHtml}
    ${isPaper
      ? `<p style="font-size:.85rem;color:var(--text-muted);margin-top:14px;">这份卷子已存进「🎲 卷子记录」，之后可以重做整卷或只重做错的，不用再抽。</p>`
      : `<h4 style="margin:14px 0 6px;">成绩历史（最近 ${Math.min(10, (kp.examHistory || []).length)} 次）</h4>
         ${hist || '<p style="font-size:.85rem;color:var(--text-muted);">还没有历史记录</p>'}`}`;
}

function fmtScore(n) {
  const v = Math.round((Number(n) || 0) * 10) / 10;
  return String(v);
}

// 主观题自评：按「踩中几个得分点」给分，答错不倒扣（真实阅卷也是这样）
// 全对 100% / 对大半 75% / 只踩中一点 40% / 没写或没踩中 0%，也可以自己填分
const EXAM_SELF_LEVELS = [
  { key: 'full', label: '全对', ratio: 1 },
  { key: 'most', label: '对大半', ratio: 0.75 },
  { key: 'some', label: '只踩中一点', ratio: 0.4 },
  { key: 'none', label: '没写 / 没踩中', ratio: 0 }
];

// 自评档位 → 得分比例
function examSelfRatio(level) {
  const hit = EXAM_SELF_LEVELS.find(l => l.key === level);
  return hit ? hit.ratio : 0;
}

// 得分比例 → 熟练度档位：接近满分算全对，有分就算部分对，0 分才算全错
function examSelfTierByRatio(ratio) {
  if (ratio >= 0.9) return 'full';
  return ratio > 0 ? 'partial' : 'wrong';
}

// 改自评时不重复记账：把旧档位的贡献撤掉，再按新档位记一次
function masteryRevise(q, oldTier, newTier) {
  if (oldTier === newTier) return;
  const p = proj();
  if (oldTier === 'full') { q.correct = Math.max(0, (q.correct || 0) - 1); p.stats.correct = Math.max(0, (p.stats.correct || 0) - 1); }
  if (oldTier === 'partial') { q.partial = Math.max(0, (q.partial || 0) - 1); p.stats.partial = Math.max(0, (p.stats.partial || 0) - 1); }
  if (newTier === 'full') { q.correct = (q.correct || 0) + 1; p.stats.correct = (p.stats.correct || 0) + 1; }
  if (newTier === 'partial') { q.partial = (q.partial || 0) + 1; p.stats.partial = (p.stats.partial || 0) + 1; }
  q.lastWrong = newTier === 'wrong';
  q.lastPartial = newTier === 'partial';
}

// 把一道主观题按比例给分，并回填熟练度（首次给分才记账）
function examSelfApply(row, ratio) {
  const full = row.sc.full || 0;
  const r = Math.max(0, Math.min(1, ratio));
  const earned = Math.round(full * r * 10) / 10;
  const tier = examSelfTierByRatio(earned / (full || 1));
  if (row.selfTier) masteryRevise(row.q, row.selfTier, tier);
  else masteryRecord(row.q, tier);
  row.selfTier = tier;
  row.selfRatio = r;
  row.sc.earned = earned;
  row.sc.tier = tier;
}

function examSelfAssess(qId, level) {
  const st = examState;
  if (!st || !st.result) return;
  const row = st.result.rows.find(r => r.q.id === qId);
  if (!row || row.sc.auto) return;
  examSelfApply(row, examSelfRatio(level));
  row.selfLevel = level;
  syncExamHistory();
  saveData(data);
  updateTopBar();
  const y = window.scrollY;
  renderExamResult();
  window.scrollTo(0, y);
}

// 自己填分（0 ~ 满分）：和选档位一样回填分数与熟练度，不重复记账
function examSelfCustom(qId) {
  const st = examState;
  if (!st || !st.result) return;
  const row = st.result.rows.find(r => r.q.id === qId);
  const el = document.getElementById('examSelf-' + qId);
  if (!row || row.sc.auto || !el) return;
  const full = row.sc.full || 0;
  let v = parseFloat(el.value);
  if (!isFinite(v)) v = 0;
  v = Math.max(0, Math.min(full, v));
  examSelfApply(row, full ? v / full : 0);
  row.selfLevel = 'custom';
  syncExamHistory();
  saveData(data);
  updateTopBar();
  const y = window.scrollY;
  renderExamResult();
  window.scrollTo(0, y);
}

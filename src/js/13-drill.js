// ──────────────────────────────────────
// 13. DRILL（练习模式：导入题库专用）
// 导入的题目不裂变、不晋级、不斩杀，就是原题反复刷。
// ──────────────────────────────────────

let drillState = null;   // { kpId, list:[{type,q}], idx, mode, wrongIds:[], answered:false }

// 一个练习组里的全部题目（按导入时的原题顺序）
function drillAllQuestions(kp) {
  const out = [];
  ['choice', 'fill_blank', 'short_answer'].forEach(t => {
    (kp.questions[t] || []).forEach(q => out.push({ type: t, q }));
  });
  out.sort((a, b) => {
    const oa = (a.q.order === undefined ? 9999 : a.q.order);
    const ob = (b.q.order === undefined ? 9999 : b.q.order);
    return oa - ob;
  });
  return out;
}

function drillAnswerable(kp) {
  return drillAllQuestions(kp).filter(x => !x.q.needsAnswer);
}

function drillGroups() {
  return proj().kps.filter(k => k.drill && !k.hidden);
}

function drillGroupStats(kp) {
  const all = drillAllQuestions(kp);
  const pending = all.filter(x => x.q.needsAnswer).length;
  const wrong = all.filter(x => !x.q.needsAnswer && x.q.lastWrong).length;
  const partial = all.filter(x => !x.q.needsAnswer && !x.q.lastWrong && x.q.lastPartial).length;
  const tried = all.filter(x => (x.q.tries || 0) > 0).length;
  return { total: all.length, pending, wrong, partial, tried, rounds: kp.drillRounds || 0 };
}

// ── 列表 ──
function renderDrillList() {
  const box = document.getElementById('drillList');
  if (!box) return;
  const groups = drillGroups();
  if (groups.length === 0) {
    box.innerHTML = `<p style="text-align:center;color:var(--text-muted);padding:24px;">还没有练习组。<br>到「题库」页用「📥 导入已有题目」导入后，这里就会出现。</p>`;
    return;
  }
  box.innerHTML = groups.map(kp => {
    const s = drillGroupStats(kp);
    const hist = (kp.examHistory || []);
    const lastExam = hist.length ? hist[hist.length - 1] : null;
    const badges = [
      `${s.total} 题`,
      s.rounds ? `已刷 ${s.rounds} 轮` : '还没刷过',
      s.wrong ? `<span style="color:var(--danger);">错题 ${s.wrong}</span>` : '',
      s.partial ? `<span style="color:var(--warning);">部分对 ${s.partial}</span>` : '',
      s.pending ? `<span class="ex-badge pending">待补答案 ${s.pending}</span>` : '',
      lastExam ? `上次模考 ${fmtScore(lastExam.score)}/${fmtScore(lastExam.full)} 分` : ''
    ].filter(Boolean).join(' · ');
    return `
      <div class="drill-item">
        <div class="drill-info">
          <div class="drill-title">${escapeHtml(kp.content || '练习组')}</div>
          <div class="drill-meta">${badges}</div>
        </div>
        <div class="drill-btns">
          <button class="btn btn-sm btn-primary" onclick="startDrill('${kp.id}','seq')">▶ 练这组</button>
          <button class="btn btn-sm" onclick="startExam('${kp.id}')" title="整份原题重做：计时、交卷、算总分">📝 模拟考试</button>
          ${s.wrong ? `<button class="btn btn-sm btn-ghost" onclick="startDrill('${kp.id}','wrong')">🔁 只练错题</button>` : ''}
          ${(s.wrong + s.partial) ? `<button class="btn btn-sm btn-ghost" onclick="startDrill('${kp.id}','weak')">🎯 只练没全对的</button>` : ''}
          <button class="btn btn-sm btn-ghost" onclick="startDrill('${kp.id}','random')">🔀 随机</button>
          <button class="btn btn-sm btn-ghost" onclick="viewKPQuestions('${kp.id}')">查看题目</button>
        </div>
      </div>`;
  }).join('');
}

// ── 开始一轮 ──
// 顺序：上一轮全错的排最前，其次是部分对的，最后是全对的（组内保持原题顺序）
// —— 这就是"熟练度"：全错出现得最多，部分对次之，全对最少
function drillSortByTier(list) {
  const rank = x => (x.q.lastWrong ? 0 : x.q.lastPartial ? 1 : 2);
  return list.map((x, i) => ({ x, i })).sort((a, b) => (rank(a.x) - rank(b.x)) || (a.i - b.i)).map(o => o.x);
}

function startDrill(kpId, mode) {
  // 从模拟作业切回练习：先把卷面收掉
  if (examState) {
    if (examState.timer) clearInterval(examState.timer);
    examState = null;
    const ec = document.getElementById('examCard');
    const er = document.getElementById('examResult');
    if (ec) ec.style.display = 'none';
    if (er) er.style.display = 'none';
  }
  const kp = proj().kps.find(k => k.id === kpId);
  if (!kp) return;
  let list = drillAnswerable(kp);
  if (mode === 'wrong') list = list.filter(x => x.q.lastWrong);
  if (mode === 'weak') list = list.filter(x => x.q.lastWrong || x.q.lastPartial);
  if (list.length === 0) {
    toast(mode === 'wrong' ? '这组没有错题' : mode === 'weak' ? '这组没有没全对的题' : '这组还没有能刷的题（可能都待补答案）', 'error');
    return;
  }
  if (mode === 'random') shuffle(list);
  else if (!mode || mode === 'seq') list = drillSortByTier(list);
  drillState = { kpId, list, idx: 0, mode: mode || 'seq', wrongIds: [], partialIds: [], answered: false, baseCount: list.length, retries: 0 };
  showDrillCard();
  renderDrillQuestion();
}

function exitDrill() {
  drillState = null;
  document.getElementById('drillCard').style.display = 'none';
  document.getElementById('drillDone').style.display = 'none';
  document.getElementById('drillListCard').style.display = '';
  renderDrillList();
}

function showDrillCard() {
  document.getElementById('drillListCard').style.display = 'none';
  document.getElementById('drillDone').style.display = 'none';
  document.getElementById('drillCard').style.display = '';
}

function drillKp() {
  return drillState ? proj().kps.find(k => k.id === drillState.kpId) : null;
}

function renderDrillQuestion() {
  const st = drillState;
  const kp = drillKp();
  if (!st || !kp) { exitDrill(); return; }
  const cur = st.list[st.idx];
  const q = cur.q;

  document.getElementById('drillHead').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
      <div style="font-size:.82rem;color:var(--text-secondary);">
        <strong>${escapeHtml(kp.content || '练习组')}</strong>
        · 第 ${st.idx + 1}/${st.list.length} 题
        ${st.mode === 'wrong' ? ' · 只练错题' : st.mode === 'random' ? ' · 随机' : ''}
      </div>
      <button class="btn btn-sm btn-ghost" onclick="exitDrill()">退出练习</button>
    </div>`;

  const fb = document.getElementById('drillFeedback');
  fb.className = 'feedback';
  fb.innerHTML = '';
  fb.style.display = 'none';
  document.getElementById('drillActions').innerHTML = '';

  // 题目主体与模拟作业共用同一套渲染（16-exam.js 的 questionBodyHtml），只是处理函数前缀不同
  if (q.type === 'choice' && (isSharedGroup(q) || isClozeGroup(q))) q._drillSharedPicked = new Array(q.subs.length).fill(-1);
  document.getElementById('drillBody').innerHTML = questionBodyHtml(q, { ns: 'drill', kp });
  st.answered = false;

  const firstInput = document.querySelector('#drillBody input, #drillBody textarea');
  if (firstInput) {
    firstInput.focus();
    document.querySelectorAll('#drillBody input').forEach(inp => {
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); drillSubmit(); } });
    });
  }
}

// ── 作答 ──
// tier：'full' 全对 / 'partial' 部分对 / 'wrong' 全错
// 熟练度映射：全错 → 进错题 + 本轮末尾再出现一次；部分对 → 进"没全对"列表，下一轮排前面；全对 → 不进任何列表
function drillRecord(q, isCorrect, tier) {
  const t = tier || (isCorrect ? 'full' : 'wrong');
  masteryRecord(q, t);   // 熟练度与全局统计：和模拟作业共用

  const st = drillState;
  if (st) {
    const rm = id => {
      let i = st.wrongIds.indexOf(id); if (i >= 0) st.wrongIds.splice(i, 1);
      i = st.partialIds.indexOf(id); if (i >= 0) st.partialIds.splice(i, 1);
    };
    rm(q.id);
    if (t === 'wrong' && !st.wrongIds.includes(q.id)) st.wrongIds.push(q.id);
    if (t === 'partial' && !st.partialIds.includes(q.id)) st.partialIds.push(q.id);
    // 全错的题当场重做：本轮末尾再排一次（重做时不再重复排队）
    const cur = st.list[st.idx];
    if (t === 'wrong' && cur && !cur.retry && !st.list.some(x => x.q === q && x.retry)) {
      st.list.push({ type: cur.type, q, retry: true });
      st.retries = (st.retries || 0) + 1;
    }
  }
  saveData(data);
  updateTopBar();
}

function drillFeedbackHtml(isCorrect, q, answerText, tier) {
  const t = tier || (isCorrect ? 'full' : 'wrong');
  const head = t === 'full' ? '✅ 答对了' : t === 'partial' ? '🟡 部分答对' : '❌ 答错了';
  let html = `<div style="font-weight:600;margin-bottom:4px;">${head}</div>`;
  if (q.type === 'short_answer' && q.parts && q.parts.length && q.partsAnswers) {
    html += `<div style="margin-bottom:4px;">参考答案：</div>` + subPartsAnswerHtml(q);
  } else if (answerText) html += `<div style="margin-bottom:4px;">正确答案：<strong>${escapeHtml(answerText)}</strong></div>`;
  if (q.explanation) html += `<div style="font-size:.85rem;color:var(--text-secondary);">解析：${escapeHtml(q.explanation)}</div>`;
  const rate = (q.tries || 0) > 0 ? Math.round((q.correct || 0) / q.tries * 100) : 0;
  html += `<div style="font-size:.75rem;color:var(--text-muted);margin-top:6px;">这道题你已做 ${q.tries || 0} 次，正确率 ${rate}%</div>`;
  if (t === 'partial') html += `<div class="tier-note">没全对：这道题下一轮会排在前面（比全对多出现，比全错少）。</div>`;
  if (t === 'wrong') html += `<div class="tier-note">答错了：这道题会在本轮末尾再出现一次。</div>`;
  return html;
}

function drillShowFeedback(isCorrect, q, answerText, tier) {
  const fb = document.getElementById('drillFeedback');
  const t = tier || (isCorrect ? 'full' : 'wrong');
  fb.className = 'feedback show ' + (t === 'full' ? 'correct' : t === 'partial' ? 'partial' : 'wrong');
  fb.innerHTML = drillFeedbackHtml(isCorrect, q, answerText, tier);
  fb.style.display = '';
  const last = drillState.idx >= drillState.list.length - 1;
  document.getElementById('drillActions').innerHTML = `
    <button class="btn btn-primary" onclick="drillNext()">${last ? '完成这一轮' : '下一题 →'}</button>`;
  drillState.answered = true;
}

function drillChoose(letter) {
  const st = drillState;
  if (!st || st.answered) return;
  const cur = st.list[st.idx];
  const q = cur.q;
  const opts = (q.options || []).map(normOptionText);
  const answerContent = normOptionText(q.answer);
  let correctIdx = opts.findIndex(o => o === answerContent);
  if (correctIdx === -1) {
    const letter = String(q.answer || '').trim().charAt(0).toUpperCase();
    correctIdx = 'ABCDEF'.indexOf(letter);
  }
  const pickedIdx = 'ABCDEF'.indexOf(letter);
  const isCorrect = correctIdx >= 0 && pickedIdx === correctIdx;

  document.querySelectorAll('#drillBody .option-btn').forEach(btn => {
    btn.disabled = true;
    const b = btn.getAttribute('data-letter');
    if (correctIdx >= 0 && 'ABCDEF'[correctIdx] === b) btn.classList.add('correct');
    if (b === letter && !isCorrect) btn.classList.add('wrong');
  });

  drillRecord(q, isCorrect, isCorrect ? 'full' : 'wrong');
  drillShowFeedback(isCorrect, q, correctIdx >= 0 ? opts[correctIdx] : q.answer, isCorrect ? 'full' : 'wrong');
}

function drillSubmit(isForgot) {
  const st = drillState;
  if (!st || st.answered) return;
  const cur = st.list[st.idx];
  const q = cur.q;
  // 共用选项题、题组式完型填空、多选题：走勾选判分
  if (q.type === 'choice' && isSharedGroup(q)) { drillSubmitShared(isForgot); return; }
  if (q.type === 'choice' && isClozeGroup(q)) { drillSubmitCloze(isForgot); return; }
  if (q.type === 'choice' && isMultiQuestion(q)) { drillSubmitMulti(isForgot); return; }
  let isCorrect = false;
  let answerText = '';

  if (q.type === 'fill_blank') {
    const blanks = q.blanks || [];
    if (isForgot) {
      answerText = blanks.length > 1 ? blanks.join('、') : q.answer;
    } else if (blanks.length > 1) {
      const inputs = document.querySelectorAll('#drillBlanks .multi-blank-input');
      const user = Array.from(inputs).map(i => i.value.trim());
      const results = blanks.map((c, i) => checkFillAnswer(user[i] || '', c));
      isCorrect = results.every(Boolean);
      answerText = blanks.map((b, i) => `空${i + 1}：${b}${results[i] ? ' ✅' : ` ❌（你写：${user[i] || '未作答'}）`}`).join('；');
    } else {
      const el = document.getElementById('drillText');
      isCorrect = checkFillAnswer(el ? el.value : '', q.answer);
      answerText = q.answer;
    }
  } else {
    // 简答题：机器不判分，提交后看参考答案，自己评
    let userText = '';
    const boxes = document.querySelectorAll('#drillBody .subq-ans-input');
    if (q.parts && q.parts.length && boxes.length) {
      userText = Array.from(boxes).map((b, i) => {
        const v = (b.value || '').trim();
        return v ? (i + 1) + '. ' + v : '';
      }).filter(Boolean).join('\n');
    } else {
      const el = document.getElementById('drillArea');
      userText = el ? (el.value || '').trim() : '';
    }
    answerText = q.answer;
    drillRecord(q, false);   // 先按"未判分"记账，自评时再修正
    if (isForgot) {
      drillShowFeedback(false, q, answerText);
      return;
    }
    const fb = document.getElementById('drillFeedback');
    fb.className = 'feedback show';
    fb.style.background = '#eef2ff'; fb.style.color = '#4338ca'; fb.style.border = '1px solid #c7d2fe';
    fb.innerHTML = `<div style="font-weight:600;margin-bottom:4px;">参考答案</div>
      ${(q.parts && q.parts.length && q.partsAnswers) ? subPartsAnswerHtml(q) : `<div style="margin-bottom:6px;">${escapeHtml(answerText)}</div>`}
      ${userText ? `<div style="font-size:.82rem;color:var(--text-secondary);margin-bottom:6px;">你写的：${escapeHtml(userText).replace(/\n/g, '<br>')}</div>` : ''}
      <div style="font-size:.78rem;color:var(--text-muted);">对照参考答案，自己判一下：</div>`;
    fb.style.display = '';
    document.getElementById('drillActions').innerHTML = `
      <button class="btn btn-primary" onclick="drillSelfAssess(true)">我答对了</button>
      <button class="btn btn-ghost" onclick="drillSelfAssess(false)">我答错了</button>`;
    st.answered = true;
    return;
  }

  if (isForgot) isCorrect = false;
  drillRecord(q, isCorrect, isCorrect ? 'full' : 'wrong');
  drillShowFeedback(isCorrect, q, answerText, isCorrect ? 'full' : 'wrong');
}

// ── 多选题（练习模式）：勾选 → 提交 → 全对才算对 ──
function drillToggle(letter) {
  const st = drillState;
  if (!st || st.answered) return;
  const btn = document.querySelector('#drillBody .option-btn[data-letter="' + letter + '"]');
  if (!btn || btn.disabled) return;
  btn.classList.toggle('selected');
}

function drillSubmitMulti(isForgot) {
  const st = drillState;
  if (!st || st.answered) return;
  const q = st.list[st.idx].q;
  const letters = 'ABCDEF';
  const opts = (q.options || []).map(normOptionText);
  const correctTexts = multiAnswerTexts(q);
  const picked = Array.from(document.querySelectorAll('#drillBody .option-btn.selected'))
    .map(b => b.getAttribute('data-letter'));
  const pickedTexts = picked.map(L => opts[letters.indexOf(L)]).filter(Boolean);
  const g = gradeMulti(pickedTexts, correctTexts);
  const tier = isForgot ? 'wrong' : g.tier;
  const isCorrect = tier === 'full';

  document.querySelectorAll('#drillBody .option-btn').forEach(btn => {
    btn.disabled = true;
    const L = btn.getAttribute('data-letter');
    const txt = opts[letters.indexOf(L)] || '';
    const isRight = correctTexts.some(t => normalizeForMatch(t) === normalizeForMatch(txt));
    if (isRight) {
      btn.classList.add('correct');
      if (!picked.includes(L)) btn.classList.add('missed');
    } else if (picked.includes(L)) {
      btn.classList.add('wrong');
    }
  });

  const correctLetters = answerLettersOf(q, correctTexts);
  const shown = correctLetters.length
    ? correctLetters.join('、') + '（' + correctTexts.join('；') + '）'
    : (q.answer || '');
  drillRecord(q, isCorrect, tier);
  drillShowFeedback(isCorrect, q, shown, tier);
  if (!isForgot && !isCorrect) {
    const fb = document.getElementById('drillFeedback');
    let extra = '';
    if (g.missed.length) extra += `<div style="font-size:.85rem;">漏选：${escapeHtml(g.missed.join('；'))}</div>`;
    if (g.extra.length) extra += `<div style="font-size:.85rem;">错选：${escapeHtml(g.extra.join('；'))}</div>`;
    if (!picked.length) extra += `<div style="font-size:.85rem;">你没有选任何选项。</div>`;
    fb.innerHTML += extra;
  }
}

// ── 共用选项题（练习模式）：每小题单选 → 提交 → 按档位记账 ──
function drillPickShared(subIdx, letter) {
  const st = drillState;
  if (!st || st.answered) return;
  const q = st.list[st.idx].q;
  if (!isSharedGroup(q) && !isClozeGroup(q)) return;
  const row = document.querySelector('#drillBody .shared-sub[data-sub="' + subIdx + '"]');
  if (!row) return;
  const btn = row.querySelector('.option-btn[data-letter="' + letter + '"]');
  if (!btn || btn.disabled) return;
  const already = btn.classList.contains('selected');
  row.querySelectorAll('.option-btn').forEach(b => b.classList.remove('selected'));
  if (!already) btn.classList.add('selected');
  if (!Array.isArray(q._drillSharedPicked)) q._drillSharedPicked = new Array(q.subs.length).fill(-1);
  q._drillSharedPicked[subIdx] = already ? -1 : 'ABCDEF'.indexOf(letter);
}

function drillSubmitShared(isForgot) {
  const st = drillState;
  if (!st || st.answered) return;
  const q = st.list[st.idx].q;
  if (!isSharedGroup(q)) return;
  const letters = 'ABCDEF';
  const opts = (q.options || []).map(normOptionText);
  const g = gradeSharedGroup(q, q._drillSharedPicked || []);
  const tier = isForgot ? 'wrong' : g.tier;
  const isCorrect = tier === 'full';

  g.perSub.forEach((r, i) => {
    const row = document.querySelector('#drillBody .shared-sub[data-sub="' + i + '"]');
    if (!row) return;
    row.querySelectorAll('.option-btn').forEach(b => {
      b.disabled = true;
      const L = b.getAttribute('data-letter');
      if (r.correctIdx >= 0 && letters[r.correctIdx] === L) b.classList.add('correct');
      else if (b.classList.contains('selected')) b.classList.add('wrong');
    });
    const resEl = document.getElementById('drillSharedResult-' + i);
    if (resEl) {
      const pickedTxt = r.pickedIdx >= 0 ? letters[r.pickedIdx] + '（' + (opts[r.pickedIdx] || '') + '）' : '没选';
      const rightTxt = r.correctIdx >= 0 ? letters[r.correctIdx] + '（' + (opts[r.correctIdx] || '') + '）' : '（原文没给答案）';
      resEl.className = 'shared-sub-result ' + (r.ok ? 'ok' : 'bad');
      resEl.innerHTML = r.ok
        ? '✓ 选对了：' + escapeHtml(rightTxt)
        : '✗ 你选 ' + escapeHtml(pickedTxt) + '，正确答案：' + escapeHtml(rightTxt);
    }
  });

  drillRecord(q, isCorrect, tier);
  drillShowFeedback(isCorrect, q, sharedAnswerString(q), tier);
  const fb = document.getElementById('drillFeedback');
  fb.innerHTML += `<div style="font-size:.85rem;">答对 ${g.right}/${g.total} 小题</div>`;
  const exps = (q.subs || []).map((s, i) => s.explanation
    ? `<div style="font-size:.8rem;margin-top:4px;">${escapeHtml((s.subNo || ('(' + (i + 1) + ')')) + ' ' + s.explanation)}</div>` : ''
  ).join('');
  if (exps) fb.innerHTML += `<details style="margin-top:6px;"><summary style="font-size:.8rem;cursor:pointer;">📖 展开各小题解析</summary>${exps}</details>`;
}

// ── 题组式完型填空（练习模式）：每空各选一个 → 提交 → 按答对空数记账 ──
function drillSubmitCloze(isForgot) {
  const st = drillState;
  if (!st || st.answered) return;
  const q = st.list[st.idx].q;
  if (!isClozeGroup(q)) return;
  const letters = 'ABCDEF';
  const g = gradeClozeGroup(q, q._drillSharedPicked || []);
  const tier = isForgot ? 'wrong' : g.tier;
  const isCorrect = tier === 'full';

  g.perSub.forEach((r, i) => {
    const row = document.querySelector('#drillBody .shared-sub[data-sub="' + i + '"]');
    if (!row) return;
    row.querySelectorAll('.option-btn').forEach(b => {
      b.disabled = true;
      const L = b.getAttribute('data-letter');
      if (r.correctIdx >= 0 && letters[r.correctIdx] === L) b.classList.add('correct');
      else if (b.classList.contains('selected')) b.classList.add('wrong');
    });
    const resEl = document.getElementById('drillSharedResult-' + i);
    if (resEl) {
      const pickedTxt = r.pickedIdx >= 0 ? letters[r.pickedIdx] + '（' + (r.options[r.pickedIdx] || '') + '）' : '没选';
      const rightTxt = r.correctIdx >= 0 ? letters[r.correctIdx] + '（' + (r.options[r.correctIdx] || '') + '）' : '（原文没给答案）';
      resEl.className = 'shared-sub-result ' + (r.ok ? 'ok' : 'bad');
      resEl.innerHTML = r.ok
        ? '✓ 选对了：' + escapeHtml(rightTxt)
        : '✗ 你选 ' + escapeHtml(pickedTxt) + '，正确答案：' + escapeHtml(rightTxt);
    }
  });

  drillRecord(q, isCorrect, tier);
  drillShowFeedback(isCorrect, q, clozeAnswerString(q), tier);
  const fb = document.getElementById('drillFeedback');
  fb.innerHTML += `<div style="font-size:.85rem;">答对 ${g.right}/${g.total} 空</div>`;
}

// 简答题自评：修正刚才按"未判分"记的那一次
function drillSelfAssess(ok) {
  const st = drillState;
  if (!st) return;
  const q = st.list[st.idx].q;
  const dropFrom = id => {
    let i = st.wrongIds.indexOf(id); if (i >= 0) st.wrongIds.splice(i, 1);
    i = (st.partialIds || []).indexOf(id); if (i >= 0) st.partialIds.splice(i, 1);
  };
  if (ok) {
    q.correct = (q.correct || 0) + 1;
    q.lastWrong = false;
    q.lastPartial = false;
    proj().stats.correct = (proj().stats.correct || 0) + 1;
    dropFrom(q.id);
  } else {
    q.lastWrong = true;
    q.lastPartial = false;
    if (!st.wrongIds.includes(q.id)) st.wrongIds.push(q.id);
    dropFrom(q.id);
    if (!st.wrongIds.includes(q.id)) st.wrongIds.push(q.id);
  }
  saveData(data);
  updateTopBar();
  const last = st.idx >= st.list.length - 1;
  const fb = document.getElementById('drillFeedback');
  fb.className = 'feedback show ' + (ok ? 'correct' : 'wrong');
  fb.innerHTML = (ok ? '✅ 记为答对' : '❌ 记为答错') + ` · 这道题已做 ${q.tries || 0} 次，正确率 ${Math.round((q.correct || 0) / Math.max(1, q.tries || 1) * 100)}%`;
  document.getElementById('drillActions').innerHTML = `
    <button class="btn btn-primary" onclick="drillNext()">${last ? '完成这一轮' : '下一题 →'}</button>`;
}

function drillNext() {
  const st = drillState;
  if (!st) return;
  if (st.idx < st.list.length - 1) {
    st.idx++;
    renderDrillQuestion();
    return;
  }
  drillFinishRound();
}

// ── 一轮结束 ──
function drillFinishRound() {
  const st = drillState;
  const kp = drillKp();
  if (!st || !kp) { exitDrill(); return; }
  kp.drillRounds = (kp.drillRounds || 0) + 1;
  saveData(data);

  const s = drillGroupStats(kp);
  const wrongNow = st.wrongIds.length;
  const partialNow = (st.partialIds || []).length;
  const retries = st.retries || 0;
  const idx = drillGroups().findIndex(k => k.id === kp.id);
  const nextKp = idx >= 0 ? drillGroups()[idx + 1] : null;

  document.getElementById('drillCard').style.display = 'none';
  const box = document.getElementById('drillDone');
  box.style.display = '';
  const parts = [`本轮 ${st.baseCount || st.list.length} 题`];
  if (retries) parts.push(`答错的当场重做 ${retries} 次`);
  parts.push(wrongNow ? `还错 ${wrongNow} 道` : '没有全错的题');
  if (partialNow) parts.push(`部分对 ${partialNow} 道`);
  parts.push(`组内错题 ${s.wrong} 道`);
  box.innerHTML = `
    <h3 style="margin-bottom:8px;">🎉 这一轮刷完了</h3>
    <p style="color:var(--text-secondary);font-size:.9rem;margin-bottom:12px;">
      ${escapeHtml(kp.content || '练习组')} · 第 ${kp.drillRounds} 轮 · ${parts.join(' · ')}
    </p>
    <p style="color:var(--text-muted);font-size:.8rem;margin-bottom:12px;">下一轮会先出没全对的题（全错 → 部分对 → 全对）。</p>
    <div class="btn-row">
      <button class="btn btn-primary" onclick="startDrill('${kp.id}','seq')">🔁 再刷一遍</button>
      ${wrongNow ? `<button class="btn" onclick="startDrill('${kp.id}','wrong')">只练本轮错题（${wrongNow}）</button>` : ''}
      ${(wrongNow + partialNow) ? `<button class="btn" onclick="startDrill('${kp.id}','weak')">只练没全对的（${wrongNow + partialNow}）</button>` : ''}
      <button class="btn btn-ghost" onclick="startDrill('${kp.id}','random')">🔀 随机再刷</button>
      ${nextKp ? `<button class="btn btn-ghost" onclick="startDrill('${nextKp.id}','seq')">下一组 →</button>` : ''}
      <button class="btn btn-ghost" onclick="exitDrill()">返回列表</button>
    </div>`;
  renderBank();
}

// 重置一个练习组的练习记录（不影响题目本身）
function resetDrill(kpId) {
  const kp = proj().kps.find(k => k.id === kpId);
  if (!kp) return;
  ['choice', 'fill_blank', 'short_answer'].forEach(t => {
    (kp.questions[t] || []).forEach(q => { q.tries = 0; q.correct = 0; q.lastWrong = false; q.lastPartial = false; q.partial = 0; });
  });
  kp.drillRounds = 0;
  saveData(data);
  renderBank();
  renderDrillList();
  toast('练习记录已清零', 'info');
}

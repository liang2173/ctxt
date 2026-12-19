// ──────────────────────────────────────
// 8. STUDY VIEW RENDERING
// ──────────────────────────────────────

function renderEmptyState() {
  const hasProjects = (data.projects || []).length > 0;
  const hasKey = !!(settings.apiKey && settings.apiKey.trim());
  const guide = document.getElementById('emptySetupGuide');
  const icon = document.getElementById('emptyIcon');
  const title = document.getElementById('emptyTitle');
  const desc = document.getElementById('emptyDesc');
  const sampleBtn = document.getElementById('emptySampleBtn');
  if (!guide) return;
  const hasAnyKP = (data.projects || []).some(p => (p.kps || []).length > 0);
  if (sampleBtn) sampleBtn.style.display = hasAnyKP ? 'none' : '';
  const drillCount = drillGroups().length;

  if (!hasKey || !hasProjects) {
    let steps = [];
    if (!hasKey) steps.push('<b>设置 API Key</b>：在「设置」页填入 API Key（DeepSeek、智谱 GLM、阿里云百炼等任意 OpenAI 兼容平台都可以，Key 要和接口地址配套）<br><span style="font-size:.75rem;opacity:.7;">DeepSeek 官方 Key 前往 platform.deepseek.com 获取</span>');
    if (!hasProjects) steps.push('<b>创建项目</b>：在「题库」页点击「新建项目」，输入名称如"高考地理"');
    steps.push('<b>导入知识点</b>：上传文档或粘贴文本，点击「AI 生成题目」');
    guide.innerHTML = steps.map((s, i) => '<div style="margin-bottom:6px;">' + (i + 1) + '、' + s + '</div>').join('');
    guide.style.display = '';
    if (icon) icon.textContent = '🚀';
    if (title) title.textContent = '欢迎使用 AI 刷题助手';
    if (desc) desc.textContent = '只需三步，AI 帮你生成定制化记忆题目';
  } else {
    guide.style.display = 'none';
    if (icon) icon.textContent = '📖';
    if (title) title.textContent = '还没有题目';
    if (desc) desc.textContent = '上传知识点文档或粘贴文本，让 AI 帮你生成题目';
  }
  // 有导入的题库时，指路到练习页
  const drillBtn = document.getElementById('emptyDrillBtn');
  if (drillBtn) {
    if (drillCount > 0) {
      drillBtn.style.display = '';
      drillBtn.textContent = `🎯 去练导入的题库（${drillCount} 组）`;
    } else {
      drillBtn.style.display = 'none';
    }
  }
}

function renderStudy() {
  renderEmptyState();
  updateTopBar();
  try { updateBatchSelect(); } catch(e) { console.warn('updateBatchSelect:', e); }

  const mastered = getMasteredCount();
  const total = getTotalActive();
  const empty = document.getElementById('emptyState');
  const card = document.getElementById('questionCard');
  const done = document.getElementById('doneState');

  if (total === 0) {
    empty.style.display = ''; card.style.display = 'none'; done.style.display = 'none';
    document.getElementById('batchSummary').style.display = 'none';
    document.getElementById('modeTabs').style.display = '';
    return;
  }

  // Check batch completion first — even for the last batch, show summary
  const p = proj();
  const activeBatch = p.activeBatch || 1;
  const maxBatch = Math.max(...p.kps.map(k => k.batch || 1), 1);
  if (studyMode === 'normal' && !p.reviewMode && activeBatch <= maxBatch) {
    const batchKPs = p.kps.filter(kp => !kp.hidden && !kp.drill && (kp.batch || 1) === activeBatch && kp.currentLevel !== 'mastered' && !isPendingKP(kp));
    if (batchKPs.length === 0) {
      buildBatchSummary(activeBatch);
      return;
    }
  }

  // Only show "all mastered" if no batch summary was triggered
  if (mastered >= total && total > 0) {
    empty.style.display = 'none'; card.style.display = 'none'; done.style.display = '';
    document.getElementById('batchSummary').style.display = 'none';
    if (!proj()._celebrated) { showCelebration(); proj()._celebrated = true; }
    return;
  }

  proj()._celebrated = false;
  empty.style.display = 'none'; done.style.display = 'none';
  card.style.display = '';

  const selected = selectNextQuestion();
  if (!selected) {
    // Safety net: if there are still unmastered KPs in the current batch,
    // they may be stuck at a level where all questions have sufficient streak.
    // Directly promote one to unblock the batch.
    const p2 = proj();
    const ab2 = p2.activeBatch || 1;
    const mb2 = Math.max(...p2.kps.map(k => k.batch || 1), 1);
    if (studyMode === 'normal' && !p2.reviewMode && ab2 <= mb2) {
      const stuck = p2.kps.find(kp => !kp.hidden && !kp.drill && (kp.batch || 1) === ab2 && kp.currentLevel !== 'mastered' && !isPendingKP(kp));
      if (stuck) {
        const next = getNextLevel(stuck);
        if (next) { stuck.currentLevel = next; stuck._justAdvanced = true; }
        else { stuck.currentLevel = 'mastered'; stuck.masteredAt = Date.now(); }
        saveData(data);
        renderStudy();
        return;
      }
    }
    // All done or all in cooling pool
    card.style.display = 'none'; done.style.display = '';
    return;
  }

  data.currentKP = selected.kp;
  data.currentQuestion = selected.question;
  const q = selected.question;
  const kp = selected.kp;

  // Reset UI
  document.getElementById('optionsList').innerHTML = '';
  document.getElementById('optionsList').style.display = 'none';
  document.getElementById('textInputWrap').style.display = 'none';
  document.getElementById('multiBlankWrap').style.display = 'none';
  document.getElementById('textareaInputWrap').style.display = 'none';
  document.getElementById('submitBtn').style.display = 'none';
  document.getElementById('forgotBtn').style.display = 'none';
  document.getElementById('feedback').className = 'feedback';
  document.getElementById('feedback').innerHTML = '';
  document.getElementById('selfAssess').className = 'self-assess';
  document.getElementById('postActions').style.display = 'none';
  document.getElementById('qText').textContent = '';
  document.getElementById('qBadge').textContent = '';
  document.getElementById('qBadge').className = 'question-type-badge';
  document.getElementById('qLevel').textContent = '';
  document.getElementById('qTags').innerHTML = '';
  if (typeof qaClearHosts === 'function') qaClearHosts();
  const sharedBox = document.getElementById('qSharedNote');
  if (sharedBox) { sharedBox.innerHTML = ''; sharedBox.style.display = 'none'; }

  if (!q) {
    // KP has no questions at current level — auto-promote
    const next = getNextLevel(kp);
    if (next) { kp.currentLevel = next; saveData(data); renderStudy(); return; }
    kp.currentLevel = 'mastered'; saveData(data); renderStudy(); return;
  }

  // Render question
  const typeLabel = questionTypeLabel(q.type, q) + (q.understandOnly ? ' (了解)' : '');
  document.getElementById('qBadge').textContent = typeLabel;
  document.getElementById('qBadge').className = 'question-type-badge ' + badgeClass(q.type, q);
  if (q.understandOnly) document.getElementById('qBadge').classList.add('qp-badge-understand');
  // 共用选项题：整组一道题，标出小题数
  if (isSharedGroup(q) && sharedBox) {
    sharedBox.innerHTML = `<span class="shared-note">🔗 共用选项题 · 共 ${q.subs.length} 小题（整组算一道题）</span>`;
    sharedBox.style.display = '';
  } else if (q.shared && sharedBox) {
    const parts = ['🔗 共用选项题'];
    if (q.shared.subNo) parts.push('小题 ' + q.shared.subNo);
    if (q.shared.groupSize) parts.push('共 ' + q.shared.groupSize + ' 小题');
    sharedBox.innerHTML = `<span class="shared-note">${escapeHtml(parts.join(' · '))}</span>`;
    sharedBox.style.display = '';
  }
  const req = getReq(kp); const qStreak = q.streak || 0; const levelQs = answerableQs(kp.questions[kp.currentLevel]); const eligibleLvlQs = kp.currentLevel === 'short_answer' ? levelQs.filter(q => !q.understandOnly) : levelQs; const levelQCount = eligibleLvlQs.length; const doneCount = eligibleLvlQs.filter(q => (q.streak || 0) >= req).length; document.getElementById('qLevel').textContent = `本题连对 ${qStreak}/${req} · 本题型进度 ${doneCount}/${levelQCount}`;
  renderKPTypeProgress(kp);
  document.getElementById('qTags').innerHTML = kp.tags.map(t => `<span class="question-tag">${escapeHtml(t)}</span>`).join('');

  // Update button states
  updateKPButtons();

  // 如果知识点刚晋级到新题型，显示过渡提示
  if (kp._justAdvanced) {
    kp._justAdvanced = false;
    saveData(data);
    const lvlName = levelLabel(kp.currentLevel);
    const fb = document.getElementById('feedback');
    fb.className = 'feedback show';
    fb.style.background = '#eef2ff'; fb.style.color = '#4338ca'; fb.style.border = '1px solid #c7d2fe';
    fb.innerHTML = `⬆️ 已晋级到<strong>${lvlName}</strong>阶段，将从新的角度考查本知识点`;
  }

  // 如果知识点是复活回来的
  if (kp._justRespawned) {
    kp._justRespawned = false;
    saveData(data);
    const days = Math.round((Date.now() - kp.killedAt) / 86400000) || 1;
    const fb = document.getElementById('feedback');
    fb.className = 'feedback show';
    fb.style.background = '#fef3c7'; fb.style.color = '#92400e'; fb.style.border = '1px solid #fcd34d';
    fb.innerHTML = `🔄 你曾在 <strong>${days}</strong> 天前斩杀过这个知识点，再来巩固一次`;
  }

  // 如果知识点是定期复习回来的
  if (kp._reviewMode) {
    kp._reviewMode = false;
    saveData(data);
    const fb = document.getElementById('feedback');
    fb.className = 'feedback show';
    fb.style.background = '#e0f2fe'; fb.style.color = '#0369a1'; fb.style.border = '1px solid #bae6fd';
    fb.innerHTML = `🔄 定期复习提醒：该知识点已超过复习间隔，来做一道简答题巩固吧`;
  }

  if (q.type === 'choice' && isSharedGroup(q)) {
    renderSharedGroupStudy(q);
  } else if (q.type === 'choice') {
    document.getElementById('qText').textContent = q.text;
    const optList = document.getElementById('optionsList');
    optList.style.display = '';
    const multi = isMultiQuestion(q);
    // Strip letter prefixes and shuffle to avoid position-based false memory
    const stripped = q.options.map(opt => opt.replace(/^[A-Za-z][\.\、\)]\s*/, '').trim());
    // 主策略：内容匹配。AI 的 answer 字段可直接填选项文本（如"科林斯柱式"），
    // 程序通过文本比对定位正确选项，彻底消除字母协调出错的问题。
    const answerContent = q.answer.replace(/^[A-Za-z][\.．\、\)）]\s*/, '').trim();
    let correctIdx = stripped.findIndex(content => content === answerContent);
    // 兜底：字母匹配（兼容旧数据，answer 仅为单个字母如 "C"）
    if (correctIdx === -1) {
      const correctLetter = q.answer.trim().charAt(0).toUpperCase();
      correctIdx = q.options.findIndex(opt => opt.trim().charAt(0).toUpperCase() === correctLetter);
    }
    const correctContent = correctIdx >= 0 ? stripped[correctIdx] : null;
    const indices = stripped.map((_, i) => i);
    shuffle(indices);
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const origLetters = letters;
    const letterMap = {}; // 原始字母 → 混排后字母，用于解析中的字母引用转换
    const shuffledToContent = {}; // 混排后字母 → 选项原文（用于纠正答案键时回写）
    let shuffledAnswer = 'A';
    // 多选题：正确选项可能有多个，先算出「正确原文集合」，再映射到混排后的字母
    const multiCorrectTexts = multi ? multiAnswerTexts(q) : [];
    const multiCorrectLetters = [];
    indices.forEach((origIdx, newPos) => {
      letterMap[origLetters[origIdx]] = letters[newPos];
      shuffledToContent[letters[newPos]] = stripped[origIdx];
      const btn = document.createElement('button');
      btn.className = 'option-btn' + (multi ? ' multi-opt' : '');
      const letter = letters[newPos];
      btn.setAttribute('data-letter', letter);
      btn.innerHTML = `<span class="opt-letter">${letter}</span><span>${escapeHtml(stripped[origIdx])}</span>`;
      btn.onclick = multi ? () => toggleMultiOption(letter) : () => submitChoice(letter, q);
      optList.appendChild(btn);
      if (stripped[origIdx] === correctContent) shuffledAnswer = letter;
      if (multi && multiCorrectTexts.some(t => normalizeForMatch(t) === normalizeForMatch(stripped[origIdx]))) {
        multiCorrectLetters.push(letter);
      }
    });
    q._shuffledToContent = shuffledToContent;
    q._shuffledAnswer = shuffledAnswer;
    q._correctContent = correctContent;
    q._letterMap = letterMap;
    q._multi = multi;
    q._multiCorrectLetters = multiCorrectLetters;
    q._multiCorrectTexts = multiCorrectTexts;
    q._multiSubmitted = false;
    if (multi) {
      // 多选题：勾选后点「提交答案」，全对才算对
      const hint = document.createElement('div');
      hint.className = 'multi-hint';
      hint.innerHTML = `多选题 · 可选多个选项${q.shared ? ' · 共用选项题' : ''}，选完点「提交答案」，全对才算对`;
      optList.insertBefore(hint, optList.firstChild);
      document.getElementById('submitBtn').style.display = '';
      document.getElementById('forgotBtn').style.display = '';
    }
  } else if (q.type === 'fill_blank') {
    const blanks = q.blanks || [];
    if (blanks.length > 1) {
      // Multi-blank: render separate input for each blank
      document.getElementById('qText').textContent = q.text;
      const container = document.getElementById('multiBlankInputs');
      container.innerHTML = blanks.map((b, i) => `
        <div class="multi-blank-row">
          <span class="blank-label">空${i + 1}</span>
          <input type="text" class="multi-blank-input" data-index="${i}" placeholder="输入第${i + 1}个空的答案..." autocomplete="off">
        </div>
      `).join('');
      document.getElementById('multiBlankWrap').style.display = '';
      document.getElementById('submitBtn').style.display = '';
      document.getElementById('forgotBtn').style.display = '';
      // Focus first input
      const firstInput = container.querySelector('input');
      if (firstInput) firstInput.focus();
      // Enter submits
      container.querySelectorAll('input').forEach(inp => {
        inp.addEventListener('keydown', e => {
          if (e.key === 'Enter') { e.preventDefault(); submitAnswer(); }
        });
      });
    } else {
      // Single blank: existing behavior
      document.getElementById('qText').textContent = q.text;
      document.getElementById('textInputWrap').style.display = '';
      document.getElementById('textInput').value = '';
      document.getElementById('submitBtn').style.display = '';
      document.getElementById('forgotBtn').style.display = '';
      document.getElementById('textInput').focus();
    }
  } else if (q.type === 'short_answer') {
    document.getElementById('qText').textContent = q.text;
    document.getElementById('textareaInputWrap').style.display = '';
    document.getElementById('textareaInput').value = '';
    document.getElementById('submitBtn').style.display = '';
    document.getElementById('forgotBtn').style.display = '';
  }
  renderQuestionImages();
}

function renderQuestionImages() {
  const box = document.getElementById('qImages');
  if (!box) return;
  const kp = data.currentKP;
  const imgs = (kp && kp.images) || [];
  const parts = [];
  imgs.forEach(im => {
    const rec = imageBank[im.id];
    if (rec && rec.dataUrl) {
      parts.push('<img src="' + rec.dataUrl + '" alt="图' + (im.marker || '') + '" title="图' + (im.marker || '') + '">');
    }
  });
  box.innerHTML = parts.join('');
  box.style.display = parts.length ? 'flex' : 'none';
}

function submitChoice(letter, q) {
  const correctAnswer = (q._shuffledAnswer || q.answer.trim().charAt(0)).toUpperCase();
  const isCorrect = letter.toUpperCase() === correctAnswer;
  // 保存判错前的权重及用户选的字母，以便反馈纠正时回滚+修正答案键
  if (!isCorrect) { q._preWrongWeight = (data.currentKP || {}).weight; q._userChoice = letter; }

  // Disable all options and highlight
  const allBtns = document.querySelectorAll('.option-btn');
  allBtns.forEach(btn => {
    btn.disabled = true;
    const btnLetter = btn.querySelector('.opt-letter').textContent;
    if (btnLetter === correctAnswer) btn.classList.add('correct');
    if (btnLetter === letter.toUpperCase() && !isCorrect) btn.classList.add('wrong');
  });

  showFeedback(isCorrect, translateChoiceExplanation(q.explanation, q._letterMap), q._correctContent || q.answer);
  processAnswer(isCorrect);
  document.getElementById('postActions').style.display = '';
  document.getElementById('nextBtn').focus();
  updateTopBar();
}

// ── 多选题：勾选 → 提交 → 全对才算对 ──
function toggleMultiOption(letter) {
  const q = data.currentQuestion;
  if (!q || q._multiSubmitted) return;
  const btn = document.querySelector('#optionsList .option-btn[data-letter="' + letter + '"]');
  if (!btn || btn.disabled) return;
  btn.classList.toggle('selected');
}

// 回车提交多选题 / 共用选项题（挂在全局键盘上，见 15-boot.js）：返回 'study' / 'drill' / ''
function multiPending() {
  const q = data.currentQuestion;
  if (q && q.type === 'choice' && document.getElementById('postActions').style.display === 'none') {
    if (q._multi && !q._multiSubmitted) return 'study';
    if (isSharedGroup(q) && !q._sharedSubmitted) return 'study';
  }
  if (typeof drillState !== 'undefined' && drillState && !drillState.answered) {
    const dq = (drillState.list[drillState.idx] || {}).q;
    if (dq && dq.type === 'choice' && (isMultiQuestion(dq) || isSharedGroup(dq))) return 'drill';
  }
  return '';
}

function submitMultiChoice(isForgot) {
  const q = data.currentQuestion;
  if (!q || q._multiSubmitted) return;
  q._multiSubmitted = true;
  document.getElementById('submitBtn').style.display = 'none';
  document.getElementById('forgotBtn').style.display = 'none';

  const correctLetters = q._multiCorrectLetters || [];
  const picked = Array.from(document.querySelectorAll('#optionsList .option-btn.selected'))
    .map(b => b.getAttribute('data-letter'));
  const toText = L => (q._shuffledToContent || {})[L] || '';
  const g = gradeMulti(picked.map(toText), correctLetters.map(toText));
  // 档位：全对 / 部分对（没选错但漏选）/ 全错（选错或一个没选）
  const tier = isForgot ? 'wrong' : g.tier;
  const isCorrect = tier === 'full';

  document.querySelectorAll('#optionsList .option-btn').forEach(btn => {
    btn.disabled = true;
    const L = btn.getAttribute('data-letter');
    if (correctLetters.includes(L)) {
      btn.classList.add('correct');
      if (!picked.includes(L)) btn.classList.add('missed');   // 漏选的正确项
    } else if (picked.includes(L)) {
      btn.classList.add('wrong');
    }
  });

  const answerShown = correctLetters.length
    ? correctLetters.join('、') + '（' + correctLetters.map(toText).join('；') + '）'
    : (q.answer || '');
  showFeedback(isCorrect, translateChoiceExplanation(q.explanation, q._letterMap), answerShown, tier);
  // 补充说明：答对也回显正确选项（多选容易蒙对），答错再列出漏选 / 错选
  if (isCorrect && answerShown) {
    const fbOk = document.getElementById('feedback');
    fbOk.innerHTML += `<div style="font-size:.85rem;margin-top:4px;">正确答案：${escapeHtml(answerShown)}</div>`;
  }
  if (!isForgot && !isCorrect) {
    const fb = document.getElementById('feedback');
    let extra = '';
    if (g.missed.length) extra += `<div style="font-size:.85rem;margin-top:4px;">漏选：${escapeHtml(g.missed.join('；'))}</div>`;
    if (g.extra.length) extra += `<div style="font-size:.85rem;margin-top:4px;">错选：${escapeHtml(g.extra.join('；'))}</div>`;
    if (!picked.length) extra += `<div style="font-size:.85rem;margin-top:4px;">你没有选任何选项。</div>`;
    extra += `<div class="tier-note">${tier === 'partial'
      ? '没选错但漏选：这道题会在后面多出现几次（比全对多，比全错少）。'
      : '选错了：这道题会重新开始连对计数，并且更常出现。'}</div>`;
    fb.innerHTML += extra;
  }
  if (!isCorrect) { q._preWrongWeight = (data.currentKP || {}).weight; q._userChoice = picked.join(''); }
  processAnswer(isCorrect, !!isForgot, tier);
  document.getElementById('postActions').style.display = '';
  document.getElementById('nextBtn').focus();
  updateTopBar();
}

// ── 共用选项题（刷题）：一份共用选项 + 每小题一行选择，整组算一道题 ──
function renderSharedGroupStudy(q) {
  document.getElementById('qText').textContent = q.text;
  const optList = document.getElementById('optionsList');
  optList.style.display = '';
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const opts = (q.options || []).map(normOptionText);
  // 共用选项整组打乱一次，小题答案跟着换字母（避免只记位置）
  const indices = opts.map((_, i) => i);
  shuffle(indices);
  const newLetterOf = {};   // 原选项下标 → 打乱后的字母
  const origIdxOf = {};     // 打乱后的字母 → 原选项下标
  indices.forEach((origIdx, newPos) => { newLetterOf[origIdx] = letters[newPos]; origIdxOf[letters[newPos]] = origIdx; });
  q._sharedNewLetterOf = newLetterOf;
  q._sharedOrigIdxOf = origIdxOf;
  q._sharedSubmitted = false;
  q._sharedPicked = new Array(q.subs.length).fill(-1);   // 存原选项下标，没选是 -1

  let html = '<div class="multi-hint">共用选项题：每小题从下面这份共用选项里选一个，选完点「提交答案」</div>';
  html += '<div class="shared-opts">' + indices.map((origIdx, newPos) => `
      <div class="shared-opt-line"><span class="shared-opt-letter">${letters[newPos]}</span><span>${escapeHtml(opts[origIdx])}</span></div>`
  ).join('') + '</div>';
  q.subs.forEach((s, i) => {
    html += `<div class="shared-sub" data-sub="${i}">
      <div class="shared-sub-text">${escapeHtml((s.subNo || ('(' + (i + 1) + ')')) + ' ' + (s.text || ''))}</div>
      <div class="shared-sub-btns">` + indices.map((origIdx, newPos) => `
        <button class="option-btn" data-sub="${i}" data-letter="${letters[newPos]}" onclick="pickSharedOption(${i},'${letters[newPos]}')"><span class="opt-letter">${letters[newPos]}</span></button>`
      ).join('') + `</div>
      <div class="shared-sub-result" id="sharedResult-${i}"></div>
    </div>`;
  });
  optList.innerHTML = html;
  document.getElementById('submitBtn').style.display = '';
  document.getElementById('forgotBtn').style.display = '';
}

// 小题选答案：每小题单选，再点一次同一个可取消
function pickSharedOption(subIdx, letter) {
  const q = data.currentQuestion;
  if (!q || !isSharedGroup(q) || q._sharedSubmitted) return;
  const row = document.querySelector('#optionsList .shared-sub[data-sub="' + subIdx + '"]');
  if (!row) return;
  const btn = row.querySelector('.option-btn[data-letter="' + letter + '"]');
  if (!btn || btn.disabled) return;
  const already = btn.classList.contains('selected');
  row.querySelectorAll('.option-btn').forEach(b => b.classList.remove('selected'));
  if (!already) btn.classList.add('selected');
  q._sharedPicked[subIdx] = already ? -1 : ((q._sharedOrigIdxOf || {})[letter] === undefined ? -1 : q._sharedOrigIdxOf[letter]);
}

function submitSharedGroup(isForgot) {
  const q = data.currentQuestion;
  if (!q || !isSharedGroup(q) || q._sharedSubmitted) return;
  q._sharedSubmitted = true;
  document.getElementById('submitBtn').style.display = 'none';
  document.getElementById('forgotBtn').style.display = 'none';

  const g = gradeSharedGroup(q, q._sharedPicked || []);
  const tier = isForgot ? 'wrong' : g.tier;
  const isCorrect = tier === 'full';
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const opts = (q.options || []).map(normOptionText);
  const newLetterOf = q._sharedNewLetterOf || {};

  g.perSub.forEach((r, i) => {
    const row = document.querySelector('#optionsList .shared-sub[data-sub="' + i + '"]');
    if (!row) return;
    const rightLetter = r.correctIdx >= 0 ? newLetterOf[r.correctIdx] : '';
    row.querySelectorAll('.option-btn').forEach(b => {
      b.disabled = true;
      const L = b.getAttribute('data-letter');
      if (L === rightLetter) b.classList.add('correct');
      else if (b.classList.contains('selected')) b.classList.add('wrong');
    });
    const resEl = document.getElementById('sharedResult-' + i);
    if (resEl) {
      const pickedTxt = r.pickedIdx >= 0 ? newLetterOf[r.pickedIdx] + '（' + (opts[r.pickedIdx] || '') + '）' : '没选';
      const rightTxt = r.correctIdx >= 0 ? newLetterOf[r.correctIdx] + '（' + (opts[r.correctIdx] || '') + '）' : '（原文没给答案）';
      resEl.className = 'shared-sub-result ' + (r.ok ? 'ok' : 'bad');
      resEl.innerHTML = r.ok
        ? '✓ 选对了：' + escapeHtml(rightTxt)
        : '✗ 你选 ' + escapeHtml(pickedTxt) + '，正确答案：' + escapeHtml(rightTxt);
    }
  });

  showFeedback(isCorrect, '', sharedAnswerString(q), tier);
  const fb = document.getElementById('feedback');
  const groupAns = sharedAnswerString(q);
  let extra = `<div style="font-size:.85rem;margin-top:4px;">答对 ${g.right}/${g.total} 小题</div>`;
  if (isCorrect && groupAns) extra += `<div style="font-size:.85rem;margin-top:4px;">正确答案：${escapeHtml(groupAns)}</div>`;
  const exps = (q.subs || []).map((s, i) => s.explanation
    ? `<div style="font-size:.8rem;margin-top:4px;">${escapeHtml((s.subNo || ('(' + (i + 1) + ')')) + ' ' + s.explanation)}</div>` : ''
  ).join('');
  if (exps) extra += `<details style="margin-top:6px;"><summary style="font-size:.8rem;cursor:pointer;">📖 展开各小题解析</summary>${exps}</details>`;
  if (!isForgot && !isCorrect) {
    extra += `<div class="tier-note">${tier === 'partial'
      ? '部分小题答对：这道题会在后面多出现几次（比全对多，比全错少）。'
      : '答错的小题太多：这道题会重新开始连对计数，并且更常出现。'}</div>`;
  }
  fb.innerHTML += extra;
  if (!isCorrect) { q._preWrongWeight = (data.currentKP || {}).weight; q._userChoice = (q._sharedPicked || []).join(','); }
  processAnswer(isCorrect, !!isForgot, tier);
  document.getElementById('postActions').style.display = '';
  document.getElementById('nextBtn').focus();
  updateTopBar();
}

function submitAnswer(isForgot) {
  const q = data.currentQuestion;
  if (!q) return;
  // 共用选项题、多选题走自己的判分（勾选 + 提交，按档位算熟练度）
  if (q.type === 'choice' && isSharedGroup(q)) { submitSharedGroup(isForgot); return; }
  if (q.type === 'choice' && q._multi) { submitMultiChoice(isForgot); return; }
  document.getElementById('submitBtn').style.display = 'none';
  document.getElementById('forgotBtn').style.display = 'none';

  if (q.type === 'fill_blank') {
    const blanks = q.blanks || [];
    if (isForgot) {
      const answerText = blanks.length > 1 ? blanks.join('、') : q.answer;
      showFeedback(false, q.explanation, answerText);
      processAnswer(false, true);
    } else if (blanks.length > 1) {
      // Multi-blank: check each answer against corresponding blank
      const inputs = document.querySelectorAll('.multi-blank-input');
      const userAnswers = Array.from(inputs).map(inp => inp.value.trim());
      const results = blanks.map((correct, i) => checkFillAnswer(userAnswers[i] || '', correct));
      const allCorrect = results.every(r => r);
      if (!allCorrect) { q._preWrongWeight = (data.currentKP || {}).weight; q._userBlanks = userAnswers; }
      const answerText = blanks.map((b, i) => `空${i+1}: ${b} ${results[i] ? '✅' : `❌(你的答案: ${userAnswers[i] || '未作答'})`}`).join('；');
      showFeedback(allCorrect, q.explanation, answerText);
      processAnswer(allCorrect);
      if (!allCorrect) {
        const fb = document.getElementById('feedback');
        fb.innerHTML += `<div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(0,0,0,.08);font-size:.78rem;color:var(--text-muted);">认为机器判错了？<span style="color:var(--primary);cursor:pointer;" onclick="appealFillBlank()">我认为答对了</span></div>`;
      }
      document.getElementById('multiBlankWrap').style.display = 'none';
    } else {
      const userAns = document.getElementById('textInput').value.trim();
      const isCorrect = checkFillAnswer(userAns, q.answer);
      if (!isCorrect) { q._preWrongWeight = (data.currentKP || {}).weight; q._userFillAnswer = userAns; }
      showFeedback(isCorrect, q.explanation, q.answer);
      processAnswer(isCorrect);
      // Add self-assess appeal for wrong fill_blank answers
      if (!isCorrect) {
        const fb = document.getElementById('feedback');
        fb.innerHTML += `<div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(0,0,0,.08);font-size:.78rem;color:var(--text-muted);">认为机器判错了？<span style="color:var(--primary);cursor:pointer;" onclick="appealFillBlank()">我认为答对了</span></div>`;
      }
    }
    document.getElementById('postActions').style.display = '';
    document.getElementById('nextBtn').focus();
  } else if (q.type === 'short_answer') {
    const userAns = document.getElementById('textareaInput').value.trim();
    document.getElementById('textareaInputWrap').style.display = 'none';
    document.getElementById('userAnswerDisplay').textContent = userAns || '(未作答)';
    document.getElementById('modelAnswerDisplay').textContent = q.answer;
    document.getElementById('selfAssess').className = 'self-assess show';
    if (isForgot) { selfAssess(false, true); }
    else { q._pendingSelfAssess = true; } // 标记：离开时若未自评则默认按答错处理
  }
  updateTopBar();
}

function appealFillBlank() {
  // 用户申诉填空判错：撤销惩罚、修正答案键、记为答对。
  const q = data.currentQuestion;
  const kp = data.currentKP;
  if (!q || !kp) return;
  // Undo stats double-count from processAnswer(false)
  proj().stats.count--;
  proj().stats.attempts--;
  // Restore weight to before the wrong-answer penalty
  if (q._preWrongWeight !== undefined) {
    kp.weight = q._preWrongWeight;
    delete q._preWrongWeight;
  }
  // 真正修正答案键：将用户填的内容追加为可接受答案
  if (q._userBlanks) {
    // 多空题：逐空追加用户答案
    const blanks = q.blanks || [];
    q._userBlanks.forEach((ans, i) => {
      if (ans && blanks[i] && !checkFillAnswer(ans, blanks[i])) {
        blanks[i] = blanks[i] + '，' + ans;
      }
    });
    delete q._userBlanks;
  } else if (q._userFillAnswer) {
    // 单空题：追加用户答案为可接受答案
    if (!checkFillAnswer(q._userFillAnswer, q.answer)) {
      q.answer = q.answer + '，' + q._userFillAnswer;
    }
    delete q._userFillAnswer;
  }
  // Pre-set streak so processAnswer(true) brings it to exactly the requirement
  q.streak = getReq(kp) - 1;
  processAnswer(true);
  showFeedback(true, q.explanation, q.answer);
  toast('已修正答案并记为答对', 'success');
}

function selfAssessClaim() {
  if (data.currentQuestion) data.currentQuestion._pendingSelfAssess = false;
  selfAssess(true, false);
}

function selfAssess(isCorrect, isForgot) {
  processAnswer(isCorrect, isForgot);
  const q = data.currentQuestion;
  showFeedback(isCorrect, '', q ? q.answer : '');
  document.getElementById('selfAssess').className = 'self-assess';
  document.getElementById('postActions').style.display = '';
  document.getElementById('nextBtn').focus();
  updateTopBar();
}

// ──────────────────────────────────────
// 8b. PROJECT MANAGEMENT
// ──────────────────────────────────────
function createProject(name) {
  const p = {
    id: uid(), name: name,
    kps: [], stats: { today: todayStr, count: 0, correct: 0, attempts: 0 },
    coolingPool: [], lastKilled: null, _celebrated: false, activeBatch: 1, reviewMode: false, reviewIntervalDays: DEFAULT_REVIEW_DAYS
  };
  data.projects.push(p);
  data.activeProjectId = p.id;
  saveData(data);
  renderProjectList();
  renderBank();
  renderStudy();
  updateTopBar();
  toast(`项目"${name}"已创建`, 'success');
}

function renameProject(id, newName) {
  const p = data.projects.find(p => p.id === id);
  if (!p) return;
  p.name = newName;
  saveData(data);
  renderProjectList();
  toast('项目已重命名', 'info');
}

function deleteProject(id) {
  if (data.projects.length <= 1) { toast('至少保留一个项目', 'error'); return; }
  const p = data.projects.find(p => p.id === id);
  if (!p) return;
  if (!confirm(`确定删除项目"${p.name}"及其所有题目？此操作不可恢复！`)) return;
  data.projects = data.projects.filter(p => p.id !== id);
  if (data.activeProjectId === id) {
    data.activeProjectId = data.projects[0].id;
  }
  saveData(data);
  renderProjectList();
  renderBank();
  renderStudy();
  updateTopBar();
  toast('项目已删除', 'info');
}

function switchProject(id) {
  if (data.activeProjectId === id) return;
  data.activeProjectId = id;
  data.currentKP = null;
  data.currentQuestion = null;
  saveData(data);
  renderProjectList();
  renderBank();
  renderStudy();
  updateTopBar();
  const p = proj();
  toast(`已切换到"${p.name}"`, 'info');
}

function renderProjectList() {
  const container = document.getElementById('projectList');
  if (!container) return;
  container.innerHTML = '';
  data.projects.forEach(p => {
    const isActive = p.id === data.activeProjectId;
    const div = document.createElement('div');
    div.className = 'kp-item' + (isActive ? ' active-task' : '');
    const mastered = p.kps.filter(k => !k.hidden && k.currentLevel === 'mastered').length;
    const total = p.kps.filter(k => !k.hidden).length;
    div.innerHTML = `
      <div class="kp-info" style="cursor:pointer;" onclick="switchProject('${p.id}')">
        <div class="kp-content">${escapeHtml(p.name)} ${isActive ? '(当前)' : ''}</div>
        <div class="kp-meta">${total} 知识点 · ${mastered} 已掌握 · ${p.kps.filter(k => k.hidden).length} 已斩杀</div>
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn btn-sm btn-ghost" onclick="event.stopPropagation();renameProjectPrompt('${p.id}','${escapeHtml(p.name)}')">重命名</button>
        ${!isActive ? `<button class="btn btn-sm btn-danger" onclick="event.stopPropagation();deleteProject('${p.id}')">删除</button>` : ''}
      </div>
    `;
    container.appendChild(div);
  });
}

function renameProjectPrompt(id, currentName) {
  const newName = prompt('输入新名称：', currentName);
  if (newName && newName.trim() && newName.trim() !== currentName) {
    renameProject(id, newName.trim());
  }
}

function createProjectFromInput() {
  const input = document.getElementById('newProjectName');
  const name = input.value.trim();
  if (!name) { toast('请输入项目名称', 'error'); return; }
  createProject(name);
  input.value = '';
}

function updateProjectSelect() {
  const sel = document.getElementById('projectSelect');
  if (!sel) return;
  sel.innerHTML = '';
  data.projects.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    if (p.id === data.activeProjectId) opt.selected = true;
    sel.appendChild(opt);
  });
}

function normalizeFillText(s) {
  return String(s == null ? '' : s)
    .replace(/[\uFF01-\uFF5E]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
    .replace(/[\s，。、；：,.!?;:（）()《》〈〉“”"'‘’·\-—_]/g, '')
    .toLowerCase();
}

function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

function checkFillAnswer(userAns, correctAns) {
  const u = normalizeFillText(userAns);
  if (!u) return false;
  // Accept multiple correct answers separated by commas or Chinese commas
  const acceptable = String(correctAns).split(/[,，、]/).map(normalizeFillText).filter(Boolean);
  const full = normalizeFillText(correctAns);
  // Exact match
  if (acceptable.some(a => u === a)) return true;
  if (u === full) return true;
  // 近似容忍：长答案允许个别错字/多字少字，4 字以上才启用，避免把近义词误判
  for (const a of acceptable.concat([full])) {
    if (!a) continue;
    const maxLen = Math.max(u.length, a.length);
    if (maxLen < 4) continue;
    const dist = levenshtein(u, a);
    const allowed = maxLen >= 10 ? 2 : 1;
    if (dist <= allowed && dist / maxLen <= 0.2) return true;
  }
  return false;
}

// 将选择题解析中的原始字母引用替换为混排后的字母
// 只替换中文语境下的明确模式，避免误伤"维生素A"等术语
function translateChoiceExplanation(explanation, letterMap) {
  if (!explanation || !letterMap) return explanation;
  let result = explanation;
  // 选项A / 选项B / 选项C / 选项D
  result = result.replace(/选项([A-Za-z])/g, (_, letter) => {
    const upper = letter.toUpperCase();
    return '选项' + (letterMap[upper] || upper);
  });
  // A选项 / B选项 / C选项 / D选项
  result = result.replace(/([A-Za-z])选项/g, (_, letter) => {
    const upper = letter.toUpperCase();
    return (letterMap[upper] || upper) + '选项';
  });
  // 答案为A / 答案是A / 答案：A / 答案:A
  result = result.replace(/(答案(?:为|是|[：:]))\s*([A-Za-z])/g, (_, prefix, letter) => {
    const upper = letter.toUpperCase();
    return prefix + (letterMap[upper] || upper);
  });
  // 选A / 选择A
  result = result.replace(/(选(?:择)?)\s*([A-Za-z])/g, (_, prefix, letter) => {
    const upper = letter.toUpperCase();
    return prefix + (letterMap[upper] || upper);
  });
  // A项 / 第A项
  result = result.replace(/(第?)([A-Za-z])项/g, (_, prefix, letter) => {
    const upper = letter.toUpperCase();
    return prefix + (letterMap[upper] || upper) + '项';
  });
  // 正确选项为A / 正确选项是A / 正确选项：A
  result = result.replace(/(正确选项(?:为|是|[：:]))\s*([A-Za-z])/g, (_, prefix, letter) => {
    const upper = letter.toUpperCase();
    return prefix + (letterMap[upper] || upper);
  });
  return result;
}

// tier：'full' 全对 / 'partial' 部分对 / 'wrong' 全错（不传就按 isCorrect 推）
function showFeedback(isCorrect, explanation, answer, tier) {
  const fb = document.getElementById('feedback');
  const kp = data.currentKP;
  const t = tier || (isCorrect ? 'full' : 'wrong');
  fb.className = 'feedback show ' + (t === 'full' ? 'correct' : t === 'partial' ? 'partial' : 'wrong');
  const head = t === 'full' ? '✅ 回答正确！'
    : t === 'partial' ? '🟡 部分答对'
    : '❌ 回答错误';
  const ansLine = (t === 'full' || !answer) ? '' : `，正确答案是：<strong>${escapeHtml(answer)}</strong>`;
  fb.innerHTML = `${head}${ansLine} ${kp ? weightSpan(kp, true) : ''}`;
  if (explanation) {
    fb.innerHTML += `<div class="explanation">${escapeHtml(explanation)}</div>`;
  }
  // "查看原知识点" + "加入错题本" + micro tip
  if (kp && kp.content) {
    const tips = [
      '选对了 ≠ 真正记住了。试着闭上眼睛自己复述一遍。',
      '你能不靠选项就把这个知识点的完整意思写出来吗？',
      '这个知识点的关键词是哪几个？能不看原文说出来吗？',
    ];
    const tip = tips[Math.floor(Math.random() * tips.length)];
    fb.innerHTML += `<div style="margin-top:10px;padding-top:8px;border-top:1px solid rgba(0,0,0,.1);">
      <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap;">
        <span id="origKPToggle" style="font-size:.78rem;color:var(--primary);cursor:pointer;user-select:none;" onclick="toggleOriginalKP()">📖 查看原知识点 ▾</span>
        <span style="font-size:.78rem;cursor:pointer;user-select:none;${kp.inWrongBook ? 'color:var(--warning);' : 'color:var(--text-muted);'}" onclick="toggleWrongBookFromFeedback()">${kp.inWrongBook ? '★ 移出错题本' : '☆ 加入错题本'}</span>
        <span style="font-size:.78rem;cursor:pointer;user-select:none;color:var(--text-muted);" onclick="reportBadQuestion()">答案有误？点此纠正</span>
      </div>
      <div style="font-size:.7rem;color:var(--text-muted);margin-top:6px;opacity:.7;">💭 ${tip}</div>
      <div id="originalKPContent" style="display:none;margin-top:6px;padding:10px;background:rgba(0,0,0,.03);border-radius:6px;font-size:.82rem;line-height:1.7;color:var(--text);font-weight:400;width:100%;">
        ${escapeHtml(kp.content)}
      </div>
    </div>`;
  }
  // 答完才给「深度解析」，和练习页同一套
  if (typeof qaMount === 'function' && data.currentQuestion) qaMount(data.currentQuestion, 'studyQa');
}

function togglePreCheckOriginal() {
  const el = document.getElementById('preCheckOriginal');
  if (el.style.display === 'none') {
    el.style.display = '';
  } else {
    el.style.display = 'none';
  }
}

// ── Study mode ──
let studyMode = 'normal';  // 'normal' | 'wrongbook' | 'understand'
let wrongbookSub = 'active';  // 'active' | 'mastered'

function setStudyMode(mode) {
  studyMode = mode;
  wrongbookSub = 'active';
  document.querySelectorAll('.mode-tab').forEach(t => t.classList.remove('active'));
  document.querySelector(`[data-mode="${mode}"]`).classList.add('active');
  document.getElementById('wrongbookSubtabs').style.display = mode === 'wrongbook' ? '' : 'none';
  document.getElementById('understandList').style.display = mode === 'understand' ? '' : 'none';
  document.getElementById('emptyState').style.display = 'none';
  document.getElementById('doneState').style.display = 'none';
  document.getElementById('questionCard').style.display = 'none';
  document.getElementById('modeTabs').style.display = '';
  document.querySelectorAll('.mode-subtab').forEach(t => t.classList.remove('active'));
  document.querySelector('[data-sub="active"]').classList.add('active');
  if (mode === 'understand') renderUnderstandList();
  else renderStudy();
}

function setWrongbookSub(sub) {
  wrongbookSub = sub;
  document.querySelectorAll('.mode-subtab').forEach(t => t.classList.remove('active'));
  document.querySelector(`[data-sub="${sub}"]`).classList.add('active');
  renderStudy();
}

function switchBatch(batchNum) {
  const p = proj();
  const maxBatch = Math.max(...p.kps.map(k => k.batch || 1), 1);
  if (batchNum < 1 || batchNum > maxBatch) return;
  p.activeBatch = batchNum;
  saveData(data);
  renderStudy();
}

function updateBatchSelect() {
  const sel = document.getElementById('batchSelect');
  if (!sel) return;
  const p = proj();
  const maxBatch = Math.max(...p.kps.map(k => k.batch || 1), 1);
  const activeBatch = p.activeBatch || 1;
  if (maxBatch <= 1 || studyMode !== 'normal' || p.reviewMode) {
    sel.style.display = 'none';
    return;
  }
  sel.style.display = '';
  let html = '';
  for (let b = 1; b <= maxBatch; b++) {
    const batchKPs = p.kps.filter(k => !k.hidden && (k.batch || 1) === b);
    const mastered = batchKPs.filter(k => k.currentLevel === 'mastered').length;
    const total = batchKPs.length;
    const pct = total > 0 ? Math.round((mastered / total) * 100) : 0;
    const selAttr = b === activeBatch ? ' selected' : '';
    html += '<option value="' + b + '"' + selAttr + '>第' + b + '批 ' + mastered + '/' + total + ' (' + pct + '%)</option>';
  }
  sel.innerHTML = html;
}

function renderUnderstandList() {
  const p = proj();
  const items = p.kps.filter(k => {
    if (k.hidden) return false;
    return ['choice','fill_blank','short_answer'].some(t => (k.questions[t] || []).some(q => q.understandOnly));
  });
  document.getElementById('understandListMsg').style.display = items.length === 0 ? '' : 'none';
  const container = document.getElementById('understandListItems');
  container.innerHTML = items.map(kp => {
    const uoCount = ['choice','fill_blank','short_answer'].reduce((s, t) => s + (kp.questions[t] || []).filter(q => q.understandOnly).length, 0);
    const totalQ = ['choice','fill_blank','short_answer'].reduce((s, t) => s + (kp.questions[t] || []).length, 0);
    return `
    <div class="kp-item">
      <div class="kp-info" style="cursor:pointer;" onclick="showKPOriginal('${kp.id}')">
        <div class="kp-content">${escapeHtml(kp.content || kp.tags.join(' · ') || '(未命名)')}</div>
        <div class="kp-meta">${levelLabel(kp.currentLevel)} · <span class="${weightLabel(kp).cls}">${weightLabel(kp).emoji} ${weightLabel(kp).text}</span> · 仅了解 ${uoCount}/${totalQ} 题</div>
      </div>
      <div style="flex-shrink:0;">
        <button class="btn btn-sm btn-primary" onclick="event.stopPropagation();restoreFromUnderstand('${kp.id}')">全部恢复</button>
      </div>
    </div>`;
  }).join('');
}

function showKPOriginal(kpId) {
  const kp = proj().kps.find(k => k.id === kpId);
  if (!kp) return;
  const overlay = document.createElement('div');
  overlay.className = 'qv-overlay';
  overlay.id = 'kpOriginalOverlay';
  overlay.innerHTML = `
    <div class="qv-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <h3 style="margin:0;">📖 知识点原文</h3>
        <button class="btn btn-sm" onclick="document.getElementById('kpOriginalOverlay').remove()">✕ 关闭</button>
      </div>
      <div style="white-space:pre-wrap;line-height:1.8;font-size:.9rem;">${escapeHtml(kp.content || '(无原文)')}</div>
    </div>`;
  document.body.appendChild(overlay);
  overlay.onclick = function(e) { if (e.target === overlay) overlay.remove(); };
}

function restoreFromUnderstand(kpId) {
  const kp = proj().kps.find(k => k.id === kpId);
  if (!kp) return;
  ['choice', 'fill_blank', 'short_answer'].forEach(t => {
    (kp.questions[t] || []).forEach(q => { q.understandOnly = false; });
  });
  saveData(data);
  renderUnderstandList();
  toast('已恢复全部题目为正常刷题模式', 'info');
}

// ── Understand-only toggle (per-question) ──
function toggleUnderstandOnly() {
  const q = data.currentQuestion;
  if (!q) return;
  q.understandOnly = !q.understandOnly;
  saveData(data);
  updateKPButtons();
  // Refresh badge
  const badge = document.getElementById('qBadge');
  if (badge) {
    if (q.understandOnly) badge.classList.add('qp-badge-understand');
    else badge.classList.remove('qp-badge-understand');
    const typeLabel = questionTypeLabel(q.type, q) + (q.understandOnly ? ' (了解)' : '');
    badge.textContent = typeLabel;
  }
  // If toggled on a short_answer question and all SA questions are now understandOnly, auto-promote
  if (q.understandOnly && data.currentKP && data.currentKP.currentLevel === 'short_answer') {
    const saqs = data.currentKP.questions.short_answer || [];
    if (saqs.length > 0 && saqs.every(sq => sq.understandOnly)) {
      // All short_answer questions are understandOnly — advance KP
      const kp = data.currentKP;
      kp.currentLevel = 'mastered';
      kp.masteredAt = Date.now();
      if (kp.inWrongBook) { kp.wrongCycles = (kp.wrongCycles || 0) + 1; kp._wrongJustMastered = true; }
      saveData(data);
      toast('所有简答题均已标为仅了解，知识点直接掌握', 'success');
      setTimeout(() => renderStudy(), 500);
      return;
    }
  }
  toast(q.understandOnly ? '本题已标为仅了解（选择+填空后跳过简答）' : '已取消仅了解标记，恢复完整三级递进', 'info');
}

// ── Wrong book toggle ──
function toggleWrongBook() {
  const kp = data.currentKP;
  if (!kp) return;
  kp.inWrongBook = !kp.inWrongBook;
  if (!kp.inWrongBook) { kp.wrongCycles = 0; kp._wrongJustMastered = false; }
  saveData(data);
  updateKPButtons();
  toast(kp.inWrongBook ? '已加入错题本' : '已移出错题本', 'info');
}

let _pendingBatchNum = 0;

function buildBatchSummary(batchNum) {
  const p = proj();
  const batchKPs = p.kps.filter(k => (k.batch || 1) === batchNum);
  const mastered = batchKPs.filter(k => k.currentLevel === 'mastered').length;
  const killed = batchKPs.filter(k => k.hidden).length;
  const inWrong = batchKPs.filter(k => k.inWrongBook).length;
  const total = batchKPs.length;

  // Weak points: top 3 active KPs by weight within this batch only
  const weakCandidates = batchKPs.filter(k => !k.hidden && k.currentLevel !== 'mastered').sort((a, b) => b.weight - a.weight);
  const weakIds = new Set(weakCandidates.slice(0, 3).map(k => k.id));

  const totalQ = batchKPs.reduce((s, kp) => s + (kp.questions.choice?.length||0) + (kp.questions.fill_blank?.length||0) + (kp.questions.short_answer?.length||0), 0);

  _pendingBatchNum = batchNum;

  // Build KP cards sorted by original order (preserve document sequence)
  const kpCards = batchKPs.map((kp, i) => {
    const cQ = kp.questions.choice?.length || 0;
    const fQ = kp.questions.fill_blank?.length || 0;
    const sQ = kp.questions.short_answer?.length || 0;
    const totalKpQ = cQ + fQ + sQ;
    const uoCount = (kp.questions.choice || []).filter(q => q.understandOnly).length
                  + (kp.questions.fill_blank || []).filter(q => q.understandOnly).length
                  + (kp.questions.short_answer || []).filter(q => q.understandOnly).length;
    const isWeak = weakIds.has(kp.id);
    const isMastered = kp.currentLevel === 'mastered';
    const statusIcon = kp.hidden ? '💀' : isMastered ? '✅' : kp.currentLevel === 'short_answer' ? '📄' : kp.currentLevel === 'fill_blank' ? '✏️' : '📝';
    const statusLabel = kp.hidden ? '已斩杀' : isMastered ? '已掌握' : `停留在「${levelLabel(kp.currentLevel)}」`;
    return `
      <div class="batch-kp-card${isWeak ? ' batch-kp-weak' : ''}" id="batchKp-${kp.id}">
        <div class="batch-kp-header">
          <span class="batch-kp-idx">#${i + 1}</span>
          <span class="batch-kp-status">${statusIcon} ${statusLabel}</span>
          <span class="batch-kp-weight"><span class="${weightLabel(kp).cls}">${weightLabel(kp).emoji} ${weightLabel(kp).text}</span></span>
        </div>
        <div class="batch-kp-content">${escapeHtml(kp.content || kp.tags.join(' · ') || '(未命名)')}</div>
        <div class="batch-kp-meta">
          <span>标签：${escapeHtml((kp.tags || []).join(' · ') || '无')}</span>
          <span>题目：选择${cQ} 填空${fQ} 简答${sQ}（共${totalKpQ}题）</span>
          ${uoCount > 0 ? `<span class="batch-kp-badge">仅了解 ${uoCount} 题</span>` : ''}
          ${kp.inWrongBook ? '<span class="batch-kp-badge" style="background:#fef3c7;color:#92400e;">★ 错题本</span>' : ''}
          ${isWeak ? '<span class="batch-kp-badge" style="background:#fee2e2;color:#991b1b;">⚠ 薄弱</span>' : ''}
        </div>
        <div class="batch-kp-actions">
          <button class="btn btn-sm add-next-batch-btn" onclick="addToNextBatch('${kp.id}')"${kp.hidden ? ' disabled' : ''}>📥 加入下一批继续刷</button>
          <button class="btn btn-sm btn-outline" onclick="viewKPQuestions('${kp.id}')">🔍 查看本题</button>
        </div>
      </div>`;
  }).join('');

  const card = document.getElementById('batchSummary');
  card.style.display = '';
  card.innerHTML = `
    <div style="font-size:2.5rem;margin-bottom:8px;">🎉</div>
    <h2 style="margin-bottom:4px;">第 ${batchNum} 批已掌握！</h2>
    <p style="color:var(--text-secondary);margin-bottom:4px;">${total} 知识点 · ${mastered} 已掌握 · ${killed} 已斩杀 · ${inWrong} 在错题本 · 共 ${totalQ} 题</p>
    <p style="font-size:.75rem;color:var(--text-muted);margin-bottom:16px;">📋 以下是本批次全部知识点原文，请逐条复检确认掌握情况。标记 ⚠薄弱 的为建议重点回顾。</p>
    <div class="batch-kp-list">${kpCards}</div>
    <div style="margin-top:20px;">
      ${batchNum < Math.max(...p.kps.map(k => k.batch || 1), 1)
        ? `<button class="btn btn-primary btn-lg" onclick="advanceToNextBatch()">进入第 ${batchNum + 1} 批</button>`
        : `<button class="btn btn-primary btn-lg" onclick="advanceToNextBatch()">✅ 完成，返回学习</button>`}
    </div>
  `;

  // Hide question card, empty state, done state
  document.getElementById('questionCard').style.display = 'none';
  document.getElementById('emptyState').style.display = 'none';
  document.getElementById('doneState').style.display = 'none';
  document.getElementById('modeTabs').style.display = 'none';
  document.getElementById('postActions').style.display = 'none';
}

function advanceToNextBatch() {
  // 一批结束：自动落一张进度卡，方便换设备接着刷
  if (settings.autoProgressCard !== false) exportProgressCard(true);
  const p = proj();
  const maxBatch = Math.max(...p.kps.map(k => k.batch || 1), 1);
  if (_pendingBatchNum < maxBatch) {
    p.activeBatch = _pendingBatchNum + 1;
    saveData(data);
    document.getElementById('batchSummary').style.display = 'none';
    document.getElementById('modeTabs').style.display = '';
    toast(`已进入第 ${p.activeBatch} 批`, 'success');
  } else {
    // Last batch done — bump past maxBatch so renderStudy won't re-trigger summary
    p.activeBatch = maxBatch + 1;
    saveData(data);
    document.getElementById('batchSummary').style.display = 'none';
    document.getElementById('modeTabs').style.display = '';
  }
  _pendingBatchNum = 0;
  renderStudy();
}

function addToNextBatch(kpId) {
  const p = proj();
  const kp = p.kps.find(k => k.id === kpId);
  if (!kp) return;
  const nextBatch = (p.activeBatch || 1) + 1;
  kp.batch = nextBatch;
  // Reset to choice level so it can be practiced again
  const order = getLevelOrder(kp);
  kp.currentLevel = order.length > 0 ? order[0] : 'choice';
  // Reset all question streaks
  ['choice','fill_blank','short_answer'].forEach(lvl => {
    (kp.questions[lvl] || []).forEach(qq => { qq.streak = 0; });
  });
  kp.weight = Math.min(500, (kp.weight || 100) + 20); // slight weight bump
  kp.hidden = false; // unhide if killed
  saveData(data);
  // Update the card's button state
  const btn = document.querySelector(`#batchKp-${kpId} .add-next-batch-btn`);
  if (btn) { btn.disabled = true; btn.textContent = '✓ 已加入下一批'; }
  toast(`已加入第 ${nextBatch} 批，进度已重置`, 'info');
}

function viewKPQuestions(kpId) {
  const p = proj();
  const kp = p.kps.find(k => k.id === kpId);
  if (!kp) return;
  const oldOverlay = document.getElementById('qvOverlay');
  if (oldOverlay) oldOverlay.remove();
  const types = [
    { key: 'choice', label: '选择题', cls: 'qv-choice' },
    { key: 'fill_blank', label: '填空题', cls: 'qv-fill' },
    { key: 'short_answer', label: '简答题', cls: 'qv-short' }
  ];
  let questionsHtml = '';
  let qCount = 0;
  for (const t of types) {
    const qs = kp.questions[t.key] || [];
    if (qs.length === 0) continue;
    qCount += qs.length;
    questionsHtml += `<div style="font-weight:600;font-size:.85rem;margin:12px 0 6px;color:var(--text-secondary);">${t.label}（${qs.length} 题）</div>`;
    for (const q of qs) {
      let answerHtml = '';
      const isShared = t.key === 'choice' && isSharedGroup(q);
      const isMulti = t.key === 'choice' && !isShared && isMultiQuestion(q);
      if (q.needsAnswer) {
        answerHtml = `
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:4px;">
            <span class="ex-badge pending">待补答案</span>
            <input type="text" id="qvAns-${q.id}" placeholder="${isShared ? '整组写法，如 (1)A (2)B (3)C' : t.key === 'choice' ? '填选项原文，或 A/B/C…（多选填 ABC）' : '填答案'}"
                   style="flex:1;min-width:160px;padding:6px 10px;border:2px solid var(--border);border-radius:var(--radius-sm);font-size:.85rem;">
            <button class="btn btn-sm btn-primary" onclick="saveMissingAnswer('${kp.id}','${t.key}','${q.id}')">保存</button>
          </div>`;
      } else if (t.key === 'choice' && isClozeGroup(q)) {
        // 题组式完型填空：每个空各有一组选项，答案按自己的字母回显
        const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        answerHtml = (q.subs || []).map((s, i) => {
          const idx = clozeSubAnswerIdx(s);
          const no = s.subNo || ('(' + (i + 1) + ')');
          return `<div style="font-size:.82rem;margin-top:2px;">${escapeHtml(no)}
            <span style="color:var(--success);">→ ${idx >= 0 ? letters[idx] + '（' + escapeHtml((s.options || [])[idx] || '') + '）' : '（未定）'}</span></div>`;
        }).join('');
      } else if (isShared) {
        const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const opts = (q.options || []).map(normOptionText);
        const groupLine = `<div style="font-size:.82rem;margin-top:2px;color:var(--success);">整组答案：<strong>${escapeHtml(sharedAnswerString(q))}</strong></div>`;
        answerHtml = groupLine + (q.subs || []).map((s, i) => {
          const idx = sharedSubAnswerIdx(q, s);
          const no = s.subNo || ('(' + (i + 1) + ')');
          return `<div style="font-size:.82rem;margin-top:2px;">${escapeHtml(no)} ${escapeHtml(s.text || '')}
            <span style="color:var(--success);">→ ${idx >= 0 ? letters[idx] + '（' + escapeHtml(opts[idx] || '') + '）' : '（未定）'}</span></div>`;
        }).join('');
      } else if (t.key === 'choice') {
        if (isMulti) {
          const texts = multiAnswerTexts(q);
          const letters = answerLettersOf(q, texts);
          answerHtml = `<span style="color:var(--success);">✓ ${escapeHtml(letters.join('、'))}（${escapeHtml(texts.join('；'))}）</span>`;
        } else {
          const ans = (q.answer || '').replace(/^[A-Za-z][\.．\、\)）]\s*/, '').trim();
          answerHtml = `<span style="color:var(--success);">✓ ${escapeHtml(ans)}</span>`;
        }
      } else {
        answerHtml = (q.parts && q.parts.length && q.partsAnswers)
          ? subPartsAnswerHtml(q)
          : `<span style="color:var(--success);">✓ ${escapeHtml(q.answer || '')}</span>`;
      }
      const sharedTag = t.key === 'choice' && isClozeGroup(q)
        ? `<span class="shared-note">🧩 完型填空 · 共 ${q.subs.length} 空（整组算一道题）</span> `
        : isShared
        ? `<span class="shared-note">🔗 共用选项题 · 共 ${q.subs.length} 小题（整组算一道题）</span> `
        : q.shared
        ? `<span class="shared-note">🔗 共用选项题${q.shared.subNo ? ' · 小题 ' + escapeHtml(q.shared.subNo) : ''}${q.shared.groupSize ? ' · 共 ' + q.shared.groupSize + ' 小题' : ''}</span> `
        : '';
      const optHtml = t.key === 'choice' && (q.options || []).length
        ? `<div style="font-size:.82rem;color:var(--text-secondary);margin-top:4px;">${(q.options || []).map((o, i) => `${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i] || ''}. ${escapeHtml(normOptionText(o))}`).join('　')}</div>`
        : '';
      questionsHtml += `
        <div class="qv-question">
          <span class="qv-q-type ${t.cls}">${questionTypeLabel(t.key, q)}${q.understandOnly ? ' (了解)' : ''}</span>
          ${sharedTag}${q.num ? `<span style="font-size:.72rem;color:var(--text-muted);">原题号 ${escapeHtml(q.num)}</span>` : ''}
          <div class="qv-q-text">${escapeHtml(q.text)}</div>
          ${optHtml}
          <div class="qv-q-answer">${answerHtml}</div>
          ${q.explanation ? `<div style="font-size:.78rem;color:var(--text-muted);margin-top:4px;">💡 ${escapeHtml(q.explanation)}</div>` : ''}
        </div>`;
    }
  }
  const overlay = document.createElement('div');
  overlay.className = 'qv-overlay';
  overlay.id = 'qvOverlay';
  const drillMeta = kp.drill
    ? (() => { const s = drillGroupStats(kp); return `练习组 · ${s.total} 题 · ${s.rounds ? `已刷 ${s.rounds} 轮` : '还没刷过'}${s.wrong ? ` · 错题 ${s.wrong}` : ''}`; })()
    : `${escapeHtml(kp.tags?.join(' · ') || '')} · ${levelLabel(kp.currentLevel)}${kp.currentLevel === 'mastered' ? ` · 复习 ${kp.reviewInterval || proj().reviewIntervalDays || DEFAULT_REVIEW_DAYS} 天` : ''} · <span class="${weightLabel(kp).cls}">${weightLabel(kp).emoji} ${weightLabel(kp).text}</span>`;
  overlay.innerHTML = `
    <div class="qv-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <h3 style="margin:0;">🔍 ${escapeHtml((kp.content||'').slice(0, 50))}${(kp.content||'').length > 50 ? '...' : ''}</h3>
        <div style="display:flex;gap:8px;">
          ${kp.drill
            ? `<button class="btn btn-sm btn-primary" onclick="document.getElementById('qvOverlay').remove();startDrill('${kp.id}','seq')">▶ 练这组</button>`
            : `<button class="btn btn-sm" id="qvRegenBtn" onclick="regenerateKP('${kp.id}')">🔄 重新出题</button>`}
          <button class="btn btn-sm" onclick="document.getElementById('qvOverlay').remove()">✕ 关闭</button>
        </div>
      </div>
      <p style="font-size:.78rem;color:var(--text-muted);margin-bottom:12px;">${drillMeta}</p>
      ${questionsHtml || '<p style="color:var(--text-muted);">该知识点暂无题目</p>'}
    </div>`;
  document.body.appendChild(overlay);
  overlay.onclick = function(e) { if (e.target === overlay) overlay.remove(); };
}

// 给导入时没给答案的题补上答案，补完这道题就能正常刷了
function saveMissingAnswer(kpId, type, qId) {
  const kp = proj().kps.find(k => k.id === kpId);
  if (!kp) return;
  const q = ((kp.questions || {})[type] || []).find(x => x.id === qId);
  if (!q) return;
  const el = document.getElementById('qvAns-' + qId);
  const val = el ? el.value.trim() : '';
  if (!val) { toast('答案不能为空', 'error'); return; }

  if (type === 'choice') {
    const opts = (q.options || []).map(normOptionText);
    if (isSharedGroup(q)) {
      // 共用选项题：整组一起补，填 "(1)A (2)B (3)C" 这种写法
      const arr = parseSharedAnswerString(val, q.subs.length);
      if (!arr.length || arr.some(x => !x)) { toast('要按小题顺序写全，例如 (1)A (2)B (3)C', 'error'); return; }
      // 字母换成共用选项的原文，和抽取入库时的写法保持一致
      q.subs.forEach((s, i) => {
        const idx = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(String(arr[i] || '').toUpperCase());
        s.answer = (idx >= 0 && opts[idx]) ? opts[idx] : arr[i];
      });
      q.answer = sharedAnswerString(q);
      q.multi = false;
    } else {
      const letters = val.replace(/[\s,，、；;．.\-]/g, '').toUpperCase();
      if (/^[A-Z]{2,}$/.test(letters)) {
        // 多选题：填 ABC / A、C 这种字母串
        const texts = letters.split('').map(l => opts[l.charCodeAt(0) - 65]).filter(Boolean);
        if (texts.length !== letters.length) { toast('字母超出了选项范围', 'error'); return; }
        q.answer = texts.join('；');
        q.multi = true;
      } else {
        const norm = normalizeForMatch(val);
        let hit = opts.find(o => normalizeForMatch(o) === norm);
        if (!hit && /^[A-Za-z]$/.test(val)) hit = opts[val.toUpperCase().charCodeAt(0) - 65];
        if (!hit) { toast('答案要写选项原文，或填 A/B/C…（多选填 ABC）', 'error'); return; }
        q.answer = hit;
        q.multi = false;
      }
    }
  } else if (type === 'fill_blank') {
    q.answer = val;
    const blankCount = (String(q.text).match(/____|＿＿/g) || []).length;
    if (blankCount > 1) {
      const parts = val.split(/[；;、,，]/).map(s => s.trim()).filter(Boolean);
      q.blanks = parts.length === blankCount ? parts : null;
    }
  } else {
    q.answer = val;
    if (!q.keywords || !q.keywords.length) {
      q.keywords = val.split(/[，。；、,;]/).map(s => s.trim()).filter(s => s.length >= 2 && s.length <= 20).slice(0, 5);
    }
  }

  q.needsAnswer = false;
  if (isPendingKP(kp)) kp.currentLevel = getLevelOrder(kp)[0] || 'choice';
  saveData(data);
  viewKPQuestions(kpId);
  renderBank(); renderStudy(); updateTopBar();
  toast('答案已补上，这道题可以正常刷了', 'success');
}

// 单条知识点重生成：只替换题目，保留原文，进度归零
async function regenerateKP(kpId) {
  const p = proj();
  const kp = (p.kps || []).find(k => k.id === kpId);
  if (!kp) return;
  if (!confirm('重新生成这条知识点的题目？\n\n会调用一次 API，覆盖现有题目，并把它的刷题进度重置到第一级。')) return;
  const btn = document.getElementById('qvRegenBtn');
  if (btn) { btn.disabled = true; btn.textContent = '生成中...'; }
  try {
    const result = await callDeepSeekAPI(
      '请只为下面这一条知识点出题，knowledge_points 数组里只放这一条，不要拆分也不要合并：\n\n' + kp.content,
      null
    );
    const checked = validateAndRepair(parseAIResult(result));
    if (!checked.kps.length) throw new Error('生成结果未通过质检，请重试一次');
    const nk = checked.kps[0];
    kp.questions = nk.questions;
    if (nk.tags && nk.tags.length) kp.tags = nk.tags;
    kp.currentLevel = (getLevelOrder(kp) || ['choice'])[0];
    kp._peakLevel = null;
    kp.hidden = false;
    kp.killedAt = null;
    kp.masteredAt = null;
    kp.inWrongBook = false;
    kp.wrongCycles = 0;
    kp.weight = 100;
    kp._wasCorrectBefore = false;
    saveData(data);
    const overlay = document.getElementById('qvOverlay');
    if (overlay) overlay.remove();
    renderBank(); renderStudy(); updateTopBar();
    const total = kp.questions.choice.length + kp.questions.fill_blank.length + kp.questions.short_answer.length;
    toast('已重新生成 ' + total + ' 道题，进度已重置', 'success');
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = '🔄 重新出题'; }
    toast('重生成失败：' + e.message, 'error');
  }
}

function renderKPTypeProgress(kp) {
  const container = document.getElementById('kpTypeProgress');
  if (!container) return;
  const order = ['choice', 'fill_blank', 'short_answer'];
  const labels = { choice: '选择', fill_blank: '填空', short_answer: '简答' };
  const currentIdx = order.indexOf(kp.currentLevel);
  let html = '';
  for (let i = 0; i < order.length; i++) {
    const lvl = order[i];
    const qs = answerableQs(kp.questions[lvl]);
    // 简答阶段排除仅了解题目
    const eligible = lvl === 'short_answer' ? qs.filter(q => !q.understandOnly) : qs;
    const hasQs = eligible.length > 0;
    if (!hasQs) {
      html += `<span class="kp-type-step none">${labels[lvl]} —</span>`;
    } else if (i < currentIdx) {
      // 已过去的阶段 — 始终显示完成
      html += `<span class="kp-type-step done">${labels[lvl]} ✓</span>`;
    } else if (i === currentIdx) {
      // 当前阶段 — 显示实时进度
      const done = eligible.filter(q => (q.streak || 0) >= getReq(kp)).length;
      html += `<span class="kp-type-step current">${labels[lvl]} ${done}/${eligible.length}</span>`;
    } else {
      // 未来阶段
      html += `<span class="kp-type-step">${labels[lvl]}</span>`;
    }
    if (i < order.length - 1) html += '<span style="color:var(--text-muted);opacity:.3;">→</span>';
  }
  container.innerHTML = html;
}

function refreshQuestionStats() {
  // Immediately update the displayed streak/progress after answering
  const kp = data.currentKP;
  const q = data.currentQuestion;
  if (!kp || !q) return;
  const req = getReq(kp); const qStreak = q.streak || 0;
  const levelQs = kp.questions[kp.currentLevel] || [];
  const eligibleLvlQs = kp.currentLevel === 'short_answer' ? levelQs.filter(q => !q.understandOnly) : levelQs;
  const levelQCount = eligibleLvlQs.length;
  const doneCount = eligibleLvlQs.filter(q => (q.streak || 0) >= req).length;
  document.getElementById('qLevel').textContent = `本题连对 ${qStreak}/${req} · 本题型进度 ${doneCount}/${levelQCount}`;
  renderKPTypeProgress(kp);
}

function updateKPButtons() {
  const kp = data.currentKP;
  const q = data.currentQuestion;
  // Understand button — per-question state
  const uBtn = document.getElementById('qpUnderstandBtn');
  const uTip = document.getElementById('qpUnderstandTip');
  const wrap = document.getElementById('qpUnderstandWrap');
  if (!kp || !uBtn) return;
  wrap.style.display = '';
  if (q && q.understandOnly) {
    uBtn.classList.add('flagged');
    uTip.textContent = '本题已标为仅了解，点击取消';
  } else {
    uBtn.classList.remove('flagged');
    uTip.textContent = '标本题为了解型（跳过简答）';
  }
  // Star button
  const sBtn = document.getElementById('qpStarBtn');
  const sTip = document.getElementById('qpStarTip');
  if (kp.inWrongBook) {
    sBtn.classList.add('starred');
    sBtn.textContent = '★';
    sTip.textContent = `错题本中${kp.wrongCycles > 0 ? ' (已攻克' + kp.wrongCycles + '次)' : ''}，点击移出`;
  } else {
    sBtn.classList.remove('starred');
    sBtn.textContent = '☆';
    sTip.textContent = '加入错题本';
  }
}

function reportBadQuestion() {
  const kp = data.currentKP;
  const q = data.currentQuestion;
  if (!kp || !q) return;

  // 选择题：弹出选项面板让用户重新指定正确答案
  if (q.type === 'choice' && q.options && q.options.length > 0) {
    showAnswerCorrectionPanel(q, kp);
    return;
  }

  // 非选择题：直接跳过
  q.streak = getReq(kp);
  saveData(data);
  refreshQuestionStats();
  toast('已记录反馈，该题不会再次出现', 'info');
  nextQuestion();
}

function showAnswerCorrectionPanel(q, kp) {
  // 撤销之前的错误惩罚（如果有的话）
  if (q._preWrongWeight !== undefined) {
    proj().stats.count--;
    proj().stats.attempts--;
    kp.weight = q._preWrongWeight;
    delete q._preWrongWeight;
  }
  delete q._userChoice;

  // 共用选项题：逐小题改答案
  if (isSharedGroup(q)) { showSharedCorrectionPanel(q, kp); return; }

  // 去掉选项的字母前缀，展示纯文本
  const stripped = q.options.map(opt => opt.replace(/^[A-Za-z][\.．\、\)）]\s*/, '').trim());
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  // 替换反馈内容和操作区，展示纠正面板
  const fb = document.getElementById('feedback');
  fb.className = 'feedback show';
  fb.style.background = '#fef3c7'; fb.style.color = '#92400e'; fb.style.border = '1px solid #fcd34d';
  fb.innerHTML = '<strong>⚠️ 请选择本题的正确答案：</strong>';

  const optList = document.getElementById('optionsList');
  optList.innerHTML = '';
  optList.style.display = '';
  stripped.forEach((content, i) => {
    const btn = document.createElement('button');
    btn.className = 'option-btn';
    btn.style.opacity = '1'; btn.style.pointerEvents = 'auto';
    btn.innerHTML = `<span class="opt-letter">${letters[i]}</span><span>${escapeHtml(content)}</span>`;
    btn.onclick = () => applyAnswerCorrection(q, kp, content);
    optList.appendChild(btn);
  });

  document.getElementById('postActions').style.display = 'none';
  document.getElementById('selfAssess').className = 'self-assess';
}

function applyAnswerCorrection(q, kp, correctContent) {
  // 真正修正答案键
  q.answer = correctContent;
  // 预设 streak 使 processAnswer(true) 恰好达到连对要求
  q.streak = getReq(kp) - 1;
  processAnswer(true, false, 'full');
  saveData(data);
  updateTopBar();
  toast('已修正答案键并记为答对，感谢反馈', 'success');
  nextQuestion();
}

// 共用选项题纠错：每个小题一个下拉，改完保存
function showSharedCorrectionPanel(q, kp) {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const opts = (q.options || []).map(normOptionText);
  const fb = document.getElementById('feedback');
  fb.className = 'feedback show';
  fb.style.background = '#fef3c7'; fb.style.color = '#92400e'; fb.style.border = '1px solid #fcd34d';
  fb.innerHTML = '<strong>⚠️ 请核对每个小题的正确答案：</strong>';

  const optList = document.getElementById('optionsList');
  optList.style.display = '';
  let html = '<div class="shared-opts">' + opts.map((o, i) => `
      <div class="shared-opt-line"><span class="shared-opt-letter">${letters[i]}</span><span>${escapeHtml(o)}</span></div>`
  ).join('') + '</div>';
  q.subs.forEach((s, i) => {
    const cur = sharedSubAnswerIdx(q, s);
    html += `<div class="shared-sub">
      <div class="shared-sub-text">${escapeHtml((s.subNo || ('(' + (i + 1) + ')')) + ' ' + (s.text || ''))}</div>
      <select id="sharedFix-${i}" style="padding:6px 10px;border:2px solid var(--border);border-radius:var(--radius-sm);font-size:.85rem;max-width:100%;">
        <option value="">— 未定 —</option>` +
      opts.map((o, k) => `<option value="${letters[k]}" ${k === cur ? 'selected' : ''}>${letters[k]}. ${escapeHtml(o)}</option>`).join('') +
      `</select></div>`;
  });
  html += `<div class="btn-row" style="margin-top:10px;">
      <button class="btn btn-primary" onclick="applySharedCorrection()">保存并记为答对</button>
      <button class="btn btn-ghost" onclick="nextQuestion()">跳过这题</button>
    </div>`;
  optList.innerHTML = html;
  document.getElementById('postActions').style.display = 'none';
  document.getElementById('selfAssess').className = 'self-assess';
}

function applySharedCorrection() {
  const kp = data.currentKP;
  const q = data.currentQuestion;
  if (!kp || !q || !isSharedGroup(q)) return;
  q.subs.forEach((s, i) => {
    const el = document.getElementById('sharedFix-' + i);
    if (el && el.value) s.answer = el.value;
  });
  q.answer = sharedAnswerString(q);
  q.streak = getReq(kp) - 1;
  processAnswer(true, false, 'full');
  saveData(data);
  updateTopBar();
  toast('已修正各小题答案并记为答对，感谢反馈', 'success');
  nextQuestion();
}

function toggleWrongBookFromFeedback() {
  const kp = data.currentKP;
  if (!kp) return;
  kp.inWrongBook = !kp.inWrongBook;
  if (!kp.inWrongBook) { kp.wrongCycles = 0; }
  saveData(data);
  updateKPButtons();
  // Just toggle the link text (avoid rebuilding feedback)
  const links = document.querySelectorAll('#feedback span[onclick*=\"toggleWrongBookFromFeedback\"]');
  links.forEach(el => {
    el.style.color = kp.inWrongBook ? 'var(--warning)' : 'var(--text-muted)';
    el.textContent = kp.inWrongBook ? '★ 移出错题本' : '☆ 加入错题本';
  });
  toast(kp.inWrongBook ? '已加入错题本' : '已移出错题本', 'info');
}

function toggleOriginalKP() {
  const el = document.getElementById('originalKPContent');
  const btn = document.getElementById('origKPToggle');
  if (el && btn) {
    if (el.style.display === 'none') {
      el.style.display = '';
      btn.innerHTML = '📖 查看原知识点 ▴';
    } else {
      el.style.display = 'none';
      btn.innerHTML = '📖 查看原知识点 ▾';
    }
  }
}


function printWrongbook() {
  const wrongKPs = proj().kps.filter(k => k.inWrongBook && !k.hidden);
  if (wrongKPs.length === 0) { toast('错题本中没有可打印的内容', 'error'); return; }
  let lines = [];
  wrongKPs.forEach((kp, i) => {
    lines.push('========================================');
    lines.push('【知识点 ' + (i + 1) + '】' + (kp.content || kp.tags.join(' · ')));
    if (kp.tags && kp.tags.length) lines.push('标签：' + kp.tags.join(', '));
    lines.push('');
    ['choice', 'fill_blank', 'short_answer'].forEach(lvl => {
      const qs = kp.questions[lvl] || [];
      if (qs.length === 0) return;
      const lvlName = {choice: '选择题', fill_blank: '填空题', short_answer: '简答题'}[lvl];
      qs.forEach((q, qi) => {
        lines.push('【' + lvlName + ' ' + (qi + 1) + '】' + q.text);
        if (lvl === 'choice' && q.options) {
          q.options.forEach(o => lines.push('  ' + o));
        }
        lines.push('答案：' + (Array.isArray(q.blanks) ? q.blanks.join('、') : Array.isArray(q.answer) ? q.answer.join(', ') : q.answer));
        lines.push('');
      });
    });
  });
  const content = lines.join('\n');
  const w = window.open('', '_wrongbook_print');
  w.document.write('<pre style="font-family:inherit;white-space:pre-wrap;max-width:720px;margin:0 auto;padding:20px;line-height:1.8;font-size:14px;">' + content.replace(/</g, '&lt;') + '</pre><script>window.onload=function(){window.print();}<\/script>');
  w.document.close();
  toast('已生成' + wrongKPs.length + '个错题知识点的打印页面，可保存为 PDF', 'success');
}

function nextQuestion() {
  // 简答题自评面板未操作时，默认按答错记录
  const q = data.currentQuestion;
  if (q && q._pendingSelfAssess) {
    q._pendingSelfAssess = false;
    processAnswer(false, false);
  }
  renderStudy();
}

function killCurrent() {
  if (!data.currentKP) return;
  killKP(data.currentKP.id);
  renderBank();
  renderStudy();
}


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
  const answerable = all.filter(x => !x.q.needsAnswer);
  const wrong = answerable.filter(x => x.q.lastWrong).length;
  const partial = answerable.filter(x => !x.q.lastWrong && x.q.lastPartial).length;
  // 已作答（已见过）：至少做过一遍；已掌握：最近一次作答全对，达到标准
  const seen = answerable.filter(x => (x.q.tries || 0) > 0).length;
  const mastered = answerable.filter(x => (x.q.tries || 0) > 0 && !x.q.lastWrong && !x.q.lastPartial).length;
  const untried = answerable.length - seen;
  return { total: all.length, pending, wrong, partial, tried: seen, seen, mastered, untried, rounds: kp.drillRounds || 0 };
}

// ── 列表 ──
function renderDrillList() {
  const box = document.getElementById('drillList');
  if (!box) return;
  renderPaperHist();
  const groups = drillGroups();
  if (groups.length === 0) {
    box.innerHTML = `<p style="text-align:center;color:var(--text-muted);padding:24px;">还没有练习组。<br>到「题库」页用「📥 导入已有题目」导入后，这里就会出现。</p>`;
    return;
  }
  box.innerHTML = groups.map(kp => {
    const s = drillGroupStats(kp);
    const hist = (kp.examHistory || []);
    const lastExam = hist.length ? hist[hist.length - 1] : null;
    const snap = drillSavedSession(kp.id, 'seq');
    const prog = drillSnapProgress(snap);
    const resumeDone = prog.done;
    const resumeQty = prog.total;
    const answerableTotal = Math.max(0, s.total - s.pending);
    const badges = [
      `${s.total} 题`,
      `<span title="已作答（做过至少一遍）：已完成首轮作答">已作答 ${s.seen}/${answerableTotal}（完成首轮）</span>`,
      `<span title="已掌握（最近一次作答全对）：已达到全对标准">已掌握 ${s.mastered}/${answerableTotal}（全对达标）</span>`,
      s.rounds ? `已刷 ${s.rounds} 轮` : '还没刷过',
      s.wrong ? `<span style="color:var(--danger);">错题 ${s.wrong}</span>` : '',
      s.partial ? `<span style="color:var(--warning);">部分对 ${s.partial}</span>` : '',
      s.pending ? `<span class="ex-badge pending">待补答案 ${s.pending}</span>` : '',
      lastExam ? `上次模考 ${fmtScore(lastExam.score)}/${fmtScore(lastExam.full)} 分` : ''
    ].filter(Boolean).join(' · ');
    const startTitle = resumeDone > 0
      ? `接着上次的进度（本轮已过 ${resumeDone}/${resumeQty} 题）往下练；想从第 1 题重来，进练习后点「↺ 从头」`
      : '按熟练度顺序刷这一组：上次错的先出现，没做过的其次，全对的放最后';
    const startLabel = resumeDone > 0 ? `▶ 接着练（${resumeDone}/${resumeQty}）` : '▶ 练这组';
    return `
      <div class="drill-item">
        <div class="drill-info">
          <div class="drill-title">${escapeHtml(kp.content || '练习组')}</div>
          <div class="drill-meta">${badges}</div>
        </div>
        <div class="drill-btns">
          <button class="btn btn-sm btn-primary" onclick="startDrill('${kp.id}','seq')" title="${startTitle}">${startLabel}</button>
          <button class="btn btn-sm" onclick="startExam('${kp.id}')" title="整份原题重做：计时、交卷、算总分">📝 模拟考试</button>
          ${s.wrong ? `<button class="btn btn-sm btn-ghost" onclick="startDrill('${kp.id}','wrong')" title="只刷这一组里做错过的题">🔁 只练错题</button>` : ''}
          ${(s.wrong + s.partial) ? `<button class="btn btn-sm btn-ghost" onclick="startDrill('${kp.id}','weak')" title="只刷做错或没全对的题，全对的跳过">🎯 只练没全对的</button>` : ''}
          <button class="btn btn-sm btn-ghost" onclick="startDrill('${kp.id}','random')" title="打乱题目顺序再刷，防止靠位置记住答案">🔀 乱序</button>
          <button class="btn btn-sm btn-ghost" onclick="viewKPQuestions('${kp.id}')" title="查看这一组所有题目和参考答案">查看题目</button>
          <button class="btn btn-sm btn-ghost" style="color:var(--danger);" onclick="deleteKP('${kp.id}')" title="把这一组连同题目、进度一起删掉，不可恢复">🗑</button>
        </div>
      </div>`;
  }).join('');
}

// ── 开始一轮 ──
// 熟练度分层：0 上次做错 → 1 上次没全对 → 2 还没做过 → 3 上次全对
// 「没做过」不算「会了」：排在会的前面，否则只刷了一半也会被当成全掌握
function drillTierRank(q) {
  if (!q) return 2;
  if (q.lastWrong) return 0;
  if (q.lastPartial) return 1;
  if (!((q.tries || 0) > 0)) return 2;
  return 3;
}

function drillSortByTier(list) {
  return list.map((x, i) => ({ x, i }))
    .sort((a, b) => (drillTierRank(a.x.q) - drillTierRank(b.x.q)) || (a.i - b.i))
    .map(o => o.x);
}

// ── 练习进度存档：退出 / 关掉页面后，下次点「接着练」从上次那一题往下走 ──
function drillSessionMap() {
  const p = proj();
  if (!p.drillSessions || typeof p.drillSessions !== 'object' || Array.isArray(p.drillSessions)) p.drillSessions = {};
  return p.drillSessions;
}

function drillSessionKey(kpId, mode) {
  return String(kpId) + '|' + (mode || 'seq');
}

function drillSavedSession(kpId, mode) {
  return drillSessionMap()[drillSessionKey(kpId, mode)] || null;
}

// 把当前这一轮压成纯数据（题目按 id 记，别存整道题）
function drillSessionSnapshot(st) {
  if (!st || !Array.isArray(st.list) || !st.list.length) return null;
  return {
    kpId: st.kpId,
    mode: st.mode || 'seq',
    ids: st.list.map(x => ({ id: x.q && x.q.id, type: x.type, retry: !!x.retry, orig: x.orig })),
    idx: st.idx || 0,
    answered: !!st.answered,
    covered: (st.covered || []).slice(),
    wrongIds: (st.wrongIds || []).slice(),
    partialIds: (st.partialIds || []).slice(),
    baseCount: st.baseCount || st.list.length,
    retries: st.retries || 0,
    savedAt: Date.now()
  };
}

// 存档里的本轮进度：done 是"过掉的不同的题"，total 是这一轮要过的题数（重做不算）
function drillSnapProgress(snap) {
  const ids = (snap && Array.isArray(snap.ids)) ? snap.ids : [];
  const total = Number(snap && snap.baseCount) || ids.filter(x => !x.retry).length;
  let done = 0;
  if (snap && Array.isArray(snap.covered)) {
    done = snap.covered.length;
  } else if (ids.length) {
    // 老存档没存 covered：按停下的位置往前数还没重做的题
    const upto = Math.max(0, Math.min(Number(snap.idx) || 0, ids.length - 1)) + (snap.answered ? 1 : 0);
    done = ids.slice(0, upto).filter(x => !x.retry).length;
  }
  return { done, total };
}

// 存档 → 可继续的练习状态；题目对不上（重新导入过、题被删）就返回 null
function drillSessionRestore(snap, kp) {
  if (!snap || !kp || !Array.isArray(snap.ids) || !snap.ids.length) return null;
  const byId = new Map();
  ['choice', 'fill_blank', 'short_answer'].forEach(t => {
    (kp.questions[t] || []).forEach(q => { if (q && q.id) byId.set(q.id, { type: t, q }); });
  });
  const list = [];
  for (let i = 0; i < snap.ids.length; i++) {
    const it = snap.ids[i] || {};
    const hit = byId.get(it.id);
    if (!hit) return null;
    list.push({ type: hit.type, q: hit.q, retry: !!it.retry, orig: typeof it.orig === 'number' ? it.orig : i });
  }
  const last = list.length - 1;
  const rawIdx = Math.max(0, Math.min(Number(snap.idx) || 0, last));
  const startIdx = snap.answered ? Math.min(rawIdx + 1, last) : rawIdx;
  return {
    kpId: kp.id,
    mode: snap.mode || 'seq',
    list,
    idx: startIdx,
    covered: Array.isArray(snap.covered) ? snap.covered.slice() : [],
    wrongIds: Array.isArray(snap.wrongIds) ? snap.wrongIds.slice() : [],
    partialIds: Array.isArray(snap.partialIds) ? snap.partialIds.slice() : [],
    answered: false,
    baseCount: snap.baseCount || list.length,
    retries: Number(snap.retries) || 0,
    resumed: true,
    resumeAt: (typeof list[rawIdx].orig === 'number' ? list[rawIdx].orig : rawIdx) + 1
  };
}

function drillSaveProgress(persist) {
  const st = drillState;
  if (!st) return;
  const snap = drillSessionSnapshot(st);
  if (!snap) return;
  drillSessionMap()[drillSessionKey(st.kpId, st.mode)] = snap;
  if (persist !== false) saveData(data);
}

function drillDropProgress(kpId, mode) {
  const m = drillSessionMap();
  if (mode) { delete m[drillSessionKey(kpId, mode)]; return; }
  const head = String(kpId) + '|';
  Object.keys(m).forEach(k => { if (k.indexOf(head) === 0) delete m[k]; });
}

// 真做过题才算有进度（刚打开又退出，不留档）
function drillHasProgress(st) {
  if (!st || st.finished) return false;
  return st.idx > 0 || !!st.answered || (st.wrongIds || []).length > 0 || (st.partialIds || []).length > 0;
}

function startDrill(kpId, mode, opts) {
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
  const m = mode || 'seq';
  const fresh = !!(opts && opts.fresh);
  if (fresh) drillDropProgress(kpId, m);

  // 上次没练完：接着上次那一题（题目对不上就把旧档作废，按新题重来）
  if (!fresh) {
    const snap = drillSavedSession(kpId, m);
    if (snap) {
      const resumed = drillSessionRestore(snap, kp);
      if (resumed) {
        drillState = resumed;
        showDrillCard();
        renderDrillQuestion();
        return;
      }
      drillDropProgress(kpId, m);
    }
  }

  let list = drillAnswerable(kp);
  if (m === 'wrong') list = list.filter(x => x.q.lastWrong);
  if (m === 'weak') list = list.filter(x => x.q.lastWrong || x.q.lastPartial);
  if (list.length === 0) {
    toast(m === 'wrong' ? '这组没有错题' : m === 'weak' ? '这组没有没全对的题' : '这组还没有能刷的题（可能都待补答案）', 'error');
    return;
  }
  if (m === 'random') shuffle(list);
  else if (m === 'seq') list = drillSortByTier(list);
  // 题号在开轮时定死：重做题沿用原题号，不会把"第几题"顶乱
  list.forEach((x, i) => { x.orig = i; });
  drillState = { kpId, list, idx: 0, mode: m, wrongIds: [], partialIds: [], answered: false, baseCount: list.length, retries: 0, covered: [] };
  showDrillCard();
  renderDrillQuestion();
}

// 清掉这次进度，从第 1 题重来
function drillRestart() {
  const st = drillState;
  if (!st) return;
  drillDropProgress(st.kpId, st.mode);
  startDrill(st.kpId, st.mode, { fresh: true });
}

function exitDrill() {
  if (drillHasProgress(drillState)) drillSaveProgress();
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
  paperHistShow(false);
}

function showDrillDone() {
  document.getElementById('drillListCard').style.display = 'none';
  document.getElementById('drillCard').style.display = 'none';
  document.getElementById('drillDone').style.display = '';
  paperHistShow(false);
}

function drillKp() {
  return drillState ? proj().kps.find(k => k.id === drillState.kpId) : null;
}

// 练习也防「记位置」：每道题第一次出现时把选项重排一份视图，
// 渲染、判分、显示答案都用视图，熟练度仍记在原题上（题库本身一个字都不改）。
// 视图挂在列表项上：同一题在这一轮里顺序固定，重做那一遍才换新顺序。
// 题组（共用选项/完型）按小题下标判分、判断题只有两项，都原样不动。
function drillViewOf(cur) {
  if (!cur || !cur.q) return null;
  if (!('view' in cur)) cur.view = paperShuffleView(cur.q) || null;
  return cur.view || cur.q;
}

function renderDrillQuestion() {
  const st = drillState;
  const kp = drillKp();
  if (!st || !kp) { exitDrill(); return; }
  const cur = st.list[st.idx];
  const q = cur.q;
  const view = drillViewOf(cur);
  const total = st.baseCount || st.list.length;
  const done = (st.covered || []).length;
  const pct = total ? Math.round(done / total * 100) : 0;
  const origNo = (typeof cur.orig === 'number' ? cur.orig : st.idx) + 1;
  const posText = cur.retry ? `↻ 重做 · 原第 ${origNo} 题` : `第 ${origNo} 题`;
  const modeText = st.mode === 'wrong' ? ' · 只练错题' : st.mode === 'random' ? ' · 乱序' : st.mode === 'weak' ? ' · 只练没全对的' : '';

  document.getElementById('drillHead').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
      <div style="font-size:.82rem;color:var(--text-secondary);">
        <strong>${escapeHtml(kp.content || '练习组')}</strong>
        · <span class="${cur.retry ? 'drill-pos-retry' : ''}">${posText}</span>
        · <span id="drillProgText">本轮进度 ${done}/${total}</span>${modeText}
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn btn-sm btn-ghost" onclick="drillRestart()" title="清掉这次进度，从第 1 题重新开始">↺ 从头</button>
        <button class="btn btn-sm btn-ghost" onclick="exitDrill()">退出练习</button>
      </div>
    </div>
    <div class="progress-bar drill-bar" id="drillProgBar" title="本轮已过 ${done} 题，共 ${total} 题（答错的题会隔几道插回来重做，不重复占名额）"><div class="progress-fill" id="drillProgFill" style="width:${pct}%"></div></div>
    ${st.resumed ? `<div style="font-size:.78rem;color:var(--text-muted);margin-top:6px;">⏸ 接着上次的进度往下练（上次停在第 ${st.resumeAt} 题）</div>` : ''}`;

  const fb = document.getElementById('drillFeedback');
  fb.className = 'feedback';
  fb.innerHTML = '';
  fb.style.display = 'none';
  document.getElementById('drillActions').innerHTML = '';

  // 题目主体与模拟作业共用同一套渲染（16-exam.js 的 questionBodyHtml），只是处理函数前缀不同
  if (q.type === 'choice' && (isSharedGroup(q) || isClozeGroup(q))) q._drillSharedPicked = new Array(q.subs.length).fill(-1);
  document.getElementById('drillBody').innerHTML = questionBodyHtml(view, { ns: 'drill', kp });
  st.answered = false;

  const firstInput = document.querySelector('#drillBody input, #drillBody textarea');
  if (firstInput) {
    firstInput.focus();
    document.querySelectorAll('#drillBody input').forEach(inp => {
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); drillSubmit(); } });
    });
  }
}

// 答完一题就把题头的进度推一格（重做不算新题）
function updateDrillProgressUi() {
  const st = drillState;
  if (!st) return;
  const total = st.baseCount || st.list.length;
  const done = (st.covered || []).length;
  const txt = document.getElementById('drillProgText');
  if (txt) txt.textContent = `本轮进度 ${done}/${total}`;
  const fill = document.getElementById('drillProgFill');
  if (fill) fill.style.width = (total ? Math.round(done / total * 100) : 0) + '%';
  const bar = document.getElementById('drillProgBar');
  if (bar) bar.title = `本轮已过 ${done} 题，共 ${total} 题（答错的题会隔几道插回来重做，不重复占名额）`;
}

// ── 作答 ──
// tier：'full' 全对 / 'partial' 部分对 / 'wrong' 全错
// 熟练度映射：全错 → 进错题 + 隔几道再插回来重做；部分对 → 进"没全对"列表，下一轮排前面；全对 → 不进任何列表
function drillRecord(q, isCorrect, tier) {
  const t = tier || (isCorrect ? 'full' : 'wrong');
  masteryRecord(q, t);   // 熟练度与全局统计：和模拟作业共用

  const st = drillState;
  if (st) {
    const cur = st.list[st.idx];
    // 本轮进度：只数"不同的题"，重做不重复占名额
    if (cur && !cur.retry && cur.orig !== undefined) {
      if (!Array.isArray(st.covered)) st.covered = [];
      if (!st.covered.includes(cur.orig)) st.covered.push(cur.orig);
    }
    const rm = id => {
      let i = st.wrongIds.indexOf(id); if (i >= 0) st.wrongIds.splice(i, 1);
      i = st.partialIds.indexOf(id); if (i >= 0) st.partialIds.splice(i, 1);
    };
    rm(q.id);
    if (t === 'wrong' && !st.wrongIds.includes(q.id)) st.wrongIds.push(q.id);
    if (t === 'partial' && !st.partialIds.includes(q.id)) st.partialIds.push(q.id);
    // 答错的题：隔几道再插回来重做（不是攒到最后统一做；同一题本轮只插一次）
    if (t === 'wrong' && cur && !cur.retry && !st.list.some(x => x.q === q && x.retry)) {
      st.list.splice(drillRetryPos(st.idx, st.list.length), 0, { type: cur.type, q, retry: true, orig: cur.orig });
      st.retries = (st.retries || 0) + 1;
    }
  }
  updateDrillProgressUi();
  // 已判分，题面里的「提交 / 我忘了」再留着只会误点，直接撤掉
  document.querySelectorAll('#drillBody .drill-submit-row').forEach(r => r.remove());
  // 答完才给「深度解析」（没作答就给等于剧透）
  if (typeof qaMount === 'function') qaMount(q);
  saveData(data);
  updateTopBar();
}

// 答错的题插回队列的位置：隔 2 道起，最多隔 8 道（题多时向后随机的范围也大些），快到队尾就落在队尾
function drillRetryGap(total) {
  const span = Math.max(2, Math.min(8, Math.round((total || 0) * 0.15)));
  return 2 + Math.floor(Math.random() * span);
}

function drillRetryPos(idx, total) {
  return Math.min(total, idx + 1 + drillRetryGap(total));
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
  if (t === 'wrong') html += `<div class="tier-note">答错了：这道题会隔几道插回来重做一次。</div>`;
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
  drillSaveProgress();
}

function drillChoose(letter) {
  const st = drillState;
  if (!st || st.answered) return;
  const cur = st.list[st.idx];
  const q = cur.q;
  const view = drillViewOf(cur);
  const opts = (view.options || []).map(normOptionText);
  const answerContent = normOptionText(view.answer);
  let correctIdx = opts.findIndex(o => o === answerContent);
  if (correctIdx === -1) {
    const al = String(view.answer || '').trim().charAt(0).toUpperCase();
    correctIdx = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(al);
  }
  const pickedIdx = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(letter);
  const isCorrect = correctIdx >= 0 && pickedIdx === correctIdx;

  document.querySelectorAll('#drillBody .option-btn').forEach(btn => {
    btn.disabled = true;
    const b = btn.getAttribute('data-letter');
    if (correctIdx >= 0 && 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[correctIdx] === b) btn.classList.add('correct');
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
    if (isForgot) {
      drillRecord(q, false);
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
    drillSaveProgress();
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
  const cur = st.list[st.idx];
  const q = cur.q;
  const view = drillViewOf(cur);
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const opts = (view.options || []).map(normOptionText);
  const correctTexts = multiAnswerTexts(view);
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

  // 选项顺序已经打乱，说字母反而误导，直接报答案原文
  const shown = correctTexts.length ? correctTexts.join('；') : (view.answer || q.answer || '');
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
  q._drillSharedPicked[subIdx] = already ? -1 : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(letter);
}

function drillSubmitShared(isForgot) {
  const st = drillState;
  if (!st || st.answered) return;
  const q = st.list[st.idx].q;
  if (!isSharedGroup(q)) return;
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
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
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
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

// 简答题自评：自评后再记账；自评题（含案例分析）本轮答对也再排一次强化记忆
function drillSelfAssess(ok) {
  const st = drillState;
  if (!st) return;
  const cur = st.list[st.idx];
  const q = cur.q;
  drillRecord(q, ok, ok ? 'full' : 'wrong');
  let reinforced = false;
  if (ok) {
    // 答对强化：只在第一次出现时插一次，强化那遍不再插，避免无限循环
    if (!cur.retry && !st.list.some(x => x.q === q && x.retry)) {
      st.list.splice(drillRetryPos(st.idx, st.list.length), 0, { type: cur.type, q, retry: true, orig: cur.orig });
      reinforced = true;
    }
  }
  drillSaveProgress(false);
  const last = st.idx >= st.list.length - 1;
  const fb = document.getElementById('drillFeedback');
  fb.className = 'feedback show ' + (ok ? 'correct' : 'wrong');
  fb.innerHTML = (ok ? '✅ 记为答对' : '❌ 记为答错') + ` · 这道题已做 ${q.tries || 0} 次，正确率 ${Math.round((q.correct || 0) / Math.max(1, q.tries || 1) * 100)}%`
    + (ok
      ? (reinforced ? '<div class="tier-note">答对了：这道题本轮会再出现一次，强化记忆。</div>' : '')
      : (cur && !cur.retry ? '<div class="tier-note">答错了：这道题会隔几道插回来重做一次。</div>' : ''));
  document.getElementById('drillActions').innerHTML = `
    <button class="btn btn-primary" onclick="drillNext()">${last ? '完成这一轮' : '下一题 →'}</button>`;
}

function drillNext() {
  const st = drillState;
  if (!st) return;
  if (st.idx < st.list.length - 1) {
    st.idx++;
    st.resumed = false;
    renderDrillQuestion();
    drillSaveProgress();
    return;
  }
  drillFinishRound();
}

// ── 一轮结束 ──
function drillFinishRound() {
  const st = drillState;
  const kp = drillKp();
  if (!st || !kp) { exitDrill(); return; }
  st.finished = true;
  drillDropProgress(kp.id, st.mode);   // 这一轮练完了，不留"接着练"的档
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
  if (retries) parts.push(`答错的隔几道插回来重做 ${retries} 次`);
  parts.push(wrongNow ? `还错 ${wrongNow} 道` : '没有全错的题');
  if (partialNow) parts.push(`部分对 ${partialNow} 道`);
  parts.push(`组内错题 ${s.wrong} 道`);
  const answerableTotal = Math.max(0, s.total - s.pending);
  box.innerHTML = `
    <h3 style="margin-bottom:8px;">🎉 这一轮刷完了</h3>
    <p style="color:var(--text-secondary);font-size:.9rem;margin-bottom:12px;">
      ${escapeHtml(kp.content || '练习组')} · 第 ${kp.drillRounds} 轮 · ${parts.join(' · ')}
    </p>
    <p style="color:var(--text-muted);font-size:.8rem;margin-bottom:12px;">本组进度：已作答 ${s.seen}/${answerableTotal}（完成首轮） · 已掌握 ${s.mastered}/${answerableTotal}（全对达标）。下一轮排序：错题 → 部分对 → 未作答 → 已掌握。</p>
    <div class="btn-row">
      <button class="btn btn-primary" onclick="startDrill('${kp.id}','seq')">🔁 再刷一遍</button>
      ${wrongNow ? `<button class="btn" onclick="startDrill('${kp.id}','wrong')">只练本轮错题（${wrongNow}）</button>` : ''}
      ${(wrongNow + partialNow) ? `<button class="btn" onclick="startDrill('${kp.id}','weak')">只练没全对的（${wrongNow + partialNow}）</button>` : ''}
      <button class="btn btn-ghost" onclick="startDrill('${kp.id}','random')" title="打乱题目顺序再刷一遍">🔀 乱序再刷</button>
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
  drillDropProgress(kpId);
  saveData(data);
  renderBank();
  renderDrillList();
  toast('练习记录已清零', 'info');
}

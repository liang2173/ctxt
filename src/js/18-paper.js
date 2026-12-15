// ──────────────────────────────────────
// 18. PAPER（随机组卷）
// 把多个练习组／知识点的题混在一起，按规则抽成一份卷子，交给 16 号考试引擎作答判分。
// 抽题全在本地算，不调用任何 API。
// ──────────────────────────────────────

// 配额面板的四个格子。题组类（共用选项、完型）归到「多选 / 题组」，整组仍算一道题
const PAPER_KINDS = [
  { key: 'single', label: '单选（含判断）' },
  { key: 'multi', label: '多选 / 题组' },
  { key: 'fill', label: '填空' },
  { key: 'short', label: '简答' }
];

function paperKindOf(q) {
  if (!q) return 'single';
  if (q.type === 'fill_blank') return 'fill';
  if (q.type === 'short_answer') return 'short';
  if (q.type === 'choice') {
    if (isSharedGroup(q) || isClozeGroup(q) || isMultiQuestion(q)) return 'multi';
    return 'single';
  }
  return 'single';
}

function paperQuotaTotal(cfg) {
  const q = cfg && cfg.quotas;
  if (!q) return 0;
  return PAPER_KINDS.reduce((s, k) => s + Math.max(0, Number(q[k.key]) || 0), 0);
}

// 抽中概率的权重。默认：没做过最高，做错次之，做对过最低
function paperWeight(q, mode) {
  if (mode === 'flat') return 1;
  const tried = (q.tries || 0) > 0;
  if (mode === 'wrong') {
    if (q.lastWrong) return 6;
    if (q.lastPartial) return 2.5;
    return tried ? 1 : 3;
  }
  if (q.lastWrong) return 2.6;
  if (q.lastPartial) return 1.8;
  return tried ? 1 : 3;
}

function paperWeightedOne(list, mode, rand) {
  if (!list || !list.length) return null;
  let total = 0;
  const ws = list.map(x => { const w = paperWeight(x.q, mode); total += w; return w; });
  if (total <= 0) return list[0];
  let r = rand() * total;
  for (let i = 0; i < list.length; i++) {
    r -= ws[i];
    if (r <= 0) return list[i];
  }
  return list[list.length - 1];
}

function paperShuffleArr(list, rand) {
  const a = (list || []).slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

// 抽题主函数（纯函数，rnd 可注入，方便单测）
// pool: [{ kpId, type, q }]；cfg: { count, quotas, weight, cover, shuffle }
function paperPick(pool, cfg, rnd) {
  const c = cfg || {};
  const rand = rnd || Math.random;
  const seen = Object.create(null);
  const out = [];
  const take = x => {
    if (!x || !x.q || seen[x.q.id]) return false;
    seen[x.q.id] = 1;
    out.push(x);
    return true;
  };
  const restOf = pred => pool.filter(x => !seen[x.q.id] && (!pred || pred(x)));
  const quotaTotal = paperQuotaTotal(c);

  if (quotaTotal > 0) {
    // 按题型配额：某类不够就把名额留给别的类其实做不到，缺了就少几题，面板会提示
    PAPER_KINDS.forEach(k => {
      let n = Math.max(0, Number((c.quotas || {})[k.key]) || 0);
      while (n-- > 0) {
        const hit = paperWeightedOne(restOf(x => paperKindOf(x.q) === k.key), c.weight, rand);
        if (!hit) break;
        take(hit);
      }
    });
  } else {
    const count = Math.max(1, Number(c.count) || 20);
    // 每个知识点先保 1 题，避免某一章整章漏掉
    if (c.cover) {
      const byKp = Object.create(null);
      pool.forEach(x => { (byKp[x.kpId] = byKp[x.kpId] || []).push(x); });
      Object.keys(byKp).forEach(kpId => {
        if (out.length >= count) return;
        const hit = paperWeightedOne(byKp[kpId], c.weight, rand);
        if (hit) take(hit);
      });
    }
    while (out.length < count) {
      const hit = paperWeightedOne(restOf(), c.weight, rand);
      if (!hit) break;
      take(hit);
    }
  }

  return c.shuffle === false ? out : paperShuffleArr(out, rand);
}

// 选项乱序：给一份「选项重排 + 答案改成文本」的副本用于渲染和判分，原题不动，记账仍写原题。
// 题组类按下标判分，不能乱；答案不是文本形式（只给字母）又对不上选项的，也不乱
function paperShuffleView(q, rnd) {
  const rand = rnd || Math.random;
  if (!q || q.type !== 'choice' || q.judge) return null;
  if (isSharedGroup(q) || isClozeGroup(q)) return null;
  const opts = (q.options || []).slice();
  if (opts.length < 3) return null;
  const texts = opts.map(normOptionText);
  const multi = isMultiQuestion(q);
  let answerText = '';

  if (multi) {
    const arr = multiAnswerTexts(q);
    if (!arr.length) return null;
    // 答案文本里若有分隔符，拼回去会被再拆开，干脆不乱序这道题
    if (arr.some(t => /[；;、,，]/.test(String(t)))) return null;
    if (arr.some(t => texts.indexOf(normOptionText(t)) < 0)) return null;
    answerText = arr.map(normOptionText).join('；');
  } else {
    const raw = String(q.answer || '').trim();
    let t = normOptionText(raw);
    if (texts.indexOf(t) < 0) {
      const L = raw.toUpperCase();
      if (/^[A-F]$/.test(L)) t = texts[L.charCodeAt(0) - 65] || '';
    }
    if (!t || texts.indexOf(t) < 0) return null;
    answerText = t;
  }

  const copy = Object.assign({}, q);
  copy.options = paperShuffleArr(opts, rand);
  copy.answer = answerText;
  if (multi) copy.multi = true;
  return copy;
}

// ── 数据：候选池、卷子存档 ──

// 有题的知识点／练习组。隐藏或斩杀过的组也列出来，由用户自己决定勾不勾
function paperScopes() {
  const out = [];
  (proj().kps || []).forEach(kp => {
    if (!kp || !kp.questions) return;
    const all = drillAllQuestions(kp);
    const ok = all.filter(x => x.q && !x.q.needsAnswer);
    if (!ok.length) return;
    out.push({
      kp,
      drill: !!kp.drill,
      list: ok,
      total: all.length,
      wrong: ok.filter(x => x.q.lastWrong).length,
      untried: ok.filter(x => !((x.q.tries || 0) > 0)).length
    });
  });
  return out;
}

function paperPool(kpIds) {
  const want = Array.isArray(kpIds) ? new Set(kpIds) : null;
  const out = [];
  paperScopes().forEach(s => {
    if (want && !want.has(s.kp.id)) return;
    s.list.forEach(x => out.push({ kpId: s.kp.id, kpTitle: s.kp.content || '', type: x.type, q: x.q }));
  });
  return out;
}

function paperList() {
  const p = proj();
  if (!Array.isArray(p.papers)) p.papers = [];
  return p.papers;
}

function paperFindQuestion(qid) {
  const kps = proj().kps || [];
  for (let i = 0; i < kps.length; i++) {
    const kp = kps[i];
    if (!kp || !kp.questions) continue;
    const types = ['choice', 'fill_blank', 'short_answer'];
    for (let t = 0; t < types.length; t++) {
      const arr = kp.questions[types[t]] || [];
      for (let j = 0; j < arr.length; j++) {
        if (arr[j] && arr[j].id === qid) return { type: types[t], q: arr[j], kpId: kp.id };
      }
    }
  }
  return null;
}

// ── 组卷面板 ──

let paperPanelSel = null;   // 勾选中的知识点 id 集合；null = 还没打开过
let paperPanelSeen = new Set();   // 上次打开面板时见过的组，用来把新导入的组自动勾上

function openPaperPanel() {
  const scopes = paperScopes();
  if (!scopes.length) { toast('题库里还没有能判分的题', 'error'); return; }
  if (!paperPanelSel) paperPanelSel = new Set();
  scopes.forEach(s => { if (!paperPanelSeen.has(s.kp.id)) paperPanelSel.add(s.kp.id); });
  paperPanelSeen = new Set(scopes.map(s => s.kp.id));
  renderPaperPanel();
}

function closePaperPanel() {
  const el = document.getElementById('paperOverlay');
  if (el) el.remove();
}

function paperSelClick(kpId, on) {
  if (!paperPanelSel) paperPanelSel = new Set();
  if (on) paperPanelSel.add(kpId); else paperPanelSel.delete(kpId);
  const el = document.getElementById('paperSelCount');
  if (el) el.textContent = paperPanelSel.size + ' / ' + paperScopes().length;
}

function paperPanelAll(onlyDrill) {
  paperPanelSel = new Set();
  paperScopes().forEach(s => { if (!onlyDrill || s.drill) paperPanelSel.add(s.kp.id); });
  document.querySelectorAll('#paperScopeList input[type=checkbox]').forEach(b => {
    b.checked = paperPanelSel.has(b.getAttribute('data-kp'));
  });
  const el = document.getElementById('paperSelCount');
  if (el) el.textContent = paperPanelSel.size + ' / ' + paperScopes().length;
}

function paperPanelQuotaMode() {
  const on = !!(document.getElementById('paperQuotaMode') || {}).checked;
  const q = document.getElementById('paperQuotaBox');
  const c = document.getElementById('paperCountBox');
  if (q) q.style.display = on ? '' : 'none';
  if (c) c.style.display = on ? 'none' : '';
}

function renderPaperPanel() {
  closePaperPanel();
  const scopes = paperScopes();
  const sel = paperPanelSel || new Set(scopes.map(s => s.kp.id));
  const totalPool = paperPool(Array.from(sel)).length;

  const rows = scopes.map(s => {
    const badges = [`${s.total} 题`, s.wrong ? `<span style="color:var(--danger);">错 ${s.wrong}</span>` : '', s.untried ? `没做 ${s.untried}` : '']
      .filter(Boolean).join(' · ');
    return `<label class="paper-scope-row">
      <input type="checkbox" data-kp="${s.kp.id}" ${sel.has(s.kp.id) ? 'checked' : ''} onclick="paperSelClick('${s.kp.id}', this.checked)">
      <span class="paper-scope-name">${s.drill ? '🎯' : '📘'} ${escapeHtml(s.kp.content || '未命名')}</span>
      <span class="paper-scope-meta">${badges}</span>
    </label>`;
  }).join('');

  const quotaInputs = PAPER_KINDS.map(k => `
    <label class="paper-quota-item">
      <span>${k.label}</span>
      <input type="number" id="paperQ_${k.key}" min="0" max="99" value="${k.key === 'single' ? 12 : k.key === 'multi' ? 3 : k.key === 'fill' ? 3 : 2}">
    </label>`).join('');

  const html = `
  <div class="qv-overlay" id="paperOverlay" onclick="if(event.target===this) closePaperPanel()">
    <div class="qv-card paper-card">
      <h3>🎲 随机组卷</h3>
      <p class="paper-note">从题库里抽题拼一份卷子，本地计算，不花 API 费用。交卷后只记对错与次数，不改晋级进度。</p>

      <div class="paper-sec">
        <div class="paper-sec-head">
          <span>抽题范围 · <span id="paperSelCount">${sel.size} / ${scopes.length}</span> · 共 ${totalPool} 题</span>
          <span class="paper-sec-btns">
            <button class="btn btn-sm btn-ghost" onclick="paperPanelAll(false)">全选</button>
            <button class="btn btn-sm btn-ghost" onclick="paperPanelAll(true)">只选练习组</button>
          </span>
        </div>
        <div class="paper-scope-list" id="paperScopeList">${rows}</div>
      </div>

      <div class="paper-sec">
        <div class="paper-sec-head">
          <span>题量</span>
          <label class="paper-inline"><input type="checkbox" id="paperQuotaMode" onchange="paperPanelQuotaMode()"> 按题型配额</label>
        </div>
        <div id="paperCountBox" class="paper-inline">
          <input type="number" id="paperCount" min="1" max="200" value="${Math.min(20, totalPool || 20)}"> 题
        </div>
        <div id="paperQuotaBox" class="paper-quota-box" style="display:none;">${quotaInputs}</div>
      </div>

      <div class="paper-sec">
        <div class="paper-sec-head"><span>抽题偏好</span></div>
        <div class="paper-inline">
          <select id="paperWeight">
            <option value="mixed">没做过的优先，错题加权（推荐）</option>
            <option value="wrong">错题优先</option>
            <option value="flat">完全随机，不偏袒</option>
          </select>
        </div>
        <div class="paper-inline"><label><input type="checkbox" id="paperCover" checked> 每个知识点至少抽 1 题（配额模式不生效）</label></div>
        <div class="paper-inline"><label><input type="checkbox" id="paperShuffle" checked> 打乱题目顺序</label></div>
        <div class="paper-inline"><label><input type="checkbox" id="paperShuffleOpt" checked> 打乱选项顺序（单选题防背位置）</label></div>
      </div>

      <div class="paper-sec">
        <div class="paper-sec-head"><span>时长</span></div>
        <div class="paper-inline">
          <input type="number" id="paperLimit" min="0" max="300" value="0" style="width:88px;"> 分钟，0 或留空 = 不限时
        </div>
      </div>

      <div class="btn-row" style="justify-content:flex-end;margin-top:6px;">
        <button class="btn btn-ghost" onclick="closePaperPanel()">取消</button>
        <button class="btn btn-primary" onclick="paperGenerate()">🎲 生成并开始</button>
      </div>
    </div>
  </div>`;

  document.body.insertAdjacentHTML('beforeend', html);
  paperPanelSeen = new Set(scopes.map(s => s.kp.id));
}

function paperGenerate() {
  const sel = paperPanelSel ? Array.from(paperPanelSel) : null;
  if (sel && !sel.length) { toast('先勾选至少一个知识点', 'error'); return; }
  const cfg = {
    scope: sel,
    count: Math.max(1, Number((document.getElementById('paperCount') || {}).value) || 20),
    quotas: null,
    weight: (document.getElementById('paperWeight') || {}).value || 'mixed',
    cover: !!(document.getElementById('paperCover') || {}).checked,
    shuffle: !!(document.getElementById('paperShuffle') || {}).checked,
    shuffleOptions: !!(document.getElementById('paperShuffleOpt') || {}).checked,
    limitMin: Math.max(0, Number((document.getElementById('paperLimit') || {}).value) || 0)
  };
  if ((document.getElementById('paperQuotaMode') || {}).checked) {
    cfg.quotas = {};
    PAPER_KINDS.forEach(k => {
      cfg.quotas[k.key] = Math.max(0, Number((document.getElementById('paperQ_' + k.key) || {}).value) || 0);
    });
    cfg.count = paperQuotaTotal(cfg);
  }
  if (!cfg.count) { toast('题量不能为 0', 'error'); return; }

  const pool = paperPool(sel);
  if (!pool.length) { toast('选中的范围里没有可判分的题', 'error'); return; }
  const items = paperPick(pool, cfg);
  if (!items.length) { toast('没抽到题，检查一下范围与题量', 'error'); return; }

  if (items.length < cfg.count) toast(`题库只够 ${items.length} 题（要 ${cfg.count} 题）`, 'warn');
  closePaperPanel();
  startPaper(items, cfg);
}

// ── 开考 ──

function startPaper(items, cfg) {
  if (!items || !items.length) { toast('没有抽到题', 'error'); return; }
  if (drillState && drillHasProgress(drillState)) drillSaveProgress();
  drillState = null;
  if (examState && examState.timer) clearInterval(examState.timer);

  const c = cfg || {};
  const list = items.map(x => ({
    type: x.type,
    q: x.q,
    kpId: x.kpId,
    view: c.shuffleOptions ? paperShuffleView(x.q) : null
  }));
  const paper = {
    id: uid(),
    at: Date.now(),
    cfg: JSON.parse(JSON.stringify(c)),
    items: items.map(x => ({ qid: x.q.id, kpId: x.kpId, type: x.type }))
  };

  examState = {
    kpId: null,
    list,
    idx: 0,
    answers: {},
    startedAt: Date.now(),
    submitted: false,
    result: null,
    timer: null,
    paper,
    limitMs: c.limitMin > 0 ? c.limitMin * 60000 : 0
  };
  document.getElementById('drillCard').style.display = 'none';
  document.getElementById('drillDone').style.display = 'none';
  document.getElementById('drillListCard').style.display = 'none';
  showExamCard();
  examState.timer = setInterval(examTick, 1000);
  renderExamQuestion();
}

// 交卷后把这份卷子的成绩写进存档（主观题自评后也再调一次）
function paperSaveResult(paper, res) {
  const list = paperList();
  const items = (paper.items || []).map((it, i) => {
    const r = res.rows[i];
    const tier = r ? (r.selfTier || (r.sc && r.sc.tier) || '') : '';
    return Object.assign({}, it, { tier });
  });
  const rec = {
    id: paper.id,
    at: res.at,
    seconds: res.seconds,
    cfg: paper.cfg || {},
    items,
    full: res.totalFull,
    score: examResultScore(res),
    selfPending: res.rows.filter(r => !r.sc.auto && !r.selfTier).length
  };
  const i = list.findIndex(x => x.id === paper.id);
  if (i >= 0) list[i] = rec; else list.unshift(rec);
  while (list.length > 20) list.pop();
}

// 交卷后「再抽一份」：沿用这份卷子的参数重新抽
function paperAgain() {
  const st = examState;
  if (!st || !st.paper) return;
  const cfg = st.paper.cfg || {};
  const pool = paperPool(cfg.scope || null);
  if (!pool.length) { toast('题库里已经找不到可抽的题了', 'error'); return; }
  const items = paperPick(pool, cfg);
  if (!items.length) { toast('没抽到题，检查一下范围与题量', 'error'); return; }
  startPaper(items, cfg);
}

// 进入答题界面时把「卷子记录」收起来，回到列表再放出来
function paperHistShow(on) {
  const el = document.getElementById('paperHistCard');
  if (!el) return;
  if (!on) { el.style.display = 'none'; return; }
  renderPaperHist();
}

// ── 卷子记录 ──

function renderPaperHist() {
  const card = document.getElementById('paperHistCard');
  const box = document.getElementById('paperHistList');
  if (!card || !box) return;
  const list = paperList().slice().sort((a, b) => b.at - a.at);
  if (!list.length) { card.style.display = 'none'; return; }
  card.style.display = '';
  box.innerHTML = list.map(r => {
    const d = new Date(r.at);
    const when = (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    const n = (r.items || []).length;
    const bad = (r.items || []).filter(it => it.tier === 'wrong' || it.tier === 'partial').length;
    return `<div class="paper-hist-row">
      <div class="paper-hist-main">
        <strong>${when}</strong>
        <span class="paper-hist-meta">${n} 题 · ${fmtScore(r.score)} / ${fmtScore(r.full)} 分 · 用时 ${examFmtTime(r.seconds || 0)}${bad ? ' · 错 ' + bad : ''}</span>
      </div>
      <div class="btn-row">
        <button class="btn btn-sm" onclick="paperRetry('${r.id}',false)" title="按这份卷子的题再考一遍">🔁 重做整卷</button>
        ${bad ? `<button class="btn btn-sm btn-ghost" onclick="paperRetry('${r.id}',true)" title="只考这份卷子里做错或没全对的题">🎯 只重做错的</button>` : ''}
        <button class="btn btn-sm btn-ghost" onclick="paperDelete('${r.id}')" title="删掉这条记录">🗑</button>
      </div>
    </div>`;
  }).join('');
}

function paperRetry(id, onlyWrong) {
  const rec = paperList().find(x => x.id === id);
  if (!rec) return;
  const items = [];
  let missing = 0;
  (rec.items || []).forEach(it => {
    if (onlyWrong && !(it.tier === 'wrong' || it.tier === 'partial')) return;
    const hit = paperFindQuestion(it.qid);
    if (!hit) { missing++; return; }
    items.push(hit);
  });
  if (!items.length) {
    toast(onlyWrong ? '这份卷子没有做错或没全对的题' : '原题已经不在题库里了，可能重新导入过', 'error');
    return;
  }
  if (missing) toast(`有 ${missing} 道题已不在题库里，已跳过`, 'warn');
  startPaper(items, Object.assign({}, rec.cfg, { scope: null }));
}

function paperDelete(id) {
  const list = paperList();
  const i = list.findIndex(x => x.id === id);
  if (i < 0) return;
  list.splice(i, 1);
  saveData(data);
  renderPaperHist();
}
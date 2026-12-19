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

const PAPER_DEFAULT_QUOTA = { single: 12, multi: 3, fill: 3, short: 2 };
const PAPER_DEFAULT_SCORE = { single: 1, multi: 2, fill: 2, short: 5 };

function paperKindCounts(pool) {
  const counts = {};
  PAPER_KINDS.forEach(k => { counts[k.key] = 0; });
  (pool || []).forEach(x => {
    const kind = paperKindOf(x.q);
    if (counts[kind] !== undefined) counts[kind]++;
  });
  return counts;
}

// 某题型在池子里的默认每题分值：题面自带分值统一时沿用，否则按题型常规分
function paperKindScoreDefault(pool, kind) {
  const arr = (pool || []).filter(x => paperKindOf(x.q) === kind);
  const ss = arr.map(x => parseFloat(x.q && x.q.score)).filter(v => isFinite(v) && v > 0);
  if (arr.length && ss.length === arr.length && ss.every(v => v === ss[0])) return ss[0];
  return PAPER_DEFAULT_SCORE[kind] || 1;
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
    // 按题型配额：某类不够就少几题，面板会提示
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

  if (c.shuffle === true) return paperShuffleArr(out, rand);
  // 默认固定题型顺序：单选 → 多选/题组 → 填空 → 简答；同类内保持抽题随机顺序
  const kindOrder = {};
  PAPER_KINDS.forEach((k, i) => { kindOrder[k.key] = i; });
  return out.slice().sort((a, b) => (kindOrder[paperKindOf(a.q)] - kindOrder[paperKindOf(b.q)]));
}

// 选项乱序：给一份「选项重排 + 答案改成文本」的副本用于渲染和判分，原题不动，记账仍写原题。
// 题组类按下标判分，不能乱；答案不是文本形式（只给字母）又对不上选项的，也不乱
// fixedOrder 可传回上次保存的选项下标顺序，用于恢复草稿时保持顺序一致
function paperShuffleView(q, rnd, fixedOrder) {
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
      if (/^[A-Z]$/.test(L)) t = texts[L.charCodeAt(0) - 65] || '';
    }
    if (!t || texts.indexOf(t) < 0) return null;
    answerText = t;
  }

  const idxs = opts.map((_, i) => i);
  let order = null;
  if (Array.isArray(fixedOrder) && fixedOrder.length === opts.length) {
    const used = Object.create(null);
    const ok = fixedOrder.every(i => Number.isInteger(i) && i >= 0 && i < opts.length && !used[i] && (used[i] = 1));
    if (ok) order = fixedOrder.slice();
  }
  if (!order) order = paperShuffleArr(idxs, rand);

  const copy = Object.assign({}, q);
  copy.options = order.map(i => opts[i]);
  copy.answer = answerText;
  if (multi) copy.multi = true;
  copy._optOrder = order;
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

function paperDefaultTitle() {
  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  return `随机组卷 · ${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function paperSelClick(kpId, on) {
  if (!paperPanelSel) paperPanelSel = new Set();
  if (on) paperPanelSel.add(kpId); else paperPanelSel.delete(kpId);
  paperPanelSyncKinds(false);
}

function paperPanelAll(onlyDrill) {
  paperPanelSel = new Set();
  paperScopes().forEach(s => { if (!onlyDrill || s.drill) paperPanelSel.add(s.kp.id); });
  document.querySelectorAll('#paperScopeList input[type=checkbox]').forEach(b => {
    b.checked = paperPanelSel.has(b.getAttribute('data-kp'));
  });
  paperPanelSyncKinds(false);
}

function paperPanelQuotaMode() {
  const on = !!(document.getElementById('paperQuotaMode') || {}).checked;
  const q = document.getElementById('paperQuotaBox');
  const c = document.getElementById('paperCountBox');
  if (q) q.style.display = on ? '' : 'none';
  if (c) c.style.display = on ? 'none' : '';
  paperQuotaPreview();
}

function paperQuotaKindToggle(key) {
  const onEl = document.getElementById('paperOn_' + key);
  const qEl = document.getElementById('paperQ_' + key);
  const sEl = document.getElementById('paperS_' + key);
  if (!onEl || !qEl || !sEl) return;
  const on = !!onEl.checked;
  qEl.disabled = !on;
  sEl.disabled = !on;
  if (on && !(Math.max(0, parseInt(qEl.value, 10) || 0) > 0)) {
    const avail = Number(onEl.getAttribute('data-avail') || 0);
    qEl.value = Math.max(1, Math.min(avail || 1, PAPER_DEFAULT_QUOTA[key] || 1));
  }
  paperQuotaRowPreview(key);
  paperQuotaPreview();
}

function paperQuotaRowPreview(key) {
  const onEl = document.getElementById('paperOn_' + key);
  const qEl = document.getElementById('paperQ_' + key);
  const sEl = document.getElementById('paperS_' + key);
  const sub = document.getElementById('paperSub_' + key);
  if (!onEl || !qEl || !sEl || !sub) return;
  const on = !!onEl.checked;
  const q = on ? Math.max(0, parseInt(qEl.value, 10) || 0) : 0;
  const s = parseFloat(sEl.value) || 0;
  if (!on) sub.textContent = '不参与';
  else if (q > 0 && s > 0) sub.textContent = `${q} 题 × ${fmtScore(s)} 分 = ${fmtScore(q * s)} 分`;
  else sub.textContent = '—';
}

function paperQuotaPreview() {
  let totalQ = 0;
  let totalS = 0;
  PAPER_KINDS.forEach(k => {
    const onEl = document.getElementById('paperOn_' + k.key);
    if (!onEl) return;
    const on = !!onEl.checked && !onEl.disabled;
    const qEl = document.getElementById('paperQ_' + k.key);
    const sEl = document.getElementById('paperS_' + k.key);
    const q = on ? Math.max(0, parseInt((qEl || {}).value, 10) || 0) : 0;
    const s = on ? Math.max(0, parseFloat((sEl || {}).value) || 0) : 0;
    totalQ += q;
    totalS += q * s;
    paperQuotaRowPreview(k.key);
  });
  const total = document.getElementById('paperQuotaTotal');
  if (total) total.textContent = `共 ${totalQ} 题 · 满分 ${fmtScore(totalS)} 分`;
}

// 同步「所选范围里各题型可用题数」和配额输入框；resetDefaults=true 时按默认重置所有可用题型
function paperPanelSyncKinds(resetDefaults) {
  const scopes = paperScopes();
  const selSet = paperPanelSel || new Set(scopes.map(s => s.kp.id));
  const pool = paperPool(Array.from(selSet));
  const counts = paperKindCounts(pool);
  const selCount = document.getElementById('paperSelCount');
  if (selCount) selCount.textContent = selSet.size + ' / ' + scopes.length;
  const poolTotal = document.getElementById('paperPoolTotal');
  if (poolTotal) poolTotal.textContent = pool.length;

  PAPER_KINDS.forEach(k => {
    const key = k.key;
    const onEl = document.getElementById('paperOn_' + key);
    const qEl = document.getElementById('paperQ_' + key);
    const sEl = document.getElementById('paperS_' + key);
    const avEl = document.getElementById('paperAvail_' + key);
    if (!onEl || !qEl || !sEl) return;
    const prevAvail = Number(onEl.getAttribute('data-avail') || 0);
    const avail = counts[key] || 0;
    if (avEl) avEl.textContent = avail > 0 ? `可用 ${avail} 题` : '无题';
    if (avail <= 0) {
      onEl.checked = false;
      onEl.disabled = true;
      qEl.value = 0;
      qEl.disabled = true;
      sEl.disabled = true;
    } else {
      onEl.disabled = false;
      sEl.disabled = false;
      const newlyAvail = prevAvail <= 0;
      if (resetDefaults || newlyAvail) {
        onEl.checked = true;
        qEl.value = Math.min(avail, PAPER_DEFAULT_QUOTA[key] || 1);
        sEl.value = paperKindScoreDefault(pool, key);
      } else {
        let qv = Math.max(0, parseInt(qEl.value, 10) || 0);
        if (qv > avail) qv = avail;
        if (onEl.checked && qv < 1) qv = 1;
        qEl.value = qv;
        if (!(parseFloat(sEl.value) > 0)) sEl.value = paperKindScoreDefault(pool, key);
      }
      qEl.disabled = !onEl.checked;
      sEl.disabled = !onEl.checked;
    }
    onEl.setAttribute('data-avail', String(avail));
    paperQuotaRowPreview(key);
  });
  paperQuotaPreview();
}

function renderPaperPanel() {
  closePaperPanel();
  const scopes = paperScopes();
  const sel = paperPanelSel || new Set(scopes.map(s => s.kp.id));
  paperPanelSel = sel;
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
    <div class="paper-quota-row" data-kind="${k.key}">
      <label class="paper-quota-item paper-quota-check">
        <input type="checkbox" id="paperOn_${k.key}" onchange="paperQuotaKindToggle('${k.key}')"> ${k.label}
      </label>
      <span class="paper-quota-avail" id="paperAvail_${k.key}"></span>
      <label class="paper-quota-item">题量
        <input type="number" id="paperQ_${k.key}" min="0" max="99" value="0" oninput="paperQuotaPreview()">
      </label>
      <label class="paper-quota-item">每题
        <input type="number" id="paperS_${k.key}" min="0.5" max="100" step="0.5" value="1" oninput="paperQuotaPreview()"> 分
      </label>
      <span class="paper-quota-sub" id="paperSub_${k.key}"></span>
    </div>`).join('');

  const html = `
  <div class="qv-overlay" id="paperOverlay" onclick="if(event.target===this) closePaperPanel()">
    <div class="qv-card paper-card">
      <h3>🎲 随机组卷</h3>
      <p class="paper-note">从题库里抽题拼一份卷子，本地计算，不花 API 费用。交卷后只记对错与次数，不改晋级进度。</p>

      <div class="paper-sec">
        <div class="paper-sec-head"><span>卷面名称</span></div>
        <div class="paper-inline">
          <input type="text" id="paperTitle" maxlength="60" value="${escapeHtml(paperDefaultTitle())}" style="flex:1;min-width:220px;" placeholder="给这份卷子起个名字">
        </div>
      </div>

      <div class="paper-sec">
        <div class="paper-sec-head">
          <span>抽题范围 · <span id="paperSelCount">${sel.size} / ${scopes.length}</span> · 共 <span id="paperPoolTotal">${totalPool}</span> 题</span>
          <span class="paper-sec-btns">
            <button class="btn btn-sm btn-ghost" onclick="paperPanelAll(false)">全选</button>
            <button class="btn btn-sm btn-ghost" onclick="paperPanelAll(true)">只选练习组</button>
          </span>
        </div>
        <div class="paper-scope-list" id="paperScopeList">${rows}</div>
      </div>

      <div class="paper-sec">
        <div class="paper-sec-head">
          <span>题型配额与分值</span>
          <label class="paper-inline"><input type="checkbox" id="paperQuotaMode" checked onchange="paperPanelQuotaMode()"> 按题型配额（默认）</label>
        </div>
        <div id="paperCountBox" class="paper-inline" style="display:none;">
          <input type="number" id="paperCount" min="1" max="200" value="${Math.min(20, totalPool || 20)}"> 题（不区分题型）
        </div>
        <div id="paperQuotaBox" class="paper-quota-box">
          <div class="paper-quota-head-note">勾选参与组卷的题型，并设置各题型题量与每题分值；默认包含所选范围内所有可用题型。</div>
          ${quotaInputs}
          <div class="paper-quota-total" id="paperQuotaTotal"></div>
        </div>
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
        <div class="paper-inline"><label><input type="checkbox" id="paperShuffle"> 打乱题目顺序（默认按题型固定顺序：单选→多选/题组→填空→简答）</label></div>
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
  paperPanelSyncKinds(true);
  paperPanelQuotaMode();
  paperPanelSeen = new Set(scopes.map(s => s.kp.id));
}

function paperGenerate() {
  const sel = paperPanelSel ? Array.from(paperPanelSel) : null;
  if (sel && !sel.length) { toast('先勾选至少一个知识点', 'error'); return; }
  const pool = paperPool(sel);
  if (!pool.length) { toast('选中的范围里没有可判分的题', 'error'); return; }

  const titleEl = document.getElementById('paperTitle');
  const cfg = {
    scope: sel,
    title: (titleEl && String(titleEl.value || '').trim()) || paperDefaultTitle(),
    count: 20,
    quotas: null,
    scores: null,
    weight: (document.getElementById('paperWeight') || {}).value || 'mixed',
    cover: !!(document.getElementById('paperCover') || {}).checked,
    shuffle: !!(document.getElementById('paperShuffle') || {}).checked,
    shuffleOptions: !!(document.getElementById('paperShuffleOpt') || {}).checked,
    limitMin: Math.max(0, Number((document.getElementById('paperLimit') || {}).value) || 0)
  };

  if ((document.getElementById('paperQuotaMode') || {}).checked) {
    cfg.quotas = {};
    cfg.scores = {};
    let bad = false;
    PAPER_KINDS.forEach(k => {
      const onEl = document.getElementById('paperOn_' + k.key);
      if (!onEl || onEl.disabled || !onEl.checked) { cfg.quotas[k.key] = 0; return; }
      const n = Math.max(0, Math.floor(Number((document.getElementById('paperQ_' + k.key) || {}).value) || 0));
      if (n < 1) { bad = true; return; }
      cfg.quotas[k.key] = n;
      let s = parseFloat((document.getElementById('paperS_' + k.key) || {}).value);
      if (!isFinite(s) || s <= 0) s = paperKindScoreDefault(pool, k.key);
      cfg.scores[k.key] = s;
    });
    if (bad) { toast('已勾选的题型，题量至少为 1', 'error'); return; }
    cfg.count = paperQuotaTotal(cfg);
    if (!cfg.count) { toast('至少勾选一种题型，并设置题量', 'error'); return; }
  } else {
    cfg.count = Math.max(1, Number((document.getElementById('paperCount') || {}).value) || 20);
  }

  const items = paperPick(pool, cfg);
  if (!items.length) { toast('没抽到题，检查一下范围与题量', 'error'); return; }
  if (items.length < cfg.count) toast(`题库只够 ${items.length} 题（要 ${cfg.count} 题）`, 'warn');
  if (!paperConfirmReplaceDraft()) return;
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
  const list = items.map(x => {
    const kind = paperKindOf(x.q);
    let view = c.shuffleOptions ? paperShuffleView(x.q) : null;
    let scoreOverride = 0;
    if (c.scores && c.scores[kind] !== undefined && c.scores[kind] !== null) {
      const sv = parseFloat(c.scores[kind]);
      if (isFinite(sv) && sv > 0) scoreOverride = sv;
    }
    if (scoreOverride > 0) view = Object.assign({}, view || x.q, { score: scoreOverride });
    return {
      type: x.type,
      q: x.q,
      kpId: x.kpId,
      view,
      kind,
      optOrder: view && view._optOrder ? view._optOrder.slice() : null,
      scoreOverride
    };
  });
  const paper = {
    id: uid(),
    at: Date.now(),
    title: c.title || paperDefaultTitle(),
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
  paperSaveDraft();
}

// ── 随机卷草稿：中途退出不交卷时保存在本地，回到列表可继续 ──

function paperHasDraft() {
  const p = proj();
  return !!(p && p.paperDraft && Array.isArray(p.paperDraft.items) && p.paperDraft.items.length);
}

function paperConfirmReplaceDraft() {
  if (!paperHasDraft()) return true;
  return confirm('当前有一份未交卷的随机卷草稿，开始新卷会覆盖这份草稿。是否继续？');
}

let paperDraftTimer = null;

function paperSaveDraft() {
  if (paperDraftTimer) { clearTimeout(paperDraftTimer); paperDraftTimer = null; }
  const st = examState;
  if (!st || !st.paper || st.submitted || !st.list || !st.list.length) return;
  const p = proj();
  p.paperDraft = {
    id: st.paper.id || uid(),
    title: st.paper.title || (st.paper.cfg && st.paper.cfg.title) || paperDefaultTitle(),
    at: st.paper.at || Date.now(),
    startedAt: st.startedAt || Date.now(),
    idx: Math.max(0, st.idx || 0),
    answers: JSON.parse(JSON.stringify(st.answers || {})),
    limitMs: st.limitMs || 0,
    cfg: JSON.parse(JSON.stringify(st.paper.cfg || {})),
    items: st.list.map(x => ({
      qid: x.q.id,
      kpId: x.kpId,
      type: x.type,
      optOrder: x.view && x.view._optOrder ? x.view._optOrder.slice() : null,
      scoreOverride: x.scoreOverride || 0
    }))
  };
  saveData(data);
}

function paperScheduleDraftSave() {
  if (typeof examState === 'undefined' || !examState || !examState.paper || examState.submitted) return;
  if (paperDraftTimer) clearTimeout(paperDraftTimer);
  paperDraftTimer = setTimeout(() => {
    paperDraftTimer = null;
    paperSaveDraft();
  }, 350);
}

function paperClearDraftAfterSubmit(paperId) {
  if (paperDraftTimer) { clearTimeout(paperDraftTimer); paperDraftTimer = null; }
  const p = proj();
  if (p && p.paperDraft && (!paperId || p.paperDraft.id === paperId)) p.paperDraft = null;
}

function paperResumeDraft() {
  const p = proj();
  const d = p && p.paperDraft;
  if (!d || !Array.isArray(d.items) || !d.items.length) { renderPaperHist(); return; }
  const cfg = d.cfg || {};
  const list = [];
  let missing = 0;
  d.items.forEach(di => {
    const hit = paperFindQuestion(di.qid);
    if (!hit) { missing++; return; }
    let view = null;
    if (cfg.shuffleOptions && Array.isArray(di.optOrder)) view = paperShuffleView(hit.q, null, di.optOrder);
    const scoreOverride = Number(di.scoreOverride) || 0;
    if (scoreOverride > 0) view = Object.assign({}, view || hit.q, { score: scoreOverride });
    list.push({
      type: hit.type,
      q: hit.q,
      kpId: di.kpId || hit.kpId || '',
      view,
      kind: paperKindOf(hit.q),
      optOrder: view && view._optOrder ? view._optOrder.slice() : null,
      scoreOverride
    });
  });
  if (!list.length) {
    p.paperDraft = null;
    saveData(data);
    renderPaperHist();
    toast('草稿里的题目已不在题库中，无法继续', 'error');
    return;
  }
  if (missing) toast(`有 ${missing} 道题已不在题库中，已跳过`, 'warn');
  if (drillState && drillHasProgress(drillState)) drillSaveProgress();
  drillState = null;
  if (examState && examState.timer) clearInterval(examState.timer);
  const idx = Math.min(Math.max(0, Number(d.idx) || 0), list.length - 1);
  examState = {
    kpId: null,
    list,
    idx,
    answers: d.answers && typeof d.answers === 'object' ? d.answers : {},
    startedAt: d.startedAt || Date.now(),
    submitted: false,
    result: null,
    timer: null,
    limitMs: d.limitMs || 0,
    paper: {
      id: d.id || uid(),
      at: d.at || Date.now(),
      title: d.title || cfg.title || paperDefaultTitle(),
      cfg,
      items: list.map(x => ({ qid: x.q.id, kpId: x.kpId, type: x.type }))
    }
  };
  document.getElementById('drillCard').style.display = 'none';
  document.getElementById('drillDone').style.display = 'none';
  document.getElementById('drillListCard').style.display = 'none';
  showExamCard();
  examState.timer = setInterval(examTick, 1000);
  renderExamQuestion();
  paperSaveDraft();
}

function paperDiscardDraft() {
  const p = proj();
  if (!p || !p.paperDraft) return;
  if (!confirm('确定放弃这份未交卷的随机卷草稿吗？')) return;
  p.paperDraft = null;
  saveData(data);
  renderPaperHist();
  toast('已放弃随机卷草稿', 'info');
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
    title: paper.title || (paper.cfg && paper.cfg.title) || '随机组卷',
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
  if (!paperConfirmReplaceDraft()) return;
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
  const draft = proj().paperDraft;
  let draftHtml = '';
  if (draft && Array.isArray(draft.items) && draft.items.length) {
    const dd = new Date(draft.at || draft.startedAt || Date.now());
    const dwhen = (dd.getMonth() + 1) + '月' + dd.getDate() + '日 ' + String(dd.getHours()).padStart(2, '0') + ':' + String(dd.getMinutes()).padStart(2, '0');
    let done = 0;
    draft.items.forEach(it => {
      const hit = paperFindQuestion(it.qid);
      if (!hit) return;
      if (typeof examAnswerEmpty === 'function' && !examAnswerEmpty((draft.answers || {})[hit.q.id], hit.q)) done++;
    });
    draftHtml = `<div class="paper-hist-row paper-draft-row">
      <div class="paper-hist-main">
        <strong>${escapeHtml(draft.title || (draft.cfg && draft.cfg.title) || '随机组卷')}</strong>
        <span class="paper-hist-meta">未交卷草稿 · ${dwhen} · 已答 ${done} / ${draft.items.length} 题</span>
      </div>
      <div class="btn-row">
        <button class="btn btn-sm btn-primary" onclick="paperResumeDraft()" title="继续作答这份随机卷">▶ 继续作答</button>
        <button class="btn btn-sm btn-ghost" onclick="paperDiscardDraft()" title="放弃这份草稿">🗑</button>
      </div>
    </div>`;
  }
  if (!list.length && !draftHtml) { card.style.display = 'none'; return; }
  card.style.display = '';
  box.innerHTML = draftHtml + list.map(r => {
    const d = new Date(r.at);
    const when = (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    const n = (r.items || []).length;
    const bad = (r.items || []).filter(it => it.tier === 'wrong' || it.tier === 'partial').length;
    return `<div class="paper-hist-row">
      <div class="paper-hist-main">
        <strong>${escapeHtml(r.title || (r.cfg && r.cfg.title) || '随机组卷')}</strong>
        <span class="paper-hist-meta">${when} · ${n} 题 · ${fmtScore(r.score)} / ${fmtScore(r.full)} 分 · 用时 ${examFmtTime(r.seconds || 0)}${bad ? ' · 错 ' + bad : ''}</span>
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
  if (!paperConfirmReplaceDraft()) return;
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

// ── 打印试卷（浏览器打印或另存为 PDF）──
// 纯函数：把卷面排成 A4 打印文档，返回整页 HTML（内联样式，不依赖主界面，单测可直接断言）
// items: examState.list（有 view 就按 view 印，选项顺序才与屏幕上一致）
// o: { title, kps, bank, answers }
function paperPrintHtml(items, o) {
  const opt = o || {};
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const list = (items || []).filter(x => x && x.q);
  const kps = opt.kps || [];
  const bank = opt.bank || {};
  const withAns = !!opt.answers;

  const imgHtml = (q, kpId) => {
    const kp = kps.find(k => k.id === kpId) || null;
    const imgs = (q && q.images && q.images.length) ? q.images : ((kp && kp.images) || []);
    const out = [];
    imgs.forEach(im => {
      const rec = bank[im.id];
      if (rec && rec.dataUrl) out.push('<img src="' + esc(rec.dataUrl) + '" alt="图' + esc(im.marker || '') + '">');
    });
    return out.length ? '<div class="pq-imgs">' + out.join('') + '</div>' : '';
  };

  const linesHtml = n => '<div class="pq-lines">' + Array.from({ length: n }).map(() => '<div class="ln"></div>').join('') + '</div>';

  const tagOf = q => {
    if (q.type === 'choice') {
      if (isSharedGroup(q)) return '共用选项题';
      if (isClozeGroup(q)) return '完形填空';
      if (q.judge) return '判断题';
      return isMultiQuestion(q) ? '多选题' : '单选题';
    }
    return q.type === 'fill_blank' ? '填空题' : '简答题';
  };

  const optsHtml = (opts, cls, marks) => '<div class="' + (cls || 'pq-opts') + '">' + (opts || []).map((o2, i) => {
    const txt = normOptionText(o2);
    const hit = Array.isArray(marks) && marks.indexOf(txt) >= 0;
    return '<div class="pq-opt' + (hit ? ' pq-opt-correct' : '') + '"><span class="pq-letter">' + letters[i] + '．</span>' + esc(txt) + (hit ? '<span class="pq-mark">✓</span>' : '') + '</div>';
  }).join('') + '</div>';

  // 答案版里标记正确选项（题组类共用选项没法统一标，交给题下参考答案说明）
  const optMarksOf = q => {
    if (!withAns || !q || q.type !== 'choice' || isSharedGroup(q) || isClozeGroup(q)) return null;
    const opts = (q.options || []).map(normOptionText);
    let texts = [];
    if (isMultiQuestion(q)) {
      texts = multiAnswerTexts(q).map(normOptionText);
    } else {
      const raw = String(q.answer || '').trim();
      let t = normOptionText(raw);
      if (opts.indexOf(t) < 0 && /^[A-Z]$/.test(raw.toUpperCase())) t = opts[raw.toUpperCase().charCodeAt(0) - 65] || '';
      if (t) texts = [t];
    }
    return texts.filter(Boolean);
  };

  const qHtml = (it, no) => {
    const q = it.view || it.q;
    const tag = tagOf(q);
    const parts = (q.type === 'short_answer' && q.parts && q.parts.length) ? q.parts : null;
    let body = '';
    if (parts) {
      if (q.lead) body += '<div class="pq-text">' + esc(q.lead) + '</div>';
      body += imgHtml(q, it.kpId);
      body += '<div class="pq-parts">' + parts.map((p, i) =>
        '<div class="pq-part"><div class="pq-part-q">' + esc(p.no || ('(' + (i + 1) + ')')) + ' ' + esc(p.text || '') + '</div>' + (withAns ? '' : linesHtml(3)) + '</div>').join('') + '</div>';
    } else {
      body += '<div class="pq-text">' + esc(q.text || '') + '</div>' + imgHtml(q, it.kpId);
      if (q.type === 'choice' && isSharedGroup(q)) {
        body += '<div class="pq-shared-note">共用选项：</div>' + optsHtml(q.options);
        body += (q.subs || []).map((s, i) => '<div class="pq-sub"><span>' + esc((s.subNo || ('(' + (i + 1) + ')')) + ' ' + (s.text || '')) + '</span><span class="pq-bracket">（　　　）</span></div>').join('');
      } else if (q.type === 'choice' && isClozeGroup(q)) {
        body += '<div class="pq-shared-note">每空从对应的一组里选一个：</div>';
        body += (q.subs || []).map((s, i) => '<div class="pq-sub"><div>' + esc((s.subNo || ('(' + (i + 1) + ')')) + ' 第 ' + (i + 1) + ' 空') + '</div>' + optsHtml(s.options, 'pq-opts pq-sub-opts') + '</div>').join('');
      } else if (q.type === 'choice') {
        body += optsHtml(q.options, null, optMarksOf(q));
      } else if (q.type === 'fill_blank') {
        if (withAns) {
          const arr = Array.isArray(q.answer) ? q.answer : [q.answer || '（原文没给答案）'];
          if ((q.blanks || []).length > 1) {
            body += '<div class="pq-blanks">' + q.blanks.map((b, i) => '空' + (i + 1) + '：<span class="pq-fill-ans">' + esc(arr[i] != null ? arr[i] : '') + '</span>').join('　　') + '</div>';
          } else {
            body += '<div class="pq-blanks">答：<span class="pq-fill-ans">' + esc(arr.join('；')) + '</span></div>';
          }
        } else if ((q.blanks || []).length > 1) {
          body += '<div class="pq-blanks">' + q.blanks.map((b, i) => '空' + (i + 1) + '：<span class="pq-ul"></span>').join('　　') + '</div>';
        } else {
          body += '<div class="pq-blanks">答：<span class="pq-ul pq-ul-wide"></span></div>';
        }
      } else if (!withAns) {
        body += linesHtml(5);
      }
    }
    const ansBlock = withAns ? ansInlineHtml(it) : '';
    return '<div class="pq' + (q.type === 'short_answer' ? ' pq-long' : '') + '"><div class="pq-no">' + no + '．<span class="pq-tag">（' + tag + '）</span></div>' + body + ansBlock + '</div>';
  };

  const choiceAnswer = q => {
    const opts = (q.options || []).map(normOptionText);
    if (isMultiQuestion(q)) {
      const texts = multiAnswerTexts(q);
      const ls = answerLettersOf(q, texts);
      if (ls.length) return ls.map((L, i) => L + '．' + esc(texts[i])).join('　');
      return esc(q.answer || '');
    }
    const raw = String(q.answer || '').trim();
    let idx = opts.indexOf(normOptionText(raw));
    if (idx < 0 && /^[A-Z]$/.test(raw.toUpperCase())) idx = raw.toUpperCase().charCodeAt(0) - 65;
    if (idx >= 0 && opts[idx] !== undefined) return letters[idx] + '．' + esc(opts[idx]);
    return esc(raw || '（原文没给答案）');
  };

  const shortAnswer = q => {
    if (q.parts && q.parts.length && q.partsAnswers && q.partsAnswers.length) {
      return q.parts.map((p, i) => '<div class="pq-ans-part"><span class="pq-ans-no">' + esc(p.no || ('(' + (i + 1) + ')')) + '</span> ' + esc(q.partsAnswers[i] || '（这一问的答案没能从原文拆出来，见整题答案）') + '</div>').join('');
    }
    return '<span class="pq-pre">' + esc(q.answer || '（原文没给答案）') + '</span>';
  };

  const ansInlineHtml = it => {
    const q = it.view || it.q;
    let a = '';
    if (q.type === 'choice' && isClozeGroup(q)) a = esc(clozeAnswerString(q));
    else if (q.type === 'choice' && isSharedGroup(q)) a = esc(sharedAnswerString(q));
    else if (q.type === 'choice') a = choiceAnswer(q);
    else if (q.type === 'fill_blank') a = '<span class="pq-pre">' + esc(Array.isArray(q.answer) ? q.answer.join('；') : (q.answer || '（原文没给答案）')) + '</span>';
    else a = shortAnswer(q);
    const expl = q.explanation ? '<div class="pq-ans-sub"><b>解析：</b>' + esc(q.explanation) + '</div>' : '';
    const know = q.knowledge ? '<div class="pq-ans-sub"><b>知识点：</b>' + esc(q.knowledge) + '</div>' : '';
    return '<div class="pq-inline-ans"><div class="pq-ans-main"><b>参考答案：</b>' + a + '</div>' + expl + know + '</div>';
  };

  const total = list.reduce((s, x) => s + examFullScore(x.view || x.q), 0);
  const d = new Date();
  const dateStr = (d.getFullYear()) + '年' + (d.getMonth() + 1) + '月' + (d.getDate()) + '日';
  const title = esc(opt.title || '随机组卷');
  const css = `
    @page { size: A4; margin: 15mm 14mm 16mm; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body { font-family: "Times New Roman", "SimSun", "Songti SC", "Noto Serif CJK SC", serif; font-size: 10.5pt; line-height: 1.8; color: #000; }
    .pq-page { background: #fff; }
    .pq-head { text-align: center; border-bottom: 1.5pt solid #000; padding-bottom: 8pt; margin-bottom: 12pt; }
    .pq-head h1 { font-size: 16pt; margin: 0 0 8pt; letter-spacing: .08em; }
    .pq-meta { display: flex; justify-content: space-between; font-size: 10pt; max-width: 560pt; margin: 0 auto 4pt; }
    .pq-sub { font-size: 9pt; color: #333; }
    .pq { margin: 0 0 11pt; break-inside: avoid; page-break-inside: avoid; }
    .pq-long { break-inside: auto; page-break-inside: auto; }
    .pq-no { font-weight: bold; break-after: avoid; page-break-after: avoid; }
    .pq-tag { font-weight: normal; }
    .pq-text { white-space: pre-wrap; word-break: break-word; }
    .pq-imgs { margin: 4pt 0; }
    .pq-imgs img { display: block; max-width: 100%; max-height: 72mm; margin: 5pt auto; }
    .pq-opts { margin: 2pt 0 0 12pt; }
    .pq-opt { display: inline-block; vertical-align: top; margin-right: 18pt; max-width: 100%; }
    .pq-opt-correct { font-weight: 600; }
    .pq-mark { margin-left: 2pt; font-weight: bold; }
    .pq-letter { margin-right: 1pt; }
    .pq-shared-note { margin: 2pt 0 0 12pt; font-weight: bold; }
    .pq-sub { margin: 2pt 0 0 12pt; }
    .pq-bracket { margin-left: 8pt; }
    .pq-sub-opts { margin: 1pt 0 2pt 12pt; }
    .pq-blanks { margin: 4pt 0 0 12pt; }
    .pq-ul { display: inline-block; border-bottom: 1px solid #000; width: 96pt; height: 1.1em; vertical-align: baseline; }
    .pq-ul-wide { width: 220pt; }
    .pq-fill-ans { font-weight: 600; border-bottom: 1px solid #000; padding: 0 3pt; }
    .pq-part { margin: 2pt 0 0 12pt; }
    .pq-part-q { break-after: avoid; page-break-after: avoid; }
    .pq-lines { margin-top: 4pt; }
    .pq-lines .ln { border-bottom: .6pt solid #888; height: 24pt; }
    .pq-inline-ans { margin: 4pt 0 0 12pt; padding: 3pt 6pt; border-left: 2.5pt solid #000; background: #f2f2f2; font-size: 9.5pt; line-height: 1.65; break-inside: avoid; page-break-inside: avoid; }
    .pq-ans-main { font-weight: bold; }
    .pq-ans-main .pq-pre, .pq-ans-main .pq-ans-part { font-weight: normal; }
    .pq-pre { white-space: pre-wrap; }
    .pq-ans-part { margin-left: 12pt; }
    .pq-ans-sub { font-size: 9.5pt; color: #222; margin-top: 1pt; }
    @media screen {
      body { background: #e9e9e9; padding: 24px 0; }
      .pq-page { width: 210mm; min-height: 297mm; margin: 0 auto; padding: 15mm 14mm 16mm; box-shadow: 0 2px 14px rgba(0,0,0,.18); }
    }
    @media print { .pq-page { width: auto; padding: 0; margin: 0; } }
  `;

  const qs = list.map((it, i) => qHtml(it, i + 1)).join('');

  return '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>' + title + ' 打印版</title><style>' + css + '</style></head><body><div class="pq-page">' +
    '<header class="pq-head"><h1>' + title + '</h1>' +
    '<div class="pq-meta"><span>姓名：____________</span><span>学号：____________</span><span>班级：____________</span><span>得分：________</span></div>' +
    '<div class="pq-sub">共 ' + list.length + ' 题 · 满分 ' + total + ' 分 · ' + dateStr + '</div></header>' +
    '<main>' + qs + '</main></div></body></html>';
}

// 用当前卷面打开打印窗口：题序、选项顺序与屏幕上这份卷子完全一致；可印空白卷或附答案版
function paperPrintWindow(answers) {
  const st = examState;
  if (!st || !st.list || !st.list.length) { toast('没有可打印的卷子', 'error'); return; }
  const kp0 = examKp();
  const items = st.list.map(x => ({ q: x.q, view: x.view || null, kpId: x.kpId || (kp0 && kp0.id) || '' }));
  const title = st.paper
    ? (st.paper.title || (st.paper.cfg && st.paper.cfg.title) || '随机组卷')
    : ((proj().name || '随机组卷') + ' · 模拟考试');
  const html = paperPrintHtml(items, { title: title, kps: proj().kps || [], bank: imageBank, answers: !!answers });
  const w = window.open('', '_paper_print');
  if (!w) { toast('打印窗口被浏览器拦截了，请允许弹出窗口后重试', 'error'); return; }
  w.document.open();
  w.document.write(html + '<script>window.addEventListener("load",function(){setTimeout(function(){window.focus();window.print();},150);});<\/script>');
  w.document.close();
  toast(answers ? '已生成答案版打印页，可在打印窗口里存为 PDF' : '已生成空白试卷，可在打印窗口里存为 PDF', 'success');
}

// 页面关闭/刷新前兜底保存随机卷草稿（正常情况下点「退出（不交卷）」已经即时保存）
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('pagehide', function () {
    try {
      if (typeof examState !== 'undefined' && examState && examState.paper && !examState.submitted) {
        if (typeof examSaveInput === 'function' && document.getElementById('examBody')) examSaveInput();
        paperSaveDraft();
      }
    } catch (e) {}
  });
}
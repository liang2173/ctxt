// 12. UI HELPERS
// ──────────────────────────────────────
function toast(msg, type) {
  const c = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 300); }, 2500);
}

let undoBarTimer = null;
function showUndoBar() {
  const bar = document.getElementById('undoBar');
  bar.style.display = '';
  if (undoBarTimer) clearTimeout(undoBarTimer);
  undoBarTimer = setTimeout(() => { bar.style.display = 'none'; proj().lastKilled = null; }, 15000);
}
function hideUndoBar() {
  document.getElementById('undoBar').style.display = 'none';
  if (undoBarTimer) clearTimeout(undoBarTimer);
  proj().lastKilled = null;
}

function toggleStream() {
  const streamOut = document.getElementById('streamOutput');
  if (streamOut.style.display === 'none') {
    streamOut.style.display = '';
  } else {
    streamOut.style.display = 'none';
  }
}

function toggleReviewMode(on) {
  proj().reviewMode = on;
  saveData(data);
  if (on) {
    toast('回顾模式已开启，所有批次的知识点均可刷到', 'info');
  } else {
    toast('已切回正常模式，仅当前批次可刷', 'info');
  }
  renderStudy();
}

function setReviewInterval(days) {
  proj().reviewIntervalDays = days;
  saveData(data);
  if (days === 0) {
    toast('定期复习已关闭', 'info');
  } else {
    toast(`复习间隔已设为 ${days} 天`, 'info');
  }
}

function setBatchSize(n) {
  if (![5, 10, 20].includes(n)) return;
  settings.batchSize = n;
  saveSettings(settings);
  toast('之后新导入的题目每 ' + n + ' 个一批（已有分组不变）', 'info');
}

function setAutoProgressCard(on) {
  settings.autoProgressCard = on;
  saveSettings(settings);
  toast(on ? '已开启：每批完成后自动下载进度卡' : '已关闭自动进度卡', 'info');
}

function switchTab(name) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelector(`[data-tab="${name}"]`).classList.add('active');
  document.querySelectorAll('.view').forEach(v => v.style.display = 'none');
  document.getElementById('view-' + name).style.display = '';
  if (name === 'bank') renderBank();
  if (name === 'study') renderStudy();
  if (name === 'drill') {
    // 切到练习页：正在模拟作业就回到卷面，正在练习就回到题目，否则显示练习组列表
    if (examState && examKp()) {
      if (examState.submitted) showExamResultCard();
      else { showExamCard(); renderExamQuestion(); }
    }
    else if (drillState && drillKp()) { if (drillState.finished) showDrillDone(); else { showDrillCard(); renderDrillQuestion(); } }
    else { drillState = null; document.getElementById('drillCard').style.display = 'none'; document.getElementById('drillDone').style.display = 'none'; document.getElementById('examCard').style.display = 'none'; document.getElementById('examResult').style.display = 'none'; document.getElementById('drillListCard').style.display = ''; renderDrillList(); }
  }
  if (name === 'settings') {
    fillApiForm();
    document.getElementById('reviewModeToggle').checked = proj().reviewMode || false;
    document.getElementById('reviewIntervalInput').value = proj().reviewIntervalDays !== undefined ? proj().reviewIntervalDays : DEFAULT_REVIEW_DAYS;
    document.getElementById('batchSizeSelect').value = String(settings.batchSize || BATCH_SIZE);
    document.getElementById('autoProgressCardToggle').checked = settings.autoProgressCard !== false;
    renderStats();
  }
}

function renderStats() {
  const p = proj();
  if (!p) return;
  const today = p.stats.today === todayStr ? p.stats.count : 0;
  const total = p.stats.count || 0;
  const correct = p.stats.correct || 0;
  const attempts = p.stats.attempts || 0;
  const acc = attempts > 0 ? Math.round((correct / attempts) * 100) : 0;
  const mastered = p.kps.filter(k => !k.hidden && k.currentLevel === 'mastered').length;
  const totalActive = p.kps.filter(k => !k.hidden).length;
  const active = p.kps.filter(k => !k.hidden && k.currentLevel !== 'mastered').length;

  document.getElementById('statsNumbers').innerHTML = `
    <div class="topbar-stat"><div class="num" style="font-size:1.4rem;">${today}</div><div class="lbl">今日答题</div></div>
    <div class="topbar-stat"><div class="num" style="font-size:1.4rem;">${total}</div><div class="lbl">总计答题</div></div>
    <div class="topbar-stat"><div class="num" style="font-size:1.4rem;">${acc}%</div><div class="lbl">总正确率</div></div>
    <div class="topbar-stat"><div class="num" style="font-size:1.4rem;">${mastered}/${totalActive}</div><div class="lbl">已掌握/总知识点</div></div>
    <div class="topbar-stat"><div class="num" style="font-size:1.4rem;">${active}</div><div class="lbl">待学习</div></div>
  `;

  // Top 5 weak KPs
  const weak = p.kps.filter(k => !k.hidden && k.currentLevel !== 'mastered').sort((a, b) => b.weight - a.weight).slice(0, 5);
  if (weak.length > 0) {
    document.getElementById('statsWeak').innerHTML = `
      <p style="font-size:.8rem;color:var(--text-muted);margin-bottom:8px;">🔍 当前最薄弱知识点（按熟练度排序，点击可查看详情）</p>
      ${weak.map((k, i) => `
        <div class="weak-row" style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--border);font-size:.85rem;cursor:pointer;" onclick="viewKPQuestions('${k.id}')" title="点击查看知识点原文及所有题目">
          <span class="weak-name">${i+1}. ${escapeHtml((k.content || k.tags.join('·')).slice(0, 50))}${(k.content||'').length > 50 ? '...' : ''}</span>
          <span class="weak-tags" style="display:flex;gap:12px;color:var(--text-muted);font-size:.75rem;flex-shrink:0;">
            <span>${levelLabel(k.currentLevel)}</span>
            <span>第${k.batch || 1}批</span>
            <span class="${weightLabel(k).cls}">${weightLabel(k).emoji} ${weightLabel(k).text}</span>
          </span>
        </div>
      `).join('')}
    `;
  } else if (totalActive > 0) {
    document.getElementById('statsWeak').innerHTML = '<p style="color:var(--success);text-align:center;padding:8px;">🎉 全部知识点已掌握！</p>';
  } else {
    document.getElementById('statsWeak').innerHTML = '<p style="color:var(--text-muted);text-align:center;padding:8px;">暂无数据，开始导入知识点吧</p>';
  }
}

// ── AI 接口设置（Key / 接口地址 / 模型名）──
function fillApiForm() {
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  setVal('apiKeyInput', settings.apiKey || '');
  setVal('baseUrlInput', settings.baseUrl || DEFAULT_BASE_URL);
  setVal('modelInput', settings.model || 'deepseek-chat');
  setVal('visionModelInput', settings.visionModel || 'deepseek-flash');
  const cur = normalizeBaseUrl(settings.baseUrl);
  const hit = API_PRESETS.find(p => p.base && normalizeBaseUrl(p.base) === cur);
  setVal('basePreset', hit ? hit.id : 'custom');
}

function applyBasePreset(id) {
  const p = API_PRESETS.find(x => x.id === id);
  const input = document.getElementById('baseUrlInput');
  if (p && p.base && input) input.value = p.base;
  const mi = document.getElementById('modelInput');
  if (p && p.model && mi) mi.value = p.model;
  const st = document.getElementById('connStatus');
  if (st) {
    st.innerHTML = p && p.model
      ? `已切换为 ${escapeHtml(p.label)}，顺手填了常用模型名「${escapeHtml(p.model)}」。不同平台构建的 Key 不通用，记得把 Key 也换掉，再点「保存」`
      : '换好接口地址后记得点「保存」';
  }
}

function toggleKeyVisible() {
  const el = document.getElementById('apiKeyInput');
  if (!el) return;
  el.type = el.type === 'password' ? 'text' : 'password';
}

function saveApiKey(silent) {
  settings.apiKey = document.getElementById('apiKeyInput').value.trim();
  settings.baseUrl = normalizeBaseUrl(document.getElementById('baseUrlInput').value);
  settings.model = (document.getElementById('modelInput').value || '').trim() || 'deepseek-chat';
  settings.visionModel = (document.getElementById('visionModelInput').value || '').trim() || 'deepseek-flash';
  saveSettings(settings);
  if (!silent) toast('接口设置已保存', 'success');
}

// ── 模型下拉（点 ▼ 弹出，不用浏览器原生的联想列表，手机上点不动）──
let _modelOptions = ['deepseek-chat', 'deepseek-flash'];

function setModelOptions(list) {
  _modelOptions = (list || []).slice();
  closeModelMenus();
}

function closeModelMenus() {
  ['model', 'vision'].forEach(w => {
    const m = document.getElementById(w + 'Menu');
    if (m) m.style.display = 'none';
  });
}

function toggleModelMenu(which) {
  const menu = document.getElementById(which + 'Menu');
  if (!menu) return;
  const wasOpen = menu.style.display !== 'none';
  closeModelMenus();
  if (wasOpen) return;
  const opts = _modelOptions.length ? _modelOptions : ['deepseek-chat', 'deepseek-flash'];
  menu.innerHTML = opts.map((m, i) =>
    `<button type="button" class="model-opt" onclick="pickModel('${which}',${i})">${escapeHtml(m)}</button>`
  ).join('');
  menu.style.display = '';
  // 点别处就收起
  setTimeout(() => {
    const h = (e) => {
      const arrow = document.getElementById(which + 'Arrow');
      if (!menu.contains(e.target) && e.target !== arrow) {
        menu.style.display = 'none';
        document.removeEventListener('click', h);
      }
    };
    document.addEventListener('click', h);
  }, 0);
}

function pickModel(which, idx) {
  const el = document.getElementById(which + 'Input');
  const name = _modelOptions[idx];
  if (el && name) el.value = name;
  closeModelMenus();
}

// 测速：先发一个极短的对话看网关反应，再跑一次「3 道题」的小抽取，看真实耗时和是否支持流式
const SPEED_SAMPLE = [
  '第一章 城乡规划概述',
  '1、下列关于容积率的说法，正确的是（ ）',
  'A. 容积率越高越好',
  'B. 容积率等于地上建筑面积除以用地面积',
  'C. 容积率与绿地率是同一个指标',
  'D. 容积率越低开发强度越大',
  '答案：B',
  '解析：容积率反映开发强度。',
  '2、名词解释：国土空间规划',
  '答：国土空间规划是对一定区域国土空间开发保护在时间上和空间上作出的安排。',
  '3、简述"三区三线"的含义。',
  '答：三区指城镇、农业、生态三类空间；三线指生态保护红线、永久基本农田、城镇开发边界。'
].join('\n');

async function runSpeedTest() {
  saveApiKey(true);
  const st = document.getElementById('connStatus');
  const btn = document.getElementById('speedTestBtn');
  const base = getBaseUrl();
  if (btn) btn.disabled = true;
  const line = (t) => { if (st) st.innerHTML = t; };

  line('⏱ 测速中…（1/2 发一句极短的对话）');
  const r1 = { ok: false, ms: 0, streamed: null, err: '' };
  const t1 = Date.now();
  try {
    let n = 0;
    const res = await streamChatCompletion({
      model: settings.model,
      messages: [{ role: 'user', content: '只回复两个字：好的' }],
      max_tokens: 32,
      stream: true
    }, () => { n++; });
    r1.ok = true; r1.ms = Date.now() - t1; r1.streamed = !!res.streamed; r1.chunks = n;
  } catch (e) { r1.ms = Date.now() - t1; r1.err = String((e && e.message) || e).slice(0, 120); }

  line('⏱ 测速中…（2/2 抽取 3 道题样例，这一步最接近真实使用）');
  const r2 = { ok: false, ms: 0, streamed: null, err: '', count: 0 };
  const t2 = Date.now();
  try {
    let n = 0;
    const res = await callExtractAPI(SPEED_SAMPLE, () => { n++; });
    r2.ok = true; r2.ms = Date.now() - t2;
    r2.count = ((res && (res.questions || res.items)) || []).length;
    r2.streamed = n > 1;
  } catch (e) { r2.ms = Date.now() - t2; r2.err = String((e && e.message) || e).slice(0, 120); }

  if (btn) btn.disabled = false;

  const fmt = (r, name) => r.ok
    ? `${name}：${(r.ms / 1000).toFixed(1)} 秒${r.streamed === false ? '（不支持流式，要等全部生成完才出结果）' : '（支持流式）'}`
    : `${name}：失败（${(r.ms / 1000).toFixed(1)} 秒）${escapeHtml(r.err)}`;

  let advice = '';
  if (!r1.ok || !r2.ok) advice = '<br>⚠️ 有请求失败了，先看上面的报错。';
  else if (r2.ms > 60000) advice = '<br>⚠️ 抽 3 道题就要 1 分钟以上，正式抽一份作业会很久。建议：换更快的模型，或把接口地址切回 DeepSeek 官方再试。';
  else if (r1.ms > 30000) advice = `<br>⚠️ 第一句短对话就等了 ${(r1.ms / 1000).toFixed(0)} 秒，说明这个网关在排队或冷启动：抽取时第一段会先干等一会儿，后面会快一些。抽整份作业前建议先点一次「测一下速度」把队列热起来。`;
  else advice = '<br>速度可以放心用。';

  line(`<b>测速结果</b>（${escapeHtml(base)}，模型 ${escapeHtml(settings.model)}）<br>` +
       `${fmt(r1, '短对话')}<br>${fmt(r2, '抽 3 道题样例')}${r2.ok ? '，抽到 ' + r2.count + ' 题' : ''}${advice}`);
  toast('测速完成', r2.ok ? 'success' : 'error');
}

// 有些平台（智谱、阿里云百炼等）不提供 /models 接口，用一次 1 token 的对话确认 Key 和地址是否真的能用
async function pingChatOnce() {
  const key = (settings.apiKey || '').trim();
  if (!key) throw new Error('请先在「设置」页填写 API Key');
  const url = chatCompletionsUrl();
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
    body: JSON.stringify({
      model: settings.model || 'deepseek-chat',
      messages: [{ role: 'user', content: 'ping' }],
      max_tokens: 1,
      stream: false
    })
  });
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    throw new Error(describeApiError(resp.status, txt, url));
  }
  return true;
}

// 用当前 Key + 接口地址去拉一次模型列表：能拉通就说明 Key 和地址都对
async function testConnection() {
  saveApiKey(true);
  const st = document.getElementById('connStatus');
  const btn = document.getElementById('testConnBtn');
  const base = getBaseUrl();
  if (st) st.textContent = '正在连接 ' + base + ' …';
  if (btn) btn.disabled = true;
  try {
    const all = await fetchModels();
    // 向量（embedding）模型不能对话，从下拉里剔掉，免得选错
    const models = all.filter(m => !/embed/i.test(m));
    const hidden = all.length - models.length;
    setModelOptions(models);
    if (st) {
      const tail = hidden > 0 ? `（已隐藏 ${hidden} 个不能对话的向量模型）` : '';
      if (!models.length) {
        st.innerHTML = '⚠️ 连上了，但平台没返回可对话的模型。请到平台里确认模型名后手动填写';
      } else if (models.indexOf(settings.model) < 0) {
        st.innerHTML = `⚠️ 连接成功，但当前填的文字模型「${escapeHtml(settings.model)}」不在平台列表里。可用模型：${escapeHtml(models.join('、'))}${tail}。点模型框右边的 ▼ 选一个，再点「保存」`;
      } else {
        st.innerHTML = `✅ 连接成功（${escapeHtml(base)}）。可用模型：${escapeHtml(models.join('、'))}${tail}`;
      }
    }
    toast(models.length ? '连接成功' : '连接成功但无模型列表', models.length ? 'success' : 'error');
  } catch (e) {
    const msg = String((e && e.message) || e);
    // 有的平台压根没有 /models 接口（智谱、阿里云百炼），404 不代表 Key 不行
    if (/API 请求失败 \((404|405)\)/.test(msg)) {
      try {
        await pingChatOnce();
        if (st) st.innerHTML = '✅ 连接成功（这个平台不提供模型列表接口，已用一次极短对话验证 Key 可用）。模型名按平台官方文档填，点「保存」即可';
        toast('连接成功', 'success');
      } catch (e2) {
        const m2 = String((e2 && e2.message) || e2);
        if (st) st.innerHTML = '❌ ' + escapeHtml(m2).replace(/\n/g, '<br>');
        toast('连接失败', 'error');
      }
      return;
    }
    if (st) st.innerHTML = '❌ ' + escapeHtml(msg).replace(/\n/g, '<br>');
    toast('连接失败', 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

// ──────────────────────────────────────

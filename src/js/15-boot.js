// 13. EVENT BINDINGS & INIT
// ──────────────────────────────────────
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// File drop/upload
const fileDrop = document.getElementById('fileDrop');
const fileInput = document.getElementById('fileInput');
fileDrop.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => {
  if (fileInput.files.length > 0) {
    fileDrop.querySelector('p:first-of-type').textContent = '已选择：' + fileInput.files[0].name;
  }
});
fileDrop.addEventListener('dragover', e => { e.preventDefault(); fileDrop.classList.add('drag-over'); });
fileDrop.addEventListener('dragleave', () => fileDrop.classList.remove('drag-over'));
fileDrop.addEventListener('drop', e => {
  e.preventDefault();
  fileDrop.classList.remove('drag-over');
  if (e.dataTransfer.files.length > 0) {
    fileInput.files = e.dataTransfer.files;
    fileDrop.querySelector('p:first-of-type').textContent = '已选择：' + e.dataTransfer.files[0].name;
  }
});

// 抽取已有题目：文件选择与拖拽
const extractFileDrop = document.getElementById('extractFileDrop');
const extractFileInput = document.getElementById('extractFileInput');
if (extractFileDrop && extractFileInput) {
  extractFileDrop.addEventListener('click', () => extractFileInput.click());
  extractFileInput.addEventListener('change', () => {
    if (extractFileInput.files.length > 0) {
      extractFileDrop.querySelector('p:first-of-type').textContent = '已选择：' + extractFileInput.files[0].name;
    }
  });
  extractFileDrop.addEventListener('dragover', e => { e.preventDefault(); extractFileDrop.classList.add('drag-over'); });
  extractFileDrop.addEventListener('dragleave', () => extractFileDrop.classList.remove('drag-over'));
  extractFileDrop.addEventListener('drop', e => {
    e.preventDefault();
    extractFileDrop.classList.remove('drag-over');
    if (e.dataTransfer.files.length > 0) {
      extractFileInput.files = e.dataTransfer.files;
      extractFileDrop.querySelector('p:first-of-type').textContent = '已选择：' + e.dataTransfer.files[0].name;
    }
  });
}

// Keyboard shortcuts
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if (e.key === '1') { const btns = document.querySelectorAll('.option-btn'); if (btns.length >= 1) btns[0].click(); }
  if (e.key === '2') { const btns = document.querySelectorAll('.option-btn'); if (btns.length >= 2) btns[1].click(); }
  if (e.key === '3') { const btns = document.querySelectorAll('.option-btn'); if (btns.length >= 3) btns[2].click(); }
  if (e.key === '4') { const btns = document.querySelectorAll('.option-btn'); if (btns.length >= 4) btns[3].click(); }
  if (e.key === 'Enter' || e.key === ' ') {
    // 多选题还没提交：回车 = 提交
    const mp = typeof multiPending === 'function' ? multiPending() : '';
    if (mp === 'study') { submitMultiChoice(); e.preventDefault(); return; }
    if (mp === 'drill') { drillSubmit(); e.preventDefault(); return; }
    const nextBtn = document.getElementById('nextBtn');
    if (nextBtn.style.display !== 'none' && document.getElementById('postActions').style.display !== 'none') {
      nextQuestion(); e.preventDefault();
    }
  }
});

// 填空题输入框回车提交
document.getElementById('textInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault();
    submitAnswer();
  }
});

// Init
function init() {
  // 设置项补默认值（老用户升级时不丢原有设置）
  if (!settings.batchSize) settings.batchSize = BATCH_SIZE;
  if (settings.autoProgressCard === undefined) settings.autoProgressCard = true;
  if (!settings.visionModel) settings.visionModel = 'deepseek-flash';
  if (!settings.baseUrl) settings.baseUrl = DEFAULT_BASE_URL;
  if (settings.aiStructure === undefined) settings.aiStructure = true;
  const aiBox = document.getElementById('extractAiStructure');
  if (aiBox) aiBox.checked = settings.aiStructure !== false;

  // Normalize all projects' KPs
  (data.projects || []).forEach(project => {
    (project.kps || []).forEach(kp => {
      if (!kp.currentLevel || kp.currentLevel === 'choice') { /* fine */ }
      if (!kp.questions) kp.questions = { choice: [], fill_blank: [], short_answer: [] };
      // 老数据迁移：之前导入的题目（AI 抽取的 imported、手动导入的标签）没有 drill 标记，补上并归到练习模式
      if (kp.drill === undefined && (kp.imported || (kp.tags || []).indexOf('手动导入') >= 0)) kp.drill = true;
      if (kp.drill) {
        // 练习组：不参与等级/熟练度那套，只保证练习字段齐全
        if (kp.drillRounds === undefined) kp.drillRounds = 0;
        if (kp.currentLevel === 'mastered') { kp.currentLevel = getLevelOrder(kp)[0] || 'choice'; kp.masteredAt = null; }
        if (!kp.weight) kp.weight = 100;
        if (kp.hidden === undefined) kp.hidden = false;
        if (!kp.killedAt) kp.killedAt = null;
        if (!kp.respawnDays) kp.respawnDays = RESPAWN_DAYS;
        ['choice', 'fill_blank', 'short_answer'].forEach(t => {
          (kp.questions[t] || []).forEach(q => {
            if (!q.id) q.id = uid();
            if (q.tries === undefined) q.tries = 0;
            if (q.correct === undefined) q.correct = 0;
            if (q.lastWrong === undefined) q.lastWrong = false;
            if (q.streak === undefined) q.streak = 0;
            if (q.understandOnly === undefined) q.understandOnly = false;
          });
        });
        return;
      }
      const order = getLevelOrder(kp);
      if (order.length === 0) { kp.currentLevel = 'mastered'; return; }
      if (!order.includes(kp.currentLevel)) kp.currentLevel = order[0];
      if (!kp.questions) kp.questions = { choice: [], fill_blank: [], short_answer: [] };
      if (!kp.weight) kp.weight = 100;
      if (kp.reviewInterval === undefined) kp.reviewInterval = (project.reviewIntervalDays || DEFAULT_REVIEW_DAYS);
      if (kp.reviewEase === undefined) kp.reviewEase = 1.8;
      if (kp.reviewPasses === undefined) kp.reviewPasses = 0;
      if (kp._wasCorrectBefore === undefined) kp._wasCorrectBefore = false;
      if (kp._peakLevel === undefined) kp._peakLevel = null;
      if (kp.masteredAt === undefined) kp.masteredAt = (kp.currentLevel === 'mastered' ? Date.now() : null);
      // Migrate old KP-level understandOnly → question-level
      const _wasUnderstandOnly = kp.understandOnly === true;
      if (kp.understandOnly !== undefined) delete kp.understandOnly;
      if (kp.inWrongBook === undefined) kp.inWrongBook = false;
      if (kp.wrongCycles === undefined) kp.wrongCycles = 0;
      ['choice', 'fill_blank', 'short_answer'].forEach(t => {
        (kp.questions[t] || []).forEach(q => {
          if (!q.id) q.id = uid();
          if (q.streak === undefined) q.streak = 0;
          if (_wasUnderstandOnly) q.understandOnly = true;
          if (q.understandOnly === undefined) q.understandOnly = false;
        });
      });
    });
    // Ensure project has all required fields
    if (!project.stats) project.stats = { today: todayStr, count: 0, correct: 0, attempts: 0 };
    if (!project.coolingPool) project.coolingPool = [];
    if (project.lastKilled === undefined) project.lastKilled = null;
    if (project._celebrated === undefined) project._celebrated = false;
    if (!project.activeBatch) project.activeBatch = 1;
    if (project.reviewMode === undefined) project.reviewMode = false;
    if (project.reviewIntervalDays === undefined) project.reviewIntervalDays = DEFAULT_REVIEW_DAYS;
    // Ensure all KPs have batch/respawn fields, migrate old killed->hidden
    (project.kps || []).forEach((kp, i) => {
      if (!kp.batch) kp.batch = Math.floor(i / batchSize()) + 1;
      if (kp.killed !== undefined && kp.hidden === undefined) kp.hidden = kp.killed;
      if (kp.hidden === undefined) kp.hidden = false;
      if (!kp.killedAt) kp.killedAt = null;
      if (!kp.respawnDays) kp.respawnDays = RESPAWN_DAYS;
      delete kp.killed;
    });
  });

  // Set celebrated flag for active project
  const mastered = getMasteredCount();
  const total = getTotalActive();
  if (total > 0 && mastered >= total) proj()._celebrated = true;

  saveData(data);
  updateTopBar();
  renderStudy();
  renderBank();

  // Load settings into form
  fillApiForm();
}

async function boot() {
  data = await loadDataAsync();
  await loadImageBank();

  // Reset today stats if new day (all projects)
  (data.projects || []).forEach(p => {
    if (!p.stats) p.stats = { today: '', count: 0, correct: 0, attempts: 0 };
    if (p.stats.today !== todayStr) { p.stats.today = todayStr; p.stats.count = 0; }
    if (!p.coolingPool) p.coolingPool = [];
    if (p.lastKilled === undefined) p.lastKilled = null;
    if (p._celebrated === undefined) p._celebrated = false;
  });

  if (!data.projects || data.projects.length === 0) {
    data.projects = [{ id: uid(), name: '默认项目', kps: [], stats: { today: todayStr, count: 0, correct: 0, attempts: 0 }, coolingPool: [], lastKilled: null, _celebrated: false, activeBatch: 1, reviewMode: false, reviewIntervalDays: 2 }];
    data.activeProjectId = data.projects[0].id;
  }

  init();
}

boot().catch(e => {
  console.error(e);
  try { toast('启动失败：' + e.message, 'error'); } catch (_) {}
});

// PWA：只有部署在 http(s) 上才挂 manifest / 注册 SW；本地 file:// 打开不触发跨域报错
if (/^https?:$/.test(location.protocol)) {
  if (!document.querySelector('link[rel=manifest]')) {
    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = 'manifest.webmanifest';
    document.head.appendChild(link);
  }
  if ('serviceWorker' in navigator && !location.pathname.includes('index.dev')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
}

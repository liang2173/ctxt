// ──────────────────────────────────────
// 3. DATA STORE
// ──────────────────────────────────────
const STORE_KEY = 'quiz_app_data';
const BACKUP_KEY = 'quiz_app_data_backup';
const SETTINGS_KEY = 'quiz_app_settings';

function loadData() {
  const tryParse = (raw) => {
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // Migrate old flat format to project-based format
    if (!parsed.projects && parsed.kps) {
      const p = {
        id: uid(), name: '默认项目',
        kps: parsed.kps.map((kp, i) => { kp.batch = kp.batch || 1; kp.hidden = kp.hidden || kp.killed || false; kp.killedAt = kp.killedAt || null; kp.respawnDays = kp.respawnDays || 2; return kp; }),
        stats: parsed.stats || { today: '', count: 0, correct: 0, attempts: 0 },
        coolingPool: parsed.coolingPool || [],
        lastKilled: parsed.lastKilled || null,
        _celebrated: false,
        activeBatch: 1
      };
      return { projects: [p], activeProjectId: null };
    }
    if (!parsed.projects) parsed.projects = [];
    return parsed;
  };

  // Fast path: raw parse only, no migrations — used for backup recovery
  const rawParse = (raw) => {
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (obj && obj.projects && obj.projects.length > 0) return obj;
    return null;
  };

  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { projects: [], activeProjectId: null };
    const result = tryParse(raw);
    if (result) return result;
    // tryParse returned null (should not happen for valid raw, but guard)
    return { projects: [], activeProjectId: null };
  } catch {
    // Main data corrupted or migration bug — try backup with minimal processing
    try {
      const backupRaw = localStorage.getItem(BACKUP_KEY);
      const recovered = rawParse(backupRaw);  // skip migrations, use as-is
      if (recovered) {
        // Restore backup to main key so next load succeeds
        localStorage.setItem(STORE_KEY, backupRaw);
        setTimeout(() => toast('⚠️ 检测到数据异常，已从本地备份恢复上次进度', 'warning'), 800);
        return recovered;
      }
    } catch {}
    return { projects: [], activeProjectId: null };
  }
}

function saveData(d) {
  d._savedAt = Date.now();
  let json = '';
  try { json = JSON.stringify(d); } catch(e) { toast('数据序列化失败，请重试', 'error'); return; }
  // localStorage 只当快速启动缓存；写满后不再反复弹窗，交给 IndexedDB
  if (!_lsDisabled) {
    try {
      localStorage.setItem(BACKUP_KEY, json);
      localStorage.setItem(STORE_KEY, json);
    } catch(e) {
      _lsDisabled = true;
      toast('localStorage 已满，后续进度自动存到 IndexedDB（容量更大）', 'warning');
    }
  }
  idbPut('kv', 'main', d).catch(() => {});
}

// Active project helper — always returns a valid project, creating one if needed
function proj() {
  if (!data.projects || data.projects.length === 0) {
    const p = { id: uid(), name: '默认项目', kps: [], stats: { today: '', count: 0, correct: 0, attempts: 0 }, coolingPool: [], lastKilled: null, _celebrated: false, activeBatch: 1, reviewMode: false, reviewIntervalDays: DEFAULT_REVIEW_DAYS };
    data.projects = [p];
    data.activeProjectId = p.id;
    saveData(data);
  }
  if (!data.activeProjectId || !data.projects.find(p => p.id === data.activeProjectId)) {
    data.activeProjectId = data.projects[0].id;
  }
  const p = data.projects.find(p => p.id === data.activeProjectId);
  return p || data.projects[0];
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? JSON.parse(raw) : { apiKey: '', model: 'deepseek-chat' };
  } catch { return { apiKey: '', model: 'deepseek-chat' }; }
}

function saveSettings(s) { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); }

// 每批知识点数量：设置页可改，默认 10
function batchSize() {
  const n = parseInt((settings && settings.batchSize) || 0, 10);
  return (n >= 1 && n <= 100) ? n : BATCH_SIZE;
}

// ── IndexedDB：主数据与图片的长期仓库（localStorage 只当快速启动缓存）──
const DB_NAME = 'quiz_app_db';
const DB_VER = 1;
let _dbPromise = null;
let _lsDisabled = false;
let _idbSaveTimer = null;

function openAppDB() {
  if (_dbPromise) return _dbPromise;
  _dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) { reject(new Error('IndexedDB 不可用')); return; }
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('images')) db.createObjectStore('images');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return _dbPromise;
}

async function idbGet(store, key) {
  const db = await openAppDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(store, key, val) {
  const db = await openAppDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).put(val, key);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDel(store, key) {
  const db = await openAppDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).delete(key);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function idbEntries(store) {
  const db = await openAppDB();
  return new Promise((resolve, reject) => {
    const out = [];
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).openCursor();
    req.onsuccess = () => {
      const cur = req.result;
      if (cur) { out.push({ key: cur.key, value: cur.value }); cur.continue(); }
      else resolve(out);
    };
    req.onerror = () => reject(req.error);
  });
}

// 启动时选“更新的一份”：IDB 与 localStorage 谁的时间戳新用谁
async function loadDataAsync() {
  const local = loadData();  // 同步解析 + 旧格式迁移，作为兜底
  try {
    const dbData = await idbGet('kv', 'main');
    if (dbData && dbData.projects) {
      const localTime = (local && local._savedAt) || 0;
      const dbTime = dbData._savedAt || 0;
      if (dbTime >= localTime) return dbData;
    }
    if (local && local.projects && local.projects.length) {
      local._savedAt = local._savedAt || Date.now();
      await idbPut('kv', 'main', local);
    }
    return local;
  } catch (e) {
    return local;  // IndexedDB 不可用（老浏览器 / 某些 file:// 环境）就退回 localStorage
  }
}

let data = { projects: [], activeProjectId: null };
let settings = loadSettings();
const todayStr = new Date().toDateString();


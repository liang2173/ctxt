// 7. UI STATE
// ──────────────────────────────────────
data.currentKP = null;
data.currentQuestion = null;

function getMasteredCount() {
  const p = proj();
  // 练习组（drill）没有"掌握"这一说，不计入
  return p.kps.filter(kp => !kp.hidden && !kp.drill && kp.currentLevel === 'mastered').length;
}

function getTotalActive() {
  // 练习组（drill）不算进"待掌握知识点"，它们在「练习」页单独刷
  return proj().kps.filter(kp => !kp.hidden && !kp.drill && !isPendingKP(kp)).length;
}

function updateTopBar() {
  const p = proj();
  const activeBatch = p.activeBatch || 1;
  // Current batch progress (primary bar)
  // 练习组（drill）不进这条：它们没有"掌握"这一说，混进来会让分母永远清不掉
  const batchSource = p.kps.filter(k => !k.hidden && !k.drill);
  const batchKPs = batchSource.filter(k => (k.batch || 1) === activeBatch);
  const batchMastered = batchKPs.filter(k => k.currentLevel === 'mastered').length;
  const batchTotal = batchKPs.length;
  const maxBatch = Math.max(...batchSource.map(k => k.batch || 1), 1);
  const batchLabel = maxBatch > 1 ? `第${activeBatch}/${maxBatch}批` : '';
  document.getElementById('progressText').textContent = batchTotal > 0 ? `${batchLabel} ${batchMastered}/${batchTotal}` : '0/0';
  document.getElementById('progressFill').style.width = batchTotal > 0 ? `${(batchMastered / batchTotal) * 100}%` : '0%';
  // Overall progress as secondary text
  const totalMastered = getMasteredCount();
  const totalActive = getTotalActive();
  const la = document.getElementById('lastActive');
  if (la) {
    la.style.display = '';
    la.textContent = `总进度 ${totalMastered}/${totalActive}${p.lastActiveAt ? ' · 上次 ' + (new Date(p.lastActiveAt).getMonth()+1) + '月' + new Date(p.lastActiveAt).getDate() + '日' : ''}`;
  }
  document.getElementById('todayCount').textContent = proj().stats.count;
  const acc = proj().stats.attempts > 0 ? Math.round((proj().stats.correct / proj().stats.attempts) * 100) : 0;
  document.getElementById('accuracyVal').textContent = acc + '%';
  updateProjectSelect();
}


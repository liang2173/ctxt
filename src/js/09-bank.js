// ──────────────────────────────────────
// 9. BANK VIEW
// ──────────────────────────────────────
function renderBank() {
  renderProjectList();
  updateProjectSelect();
  const list = document.getElementById('kpList');
  list.innerHTML = '';
  const active = proj().kps.filter(k => !k.hidden);
  const hidden = proj().kps.filter(k => k.hidden);
  if (active.length === 0 && hidden.length === 0) {
    list.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:24px;">暂无知识点</p>';
    return;
  }

  // Active KPs
  active.forEach(kp => {
    renderKPItem(list, kp);
  });

  // Hidden KPs (separator)
  if (hidden.length > 0) {
    const sep = document.createElement('div');
    sep.style.cssText = 'padding:12px 0;margin-top:8px;border-top:1px dashed var(--border);font-size:.8rem;color:var(--text-muted);text-align:center;';
    sep.textContent = `🔪 已斩杀 (${hidden.length}个，${RESPAWN_DAYS}天后自动复活)`;
    list.appendChild(sep);
    hidden.forEach(kp => {
      renderKPItem(list, kp);
    });
  }
}

function renderKPItem(list, kp) {
  const totalQ = (kp.questions.choice?.length || 0) + (kp.questions.fill_blank?.length || 0) + (kp.questions.short_answer?.length || 0);
  const pendingQ = ['choice', 'fill_blank', 'short_answer']
    .reduce((s, t) => s + ((kp.questions[t] || []).filter(q => q.needsAnswer).length), 0);
  const div = document.createElement('div');
  div.className = 'kp-item' + (kp.hidden ? ' killed' : '');

  // 练习组（导入题库）：不显示等级/熟练度/斩杀，显示练习进度
  if (kp.drill) {
    const s = drillGroupStats(kp);
    const pendingBadge = pendingQ
      ? ` · <span class="ex-badge pending">待补答案 ${pendingQ}</span>`
      : '';
    div.innerHTML = `
      <div class="kp-info" style="cursor:pointer;" onclick="viewKPQuestions('${kp.id}')" title="点击查看这一组的全部题目">
        <div class="kp-content">${escapeHtml(kp.content || kp.tags.join(' · ') || '(未命名)')}</div>
        <div class="kp-meta">
          <span class="ex-badge ok">练习组</span> · ${totalQ} 题 · ${s.rounds ? `已刷 ${s.rounds} 轮` : '还没刷过'}${s.wrong ? ` · <span style="color:var(--danger);">错题 ${s.wrong}</span>` : ''}${pendingBadge}
        </div>
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn btn-sm btn-primary" onclick="event.stopPropagation();startDrill('${kp.id}','seq')">▶ 练这组</button>
        <button class="btn btn-sm btn-ghost" onclick="event.stopPropagation();resetDrill('${kp.id}')">清零记录</button>
      </div>
    `;
    list.appendChild(div);
    return;
  }

  const batchLabel = kp.batch ? `第${kp.batch}批 · ` : '';
  const respawnInfo = kp.hidden && kp.killedAt
    ? ` · ${Math.round((Date.now() - kp.killedAt) / 3600000)}小时前斩杀`
    : '';
  const pendingBadge = pendingQ
    ? ` · <span class="ex-badge pending">待补答案 ${pendingQ}</span>`
    : '';
  div.innerHTML = `
    <div class="kp-info" style="cursor:pointer;" onclick="viewKPQuestions('${kp.id}')" title="点击查看知识点原文及所有题目">
      <div class="kp-content">${escapeHtml(kp.content || kp.tags.join(' · ') || '(未命名)')}</div>
      <div class="kp-meta">
        <span class="level-dot ${kp.currentLevel === 'mastered' ? 'level-mastered' : kp.currentLevel === 'short_answer' ? 'level-short' : kp.currentLevel === 'fill_blank' ? 'level-fill' : 'level-choice'}"></span>
        ${batchLabel}${levelLabel(kp.currentLevel)} · ${totalQ} 题 · <span class="${weightLabel(kp).cls}">${weightLabel(kp).emoji} ${weightLabel(kp).text}</span>${respawnInfo}${pendingBadge}
        ${kp.hidden ? ' · 🔪 已斩杀' : ''}
      </div>
    </div>
    <div style="display:flex;gap:6px;flex-shrink:0;">
      ${kp.hidden ? `<button class="btn btn-sm btn-ghost" onclick="event.stopPropagation();unkillKP('${kp.id}')">恢复</button>` : `<button class="btn btn-sm btn-danger" onclick="event.stopPropagation();killKP('${kp.id}'); renderBank();">斩杀</button>`}
      <button class="btn btn-sm btn-ghost" onclick="event.stopPropagation();resetKP('${kp.id}')">重置</button>
    </div>
  `;
  list.appendChild(div);
}

function resetKP(kpId) {
  const kp = proj().kps.find(k => k.id === kpId);
  if (!kp) return;
  kp.currentLevel = getLevelOrder(kp)[0] || 'choice';
  kp.weight = 100;
  kp.hidden = false;
  kp.killedAt = null;
  kp._wasCorrectBefore = false;
  kp._peakLevel = null;
  kp.inWrongBook = false;
  kp.wrongCycles = 0;
  // Reset all question streaks and understandOnly flags
  ['choice', 'fill_blank', 'short_answer'].forEach(t => {
    (kp.questions[t] || []).forEach(q => { q.streak = 0; q.understandOnly = false; });
  });
  saveData(data);
  renderBank();
  renderStudy();
  toast('知识点已重置', 'info');
}

// ──────────────────────────────────────

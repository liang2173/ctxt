// 11. CELEBRATION
// ──────────────────────────────────────
function showCelebration() {
  const messages = [
    '🎉 太棒了！你已掌握全部知识点！',
    '🏆 恭喜！所有题目已通关！',
    '⭐ 了不起！知识尽在掌握之中！',
    '🚀 满分！你是记忆大师！',
  ];
  const msg = messages[Math.floor(Math.random() * messages.length)];
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.id = 'celebrationOverlay';
  overlay.innerHTML = `<div class="overlay-card"><div class="overlay-emoji">🎉</div><h2>${msg}</h2><p>共掌握 ${getMasteredCount()} 个知识点</p><button class="btn btn-primary btn-lg" onclick="document.getElementById('celebrationOverlay').remove()">继续学习</button></div>`;
  document.body.appendChild(overlay);
  overlay.onclick = function(e) { if (e.target === overlay) overlay.remove(); };
  spawnConfetti();
}

function spawnConfetti() {
  const colors = ['#4f46e5','#10b981','#f59e0b','#ef4444','#ec4899','#06b6d4','#8b5cf6'];
  for (let i = 0; i < 80; i++) {
    const el = document.createElement('div');
    el.className = 'confetti-piece';
    el.style.left = Math.random() * 100 + '%';
    el.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    el.style.width = (6 + Math.random() * 8) + 'px';
    el.style.height = (6 + Math.random() * 8) + 'px';
    el.style.animationDuration = (2 + Math.random() * 3) + 's';
    el.style.animationDelay = Math.random() * 0.5 + 's';
    el.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }
}

// ──────────────────────────────────────

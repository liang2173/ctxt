// 6. MANUAL PARSER
// ──────────────────────────────────────
function parseManualText(text, groupSize) {
  const lines = text.split('\n').map(l => l.trim()).filter(l => l);
  const items = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Check for choice question
    if (!line.match(/^[A-Za-z][\.．\、\)）]\s/) && !line.match(/^答案\s*[:：]/i)) {
      const qLine = line;
      const options = [];
      i++;
      while (i < lines.length && lines[i].match(/^[A-Za-z][\.．\、\)）]\s/)) {
        options.push(lines[i]);
        i++;
      }
      let answer = '';
      if (i < lines.length && lines[i].match(/^答案\s*[:：]/i)) {
        answer = lines[i].replace(/^答案\s*[:：]\s*/i, '').trim();
        i++;
      }
      if (options.length >= 2) {
        // 没写"答案："就不再瞎猜第一个选项，标成待补答案
        items.push({
          type: 'choice',
          text: qLine,
          options: options,
          answer: answer,
          needsAnswer: !answer,
          explanation: ''
        });
      } else {
        // Try separator parse
        const sep = line.includes('|') ? '|' : line.includes('=') ? '=' : line.includes('：') ? '：' : line.includes(':') ? ':' : null;
        if (sep) {
          const parts = line.split(sep);
          const q = parts[0].trim();
          const a = parts.slice(1).join(sep).trim();
          const type = (q.includes('____') || q.includes('（）') || q.includes('()')) ? 'fill_blank' : 'short_answer';
          items.push({ type, text: q, answer: a, options: [], needsAnswer: !a, explanation: '' });
        } else {
          items.push({ type: 'short_answer', text: line, answer: '', options: [], needsAnswer: true, explanation: '' });
        }
      }
    } else {
      i++;
    }
  }

  // 切成若干练习组（默认 10 题一组），按原题顺序
  if (items.length === 0) return [];
  const size = Math.max(1, parseInt(groupSize || 10, 10) || 10);
  const parts = Math.ceil(items.length / size);
  const groups = [];
  for (let g = 0; g < parts; g++) {
    const chunk = items.slice(g * size, g * size + size);
    const questions = { choice: [], fill_blank: [], short_answer: [] };
    chunk.forEach((item, idx) => {
      const q = {
        id: uid(), type: item.type, text: item.text, options: item.options,
        answer: item.needsAnswer ? '' : item.answer,
        explanation: item.explanation, keywords: [], streak: 0, understandOnly: false,
        order: idx, num: '',
        tries: 0, correct: 0, lastWrong: false
      };
      if (item.needsAnswer) q.needsAnswer = true;
      if (item.type === 'fill_blank') {
        const blankCount = (String(item.text).match(/____|＿＿/g) || []).length;
        q.blanks = blankCount > 1 ? String(item.answer).split(/[；;、,，]/).map(s => s.trim()).filter(Boolean) : null;
        if (q.blanks && q.blanks.length !== blankCount) q.blanks = null;
      }
      questions[item.type].push(q);
    });
    groups.push({
      id: uid(),
      content: '手动导入' + (parts > 1 ? `（${g + 1}/${parts}）` : '') + '（练习组）',
      tags: ['手动导入'],
      questions: questions,
      currentLevel: 'choice',
      _peakLevel: null,
      streak: 0,
      weight: 100,
      hidden: false,
      killedAt: null,
      respawnDays: RESPAWN_DAYS,
      _wasCorrectBefore: false,
      inWrongBook: false,
      wrongCycles: 0,
      masteredAt: null,
      imported: true,
      drill: true,        // 练习组：原题反复刷，不走知识点三级
      drillRounds: 0
    });
  }
  return groups;
}

// ──────────────────────────────────────

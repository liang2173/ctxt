// 核心纯函数回归测试：node tests/run-tests.mjs
// 直接从 src/js 分片里抽取函数源码，在 vm 沙箱里跑，不需要浏览器和第三方依赖
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = f => readFileSync(join(ROOT, 'src/js', f), 'utf8');

// 抽一个顶层函数：从 "function name(" 到下一个顶格 "}"
function fn(file, name) {
  const src = read(file);
  const start = src.indexOf(`function ${name}(`);
  assert(start >= 0, `找不到函数 ${name} (${file})`);
  const end = src.indexOf('\n}', start);
  assert(end > start, `函数 ${name} 没有正常结束`);
  return src.slice(start, end + 2);
}

const levelRankLine = read('10-import-export.js').match(/const LEVEL_RANK = [^\n]+;/)[0];
const splitPromptDecl = read('05-ai-generator.js').match(/const SPLIT_SYSTEM_PROMPT = `[\s\S]*?`;/)[0];
const systemPromptDecl = read('05-ai-generator.js').match(/const SYSTEM_PROMPT = `[\s\S]*?`;/)[0];

const src = [
  levelRankLine,
  splitPromptDecl,
  systemPromptDecl,
  fn('01-utility.js', 'uid'),
  fn('08-study.js', 'normalizeFillText'),
  fn('08-study.js', 'levenshtein'),
  fn('08-study.js', 'checkFillAnswer'),
  fn('05-ai-generator.js', 'normOptionText'),
  fn('05-ai-generator.js', 'dedupeBy'),
  fn('05-ai-generator.js', 'validateAndRepair'),
  fn('10-import-export.js', 'splitIntoChunks'),
  fn('10-import-export.js', 'mergeProgressItem'),
  fn('10-import-export.js', 'countEffectiveChars'),
  fn('10-import-export.js', 'estimateKnowledgePoints'),
  fn('10-import-export.js', 'splitChunkInHalf'),
  read('13-extract.js').match(/const EXTRACT_QSTART_RE = [^\n]+;/)[0],
  read('13-extract.js').match(/const EXTRACT_LINE_DECOR_RE = [^\n]+;/)[0],
  read('13-extract.js').match(/const EXTRACT_QHEAD_RE = [^\n]+;/)[0],
  read('13-extract.js').match(/const EXTRACT_QHEAD_HINT_RE = [^\n]+;/)[0],
  read('13-extract.js').match(/const EXTRACT_QSTART_STRONG_RE = [^\n]+;/)[0],
  read('13-extract.js').match(/const EXTRACT_QSTART_WEAK_RE = [^\n]+;/)[0],
  read('13-extract.js').match(/const JUDGE_TRUE = [^\n]+;/)[0],
  read('13-extract.js').match(/const JUDGE_FALSE = [^\n]+;/)[0],
  read('13-extract.js').match(/const EX_RISK_RE = [^\n]+;/)[0],
  read('04-engine.js').match(/const DEFAULT_REVIEW_DAYS = [^\n]+;/)[0],
  fn('04-engine.js', 'answerableQs'),
  fn('04-engine.js', 'isPendingKP'),
  fn('04-engine.js', 'getLevelOrder'),
  fn('13-extract.js', 'normalizeForMatch'),
  fn('13-extract.js', 'stripLineDecor'),
  fn('13-extract.js', 'scanQuestionHeads'),
  fn('13-extract.js', 'splitOversizedBlock'),
  fn('13-extract.js', 'splitForExtract'),
  fn('13-extract.js', 'countQuestionNumbers'),
  fn('13-extract.js', 'computeMissingNumbers'),
  fn('13-extract.js', 'dedupeExtractItems'),
  fn('13-extract.js', '_snippetNeedles'),
  fn('13-extract.js', '_locateInRange'),
  fn('13-extract.js', '_snippetIn'),
  fn('13-extract.js', 'findSourceSnippet'),
  fn('13-extract.js', 'verifyExtracted'),
  fn('13-extract.js', 'parseExtractResult'),
  fn('13-extract.js', 'exIsRisk'),
  fn('13-extract.js', 'buildExtractedKP'),
  fn('13-drill.js', 'drillAllQuestions'),
  fn('13-drill.js', 'drillAnswerable'),
  fn('13-drill.js', 'drillGroupStats'),
  fn('13-drill.js', 'drillTierRank'),
  fn('13-drill.js', 'drillSortByTier'),
  fn('13-drill.js', 'drillSessionSnapshot'),
  fn('13-drill.js', 'drillSnapProgress'),
  fn('13-drill.js', 'drillRetryGap'),
  fn('13-drill.js', 'drillRetryPos'),
  fn('13-drill.js', 'drillSessionRestore'),
  fn('13-drill.js', 'drillViewOf'),
  fn('10-import-export.js', 'drillStats'),
  read('04-engine.js').match(/const RESPAWN_DAYS = [^\n]+;/)[0],
  fn('06-manual.js', 'parseManualText'),
  read('05-ai-generator.js').match(/const DEFAULT_BASE_URL = [^\n]+;/)[0],
  fn('05-ai-generator.js', 'normalizeBaseUrl'),
  fn('05-ai-generator.js', 'getBaseUrl'),
  fn('05-ai-generator.js', 'chatCompletionsUrl'),
  fn('05-ai-generator.js', 'stripCodeFences'),
  fn('05-ai-generator.js', 'parseSSE'),
  fn('05-ai-generator.js', 'describeApiError'),
  fn('05-ai-generator.js', '_repairStringEscaping'),
  fn('05-ai-generator.js', '_salvageTopObjects'),
  fn('05-ai-generator.js', '_salvageQuestionObjects'),
  fn('05-ai-generator.js', 'safeParseJSON'),
  fn('05-ai-generator.js', 'parseSplitResult'),
  fn('05-ai-generator.js', 'buildKPQuestionsPrompt'),
  fn('05-ai-generator.js', 'mergeKPsToOne'),
  fn('01-utility.js', 'isMultiQuestion'),
  fn('01-utility.js', 'multiAnswerTexts'),
  fn('01-utility.js', 'gradeMulti'),
  fn('01-utility.js', 'answerLettersOf'),
  fn('13-extract.js', 'normalizeSourceText'),
  fn('13-extract.js', 'findLoose'),
  fn('13-extract.js', 'findLooseFrom'),
  fn('13-extract.js', 'locateAnchor'),
  fn('13-extract.js', 'blockStartAt'),
  fn('13-extract.js', 'extendSharedStart'),
  fn('13-extract.js', 'buildStructurePlan'),
  fn('13-extract.js', 'sharedGroupSnippet'),
  fn('13-extract.js', 'findSharedStem'),
  fn('13-extract.js', 'sharedSubOrder'),
  fn('13-extract.js', 'mergeSharedItems'),
  fn('13-extract.js', 'buildSharedGroupItem'),
  fn('01-utility.js', 'isSharedGroup'),
  fn('01-utility.js', 'isClozeGroup'),
  fn('01-utility.js', 'clozeSubAnswerIdx'),
  fn('01-utility.js', 'gradeClozeGroup'),
  fn('01-utility.js', 'clozeAnswerString'),
  fn('01-utility.js', 'sharedSubAnswerIdx'),
  fn('01-utility.js', 'gradeSharedGroup'),
  fn('01-utility.js', 'sharedAnswerString'),
  fn('01-utility.js', 'parseSharedAnswerString'),
  fn('01-utility.js', 'splitSubParts'),
  fn('01-utility.js', 'splitSubAnswers'),
  fn('01-utility.js', 'tierLabel'),
  fn('01-utility.js', 'backupFileName'),
  fn('16-exam.js', 'jsonTypeKind'),
  fn('16-exam.js', 'parseBlanksFromAnswer'),
  fn('16-exam.js', 'normalizeQuestionItem'),
  fn('16-exam.js', 'parseQuestionJSON'),
  fn('16-exam.js', 'buildJSONQuestion'),
  fn('16-exam.js', 'jsonHasKnowledge'),
  fn('16-exam.js', 'jsonKnowledgeGroups'),
  fn('16-exam.js', 'jsonKnowledgeGroupCount'),
  fn('16-exam.js', 'buildJSONKP'),
  fn('16-exam.js', 'buildJSONKPs'),
  fn('16-exam.js', 'agentPromptText'),
  fn('16-exam.js', 'examFullScore'),
  fn('16-exam.js', 'examScoreQuestion'),
  read('16-exam.js').match(/const EXAM_SELF_LEVELS = [\s\S]*?\];/)[0],
  fn('16-exam.js', 'examSelfRatio'),
  fn('16-exam.js', 'examSelfTierByRatio'),
  fn('17-qa.js', 'qaFingerprint'),
  fn('17-qa.js', 'qaCacheOf'),
  fn('17-qa.js', 'qaChatSlice'),
  read('18-paper.js').match(/const PAPER_KINDS = \[[\s\S]*?\];/)[0],
  read('18-paper.js').match(/const PAPER_DEFAULT_QUOTA = [^\n]+;/)[0],
  read('18-paper.js').match(/const PAPER_DEFAULT_SCORE = [^\n]+;/)[0],
  fn('18-paper.js', 'paperKindOf'),
  fn('18-paper.js', 'paperQuotaTotal'),
  fn('18-paper.js', 'paperKindCounts'),
  fn('18-paper.js', 'paperKindScoreDefault'),
  fn('18-paper.js', 'paperWeight'),
  fn('18-paper.js', 'paperWeightedOne'),
  fn('18-paper.js', 'paperShuffleArr'),
  fn('18-paper.js', 'paperPick'),
  fn('18-paper.js', 'paperShuffleView'),
  fn('18-paper.js', 'paperPrintHtml'),
].join('\n');

const ctx = vm.createContext({ console, Date, Math, String, Array, Set, Object, Map, JSON, settings: {}, imageBank: {} });
vm.runInContext(src, ctx);

const {
  normalizeFillText, levenshtein, checkFillAnswer, normOptionText,
  validateAndRepair, splitIntoChunks, mergeProgressItem, countEffectiveChars, estimateKnowledgePoints, splitChunkInHalf,
  normalizeForMatch, splitForExtract, countQuestionNumbers,
  findSourceSnippet, verifyExtracted, parseExtractResult,
  answerableQs, isPendingKP, getLevelOrder, buildExtractedKP,
  drillAllQuestions, drillAnswerable, drillGroupStats, drillTierRank, drillSortByTier,
  drillSessionSnapshot, drillSnapProgress, drillRetryGap, drillRetryPos, drillSessionRestore, drillViewOf, drillStats, parseManualText,
  normalizeBaseUrl, getBaseUrl, chatCompletionsUrl, stripCodeFences, parseSSE, describeApiError,
  stripLineDecor, scanQuestionHeads, splitOversizedBlock, computeMissingNumbers, safeParseJSON, dedupeExtractItems,
  parseSplitResult, buildKPQuestionsPrompt, mergeKPsToOne,
  isMultiQuestion, multiAnswerTexts, gradeMulti, answerLettersOf, normalizeSourceText,
  findLoose, locateAnchor, blockStartAt, buildStructurePlan,
  extendSharedStart, sharedGroupSnippet, findSharedStem, mergeSharedItems, buildSharedGroupItem,
  isSharedGroup, sharedSubAnswerIdx, gradeSharedGroup, sharedAnswerString, parseSharedAnswerString, tierLabel,
  splitSubParts, splitSubAnswers,
  backupFileName,
  isClozeGroup, clozeSubAnswerIdx, gradeClozeGroup, clozeAnswerString,
  jsonTypeKind, parseBlanksFromAnswer, normalizeQuestionItem, parseQuestionJSON, agentPromptText, examFullScore, examScoreQuestion,
  buildJSONQuestion, jsonHasKnowledge, jsonKnowledgeGroups, jsonKnowledgeGroupCount, buildJSONKP, buildJSONKPs,
  examSelfRatio, examSelfTierByRatio, qaFingerprint, qaCacheOf, qaChatSlice,
  paperKindOf, paperQuotaTotal, paperKindCounts, paperKindScoreDefault, paperWeight, paperWeightedOne, paperShuffleArr, paperPick, paperShuffleView,
  paperPrintHtml
} = ctx;

let passed = 0;
function test(name, f) {
  try { f(); passed++; console.log('  ✓ ' + name); }
  catch (e) { console.error('  ✗ ' + name + '：' + e.message); process.exitCode = 1; }
}

console.log('\n[1] 填空判分');
test('全角转半角、去标点、转小写', () => {
  assert.equal(normalizeFillText('　ＡＢＣ！'), 'abc');
});
test('编辑距离', () => {
  assert.equal(levenshtein('kitten', 'sitting'), 3);
});
test('精确匹配 + 忽略标点', () => {
  assert.equal(checkFillAnswer('用地面积。', '用地面积'), true);
  assert.equal(checkFillAnswer('绿地与广场用地', '绿地与广场用地'), true);
});
test('多答案用逗号分隔', () => {
  assert.equal(checkFillAnswer('广场', '绿地与广场用地，广场'), true);
});
test('短答案不放水（2 字错 1 字判错）', () => {
  assert.equal(checkFillAnswer('南就', '南京'), false);
});
test('长答案容忍个别错字', () => {
  assert.equal(checkFillAnswer('土地与设施的利用效果', '土地与设施的利用效率'), true);
});

console.log('\n[2] 题目质检');
test('选项去字母前缀', () => {
  assert.equal(normOptionText('A. 选项甲'), '选项甲');
  assert.equal(normOptionText('B、选项乙'), '选项乙');
  assert.equal(normOptionText('E. 选项戊'), '选项戊');
  assert.equal(normOptionText('F．选项己'), '选项己');
  assert.equal(normOptionText('G. 选项庚'), '选项庚');
  assert.equal(normOptionText('Z、选项癸'), '选项癸');
});
test('选项答案归一 + 剔不合格题 + 补关键词', () => {
  const kps = [{
    content: '容积率是地上建筑面积与用地面积的比值。',
    tags: ['开发强度', '  ', '指标', 'a', 'b'],
    questions: {
      choice: [
        { text: '容积率是什么的比值？', options: ['A. 地上建筑面积与用地面积', 'B. 绿地与用地', 'C. 基底与用地'], answer: 'A', explanation: '' },
        { text: '只有 1 个选项的题', options: ['唯一'], answer: '唯一' }
      ],
      fill_blank: [
        { text: '容积率等于地上建筑面积与____之比。', answer: '用地面积' },
        { text: '没有下划线的填空题', answer: '随便' }
      ],
      short_answer: [
        { text: '容积率过高有什么问题？', answer: '采光变差，基础设施压力大，交通拥堵。', keywords: [] }
      ]
    }
  }, {
    content: '太短',
    questions: {}
  }];

  const { kps: out, stats } = validateAndRepair(kps);
  assert.equal(out.length, 1);
  assert.equal(out[0].questions.choice.length, 1);
  assert.equal(out[0].questions.choice[0].answer, '地上建筑面积与用地面积');
  assert.ok(out[0].questions.choice[0].options[0].startsWith('A. '));
  assert.equal(out[0].questions.fill_blank.length, 1);
  assert.equal(out[0].questions.fill_blank[0].blanks.length, 1);
  assert.equal(out[0].questions.fill_blank[0].blanks[0], '用地面积');
  assert.ok(out[0].questions.short_answer[0].keywords.length >= 2);
  assert.equal(out[0].tags.length, 4);
  assert.ok(stats.choiceFixed >= 1);
  assert.ok(stats.choiceDropped >= 1);
  assert.ok(stats.fillDropped >= 1);
  assert.equal(stats.kpDropped, 1);
});

console.log('\n[3] 文本分片');
test('长文本切成多片且不超上限', () => {
  const text = Array.from({ length: 40 }, (_, i) => `第${i + 1}段：` + '内容'.repeat(30)).join('\n\n');
  const chunks = splitIntoChunks(text);
  assert.ok(chunks.length > 1, '应该切成多片');
  assert.ok(chunks.every(c => c.length <= 3000), '每片不应超过 3000 字');
  assert.ok(chunks.join('\n').includes('第40段'), '最后一段内容不应丢失');
});
test('有章节/小节标题的文档按整节切块，不把一节切成两半', () => {
  const secs = Array.from({ length: 8 }, (_, i) =>
    `（${'一二三四五六七八'[i]}）第${i + 1}节标题\n` + ('正文内容'.repeat(110)));
  const text = ['第1章 概述', ...secs].join('\n\n');
  const chunks = splitIntoChunks(text);
  assert.ok(chunks.length >= 2, '应该切成多块');
  assert.equal(estimateKnowledgePoints(text), 8, '考点数按小节标题估算');
  chunks.forEach(c => {
    const heads = [...c.matchAll(/（[一二三四五六七八]）第\d+节标题/g)].map(m => m[0]);
    heads.forEach(h => {
      const idx = c.indexOf(h);
      const after = c.slice(idx + h.length).trim();
      assert.ok(after.length > 50, `小节标题「${h}」不应和它的正文被拆到两块`);
    });
  });
});
test('过长分块按段落对半拆，单句也有兜底', () => {
  const chunk = Array.from({ length: 10 }, (_, i) => `第${i + 1}段：` + '甲'.repeat(80)).join('\n\n');
  const parts = splitChunkInHalf(chunk);
  assert.equal(parts.length, 2);
  assert.ok(parts[0].length + parts[1].length < chunk.length + 4);
  assert.ok(parts[0].includes('第1段') && parts[1].includes('第10段'));
  const onePara = '这是一个很长的句子。'.repeat(30);
  const p2 = splitChunkInHalf(onePara);
  assert.equal(p2.length, 2, '单段长文按句子拆');
  assert.equal(splitChunkInHalf('太短').length, 0);
});

console.log('\n[4] 进度合并');
test('等级取高、掌握时间取晚、错题取并集、连对取多', () => {
  const kp = {
    currentLevel: 'choice', masteredAt: null, weight: 100, hidden: false, killedAt: null,
    inWrongBook: false, wrongCycles: 0, _peakLevel: 'fill_blank',
    questions: { choice: [{ id: 'q1', streak: 1 }], fill_blank: [], short_answer: [] }
  };
  mergeProgressItem(kp, {
    level: 'mastered', peak: 'short_answer', weight: 120, hidden: true, killedAt: 2000,
    masteredAt: 3000, inWrongBook: true, wrongCycles: 2, streaks: { q1: 2 }
  });
  assert.equal(kp.currentLevel, 'mastered');
  assert.equal(kp.masteredAt, 3000);
  assert.equal(kp.weight, 120);
  assert.equal(kp.hidden, true);
  assert.equal(kp.inWrongBook, true);
  assert.equal(kp.wrongCycles, 2);
  assert.equal(kp.questions.choice[0].streak, 2);
  assert.equal(kp._peakLevel, 'short_answer');
});

console.log('\n[5] AI 抽取：归一化与分块');
test('核对归一化忽略空白、标点、全角', () => {
  assert.equal(normalizeForMatch('　ＡＢＣ，１２３。'), 'abc123');
});
test('按题号分块，不把一道题切成两半', () => {
  const text = [
    '1、下列关于容积率的说法正确的是（ ）',
    'A. 越高越好',
    'B. 等于地上建筑面积除以用地面积',
    '答案：B',
    '2、绿地率的分母是什么？',
    'A. 用地面积',
    'B. 建筑面积',
    '答案：A'
  ].join('\n');
  const chunks = splitForExtract(text, 30);
  assert.ok(chunks.length >= 2, '应该分成多块');
  chunks.forEach(c => {
    const hasStem = /容积率|绿地率/.test(c);
    const hasAns = /答案/.test(c);
    assert.ok(!(hasStem && !hasAns && c.split('\n').length < 3), '题干和答案不该被拆开');
  });
  assert.equal(countQuestionNumbers(text), 2);
});

console.log('\n[6] AI 抽取：逐字核对');
const SRC = [
  '1、下列关于容积率的说法，正确的是（ ）',
  'A. 容积率越高越好',
  'B. 容积率等于地上建筑面积除以用地面积',
  'C. 容积率与绿地率是同一个指标',
  '答案：B',
  '解析：容积率反映开发强度。'
].join('\n');

test('原样照抄的题核对通过', () => {
  const r = verifyExtracted({
    type: 'choice', text: '下列关于容积率的说法，正确的是（ ）',
    options: ['容积率越高越好', '容积率等于地上建筑面积除以用地面积', '容积率与绿地率是同一个指标'],
    answer: '容积率等于地上建筑面积除以用地面积', needsAnswer: false
  }, SRC);
  assert.equal(r.ok, true);
  assert.equal(r.issues.length, 0);
});

test('改写措辞的题被标红', () => {
  const r = verifyExtracted({
    type: 'choice', text: '下列关于容积率的表述，正确的是（ ）',
    options: ['容积率越高越好'], answer: '', needsAnswer: true
  }, SRC);
  assert.equal(r.ok, false);
  assert.ok(r.issues.some(m => m.includes('题干在原文中找不到')));
});

test('编造的选项被标红', () => {
  const r = verifyExtracted({
    type: 'choice', text: '下列关于容积率的说法，正确的是（ ）',
    options: ['容积率越高越好', '容积率由政府按需分配'],
    answer: '', needsAnswer: true
  }, SRC);
  assert.equal(r.ok, false);
  assert.ok(r.issues.some(m => m.includes('选项 B')));
});

test('原文片段能定位到题干与选项', () => {
  const snippet = findSourceSnippet(SRC, {
    type: 'choice', text: '下列关于容积率的说法，正确的是（ ）',
    options: ['容积率越高越好', '容积率等于地上建筑面积除以用地面积'],
    answer: '容积率等于地上建筑面积除以用地面积'
  });
  assert.ok(snippet.includes('容积率的说法'));
  assert.ok(snippet.includes('用地面积'));
});

console.log('\n[7] AI 抽取：结果规整');
test('字母答案映射到选项原文，选项去掉字母前缀', () => {
  const items = parseExtractResult({
    questions: [{
      number: '1', type: 'choice',
      text: '下列关于容积率的说法，正确的是（ ）',
      options: ['A. 容积率越高越好', 'B. 容积率等于地上建筑面积除以用地面积', 'C. 容积率与绿地率是同一个指标'],
      answer: 'B', explanation: '容积率反映开发强度。'
    }]
  }, SRC, 0);
  assert.equal(items.length, 1);
  assert.equal(items[0].options[0], '容积率越高越好');
  assert.equal(items[0].answer, '容积率等于地上建筑面积除以用地面积');
  assert.equal(items[0].needsAnswer, false);
  assert.equal(items[0].ok, true);
  assert.ok(items[0].snippet.includes('答案：B'));
});

test('没有答案的题标记待补答案且不算核对通过', () => {
  const items = parseExtractResult({
    questions: [{ type: 'choice', text: '下列关于容积率的说法，正确的是（ ）', options: ['容积率越高越好', '容积率与绿地率是同一个指标'], answer: null }]
  }, SRC, 0);
  assert.equal(items[0].needsAnswer, true);
  assert.equal(items[0].ok, true, '没答案不算改写问题');
});

test('判断题转成两选项选择题', () => {
  const src = '2、容积率越高开发强度越大。（ ）\n答案：对';
  const items = parseExtractResult({
    questions: [{ type: 'judge', text: '容积率越高开发强度越大。（ ）', answer: '对' }]
  }, src, 0);
  assert.equal(items[0].judge, true);
  assert.equal(items[0].options.join('|'), '正确|错误');
  assert.equal(items[0].answer, '正确');
  assert.equal(items[0].ok, true);
});

test('填空题按空拆分答案', () => {
  const src = '3、容积率等于____与____之比。\n答案：地上建筑面积；用地面积';
  const items = parseExtractResult({
    questions: [{ type: 'fill_blank', text: '容积率等于____与____之比。', answer: '地上建筑面积；用地面积' }]
  }, src, 0);
  assert.equal(items[0].blanks.length, 2);
  assert.equal(items[0].blanks[1], '用地面积');
  assert.equal(items[0].ok, true);
});

test('答案对不上选项时标记待补答案并说明原因', () => {
  const items = parseExtractResult({
    questions: [{ type: 'choice', text: '下列关于容积率的说法，正确的是（ ）', options: ['容积率越高越好', '容积率与绿地率是同一个指标'], answer: 'D' }]
  }, SRC, 0);
  assert.equal(items[0].needsAnswer, true);
  assert.ok(items[0].issues.some(m => m.includes('对不上选项')));
});

console.log('\n[8] 待补答案：入库后不参与刷题');
test('有答案的题正常进入等级序列', () => {
  const kp = buildExtractedKP([
    { type: 'choice', text: '题干一', options: ['甲', '乙'], answer: '甲', needsAnswer: false, explanation: '' }
  ], '第一章', 1);
  assert.equal(kp.imported, true);
  assert.equal(kp.questions.choice.length, 1);
  assert.equal(getLevelOrder(kp).join(','), 'choice');
  assert.equal(isPendingKP(kp), false);
});

test('全部没答案的知识点被挂起，不进等级序列', () => {
  const kp = buildExtractedKP([
    { type: 'choice', text: '题干一', options: ['甲', '乙'], answer: '', needsAnswer: true, explanation: '' }
  ], '', 2);
  assert.equal(kp.questions.choice[0].needsAnswer, true);
  assert.equal(isPendingKP(kp), true);
  assert.equal(getLevelOrder(kp).length, 0);
});

test('同一知识点里没答案的题被过滤掉', () => {
  const kp = buildExtractedKP([
    { type: 'choice', text: '有答案', options: ['甲', '乙'], answer: '甲', needsAnswer: false, explanation: '' },
    { type: 'choice', text: '没答案', options: ['甲', '乙'], answer: '', needsAnswer: true, explanation: '' }
  ], '', 3);
  assert.equal(kp.questions.choice.length, 2);
  assert.equal(answerableQs(kp.questions.choice).length, 1);
  assert.equal(isPendingKP(kp), false);
  assert.equal(getLevelOrder(kp).join(','), 'choice');
});

console.log('\n[9] 预览默认勾选规则');
test('疑似改写的题默认不勾选', () => {
  const src = '1. 下列关于国土空间规划的说法正确的是（ ）\nA. 甲\nB. 乙\n答案：B';
  const items = parseExtractResult({
    questions: [{ number: '1', type: 'choice', text: '下列关于国土空间规划的原则正确的是（ ）', options: ['A. 甲', 'B. 乙'], answer: 'B' }]
  }, src, 0);
  assert.equal(items[0].ok, false);
  assert.equal(items[0]._checked, false);
});

test('待补答案的题默认照常勾选入库', () => {
  const src = '1. 下列关于国土空间规划的说法正确的是（ ）\nA. 甲\nB. 乙';
  const items = parseExtractResult({
    questions: [{ number: '1', type: 'choice', text: '下列关于国土空间规划的说法正确的是（ ）', options: ['A. 甲', 'B. 乙'], answer: null }]
  }, src, 0);
  assert.equal(items[0].needsAnswer, true);
  assert.equal(items[0]._checked, true);
});

console.log('\n[10] 练习模式（导入题库）');
test('练习组按原题顺序出题，不按题型重排', () => {
  const kp = buildExtractedKP([
    { type: 'choice', text: '题1', options: ['甲', '乙'], answer: '甲', needsAnswer: false, explanation: '' },
    { type: 'fill_blank', text: '题2____', answer: '乙', needsAnswer: false, explanation: '' },
    { type: 'choice', text: '题3', options: ['甲', '乙'], answer: '乙', needsAnswer: false, explanation: '' }
  ], '第一章', 1);
  assert.equal(drillAllQuestions(kp).map(x => x.q.text).join('|'), '题1|题2____|题3');
});

test('待补答案的题不进练习', () => {
  const kp = buildExtractedKP([
    { type: 'choice', text: '有答案', options: ['甲', '乙'], answer: '甲', needsAnswer: false, explanation: '' },
    { type: 'choice', text: '没答案', options: ['甲', '乙'], answer: '', needsAnswer: true, explanation: '' }
  ], '', 2);
  assert.equal(drillAllQuestions(kp).length, 2);
  assert.equal(drillAnswerable(kp).length, 1);
  assert.equal(drillAnswerable(kp)[0].q.text, '有答案');
});

test('练习组统计：题数 / 错题 / 轮数', () => {
  const kp = buildExtractedKP([
    { type: 'choice', text: 'A', options: ['甲', '乙'], answer: '甲', needsAnswer: false, explanation: '' },
    { type: 'choice', text: 'B', options: ['甲', '乙'], answer: '乙', needsAnswer: false, explanation: '' }
  ], '', 3);
  kp.questions.choice[0].tries = 3; kp.questions.choice[0].correct = 1; kp.questions.choice[0].lastWrong = true;
  kp.drillRounds = 2;
  const s = drillGroupStats(kp);
  assert.equal(s.total, 2);
  assert.equal(s.wrong, 1);
  assert.equal(s.tried, 1);
  assert.equal(s.seen, 1);
  assert.equal(s.mastered, 0);
  kp.questions.choice[1].tries = 1; kp.questions.choice[1].correct = 1;
  const s2 = drillGroupStats(kp);
  assert.equal(s2.seen, 2);
  assert.equal(s2.mastered, 1);
  kp.questions.choice[1].lastPartial = true;
  assert.equal(drillGroupStats(kp).mastered, 0);
  assert.equal(s.rounds, 2);
});

test('熟练度分层：没做过的不算会，排在全对前面', () => {
  assert.equal(drillTierRank({ tries: 2, lastWrong: true }), 0);
  assert.equal(drillTierRank({ tries: 2, lastPartial: true }), 1);
  assert.equal(drillTierRank({ tries: 0 }), 2);
  assert.equal(drillTierRank({ tries: 1 }), 3);
  const list = [
    { q: { id: 'ok', tries: 3 } },
    { q: { id: 'new', tries: 0 } },
    { q: { id: 'bad', tries: 2, lastWrong: true } }
  ];
  assert.equal(drillSortByTier(list).map(x => x.q.id).join(','), 'bad,new,ok');
});

test('练习进度存档：刚答完就退出，下次从下一题接着', () => {
  const kp = buildExtractedKP([
    { type: 'choice', text: '题1', options: ['甲', '乙'], answer: '甲', needsAnswer: false, explanation: '' },
    { type: 'choice', text: '题2', options: ['甲', '乙'], answer: '甲', needsAnswer: false, explanation: '' },
    { type: 'choice', text: '题3', options: ['甲', '乙'], answer: '甲', needsAnswer: false, explanation: '' }
  ], '', 5);
  const list = drillAllQuestions(kp).map((x, i) => ({ type: x.type, q: x.q, orig: i }));
  const snap = drillSessionSnapshot({
    kpId: kp.id, mode: 'seq', list, idx: 1, answered: true, covered: [0],
    wrongIds: [list[0].q.id], partialIds: [], baseCount: 3, retries: 0
  });
  assert.equal(snap.ids.length, 3);
  assert.equal(snap.answered, true);
  const prog1 = drillSnapProgress(snap); assert.equal(prog1.done, 1); assert.equal(prog1.total, 3);
  const back = drillSessionRestore(snap, kp);
  assert.equal(back.idx, 2);
  assert.equal(back.list[2].q.text, '题3');
  assert.equal(back.list[2].orig, 2);
  assert.equal(back.answered, false);
  assert.equal(back.resumed, true);
  assert.equal(back.resumeAt, 2);
  assert.deepEqual(back.covered, [0]);
  assert.equal(back.wrongIds.length, 1);
});

test('本轮进度：答错插回来的重做不占用题数名额', () => {
  const kp = buildExtractedKP([
    { type: 'choice', text: '题1', options: ['甲', '乙'], answer: '甲', needsAnswer: false, explanation: '' },
    { type: 'choice', text: '题2', options: ['甲', '乙'], answer: '甲', needsAnswer: false, explanation: '' },
    { type: 'choice', text: '题3', options: ['甲', '乙'], answer: '甲', needsAnswer: false, explanation: '' }
  ], '', 8);
  const list = drillAllQuestions(kp).map((x, i) => ({ type: x.type, q: x.q, orig: i }));
  const retry = { type: 'choice', q: list[0].q, retry: true, orig: 0 };
  list.splice(2, 0, retry);
  const snap = drillSessionSnapshot({
    kpId: kp.id, mode: 'seq', list, idx: 2, answered: false, covered: [0, 1],
    wrongIds: [list[0].q.id], partialIds: [], baseCount: 3, retries: 1
  });
  assert.equal(snap.ids.length, 4);
  assert.equal(snap.ids[2].retry, true);
  assert.equal(snap.ids[2].orig, 0);
  const prog2 = drillSnapProgress(snap); assert.equal(prog2.done, 2); assert.equal(prog2.total, 3);
});

test('错题重做插在几道之后，不攒到队尾', () => {
  for (let i = 0; i < 60; i++) {
    const pos = drillRetryPos(0, 47);
    assert.ok(pos >= 3 && pos <= 9, '第 1 题答错，重做应落在第 4～10 位，实际第 ' + (pos + 1) + ' 位');
  }
  assert.equal(drillRetryPos(3, 5), 5);
  assert.equal(drillRetryPos(0, 2), 2);
});

test('题目换过（题目 id 对不上）时旧进度作废', () => {
  const oldKp = buildExtractedKP([
    { type: 'choice', text: '旧题', options: ['甲', '乙'], answer: '甲', needsAnswer: false, explanation: '' }
  ], '', 6);
  const newKp = buildExtractedKP([
    { type: 'choice', text: '新题', options: ['甲', '乙'], answer: '甲', needsAnswer: false, explanation: '' }
  ], '', 7);
  const list = drillAllQuestions(oldKp).map(x => ({ type: x.type, q: x.q }));
  const snap = drillSessionSnapshot({ kpId: oldKp.id, mode: 'seq', list, idx: 0, answered: true, wrongIds: [], partialIds: [], baseCount: 1, retries: 0 });
  assert.equal(drillSessionRestore(snap, newKp), null);
});

test('进度卡带上练习记录', () => {
  const kp = buildExtractedKP([
    { type: 'choice', text: 'A', options: ['甲', '乙'], answer: '甲', needsAnswer: false, explanation: '' }
  ], '', 4);
  const q = kp.questions.choice[0];
  q.tries = 5; q.correct = 4; q.lastWrong = true;
  const st = drillStats(kp);
  assert.equal(st[q.id].join(','), '5,4,1');
});

console.log('\n[11] 手动导入也进练习模式');
test('手动导入按每组题数切分成练习组', () => {
  const text = [
    '中国的首都是哪里？|北京',
    '1+1等于几？=2',
    '地球自转方向是？|自西向东',
    '水的化学式是？|H2O'
  ].join('\n');
  const groups = parseManualText(text, 2);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].drill, true);
  assert.equal(groups[0].content.indexOf('手动导入'), 0);
  assert.equal(groups[0].questions.short_answer.length, 2);
  assert.equal(groups[1].questions.short_answer.length, 2);
  assert.equal(groups[0].content.indexOf('1/2') > 0, true);
});

test('手动导入保留原题顺序', () => {
  const text = [
    '以下哪个是编程语言？',
    'A. Java',
    'B. 英语',
    '答案：A',
    '中国的首都是哪里？|北京'
  ].join('\n');
  const groups = parseManualText(text, 10);
  assert.equal(groups.length, 1);
  const order = drillAllQuestions(groups[0]).map(x => x.q.order).join(',');
  assert.equal(order, '0,1');
  assert.equal(drillAllQuestions(groups[0])[0].q.type, 'choice');
});

test('没写答案的题标成待补答案，不再瞎猜第一个选项', () => {
  const text = [
    '以下哪个是编程语言？',
    'A. Java',
    'B. 英语',
    'C. 数学'
  ].join('\n');
  const groups = parseManualText(text, 10);
  const q = groups[0].questions.choice[0];
  assert.equal(q.needsAnswer, true);
  assert.equal(q.answer, '');
  assert.equal(drillAnswerable(groups[0]).length, 0);
});

test('填空题多空时按空拆答案', () => {
  const text = '国土空间规划分为____、____和详细规划。|总体规划；专项规划';
  const groups = parseManualText(text, 10);
  const q = groups[0].questions.fill_blank[0];
  assert.equal(q.blanks.join('|'), '总体规划|专项规划');
});

console.log('\n[12] 接口地址可配置（换网关也能用）');

test('没填接口地址时默认走 DeepSeek 官方', () => {
  assert.equal(normalizeBaseUrl(''), 'https://api.deepseek.com');
  assert.equal(normalizeBaseUrl(null), 'https://api.deepseek.com');
  assert.equal(normalizeBaseUrl('   '), 'https://api.deepseek.com');
});

test('第三方平台（智谱）的地址原样保留', () => {
  assert.equal(normalizeBaseUrl('https://open.bigmodel.cn/api/paas/v4'), 'https://open.bigmodel.cn/api/paas/v4');
  assert.equal(chatCompletionsUrl(), 'https://api.deepseek.com/chat/completions');
  ctx.settings.baseUrl = 'https://open.bigmodel.cn/api/paas/v4';
  assert.equal(chatCompletionsUrl(), 'https://open.bigmodel.cn/api/paas/v4/chat/completions');
  ctx.settings.baseUrl = '';
});

test('豆包（火山方舟）的 /api/v3 地址拼接正确', () => {
  assert.equal(normalizeBaseUrl('https://ark.cn-beijing.volces.com/api/v3'), 'https://ark.cn-beijing.volces.com/api/v3');
  ctx.settings.baseUrl = 'https://ark.cn-beijing.volces.com/api/v3';
  assert.equal(chatCompletionsUrl(), 'https://ark.cn-beijing.volces.com/api/v3/chat/completions');
  ctx.settings.baseUrl = '';
});

test('粘贴成完整端点、结尾带斜杠、漏了协议都能归一', () => {
  assert.equal(normalizeBaseUrl('https://api.deepseek.com/v1/chat/completions'), 'https://api.deepseek.com/v1');
  assert.equal(normalizeBaseUrl('https://dashscope.aliyuncs.com/compatible-mode/v1/'), 'https://dashscope.aliyuncs.com/compatible-mode/v1');
  assert.equal(normalizeBaseUrl('dashscope.aliyuncs.com/compatible-mode/v1'), 'https://dashscope.aliyuncs.com/compatible-mode/v1');
  assert.equal(normalizeBaseUrl(' https://api.deepseek.com /v1 '), 'https://api.deepseek.com/v1');
});

test('网关不支持流式时，SSE 文本也能拼出正文', () => {
  const sse = [
    'data: {"choices":[{"delta":{"content":"{\\"a\\":"}}]}',
    'data: {"choices":[{"delta":{"content":"1}"}}]}',
    'data: [DONE]'
  ].join('\n');
  assert.equal(parseSSE(sse), '{"a":1}');
  assert.equal(parseSSE('{"choices":[{"message":{"content":"hi"}}]}'), '');
});

test('去掉模型输出里的代码围栏', () => {
  assert.equal(stripCodeFences('```json\n{"a":1}\n```'), '{"a":1}');
  assert.equal(stripCodeFences('{"a":1}'), '{"a":1}');
});

test('报错要能一眼看出是 Key 还是地址的问题', () => {
  const e401 = describeApiError(401, '{"error":{"message":"Unauthorized"}}', 'https://x/v1/chat/completions');
  assert.equal(e401.indexOf('401') > 0, true);
  assert.equal(e401.indexOf('Key 无效') > 0, true);
  assert.equal(e401.indexOf('https://x/v1/chat/completions') > 0, true);
  const e404 = describeApiError(404, 'not found', 'https://x/v1/chat/completions');
  assert.equal(e404.indexOf('接口地址不对') > 0, true);
  const e500 = describeApiError(500, '{"error":"模型不存在！"}', 'https://x');
  assert.equal(e500.indexOf('模型不存在') > 0, true);
});

console.log('\n[13] 学习通导出格式：题头识别与切块（第二周作业的教训）');

// 真实作业里的题头长这样：markdown 粗体包着题号 + （题型，分值）
const XT = [
  '**国土空间规划原理2026　第二周作业**',
  '共47题　满分100分',
  '**1. （单选题，1分）**',
  '【单选题】关于土地的属性特征说法错误的是( )',
  'A. 甲选项',
  'B. 乙选项',
  '**正确答案：**A',
  '**2. （填空题，2分）**',
  '土地是由____和____组成的。',
  '**参考答案：**',
  '(1) 气候(2) 自然经济综合体',
  '**3. （案例分析题，5分）**',
  '1. 阅读以下材料，回答问题。',
  '【材料】某东部城市拟规划建设高新区。',
  '（1）结合材料，分析该案例体现了土地哪些特性。',
  '（2）说明国土空间规划为什么必须对土地发展权作出规定。',
  '**参考答案：**',
  '（1）体现了自然特性和经济特性。',
  '（2）因为发展权配置是规划的核心任务。'
].join('\n');

test('带 ** 装饰的题头能认出来，题数不再漏数', () => {
  const scan = scanQuestionHeads(XT);
  assert.equal(scan.mode, 'head');
  assert.equal(scan.count, 3);
  assert.equal(scan.numbers.join(','), '1,2,3');
  assert.equal(countQuestionNumbers(XT), 3);
});

test('大题内部的 "1. 阅读以下材料" 不会被当成新题', () => {
  const chunks = splitForExtract(XT, 1800);
  assert.equal(chunks.length, 1, '这么短的文本应该只成一段');
  const blocks = splitForExtract(XT, 60);
  blocks.forEach(c => {
    assert.ok(!/阅读以下材料/.test(c) || /案例分析题/.test(c), '材料题不该被从题头切开');
  });
});

test('子问（1）（2）和参考答案留在同一道题里', () => {
  const chunks = splitForExtract(XT, 400);
  const caseChunk = chunks.find(c => /案例分析题/.test(c));
  assert.ok(caseChunk, '应该有一段包含案例分析题');
  assert.ok(/（1）结合材料/.test(caseChunk), '子问要跟着材料在一起');
  assert.ok(/（2）说明国土空间规划/.test(caseChunk), '第二个子问也要在一起');
  assert.ok(/参考答案/.test(caseChunk), '参考答案也要在一起');
});

test('按题头切开后，每段都从题头开始', () => {
  const chunks = splitForExtract(XT, 120);
  chunks.forEach((c, i) => {
    const first = c.split('\n')[0];
    const ok = /^\*\*\d+\.\s*（/.test(first) || /共\d+题/.test(first) || /国土空间规划原理2026/.test(first);
    assert.ok(ok, '第 ' + (i + 1) + ' 段首行不是题头：' + first);
  });
});

test('没有任何题号的超长文本也会被硬切开，不会一次塞 6000 字', () => {
  const long = new Array(40).fill('这是一段没有任何题号的说明文字，用来撑爆单段长度。').join('\n');
  const chunks = splitForExtract(long, 500);
  assert.ok(chunks.length >= 3, '应该被切成多段，实际 ' + chunks.length);
  chunks.forEach(c => assert.ok(c.length <= 1000, '单段不该超过硬上限，实际 ' + c.length));
});

test('单行超长时按句号切开，续段带提示', () => {
  const oneLine = new Array(30).fill('这是一句话。').join('');
  const parts = splitOversizedBlock([oneLine], 100, '7');
  assert.ok(parts.length >= 2, '应该被切开，实际 ' + parts.length);
  parts.slice(1).forEach(p => assert.ok(p.indexOf('接上一题') >= 0, '续段要带提示'));
});

test('漏题时能算出缺了哪些题号', () => {
  const r = computeMissingNumbers([1, 2, 3, 4, 5], [{ number: '1' }, { number: '2' }, { number: '5' }]);
  assert.equal(r.missing.join(','), '3,4');
  const full = computeMissingNumbers([1, 2], [{ number: '1' }, { number: '2' }]);
  assert.equal(full.missing.length, 0);
});

test('同一道题号优先定位到自己的原文片段（不再串题）', () => {
  const dup = [
    '**1. （单选题，1分）**',
    '下列说法正确的是( )',
    'A. 甲',
    'B. 乙',
    '**正确答案：**A',
    '**2. （单选题，1分）**',
    '下列说法正确的是( )',
    'A. 丙',
    'B. 丁',
    '**正确答案：**B'
  ].join('\n');
  const s2 = findSourceSnippet(dup, { number: '2', type: 'choice', text: '下列说法正确的是( )', options: ['丙', '丁'], answer: '丁' });
  assert.ok(s2.indexOf('丙') > 0, '第 2 题的片段应该带丙');
  assert.ok(s2.indexOf('甲') < 0, '不该把第 1 题的选项混进来');
});

test('定位不到原文的题：不算核对通过、默认不勾选', () => {
  const items = parseExtractResult({
    questions: [{ number: '9', type: 'choice', text: '原文里根本没有这道题', options: ['甲', '乙'], answer: '甲' }]
  }, XT, 0, XT);
  assert.equal(items.length, 1);
  assert.equal(items[0].snippet, '');
  assert.equal(items[0].ok, false);
  assert.equal(items[0]._checked, false);
  assert.ok(items[0].issues.some(m => m.indexOf('未能在原文中定位') >= 0));
});

test('模型输出被截断时，已写完的题目要抢救出来', () => {
  const truncated = '{"questions":[{"number":"1","type":"choice","text":"甲题","options":["A","B"],"answer":"A"},{"number":"2","type":"choice","text":"乙题","options":["C","D"],"answer":"C"},{"number":"3","type":"choice","text":"我国现行的土地所';
  const r = safeParseJSON(truncated, truncated);
  assert.ok(r && r._salvaged, '应该走抢救分支');
  assert.equal(r.questions.length, 2);
  assert.equal(r.questions[1].text, '乙题');
});

test('正常 JSON 不受影响', () => {
  const ok = safeParseJSON('{"questions":[{"text":"甲"}],"skipped":[]}', '');
  assert.equal(ok.questions.length, 1);
  assert.equal(ok._salvaged, undefined);
});

test('知识点生成器输出被截断时，已写完的 knowledge_points 要抢救出来', () => {
  const truncated = '{"knowledge_points":[{"id":"kp_001","content":"甲知识点","questions":{"choice":[{"text":"甲题","options":["A","B"],"answer":"A"}],"fill_blank":[],"short_answer":[]}},{"id":"kp_002","content":"乙知识点","questions":{"choice":[],"fill_blank":[],"short_answer":[]}},{"id":"kp_003","content":"写到一半的';
  const r = safeParseJSON(truncated, truncated);
  assert.ok(r && r._salvaged, '应该走抢救分支');
  assert.equal(r.knowledge_points.length, 2);
  assert.equal(r.knowledge_points[1].content, '乙知识点');
});

test('多选题答案 ABC 映射成选项原文，不再被判成"对不上选项"', () => {
  const src = [
    '**29. （多选题，2分）**',
    '土地用途管制的目标包括( )',
    'A. 全社会土地利用整体利益最大化',
    'B. 保障粮食安全',
    'C. 消除不利外部性',
    'D. 实现土地私有化',
    'E. 最大限度增加建设用地供给',
    '**参考答案：**ABC'
  ].join('\n');
  const items = parseExtractResult({
    questions: [{
      number: '29', type: 'choice',
      text: '土地用途管制的目标包括( )',
      options: ['A. 全社会土地利用整体利益最大化', 'B. 保障粮食安全', 'C. 消除不利外部性', 'D. 实现土地私有化', 'E. 最大限度增加建设用地供给'],
      answer: 'ABC'
    }]
  }, src, 0, src);
  assert.equal(items.length, 1);
  assert.equal(items[0].multi, true);
  assert.equal(items[0].needsAnswer, false);
  assert.equal(items[0].answer, '全社会土地利用整体利益最大化；保障粮食安全；消除不利外部性');
  assert.equal(items[0].ok, true, '逐项都能在原文里找到：' + items[0].issues.join('；'));
  assert.equal(items[0]._checked, true);
});

test('填空题答案写成 (1) 气候(2) 自然经济综合体 时不会被误判成"答案找不到"', () => {
  const src = [
    '**30. （填空题，2分）**',
    '土地是由地球陆地表面一定立体空间范围内的____、土壤等自然要素组成的复杂的____。',
    '**参考答案：**',
    '(1) 气候(2) 自然经济综合体'
  ].join('\n');
  const items = parseExtractResult({
    questions: [{
      number: '30', type: 'fill_blank',
      text: '土地是由地球陆地表面一定立体空间范围内的____、土壤等自然要素组成的复杂的____。',
      answer: '气候；自然经济综合体'
    }]
  }, src, 0, src);
  assert.equal(items[0].needsAnswer, false);
  assert.equal(items[0].ok, true, '不该报答案找不到：' + items[0].issues.join('；'));
  assert.equal(items[0]._checked, true);
});

test('答案真的编造了照样能查出来', () => {
  const src = '**1. （填空题，2分）**\n土地是____。\n**参考答案：**\n(1) 气候';
  const items = parseExtractResult({
    questions: [{ number: '1', type: 'fill_blank', text: '土地是____。', answer: '气候；宇宙射线' }]
  }, src, 0, src);
  assert.equal(items[0].ok, false);
  assert.ok(items[0].issues.some(m => m.indexOf('答案在原文中找不到') >= 0));
});

test('同一题号同一题干只留一份', () => {
  const items = [
    { number: '5', type: 'choice', text: '下列说法正确的是( )' },
    { number: '5', type: 'choice', text: '下列说法正确的是( )' },
    { number: '6', type: 'choice', text: '下列说法正确的是( )' }
  ];
  const out = dedupeExtractItems(items);
  assert.equal(out.length, 2);
  assert.equal(out[0].number, '5');
  assert.equal(out[1].number, '6');
});

test('片段从第 9 题开始也认得出题头（分段后的文本照样能定位）', () => {
  const frag = [
    '**9. （单选题，1分）**',
    '下列说法正确的是( )',
    'A. 甲',
    'B. 乙',
    '**正确答案：**A',
    '**10. （多选题，2分）**',
    '下列属于土地特性的有( )',
    'A. 丙',
    'B. 丁',
    '**参考答案：**AB'
  ].join('\n');
  const scan = scanQuestionHeads(frag);
  assert.equal(scan.mode, 'head');
  assert.equal(scan.numbers.join(','), '9,10');
  const s10 = findSourceSnippet(frag, { number: '10', type: 'choice', text: '下列属于土地特性的有( )', options: ['丙', '丁'], answer: '丙；丁' });
  assert.ok(s10.indexOf('丙') > 0, '第 10 题片段要带丙');
  assert.ok(s10.indexOf('甲') < 0, '不该混进第 9 题的选项');
});

test('括号里没有题型/分值字样的不算题头', () => {
  const txt = ['1.（备注）', '2.（备注）', '3.（备注）'].join('\n');
  assert.notEqual(scanQuestionHeads(txt).mode, 'head');
});

console.log('\n[14] 原文归一化 / 多选题 / 共用选项题');

test('去掉 Word 里并不存在的 ** 加粗标记，题头能认出来', () => {
  const raw = [
    '**1. （单选题，1分）**', '下列说法正确的是( )', 'A. 甲', 'B. 乙', '**正确答案：**A',
    '**2. （多选题，2分）**', '下列属于土地特性的有( )', 'A. 丙', 'B. 丁', '**参考答案：**AB'
  ].join('\n');
  const clean = normalizeSourceText(raw);
  assert.equal(clean.indexOf('**'), -1, '不该残留 **');
  assert.ok(clean.indexOf('1. （单选题，1分）') >= 0);
  const scan = scanQuestionHeads(clean);
  assert.equal(scan.mode, 'head');
  assert.equal(scan.numbers.join(','), '1,2');
});

test('归一化不动下划线空位 ____', () => {
  const clean = normalizeSourceText('土地是由____、土壤组成的____。');
  assert.equal(clean, '土地是由____、土壤组成的____。');
});

test('归一化去掉行首 # 和 >', () => {
  const clean = normalizeSourceText('# 一、名词解释\n> 1. 国土空间规划');
  assert.equal(clean, '一、名词解释\n1. 国土空间规划');
});

test('多选题判定：标记 / 字母串 / 分号连接都能认', () => {
  const opts = ['甲', '乙', '丙'];
  assert.equal(isMultiQuestion({ type: 'choice', options: opts, answer: '甲；乙', multi: true }), true);
  assert.equal(isMultiQuestion({ type: 'choice', options: opts, answer: 'ABC' }), true);
  assert.equal(isMultiQuestion({ type: 'choice', options: opts, answer: 'A、C' }), true);
  assert.equal(isMultiQuestion({ type: 'choice', options: opts, answer: '甲；乙' }), true);
  assert.equal(isMultiQuestion({ type: 'choice', options: opts, answer: '甲' }), false);
  assert.equal(isMultiQuestion({ type: 'choice', options: opts, answer: 'A' }), false);
  assert.equal(isMultiQuestion({ type: 'choice', judge: true, options: ['正确', '错误'], answer: '正确' }), false);
  assert.equal(isMultiQuestion({ type: 'choice', options: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], answer: 'AH' }), true);
  assert.equal(isMultiQuestion({ type: 'choice', options: ['正确', '错误'], answer: 'TRUE' }), false);
});

test('多选答案归一：字母串 / 顿号 / 选项原文都能落到选项上', () => {
  const q = { type: 'choice', options: ['A. 甲', 'B. 乙', 'C. 丙'], answer: 'AC' };
  assert.equal(multiAnswerTexts(q).join('|'), '甲|丙');
  assert.equal(multiAnswerTexts({ ...q, answer: 'A、C' }).join('|'), '甲|丙');
  assert.equal(multiAnswerTexts({ ...q, answer: '甲；丙' }).join('|'), '甲|丙');
  assert.equal(multiAnswerTexts({ ...q, answer: '甲，丙' }).join('|'), '甲|丙');
  assert.equal(answerLettersOf(q, ['甲', '丙']).join(''), 'AC');
});

test('多选判分：全对才算对，漏选/错选都能说清', () => {
  const correct = ['甲', '丙'];
  assert.equal(gradeMulti(['甲', '丙'], correct).ok, true);
  const miss = gradeMulti(['甲'], correct);
  assert.equal(miss.ok, false);
  assert.equal(miss.missed.join('|'), '丙');
  assert.equal(miss.extra.length, 0);
  const extra = gradeMulti(['甲', '乙', '丙'], correct);
  assert.equal(extra.ok, false);
  assert.equal(extra.extra.join('|'), '乙');
  assert.equal(gradeMulti([], correct).ok, false);
});

test('抽取：多选题答案 ABC 映射成选项原文并标 multi', () => {
  const src = [
    '10. （多选题，2分）',
    '下列属于土地特性的有( )',
    'A. 位置固定',
    'B. 面积有限',
    'C. 用途多样',
    'D. 数量无限',
    '正确答案：ABC'
  ].join('\n');
  const items = parseExtractResult({
    questions: [{
      number: '10', type: 'multi',
      text: '下列属于土地特性的有( )',
      options: ['位置固定', '面积有限', '用途多样', '数量无限'],
      answer: 'ABC'
    }]
  }, src, 0, src);
  assert.equal(items[0].multi, true);
  assert.equal(items[0].answer, '位置固定；面积有限；用途多样');
  assert.equal(items[0].needsAnswer, false);
  assert.equal(items[0].ok, true, items[0].issues.join('；'));
});

test('抽取：模型标多选但只对上一个答案时给出提醒', () => {
  const src = ['11. （多选题，2分）', '下列说法正确的有( )', 'A. 甲', 'B. 乙', '正确答案：AB'].join('\n');
  const items = parseExtractResult({
    questions: [{ number: '11', type: 'multi', text: '下列说法正确的有( )', options: ['甲', '乙'], answer: '甲' }]
  }, src, 0, src);
  assert.equal(items[0].multi, true);
  assert.ok(items[0].issues.some(m => m.indexOf('只识别出 1 个正确答案') >= 0));
});

test('抽取：共用选项题的小题带上 sub_no / group_size', () => {
  const src = [
    '47. （共用选项题，5分）',
    '（1）-（5）题共用备选答案',
    'A. 甲', 'B. 乙', 'C. 丙',
    '(1) 第一小题', '答案：A',
    '(2) 第二小题', '答案：B'
  ].join('\n');
  const items = parseExtractResult({
    questions: [
      { number: '47', type: 'choice', text: '(1) 第一小题', options: ['甲', '乙', '丙'], answer: 'A', shared_options: true, sub_no: '(1)', group_size: 5 },
      { number: '47', type: 'choice', text: '(2) 第二小题', options: ['甲', '乙', '丙'], answer: 'B', shared_options: true, sub_no: '(2)', group_size: 5 }
    ]
  }, src, 0, src);
  assert.equal(items.length, 2);
  assert.equal(items[0].shared.subNo, '(1)');
  assert.equal(items[0].shared.groupSize, 5);
  assert.equal(items[1].answer, '乙');
});

test('入库：多选标记和共用选项信息都保留', () => {
  const kp = buildExtractedKP([
    { type: 'choice', number: '10', text: '题干', options: ['甲', '乙'], answer: '甲；乙', multi: true, shared: { subNo: '(1)', groupSize: 5 }, explanation: '' }
  ], '章节', 1, '');
  const q = kp.questions.choice[0];
  assert.equal(q.multi, true);
  assert.equal(q.shared.subNo, '(1)');
  assert.equal(isMultiQuestion(q), true);
});

console.log('\n[15] AI 结构识别：按锚点切块');

test('宽松查找忽略空白差异', () => {
  const text = '下列关于 国土空间规划 的说法，正确的是';
  assert.ok(findLoose(text, '下列关于国土空间规划的说法') >= 0);
  assert.equal(findLoose(text, '完全不存在的文字片段'), -1);
});

test('锚点定位：优先从指定位置往后找', () => {
  const text = '第一题的题干在这里\n第二题的题干在这里';
  assert.equal(locateAnchor(text, '第一题的题干在这里', 0), 0);
  assert.equal(locateAnchor(text, '第二题的题干在这里', 0), 10);
  assert.equal(locateAnchor(text, '第一题的题干在这里', 1), 0, '往后找不到就退回全文再找');
  assert.equal(locateAnchor(text, '太短', 0), -1, '短锚点不在行首就不认，避免乱定位');
});

test('短锚点（名词解释）：只在行首或题头后找，不吃选项行和答案行', () => {
  const text = [
    '34. （名词解释，3分）', '土地', '参考答案：土地是地球陆地表层……',
    '35. （名词解释，3分）土地产权', '参考答案：……',
    '36. （名词解释，3分）', '土地利用', '参考答案：……'
  ].join('\n');
  const hit = locateAnchor(text, '土地', 0);
  assert.ok(hit > 0, '应该能找到');
  assert.equal(text.slice(hit, hit + 2), '土地');
  const hit2 = locateAnchor(text, '土地产权', 0);
  assert.ok(hit2 > hit, '题头后面的短题干也要能定位');
  const hit3 = locateAnchor(text, '土地利用', 0);
  assert.ok(hit3 > hit2);
  // 「【名词解释】土地产权」这种题型前缀 + 短题干
  const withTag = ['35. （名词解释，3分）', '', '【名词解释】土地产权', '', '**参考答案：**……'].join('\n');
  assert.ok(locateAnchor(withTag, '土地产权', 0) > 0, '题型前缀后的短题干也要能定位');
  // 选项行里的短词不该被当成题目起点
  const withOpt = ['1. （单选题）', '下列说法正确的是', 'A. 土地', 'B. 气候'].join('\n');
  assert.equal(locateAnchor(withOpt, '土地', 0), -1);
});

test('题目起点把题头行一起带上', () => {
  const text = '12. （单选题，1分）\n下列说法正确的是( )\nA. 甲';
  const idx = text.indexOf('下列说法');
  const start = blockStartAt(text, idx);
  assert.equal(text.slice(start, start + 12), '12. （单选题，1分）');
});

test('按 AI 锚点切块：每段都从题头开始，题号清单正确', () => {
  const text = [
    '1. （单选题，1分）', '下列关于容积率的说法正确的是( )', 'A. 越高越好', 'B. 地上建筑面积除以用地面积', '正确答案：B',
    '2. （多选题，2分）', '下列属于土地特性的有( )', 'A. 位置固定', 'B. 面积有限', 'C. 数量无限', '正确答案：AB',
    '3. （填空题，2分）', '土地是由____和____组成的。', '参考答案：气候；土壤'
  ].join('\n');
  const scan = {
    questions: [
      { no: '1', type: '单选题', anchor: '下列关于容积率的说法正确的是' },
      { no: '2', type: '多选题', anchor: '下列属于土地特性的有' },
      { no: '3', type: '填空题', anchor: '土地是由____和____组成的' }
    ]
  };
  const plan = buildStructurePlan(text, scan, 1800);
  assert.equal(plan.located, 3);
  assert.equal(plan.locateRate, 1);
  assert.equal(plan.numbers.join(','), '1,2,3');
  assert.equal(plan.chunks.length, 1, '三道题都很短，应合成一段');
  assert.equal(plan.chunks[0].expectNos.join(','), '1,2,3');
  // 每道题的块都从题头开始
  plan.chunks[0].blocks.forEach(b => {
    assert.ok(/^\d+\.\s*（/.test(b.text), '块应以题头开头：' + b.text.slice(0, 20));
  });
});

test('按 AI 锚点切块：共用选项题整组只切一块（题头 + 选项 + 全部小题）', () => {
  const text = [
    '47. （共用选项题，5分）',
    '（1）-（5）题共用备选答案',
    'A. 位置固定', 'B. 面积有限', 'C. 用途多样',
    '(1) 土地的自然特性是', '答案：A',
    '(2) 土地的经济特性是', '答案：B'
  ].join('\n');
  // 模型仍按小题各报一条：应被收回到同一个大题起点，合成一块
  const scan = {
    questions: [
      { no: '47', type: '共用选项题', anchor: '(1) 土地的自然特性是', shared: true, options_anchor: 'A. 位置固定' },
      { no: '47', type: '共用选项题', anchor: '(2) 土地的经济特性是', shared: true, options_anchor: 'A. 位置固定' }
    ]
  };
  const plan = buildStructurePlan(text, scan, 1800);
  assert.equal(plan.asked, 2);
  assert.equal(plan.located, 2, '两条都定位成功');
  assert.equal(plan.numbers.join(','), '47', '整组只算一个题号');
  const all = plan.chunks.map(c => c.text).join('\n');
  assert.equal(plan.chunks.length, 1);
  assert.ok(all.indexOf('47. （共用选项题，5分）') === 0, '块应从大题题头开始');
  assert.ok(all.indexOf('A. 位置固定') >= 0, '共用选项要在块里');
  assert.ok(all.indexOf('(1) 土地的自然特性是') >= 0);
  assert.ok(all.indexOf('(2) 土地的经济特性是') >= 0);
});

test('按 AI 锚点切块：共用选项题整组只报一条（锚点在大题说明行）', () => {
  const text = [
    '47. （共用选项题，5分）',
    '共用选项题（每小题从A—E选项中选出一个最恰当的答案，选项可重复选用或不选）',
    '(1)-(5) 题共用备选答案：',
    'A. 土地所有权B. 土地使用权', 'C. 土地经营权D. 土地发展权', 'E. 土地抵押权',
    '(1) 以土地所有权为核心', '答案：A',
    '(2) 以土地使用权为核心', '答案：B'
  ].join('\n');
  const scan = {
    questions: [
      { no: '47', type: '共用选项题', anchor: '共用选项题（每小题从A—E选项中选出一个最恰当的答案', shared: true, options_anchor: 'A. 土地所有权B. 土地使用权' }
    ]
  };
  const plan = buildStructurePlan(text, scan, 1800);
  assert.equal(plan.located, 1);
  const block = plan.chunks[0].blocks[0].text;
  assert.ok(block.indexOf('47. （共用选项题，5分）') === 0, '起点要带上大题题头');
  assert.ok(block.indexOf('E. 土地抵押权') >= 0, '共用选项要都在块里');
  assert.ok(block.indexOf('(2) 以土地使用权为核心') >= 0);
});

test('锚点定位不到时不会瞎切：定位率如实返回', () => {
  const text = '1. （单选题，1分）\n下列说法正确的是( )\nA. 甲';
  const scan = { questions: [{ no: '1', anchor: '下列说法正确的是' }, { no: '2', anchor: '原文里根本没有这句话' }] };
  const plan = buildStructurePlan(text, scan, 1800);
  assert.equal(plan.asked, 2);
  assert.equal(plan.located, 1);
  assert.equal(plan.locateRate, 0.5);
});

test('题头与题干之间隔了空行也能把题头带上', () => {
  const text = '12. （单选题，1分）\n\n下列说法正确的是( )\nA. 甲';
  const idx = text.indexOf('下列说法');
  const start = blockStartAt(text, idx);
  assert.equal(text.slice(start, start + 12), '12. （单选题，1分）');
});

test('共用选项题收回到大题起点时，不会把上一题吞进来', () => {
  const text = [
    '1. （单选题，1分）', '下列说法正确的是( )', 'A. 位置固定', 'B. 面积有限', '正确答案：A',
    '2. （共用选项题，2分）',
    '（1）-（2）题共用备选答案',
    'A. 位置固定', 'B. 面积有限', 'C. 用途多样',
    '(1) 土地的自然特性是', '答案：A',
    '(2) 土地的经济特性是', '答案：B'
  ].join('\n');
  const scan = {
    questions: [
      { no: '2', type: '共用选项题', anchor: '(1) 土地的自然特性是', shared: true, options_anchor: 'A. 位置固定' },
      { no: '2', type: '共用选项题', anchor: '(2) 土地的经济特性是', shared: true, options_anchor: 'A. 位置固定' }
    ]
  };
  const plan = buildStructurePlan(text, scan, 1800);
  const first = plan.chunks[0].blocks[0].text;
  assert.ok(first.indexOf('2. （共用选项题，2分）') === 0, '从大题题头开始');
  assert.ok(first.indexOf('C. 用途多样') >= 0, '应带上共用选项');
  assert.equal(first.indexOf('1. （单选题，1分）'), -1, '不该把上一题整段吞进来');
  assert.ok(first.length < 400, '整组块应该很短，实际 ' + first.length);
});

test('extendSharedStart：往前只收选项行/共用说明行/题头行', () => {
  const text = [
    '上一题最后一行解析',
    '47. （共用选项题，5分）',
    '共用选项题（每小题从A—E选项中选出一个最恰当的答案）',
    'A. 土地所有权B. 土地使用权',
    '(1) 以土地所有权为核心'
  ].join('\n');
  const start = extendSharedStart(text, text.indexOf('(1) 以土地所有权'));
  assert.equal(text.slice(start).split('\n')[0], '47. （共用选项题，5分）');
  assert.equal(text.slice(start).indexOf('上一题最后一行解析'), -1);
});

console.log('\n[16] 共用选项题整组一道题 + 熟练度三档');

const GROUP_SRC = [
  '47. （共用选项题，5分）',
  '共用选项题（每小题从A—E选项中选出一个最恰当的答案，选项可重复选用或不选）',
  '(1)-(5) 题共用备选答案：',
  'A. 土地所有权B. 土地使用权',
  'C. 土地经营权D. 土地发展权',
  'E. 土地抵押权',
  '(1) 以土地所有权为核心的是',
  '(2) 以土地使用权为核心的是',
  '(3) 以土地经营权为核心的是',
  '(4) 以土地发展权为核心的是',
  '(5) 以土地抵押权为核心的是',
  '参考答案：(1)A (2)B (3)C (4)D (5)E',
  '答案解析：【共用选项题】1. 以土地所有权为核心的是 答案：A 解析：所有权是根本',
  '【共用选项题】2. 以土地使用权为核心的是 答案：B 解析：使用权可流转',
  '【共用选项题】3. 以土地经营权为核心的是 答案：C 解析：三权分置',
  '【共用选项题】4. 以土地发展权为核心的是 答案：D 解析：开发增值',
  '【共用选项题】5. 以土地抵押权为核心的是 答案：E 解析：担保物权'
].join('\n');

test('抽取：模型按整组输出 subquestions → 只算一道题', () => {
  const items = parseExtractResult({
    questions: [{
      number: '47', type: 'choice',
      text: '共用选项题（每小题从A—E选项中选出一个最恰当的答案，选项可重复选用或不选）',
      options: ['土地所有权', '土地使用权', '土地经营权', '土地发展权', '土地抵押权'],
      answer: '(1)A (2)B (3)C (4)D (5)E',
      shared_options: true, group_size: 5,
      subquestions: [
        { sub_no: '(1)', text: '(1) 以土地所有权为核心的是', answer: 'A', explanation: '所有权是根本' },
        { sub_no: '(2)', text: '(2) 以土地使用权为核心的是', answer: 'B', explanation: '使用权可流转' },
        { sub_no: '(3)', text: '(3) 以土地经营权为核心的是', answer: 'C', explanation: '三权分置' },
        { sub_no: '(4)', text: '(4) 以土地发展权为核心的是', answer: 'D', explanation: '开发增值' },
        { sub_no: '(5)', text: '(5) 以土地抵押权为核心的是', answer: 'E', explanation: '担保物权' }
      ]
    }]
  }, GROUP_SRC, 0, GROUP_SRC);
  assert.equal(items.length, 1, '整组只应产生一道题');
  const it = items[0];
  assert.equal(it.subs.length, 5);
  assert.equal(it.answer, '(1)A (2)B (3)C (4)D (5)E');
  assert.equal(it.needsAnswer, false);
  assert.equal(it.ok, true, it.issues.join('；'));
  assert.equal(isSharedGroup(it), true);
  assert.ok(it.snippet && it.snippet.indexOf('A. 土地所有权B. 土地使用权') >= 0, '片段要带上共用选项');
  assert.ok(it.snippet.indexOf('(5) 以土地抵押权为核心的是') >= 0, '片段要带上最后一个小题');
});

test('抽取：模型仍按小题拆开 → 合并回整组一道题（题数与原文件一致）', () => {
  const opts = ['土地所有权', '土地使用权', '土地经营权', '土地发展权', '土地抵押权'];
  const raw = {
    questions: [
      { number: '47', type: 'choice', text: '(1) 以土地所有权为核心的是', options: opts, answer: 'A', shared_options: true, sub_no: '(1)', group_size: 5 },
      { number: '47', type: 'choice', text: '(2) 以土地使用权为核心的是', options: opts, answer: 'B', shared_options: true, sub_no: '(2)', group_size: 5 },
      { number: '47', type: 'choice', text: '(3) 以土地经营权为核心的是', options: opts, answer: 'C', shared_options: true, sub_no: '(3)', group_size: 5 },
      { number: '47', type: 'choice', text: '(4) 以土地发展权为核心的是', options: opts, answer: 'D', shared_options: true, sub_no: '(4)', group_size: 5 },
      { number: '47', type: 'choice', text: '(5) 以土地抵押权为核心的是', options: opts, answer: 'E', shared_options: true, sub_no: '(5)', group_size: 5 }
    ]
  };
  const parsed = parseExtractResult(raw, GROUP_SRC, 0, GROUP_SRC);
  assert.equal(parsed.length, 5, '解析阶段仍是 5 条小题');
  const merged = mergeSharedItems(parsed, GROUP_SRC);
  assert.equal(merged.length, 1, '合并后整组只算一道题');
  const it = merged[0];
  assert.equal(it.subs.length, 5);
  assert.equal(it.subs.map(s => s.subNo).join(','), '(1),(2),(3),(4),(5)');
  assert.equal(it.answer, '(1)A (2)B (3)C (4)D (5)E');
  assert.equal(it.ok, true, it.issues.join('；'));
  assert.equal(it.number, '47');
  assert.ok(it.text.indexOf('共用选项题（每小题') === 0, '大题说明应取自原文：' + it.text);
  assert.equal(it._syntheticStem, false, '原文里找得到说明行，不算程序补的');
});

test('合并：只有部分小题被拆出来时，缺答案的小题标"待补答案"', () => {
  const opts = ['土地所有权', '土地使用权'];
  const src = ['1. （共用选项题，2分）', '共用选项题（每小题从A—B选项中选出一个）', 'A. 甲B. 乙',
    '(1) 第一小题', '(2) 第二小题', '参考答案：(1)A (2)B'].join('\n');
  const parsed = parseExtractResult({
    questions: [
      { number: '1', type: 'choice', text: '(1) 第一小题', options: opts, answer: 'A', shared_options: true, sub_no: '(1)' },
      { number: '1', type: 'choice', text: '(2) 第二小题', options: opts, answer: '', shared_options: true, sub_no: '(2)' }
    ]
  }, src, 0, src);
  const merged = mergeSharedItems(parsed, src);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].needsAnswer, true);
  assert.ok(merged[0].issues.some(m => m.indexOf('没识别出答案') >= 0));
});

test('整组核对：小题题干被改写时能查出来', () => {
  const opts = ['土地所有权', '土地使用权'];
  const src = ['47. （共用选项题，2分）', '共用选项题（每小题从A—B选项中选出一个）', 'A. 甲B. 乙',
    '(1) 第一小题', '(2) 第二小题', '参考答案：(1)A (2)B'].join('\n');
  const items = parseExtractResult({
    questions: [{
      number: '47', type: 'choice', text: '共用选项题（每小题从A—B选项中选出一个）', options: opts,
      answer: '(1)A (2)B', shared_options: true,
      subquestions: [
        { sub_no: '(1)', text: '(1) 第一小题', answer: 'A' },
        { sub_no: '(2)', text: '(2) 被模型改写过的题干', answer: 'B' }
      ]
    }]
  }, src, 0, src);
  assert.equal(items[0].ok, false);
  assert.ok(items[0].issues.some(m => m.indexOf('小题 (2)') >= 0));
  assert.equal(items[0]._checked, false, '疑似改写的题默认不勾选');
});

test('整组片段：从大题说明到最后一个小题的解析，不越过下一题', () => {
  const src = GROUP_SRC + '\n48. （单选题，1分）\n下一题的题干\nA. 甲\n答案：A';
  const item = {
    type: 'choice', number: '47',
    text: '共用选项题（每小题从A—E选项中选出一个最恰当的答案，选项可重复选用或不选）',
    options: ['土地所有权', '土地使用权', '土地经营权', '土地发展权', '土地抵押权'],
    subs: [
      { subNo: '(1)', text: '(1) 以土地所有权为核心的是' },
      { subNo: '(5)', text: '(5) 以土地抵押权为核心的是' }
    ]
  };
  const sn = sharedGroupSnippet(src, item);
  assert.ok(sn.indexOf('共用选项题（每小题') >= 0, '要带上大题说明');
  assert.ok(sn.indexOf('E. 土地抵押权') >= 0, '要带上共用选项');
  assert.ok(sn.indexOf('(5) 以土地抵押权为核心的是') >= 0);
  assert.ok(sn.indexOf('答案：E') >= 0, '要带上最后一个小题的答案解析');
  assert.equal(sn.indexOf('48. （单选题，1分）'), -1, '不能越过下一题');
});

test('判分：共用选项题整组三档（全对 / 部分对 / 全错）', () => {
  const q = {
    type: 'choice', options: ['甲', '乙', '丙'], judge: false,
    subs: [
      { subNo: '(1)', text: '一', answer: '甲' },
      { subNo: '(2)', text: '二', answer: '乙' },
      { subNo: '(3)', text: '三', answer: '丙' },
      { subNo: '(4)', text: '四', answer: '甲' }
    ]
  };
  assert.equal(isSharedGroup(q), true);
  const full = gradeSharedGroup(q, [0, 1, 2, 0]);
  assert.equal(full.tier, 'full');
  assert.equal(full.ok, true);
  assert.equal(full.right, 4);
  const partial = gradeSharedGroup(q, [0, 1, 2, 1]);
  assert.equal(partial.tier, 'partial');
  assert.equal(partial.ok, false);
  assert.equal(partial.right, 3);
  const low = gradeSharedGroup(q, [1, 1, 0, 1]);
  assert.equal(low.right, 1);
  assert.equal(low.tier, 'wrong', '对得少于一半算全错');
  const none = gradeSharedGroup(q, [-1, -1, -1, -1]);
  assert.equal(none.tier, 'wrong');
  assert.equal(none.allAnswered, false);
  assert.equal(tierLabel('full'), '全对');
  assert.equal(tierLabel('partial'), '部分对');
  assert.equal(tierLabel('wrong'), '全错');
});

test('整组答案写法：字母串 ↔ 每小题答案互转', () => {
  const q = {
    type: 'choice', options: ['甲', '乙', '丙'],
    subs: [{ subNo: '(1)', text: '一', answer: '甲' }, { subNo: '(2)', text: '二', answer: '丙' }]
  };
  assert.equal(sharedAnswerString(q), '(1)A (2)C');
  const letters = parseSharedAnswerString('(1)A (2)C', 2);
  assert.equal(letters.join(''), 'AC');
  assert.equal(sharedSubAnswerIdx(q, { answer: 'B' }), 1);
  assert.equal(sharedSubAnswerIdx(q, { answer: '乙' }), 1);
  assert.equal(sharedSubAnswerIdx(q, { answer: 'B. 乙' }), 1);
  assert.equal(sharedSubAnswerIdx(q, { answer: '原文里没有' }), -1);
});

test('入库：共用选项题整组存成一道题，小题答案落到选项原文', () => {
  const kp = buildExtractedKP([{
    type: 'choice', number: '47',
    text: '共用选项题（每小题从A—E选项中选出一个最恰当的答案）',
    options: ['土地所有权', '土地使用权'],
    shared: { groupNo: '47', groupSize: 2 },
    subs: [
      { subNo: '(1)', text: '(1) 第一小题', answer: 'A', explanation: '解析一' },
      { subNo: '(2)', text: '(2) 第二小题', answer: 'B', explanation: '解析二' }
    ],
    answer: '(1)A (2)B', explanation: ''
  }], '章节', 1, '');
  assert.equal(kp.questions.choice.length, 1, '整组只入库一道题');
  const q = kp.questions.choice[0];
  assert.equal(isSharedGroup(q), true);
  assert.equal(q.subs.length, 2);
  assert.equal(q.subs[0].answer, '土地所有权');
  assert.equal(q.subs[1].answer, '土地使用权');
  assert.equal(q.answer, '(1)A (2)B');
  assert.equal(q.needsAnswer, undefined);
});

console.log('\n[17] 标准题库 JSON 导入 + 模拟作业计分');
test('题型写法映射（学习通的各种叫法都认）', () => {
  assert.equal(jsonTypeKind('单选题'), 'single');
  assert.equal(jsonTypeKind('多选题'), 'multi');
  assert.equal(jsonTypeKind('共用选项题'), 'shared');
  assert.equal(jsonTypeKind('填空题'), 'fill');
  assert.equal(jsonTypeKind('完型填空题'), 'cloze');
  assert.equal(jsonTypeKind('完形填空'), 'cloze');
  assert.equal(jsonTypeKind('案例分析题'), 'subjective');
  assert.equal(jsonTypeKind('组合题'), 'subjective');
  assert.equal(jsonTypeKind('资料题'), 'subjective');
  assert.equal(jsonTypeKind('计算题'), 'subjective');
  assert.equal(jsonTypeKind('名词解释'), 'subjective');
  assert.equal(jsonTypeKind('简答'), 'subjective');
  assert.equal(jsonTypeKind('连线题'), '');
});

test('填空答案按编号拆成多个空（两种写法都认）', () => {
  assert.equal(
    parseBlanksFromAnswer('(1) 城市连绵区\n(2) 城市群\n(3) 都市圈\n(4) 全球城市区域。').join('|'),
    '城市连绵区|城市群|都市圈|全球城市区域'
  );
  assert.equal(parseBlanksFromAnswer('(1)\n农业人口\n(2)\n非农业地域').join('|'), '农业人口|非农业地域');
  assert.equal(parseBlanksFromAnswer('只有一个答案').length, 0);
  assert.equal(parseBlanksFromAnswer('').length, 0);
});

test('单选：选项去字母前缀、分值、解析、知识点', () => {
  const r = normalizeQuestionItem({
    no: 1, type: '单选题', score: '1',
    body: ['【单选题】区域的基本特征不包括哪一点( )'],
    options: ['A. 整体性', 'B. 结构性', 'C. 动态性', 'D. 稳定性'],
    answer: 'D', analysis: ['解析一'], knowledge: ['区域的概念与特征']
  }, 0);
  assert.equal(r.ok, true);
  assert.equal(r.item.kind, 'single');
  assert.deepEqual(r.item.options, ['整体性', '结构性', '动态性', '稳定性']);
  assert.equal(r.item.score, 1);
  assert.equal(r.item.explanation, '解析一');
  assert.equal(r.item.knowledge, '区域的概念与特征');
  assert.equal(r.item.needsAnswer, false);
  assert.equal(r.item.multi, false);
});

test('题干里的 {img:N} 记成图片占位，文字照样拼起来', () => {
  const r = normalizeQuestionItem({
    no: 26, type: '案例分析题', score: '6.2',
    body: ['题干文字', { img: 1 }, '问题：（1）指出问题'],
    answer: '（1）主要问题'
  }, 0);
  assert.equal(r.ok, true);
  assert.equal(r.item.kind, 'subjective');
  assert.equal(r.item.images.join('|'), '1');
  assert.equal(r.item.score, 6.2);
  assert.ok(r.item.text.includes('题干文字'));
  assert.ok(r.item.text.includes('问题：（1）'));
});

test('共用选项题：小题编号、题干、答案字母', () => {
  const r = normalizeQuestionItem({
    no: 25, type: '共用选项题', score: '3',
    body: ['说明'], options: ['A. 佩鲁', 'B. 陆大道', 'C. 戈特曼'],
    subquestions: ['(1) 提出增长极理论的是', '(2) 提出四阶段理论的是'],
    shared_note: '共用备选答案', answer: '(1)A (2)B'
  }, 0);
  assert.equal(r.ok, true);
  assert.equal(r.item.subs.length, 2);
  assert.equal(r.item.subs[0].subNo, '(1)');
  assert.equal(r.item.subs[0].text, '提出增长极理论的是');
  assert.equal(r.item.subs[0].answer, 'A');
  assert.equal(r.item.subs[1].answer, 'B');
  assert.equal(r.item.needsAnswer, false);
});

test('没答案的题标成待补答案，答案不完整的共用选项题也是', () => {
  const a = normalizeQuestionItem({ no: 1, type: '简答题', body: ['题干'], answer: '' }, 0);
  assert.equal(a.item.needsAnswer, true);
  const b = normalizeQuestionItem({
    no: 2, type: '共用选项题', body: ['说明'], options: ['A. 甲', 'B. 乙'],
    subquestions: ['(1) 一', '(2) 二'], answer: '(1)A'
  }, 0);
  assert.equal(b.item.needsAnswer, true);
});

test('题组式完型填空（每空带选项）解析成每个空一组选项', () => {
  const r = normalizeQuestionItem({
    no: 33, type: '完型填空', score: '16', body: ['短文 1 和 2 的空'],
    gestalt: [
      { no: '(1)', options: ['A. 甲', 'B. 乙', 'C. 丙', 'D. 丁'] },
      { no: '(2)', options: ['A. 甲乙', 'B. 乙乙', 'C. 丙丙', 'D. 丁丁'] }
    ],
    answer: '(1) B (2) C'
  }, 0);
  assert.equal(r.ok, true);
  assert.equal(r.item.kind, 'cloze');
  assert.equal(r.item.subs.length, 2);
  assert.equal(r.item.subs[0].subNo, '(1)');
  assert.equal(r.item.subs[0].options.length, 4);
  assert.equal(r.item.subs[0].options[0], '甲');
  assert.equal(r.item.subs[0].answer, 'B');
  assert.equal(r.item.subs[1].answer, 'C');
  assert.equal(r.item.needsAnswer, false);
});

test('题组式完型填空判分：按答对空数比例，全对才是全对', () => {
  const q = {
    type: 'choice',
    options: [],
    subs: [
      { subNo: '(1)', options: ['甲', '乙', '丙', '丁'], answer: 'B' },
      { subNo: '(2)', options: ['甲乙', '乙乙', '丙丙', '丁丁'], answer: 'C' }
    ]
  };
  assert.equal(isClozeGroup(q), true);
  assert.equal(isSharedGroup(q), false);
  const g1 = gradeClozeGroup(q, [1, 2]);
  assert.equal(g1.right, 2);
  assert.equal(g1.tier, 'full');
  const g2 = gradeClozeGroup(q, [1, -1]);
  assert.equal(g2.right, 1);
  assert.equal(g2.tier, 'partial');
  const g3 = gradeClozeGroup(q, [-1, -1]);
  assert.equal(g3.right, 0);
  assert.equal(g3.tier, 'wrong');
  assert.equal(clozeAnswerString(q), '(1)B (2)C');
});

// ── 主观题的小问切分 ──
test('小问切分：材料 + (1)(2)(3) 切成三问，材料留在 lead', () => {
  const t = '阅读以下材料，回答问题。\n【材料】某地情况……\n（1）分析特点。\n（2）说明原因。\n（3）提出建议。';
  const r = splitSubParts(t);
  assert.equal(!!r, true);
  assert.equal(r.lead.indexOf('【材料】') >= 0, true);
  assert.equal(r.parts.length, 3);
  assert.equal(r.parts[0].no, '(1)');
  assert.equal(r.parts[0].text, '分析特点。');
  assert.equal(r.parts[2].text, '提出建议。');
});

test('小问切分：只有一问或编号不连续时不切，宁可整段显示', () => {
  assert.equal(splitSubParts('简述城市空间布局的一般原则。'), null);
  assert.equal(splitSubParts('（1）只有一个问。'), null);
  assert.equal(splitSubParts('材料。\n（1）甲。\n（3）丙。'), null);
});

test('小问切分：正文里的「1. 阅读材料」这类引导编号不算小问', () => {
  const r = splitSubParts('1. 阅读以下材料，回答问题。\n材料内容。\n（1）第一问。\n（2）第二问。');
  assert.equal(r.parts.length, 2);
  assert.equal(r.lead.indexOf('1. 阅读') === 0, true);
});

test('答案按小问拆开；同一编号出现两次就并进同一问', () => {
  const r = splitSubAnswers('(1)\n（1）自然特性：固定性。\n答案：\n(2)\n（2）理由：发展权须规划配置。', 2);
  assert.equal(r[0].indexOf('固定性') >= 0, true);
  assert.equal(r[0].indexOf('答案：') === -1, true);
  assert.equal(r[1].indexOf('发展权') >= 0, true);
  assert.equal(splitSubAnswers('整段答案不分问。', 2), null);
});

test('案例分析题：整题还是一道，题干拆成三问，答案逐问对齐', () => {
  const r = normalizeQuestionItem({
    no: 44, type: '案例分析题', score: '5',
    body: ['1. 阅读以下材料，回答问题。\n【材料】某市……\n（1）分析特性。\n（2）说明为什么。\n（3）评价并建议。'],
    answer: '（1）自然特性：固定性。（2）因为发展权属于国家。（3）不合理，建议按规划控制。'
  }, 0);
  assert.equal(r.ok, true);
  assert.equal(r.item.kind, 'subjective');
  assert.equal(r.item.parts.length, 3);
  assert.equal(r.item.partsAnswers.length, 3);
  assert.equal(r.item.partsAnswers[0].indexOf('固定性') >= 0, true);
  assert.equal(r.item.partsAnswers[2].indexOf('建议按规划控制') >= 0, true);
});

test('简答题只有一问：不切小问，答案整段保留', () => {
  const r = normalizeQuestionItem({ no: 40, type: '简答题', body: ['简述自然资源与自然环境的区别。'], answer: '整段答案。' }, 0);
  assert.equal(r.item.parts, undefined);
  assert.equal(r.item.partsAnswers, undefined);
});

test('整份 JSON：顶层数组、题数对得上、暂支持的单独列出', () => {
  const json = JSON.stringify([
    { no: 1, type: '单选题', score: '1', body: ['题一'], options: ['A. 甲', 'B. 乙'], answer: 'A' },
    { no: 2, type: '多选题', score: '2', body: ['题二'], options: ['A. 甲', 'B. 乙', 'C. 丙'], answer: 'ABC' },
    { no: 3, type: '连线题', body: ['题三'], answer: 'x' }
  ]);
  const p = parseQuestionJSON(json);
  assert.equal(p.ok, true);
  assert.equal(p.total, 3);
  assert.equal(p.items.length, 2);
  assert.equal(p.unsupported.length, 1);
  assert.equal(p.kinds.single, 1);
  assert.equal(p.kinds.multi, 1);
});

test('带 questions / items 字段的对象也认；不是 JSON 或没有题目数组时报错', () => {
  const p = parseQuestionJSON(JSON.stringify({ questions: [{ no: 1, type: '单选题', body: ['题'], options: ['A. 甲', 'B. 乙'], answer: 'A' }] }));
  assert.equal(p.ok, true);
  assert.equal(p.items.length, 1);
  assert.equal(parseQuestionJSON('{oops').ok, false);
  assert.equal(parseQuestionJSON('{"a":1}').ok, false);
});

test('分值：题目自带优先，没有就按题型给默认分', () => {
  assert.equal(examFullScore({ type: 'choice', score: '6' }), 6);
  assert.equal(examFullScore({ type: 'choice', multi: true, answer: 'AB' }), 2);
  assert.equal(examFullScore({ type: 'choice', options: ['甲', '乙'], answer: '甲' }), 1);
  assert.equal(examFullScore({ type: 'fill_blank' }), 2);
  assert.equal(examFullScore({ type: 'short_answer' }), 5);
});

test('模拟作业计分：单选对错', () => {
  const q = { type: 'choice', options: ['整体性', '结构性', '动态性', '稳定性'], answer: 'D', score: 1 };
  assert.equal(examScoreQuestion(q, { picked: ['D'] }).earned, 1);
  assert.equal(examScoreQuestion(q, { picked: ['A'] }).earned, 0);
  assert.equal(examScoreQuestion(q, { picked: [] }).earned, 0);
});

test('模拟作业计分：多选全对满分 / 漏选给一半 / 错选 0 分', () => {
  const q = { type: 'choice', multi: true, options: ['甲', '乙', '丙', '丁'], answer: 'AB', score: 2 };
  const full = examScoreQuestion(q, { picked: ['A', 'B'] });
  assert.equal(full.earned, 2);
  assert.equal(full.tier, 'full');
  const miss = examScoreQuestion(q, { picked: ['A'] });
  assert.equal(miss.earned, 1, '漏选给一半分');
  assert.equal(miss.tier, 'partial');
  const extra = examScoreQuestion(q, { picked: ['A', 'B', 'C'] });
  assert.equal(extra.earned, 0, '有错选就是 0 分');
  assert.equal(extra.tier, 'wrong');
  assert.equal(examScoreQuestion(q, { picked: [] }).earned, 0);
});

test('模拟作业计分：共用选项按答对小题数比例给分', () => {
  const q = {
    type: 'choice', options: ['佩鲁', '陆大道', '戈特曼'], score: 3,
    subs: [
      { subNo: '(1)', text: '一', answer: 'A' },
      { subNo: '(2)', text: '二', answer: 'B' },
      { subNo: '(3)', text: '三', answer: 'C' }
    ]
  };
  assert.equal(examScoreQuestion(q, { shared: [0, 1, 2] }).earned, 3);
  assert.equal(examScoreQuestion(q, { shared: [0, 1, -1] }).earned, 2);
  assert.equal(examScoreQuestion(q, { shared: [-1, -1, -1] }).earned, 0);
});

test('模拟考试计分：多空按答对空数比例给分', () => {
  const q = { type: 'fill_blank', blanks: ['城市连绵区', '城市群'], answer: '(1) 城市连绵区\n(2) 城市群', score: 4 };
  assert.equal(examScoreQuestion(q, { blanks: ['城市连绵区', '城市群'] }).earned, 4);
  assert.equal(examScoreQuestion(q, { blanks: ['城市连绵区', '错'] }).earned, 2);
  assert.equal(examScoreQuestion(q, { blanks: ['', ''] }).earned, 0);
});

test('主观题不自动判分，留给交卷后自评', () => {
  const r = examScoreQuestion({ type: 'short_answer', answer: '参考答案', score: 5 }, { text: '我写的' });
  assert.equal(r.auto, false);
  assert.equal(r.earned, null);
  assert.equal(r.full, 5);
});

test('主观题自评按踩点给分：档位比例与熟练度档位', () => {
  assert.equal(examSelfRatio('full'), 1);
  assert.equal(examSelfRatio('most'), 0.75);
  assert.equal(examSelfRatio('some'), 0.4);
  assert.equal(examSelfRatio('none'), 0);
  assert.equal(examSelfRatio('不存在的档位'), 0);
  // 熟练度：接近满分算全对，有分就算部分对，0 分才算全错（答错不倒扣）
  assert.equal(examSelfTierByRatio(1), 'full');
  assert.equal(examSelfTierByRatio(0.95), 'full');
  assert.equal(examSelfTierByRatio(0.75), 'partial');
  assert.equal(examSelfTierByRatio(0.4), 'partial');
  assert.equal(examSelfTierByRatio(0.05), 'partial');
  assert.equal(examSelfTierByRatio(0), 'wrong');
});

test('备份文件名：项目名 + 本地时间，比 iso 时间戳好认', () => {
  const d = new Date(2026, 11, 10, 21, 8);
  assert.equal(backupFileName('国土空间规划', d), 'AI智记题库备份_国土空间规划_20261210-2108.json');
});

test('备份文件名：路径非法字符替换、空项目名兜底', () => {
  const d = new Date(2026, 0, 2, 3, 4);
  assert.equal(backupFileName('a/b:c d', d), 'AI智记题库备份_a_b_c_d_20260102-0304.json');
  assert.equal(backupFileName('', d), 'AI智记题库备份_未命名项目_20260102-0304.json');
});

test('带 knowledge 出处的 JSON 按知识点拆成常规 KP，走选择→填空→简答晋级', () => {
  const raw = [
    { no: 1, type: '单选', body: ['甲的定义是？'], options: ['A', 'B', 'C', 'D'], answer: 'A', knowledge: '第1章·（一）甲' },
    { no: 2, type: '填空', body: ['甲是____。'], answer: 'A', knowledge: '第1章·（一）甲' },
    { no: 3, type: '简答', body: ['简述甲。'], answer: '甲的定义', knowledge: '第1章·（一）甲' },
    { no: 4, type: '单选', body: ['乙属于？'], options: ['甲', '乙'], answer: '乙', knowledge: '第1章·（二）乙' }
  ];
  const parsed = parseQuestionJSON(JSON.stringify(raw));
  assert.equal(parsed.ok, true);
  assert.equal(jsonHasKnowledge(parsed.items), true);
  assert.equal(jsonKnowledgeGroupCount(parsed.items), 2);
  const kps = buildJSONKPs(parsed.items, '第1章样题', null);
  assert.equal(kps.length, 2);
  assert.equal(kps[0].content, '第1章·（一）甲');
  assert.equal(kps[0].drill, undefined);
  assert.equal(kps[0].currentLevel, 'choice');
  assert.deepEqual(Array.from(getLevelOrder(kps[0])), ['choice', 'fill_blank', 'short_answer']);
  assert.equal(kps[0].questions.choice.length, 1);
  assert.equal(kps[0].questions.fill_blank.length, 1);
  assert.equal(kps[0].questions.short_answer.length, 1);
  assert.deepEqual(Array.from(getLevelOrder(kps[1])), ['choice']);
});

test('缺哪一级就跳过哪一级，不会卡死', () => {
  const parsed = parseQuestionJSON(JSON.stringify([
    { no: 1, type: '简答', body: ['简述乙。'], answer: '乙的答案', knowledge: '第1章·（二）乙' }
  ]));
  const kps = buildJSONKPs(parsed.items, '第1章样题', null);
  assert.equal(kps.length, 1);
  assert.equal(kps[0].currentLevel, 'short_answer');
  assert.deepEqual(Array.from(getLevelOrder(kps[0])), ['short_answer']);
});

test('没有 knowledge 的整卷 JSON 仍作为练习组（不晋级、不斩杀）', () => {
  const parsed = parseQuestionJSON(JSON.stringify([
    { no: 1, type: '单选', body: ['整卷题'], options: ['甲', '乙'], answer: '乙' }
  ]));
  assert.equal(jsonHasKnowledge(parsed.items), false);
  assert.equal(jsonKnowledgeGroupCount(parsed.items), 0);
  const kp = buildJSONKP(parsed.items, '期末卷', null);
  assert.equal(kp.drill, true);
  assert.equal(kp.content, '期末卷（练习组）');
  assert.equal(kp.questions.choice.length, 1);
});

console.log('\n[18] 深度解析缓存');
test('内容指纹：题目、选项、答案任何一处变了就不一样', () => {
  const base = { text: '以下哪些属于甲类？', options: ['甲', '乙', '丙'], answer: 'AB', type: 'choice' };
  assert.equal(qaFingerprint(base), qaFingerprint(Object.assign({}, base)));
  assert.notEqual(qaFingerprint(base), qaFingerprint(Object.assign({}, base, { answer: 'AC' })));
  assert.notEqual(qaFingerprint(base), qaFingerprint(Object.assign({}, base, { options: ['甲', '乙', '丁'] })));
  assert.notEqual(qaFingerprint(base), qaFingerprint(Object.assign({}, base, { text: '以下哪些属于乙类？' })));
});

test('解析缓存：没生成过返回空，指纹对不上标成旧版本', () => {
  const q = { text: '题干', options: ['甲', '乙'], answer: 'A', type: 'choice' };
  assert.equal(qaCacheOf(q), null);
  q.qa = { txt: '解析正文', at: 1, model: 'deepseek-chat', hash: qaFingerprint(q) };
  const hit = qaCacheOf(q);
  assert.equal(hit.txt, '解析正文');
  assert.equal(hit.stale, false);
  q.answer = 'B';
  assert.equal(qaCacheOf(q).stale, true);   // 答案改了，旧解析不能再当准
  assert.equal(qaCacheOf(q).txt, '解析正文'); // 但旧文字不立刻丢
});

test('追问记录：只留最近 40 条，老的自动丢，不撑爆本地存储', () => {
  const long = [];
  for (let i = 0; i < 60; i++) long.push({ r: i % 2 ? 'a' : 'u', t: '第' + i + '条' });
  const cut = qaChatSlice(long);
  assert.equal(cut.length, 40);
  assert.equal(cut[0].t, '第20条');
  assert.equal(cut[39].t, '第59条');
  assert.equal(qaChatSlice([]).length, 0);
  assert.equal(qaChatSlice(null).length, 0);
});

console.log('\n[19] 随机组卷');

// 造一批题：kp1 有 6 道单选 + 2 道填空，kp2 有 4 道单选 + 1 道简答
function makePool() {
  const pool = [];
  for (let i = 0; i < 6; i++) pool.push({ kpId: 'kp1', type: 'choice', q: { id: 'a' + i, type: 'choice', text: '题' + i, options: ['甲', '乙', '丙'], answer: '甲' } });
  for (let i = 0; i < 2; i++) pool.push({ kpId: 'kp1', type: 'fill_blank', q: { id: 'f' + i, type: 'fill_blank', text: '填' + i, answer: '答案' } });
  for (let i = 0; i < 4; i++) pool.push({ kpId: 'kp2', type: 'choice', q: { id: 'b' + i, type: 'choice', text: '二' + i, options: ['甲', '乙', '丙'], answer: '乙' } });
  pool.push({ kpId: 'kp2', type: 'short_answer', q: { id: 's0', type: 'short_answer', text: '简答', answer: '参考答案' } });
  return pool;
}
// 固定序列的伪随机，保证测试可复现
function seeded(seed) {
  let s = seed;
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}

test('题型归类：单选 / 多选与题组 / 填空 / 简答', () => {
  assert.equal(paperKindOf({ type: 'choice', options: ['甲', '乙'], answer: '甲' }), 'single');
  assert.equal(paperKindOf({ type: 'choice', multi: true, options: ['甲', '乙'], answer: 'AB' }), 'multi');
  assert.equal(paperKindOf({ type: 'choice', subs: [{ text: '小题' }], options: ['甲', '乙'], answer: '甲' }), 'multi');
  assert.equal(paperKindOf({ type: 'fill_blank', answer: 'x' }), 'fill');
  assert.equal(paperKindOf({ type: 'short_answer', answer: 'x' }), 'short');
  assert.equal(paperKindOf(null), 'single');
});

test('抽题：题量够就刚好抽满，且不重复', () => {
  const pool = makePool();
  const items = paperPick(pool, { count: 8, weight: 'flat' }, seeded(7));
  assert.equal(items.length, 8);
  const ids = new Set(items.map(x => x.q.id));
  assert.equal(ids.size, 8, '同一道题不能出现两次');
});

test('抽题：题量超过题库就全给，不会重复凑数', () => {
  const pool = makePool();
  const items = paperPick(pool, { count: 99, weight: 'flat', shuffle: false }, seeded(3));
  assert.equal(items.length, 13);
  assert.equal(new Set(items.map(x => x.q.id)).size, 13);
});

test('抽题：覆盖开关保证每个知识点至少 1 题', () => {
  const pool = makePool();
  const items = paperPick(pool, { count: 4, weight: 'flat', cover: true }, seeded(11));
  const kps = new Set(items.map(x => x.kpId));
  assert.equal(kps.size, 2, '两个知识点都要出现');
  assert.equal(items.length, 4);
});

test('按题型配额抽题：各类数量按配额来，某类不够就少给', () => {
  const pool = makePool();
  const items = paperPick(pool, { quotas: { single: 3, multi: 0, fill: 1, short: 5 }, weight: 'flat' }, seeded(5));
  const kinds = items.map(x => paperKindOf(x.q));
  assert.equal(kinds.filter(k => k === 'single').length, 3);
  assert.equal(kinds.filter(k => k === 'fill').length, 1);
  assert.equal(kinds.filter(k => k === 'short').length, 1, '简答只有 1 道，不能凭空多出');
  assert.equal(kinds.join(','), 'single,single,single,fill,short', '默认按题型固定顺序');
});

test('题型统计与默认分值：按题型计数、同分沿用、混分用默认', () => {
  const counts = paperKindCounts(makePool());
  assert.equal(counts.single, 10);
  assert.equal(counts.multi, 0);
  assert.equal(counts.fill, 2);
  assert.equal(counts.short, 1);
  const same = [
    { kpId: 'k', type: 'fill_blank', q: { id: 'x1', type: 'fill_blank', score: 4, answer: 'a' } },
    { kpId: 'k', type: 'fill_blank', q: { id: 'x2', type: 'fill_blank', score: 4, answer: 'b' } }
  ];
  assert.equal(paperKindScoreDefault(same, 'fill'), 4);
  assert.equal(paperKindScoreDefault(makePool(), 'single'), 1);
  const mixed = same.concat([{ kpId: 'k', type: 'fill_blank', q: { id: 'x3', type: 'fill_blank', score: 6, answer: 'c' } }]);
  assert.equal(paperKindScoreDefault(mixed, 'fill'), 2);
});

test('抽题默认按题型固定顺序，显式 shuffle 才乱序', () => {
  const rank = k => ['single', 'multi', 'fill', 'short'].indexOf(k);
  const fixed = paperPick(makePool(), { count: 99, weight: 'flat' }, seeded(3));
  const ranks = fixed.map(x => rank(paperKindOf(x.q)));
  assert.deepEqual(ranks, ranks.slice().sort((a, b) => a - b), '单选→多选/题组→填空→简答');
  const shuffled = paperPick(makePool(), { count: 99, weight: 'flat', shuffle: true }, seeded(3));
  assert.equal(shuffled.length, 13);
  assert.ok(shuffled.map(x => rank(paperKindOf(x.q))).some((v, i, a) => i > 0 && v < a[i - 1]), 'shuffle=true 应打乱题型顺序');
});

test('选项乱序：草稿按保存的选项顺序恢复同一排列', () => {
  const q = { id: 'q-order', type: 'choice', text: '题干', options: ['甲', '乙', '丙', '丁'], answer: 'B' };
  const v1 = paperShuffleView(q, seeded(2));
  assert.ok(v1 && Array.isArray(v1._optOrder));
  const v2 = paperShuffleView(q, seeded(99), v1._optOrder);
  assert.ok(v2);
  assert.deepEqual(v2.options, v1.options);
  assert.deepEqual(v2._optOrder, v1._optOrder);
  assert.equal(v2.answer, v1.answer);
});

test('抽题权重：没做过的权重大于做错的，做错大于做对过', () => {
  assert.ok(paperWeight({ tries: 0 }, 'mixed') > paperWeight({ tries: 3, lastWrong: true }, 'mixed'));
  assert.ok(paperWeight({ tries: 3, lastWrong: true }, 'mixed') > paperWeight({ tries: 3 }, 'mixed'));
  assert.equal(paperWeight({ tries: 0 }, 'flat'), 1);
  assert.equal(paperWeight({ tries: 9, lastWrong: true }, 'flat'), 1, '完全随机模式不偏袒');
  assert.ok(paperWeight({ tries: 9, lastWrong: true }, 'wrong') > paperWeight({ tries: 9 }, 'wrong'));
});

test('选项乱序：答案改成文本，判分仍然对；只有字母答案也能救回来', () => {
  const q = { id: 'q1', type: 'choice', text: '题干', options: ['甲', '乙', '丙', '丁'], answer: 'B' };
  const view = paperShuffleView(q, seeded(2));
  assert.ok(view, '能对上答案文本，应该乱序');
  assert.equal(view.answer, '乙');
  assert.equal(view.options.length, 4);
  assert.deepEqual([...view.options].sort(), ['丁', '丙', '乙', '甲']);
  // 判分：按视图里的字母作答
  const idx = view.options.indexOf('乙');
  const letter = 'ABCD'[idx];
  assert.equal(examScoreQuestion(view, { picked: [letter] }).tier, 'full');
  assert.equal(q.answer, 'B', '原题不能被改动');
});

test('选项乱序：多选答案转成文本后仍能判分', () => {
  const q = { id: 'q2', type: 'choice', multi: true, text: '多选', options: ['甲', '乙', '丙'], answer: 'AC' };
  const view = paperShuffleView(q, seeded(9));
  assert.ok(view);
  assert.equal(view.multi, true);
  assert.equal(view.answer, '甲；丙');
  const picked = ['甲', '丙'].map(t => 'ABCD'[view.options.indexOf(t)]);
  assert.equal(examScoreQuestion(view, { picked }).tier, 'full');
});

test('选项乱序：题组和答案对不上的题不动', () => {
  const group = { id: 'g1', type: 'choice', options: ['甲', '乙'], answer: '甲', subs: [{ text: '小题' }] };
  assert.equal(paperShuffleView(group), null);
  const bad = { id: 'q3', type: 'choice', options: ['甲', '乙', '丙'], answer: '这不在选项里' };
  assert.equal(paperShuffleView(bad), null);
  const fill = { id: 'q4', type: 'fill_blank', answer: '答案' };
  assert.equal(paperShuffleView(fill), null);
});

test('没作答的题不能判对：空答案不是 A', () => {
  const single = { type: 'choice', options: ['甲', '乙', '丙'], answer: 'A' };
  assert.equal(examScoreQuestion(single, { picked: [] }).tier, 'wrong');
  assert.equal(examScoreQuestion(single, { picked: [] }).earned, 0);
  assert.equal(examScoreQuestion(single, {}).tier, 'wrong');
  assert.equal(examScoreQuestion(single, { picked: ['A'] }).tier, 'full');
  // 共用选项题和完型题组：一个都没选也是 0 分，不能因为答案下标 -1 就等于没选
  const shared = { type: 'choice', options: ['甲', '乙'], subs: [{ text: '小题', answer: '甲' }, { text: '小题2', answer: '乙' }] };
  assert.equal(examScoreQuestion(shared, { shared: [-1, -1] }).earned, 0);
  const cloze = { type: 'choice', subs: [{ text: '空1', options: ['甲', '乙'], answer: '甲' }] };
  assert.equal(examScoreQuestion(cloze, { shared: [-1] }).earned, 0);
});

console.log('\n[20] 练习也打乱选项');

test('练习：同一题在一轮里只乱一次，重做那一遍才换新顺序', () => {
  const q = { id: 'p1', type: 'choice', text: '题干', options: ['甲', '乙', '丙', '丁'], answer: '乙' };
  const cur = { type: 'choice', q };
  const v1 = drillViewOf(cur);
  const v2 = drillViewOf(cur);
  assert.equal(v1, v2, '同一轮里顺序要稳定，不能每渲染一次就变');
  assert.equal(v1.answer, '乙');
  assert.equal(drillViewOf({ type: 'choice', q }).answer, '乙', '重做是新列表项，会重新生成一份');
});

test('练习：乱序后点选正确选项仍判对，原题一个字没改', () => {
  const q = { id: 'p2', type: 'choice', text: '题干', options: ['甲', '乙', '丙', '丁'], answer: '乙' };
  const cur = { type: 'choice', q };
  const view = drillViewOf(cur);
  const letter = 'ABCDEF'[view.options.map(normOptionText).indexOf('乙')];
  const pickedIdx = 'ABCDEF'.indexOf(letter);
  const correctIdx = view.options.map(normOptionText).indexOf(normOptionText(view.answer));
  assert.equal(pickedIdx, correctIdx);
  assert.equal(q.answer, '乙');
  assert.deepEqual(q.options, ['甲', '乙', '丙', '丁']);
});

test('练习：题组和判断题不打乱，填空原样返回', () => {
  const group = { type: 'choice', options: ['甲', '乙'], answer: '甲', subs: [{ text: '小题' }] };
  assert.equal(drillViewOf({ q: group }), group);
  const judge = { type: 'choice', judge: true, options: ['正确', '错误'], answer: '正确' };
  assert.equal(drillViewOf({ q: judge }), judge);
  const fill = { type: 'fill_blank', answer: '答案' };
  assert.equal(drillViewOf({ q: fill }), fill);
});

console.log('\n[21] 随机卷打印版');

function printItems() {
  return [
    { type: 'choice', q: { id: 'x1', type: 'choice', text: '题干一', options: ['甲', '乙', '丙'], answer: 'A' }, view: null, kpId: 'k1' },
    { type: 'fill_blank', q: { id: 'x2', type: 'fill_blank', text: '填空题干', answer: '标准答案' }, view: null, kpId: 'k1' },
    { type: 'short_answer', q: { id: 'x3', type: 'short_answer', text: '简答题干', answer: '要点一；要点二' }, view: null, kpId: 'k1' }
  ];
}

test('打印空白卷：有题干、选项与作答线，没有答案页', () => {
  const html = paperPrintHtml(printItems(), { title: '测试卷', kps: [], answers: false });
  assert.ok(html.includes('题干一') && html.includes('填空题干') && html.includes('简答题干'));
  assert.ok(html.includes('>A．</span>甲'), '选项字母要印出来');
  assert.ok(html.includes('（简答题）'));
  assert.ok(html.includes('pq-lines'), '简答题要留作答横线');
  assert.ok(!html.includes('参考答案与解析'), '空白卷不能带答案页');
  assert.ok(!html.includes('标准答案') && !html.includes('要点一'), '空白卷不能漏出答案');
  assert.ok(html.includes('共 3 题 · 满分 8 分'), '总分按题型默认分相加（1+2+5）');
});

test('打印答案版：答案内嵌在每道题下，不再文末集中', () => {
  const html = paperPrintHtml(printItems(), { title: '测试卷', kps: [], answers: true });
  assert.ok(!html.includes('pq-answers'), '不再有文末集中答案页');
  assert.ok(!html.includes('参考答案与解析'), '不再另起答案页标题');
  assert.ok(html.includes('pq-inline-ans'), '每题下要有参考答案块');
  assert.ok(html.includes('pq-mark'), '正确选项题内标记 ✓');
  assert.ok(html.includes('pq-opt-correct'), '正确选项高亮');
  // 第一题的答案要跟在第一题后面、第二题前面
  const i1 = html.indexOf('题干一');
  const i2 = html.indexOf('填空题干');
  const i3 = html.indexOf('简答题干');
  const a1 = html.indexOf('参考答案：');
  assert.ok(i1 >= 0 && i2 > i1 && i3 > i2);
  assert.ok(a1 > i1 && a1 < i2, '答案要内嵌在对应题目下方');
  assert.ok(html.includes('<b>参考答案：</b>A．甲'), '单选答案落到题干下');
  assert.ok(html.includes('<span class="pq-fill-ans">标准答案</span>'), '填空题把答案填进空里');
  assert.ok(html.includes('<b>参考答案：</b><span class="pq-pre">标准答案</span>'), '填空题下仍附答案行');
  assert.ok(html.includes('要点一；要点二'));
  assert.ok(!html.includes('<div class="pq-lines">'), '答案版不再留作答横线');
});

test('打印答案版：题组类共用选项与多选也内嵌答案', () => {
  const multi = { id: 'm1', type: 'choice', multi: true, text: '多选题干', options: ['甲', '乙', '丙'], answer: 'AC' };
  const shared = { id: 'g1', type: 'choice', text: '共用选项题', options: ['甲', '乙'], answer: 'A', subs: [{ text: '小题1', answer: 'A' }, { text: '小题2', answer: 'B' }] };
  const html = paperPrintHtml([
    { type: 'choice', q: multi, view: null, kpId: 'k' },
    { type: 'choice', q: shared, view: null, kpId: 'k' }
  ], { answers: true });
  assert.ok(html.includes('pq-opt-correct'), '多选题正确选项要标记');
  assert.ok(html.includes('pq-mark'), '正确选项带勾');
  assert.ok(html.includes('<b>参考答案：</b>A．甲　C．丙'), '多选题答案完整');
  assert.ok(html.includes('(1)A (2)B'), '共用选项题保留整组答案');
  assert.equal(html.split('<div class="pq-inline-ans">').length - 1, 2, '两道题各自内嵌答案');
});

test('打印按乱序后的卷面走：选项顺序与答案字母和屏幕上一致', () => {
  const q = { id: 's1', type: 'choice', text: '乱序题', options: ['甲', '乙', '丙', '丁'], answer: '乙' };
  const view = { id: 's1', type: 'choice', text: '乱序题', options: ['丙', '甲', '丁', '乙'], answer: '乙' };
  const html = paperPrintHtml([{ type: 'choice', q, view, kpId: 'k' }], { answers: true });
  const order = view.options.map(o => html.indexOf('</span>' + o + (o === '乙' ? '<span class="pq-mark">✓</span>' : '') + '</div>'));
  assert.ok(order.every(i => i > 0));
  assert.ok(order[0] < order[1] && order[1] < order[2] && order[2] < order[3], '选项要按卷面顺序排');
  assert.ok(html.includes('<b>参考答案：</b>D．乙'), '答案字母要落在乱序后的位置上');
});

test('打印时题干里的 HTML 被转义', () => {
  const html = paperPrintHtml([{ type: 'choice', q: { id: 'e1', type: 'choice', text: '<b>粗体</b>', options: ['甲', '乙'], answer: '甲' }, view: null, kpId: 'k' }], {});
  assert.ok(html.includes('&lt;b&gt;粗体&lt;/b&gt;'));
  assert.ok(!html.includes('<b>粗体</b>'));
});

console.log('\n[22] 给 AI Agent 的出题提示词');

test('提示词带上 SKILL.md/AGENTS.md 地址、先清单后出题与不编答案红线', () => {
  const t = agentPromptText();
  assert.ok(t.includes('https://raw.githubusercontent.com/liang2173/ctxt/master/SKILL.md'));
  assert.ok(t.includes('https://raw.githubusercontent.com/liang2173/ctxt/master/AGENTS.md'));
  assert.ok(t.includes('https://liang2173.github.io/ctxt/'));
  assert.ok(t.includes('考点清单'));
  assert.ok(t.includes('绝不编答案'));
  assert.ok(t.includes('导入题库 JSON'));
  assert.ok(t.includes('待核对'));
  assert.ok(t.trim().endsWith('我的资料如下：'));
});

console.log('\n[23] 导入文本的有效字数口径');

test('有效字数不计空白和 docx 加粗标记，标点与英文字母照算', () => {
  assert.equal(countEffectiveChars('字字 字\n\n**重点**，MODIS！'), '字字字重点，MODIS！'.length);
  assert.equal(countEffectiveChars('  \n\t\u3000  '), 0);
  assert.equal(countEffectiveChars(null), 0);
});

console.log('\n[24] 两阶段生成：先拆知识点清单，再逐条出题');

test('拆分结果：兼容对象/数组、去掉空条、保留顺序、title 和 tags', () => {
  const a = parseSplitResult({ knowledge_points: [
    { title: '第一条主题', content: '第一条原文', tags: ['概念'] },
    { content: '  ' },
    '第二条原文',
    { text: '第三条原文', tags: '不是数组' }
  ] });
  assert.equal(a.length, 3);
  assert.deepEqual(Array.from(a, x => x.content), ['第一条原文', '第二条原文', '第三条原文']);
  assert.equal(a[0].title, '第一条主题');
  assert.equal(a[1].title, '');
  assert.deepEqual(Array.from(a[0].tags), ['概念']);
  assert.deepEqual(Array.from(a[2].tags), []);
  assert.equal(parseSplitResult([{ content: '数组里的知识点' }])[0].content, '数组里的知识点');
  assert.equal(parseSplitResult({}).length, 0);
});

test('逐条出题提示词明确只处理一条，带上知识点主题与同门主题', () => {
  const p = buildKPQuestionsPrompt('狭义遥感的概念原文');
  assert.ok(p.includes('只放这一条'));
  assert.ok(p.includes('不要拆分也不要合并'));
  assert.ok(p.includes('狭义遥感的概念原文'));
  const p2 = buildKPQuestionsPrompt('原文', '知识点主题');
  assert.ok(p2.includes('知识点主题：知识点主题'));
  const p3 = buildKPQuestionsPrompt('原文', 'A 主题', ['A 主题', 'B 主题', 'C 主题']);
  assert.ok(p3.includes('本资料的其他知识点主题'));
  assert.ok(p3.includes('B 主题'));
  assert.ok(!p3.includes('A 主题；'), '自身主题不进干扰项清单');
});

test('出题提示词按要素数定题量、解析只给一句话，不再保留未使用的结构判断规则', () => {
  const sp = vm.runInContext('SYSTEM_PROMPT', ctx);
  assert.ok(sp.includes('按要素数，不按字数'));
  assert.ok(sp.includes('单条最多 6 题'));
  assert.ok(sp.includes('不凑数'));
  assert.ok(sp.includes('跨学科'));
  assert.ok(sp.includes('不逐项排除'));
  assert.ok(sp.includes('其他知识点主题'));
  assert.ok(!sp.includes('知识点边界识别'), '阶段一结构规则只服务整块出题，已不再使用');
  assert.ok(!sp.includes('多概念知识点处理'));
  assert.ok(sp.length < 2200, '提示词应比原版（3680 字）明显更短');
});

test('模型多拆了几条时合并回一条，content 以程序传入原文为准', () => {
  const a = { content: '模型改写一', tags: [], questions: { choice: [{ id: 1 }], fill_blank: [], short_answer: [] } };
  const b = { content: '模型改写二', tags: ['标签'], questions: { choice: [{ id: 2 }], fill_blank: [{ id: 3 }], short_answer: [] } };
  const m = mergeKPsToOne([a, b], '程序传入的原文', ['原文标签']);
  assert.equal(m.content, '程序传入的原文');
  assert.deepEqual(Array.from(m.tags), ['原文标签']);
  assert.equal(m.questions.choice.length, 2);
  assert.equal(m.questions.fill_blank.length, 1);
  assert.equal(mergeKPsToOne([], '原文', []), null);
});

test('拆分提示词要求先板块后归组，按主题自洽性而非编号拆分，且不写死任何具体学科例子', () => {
  const sp = vm.runInContext('SPLIT_SYSTEM_PROMPT', ctx);
  assert.ok(sp.includes('不是知识点'));
  assert.ok(sp.includes('页码'));
  assert.ok(sp.includes('图注'));
  assert.ok(sp.includes('记忆要点'));
  assert.ok(sp.includes('比较重要'));
  assert.ok(sp.includes('先板块，再知识点'));
  assert.ok(sp.includes('整体阅读、划分板块'));
  assert.ok(sp.includes('板块内判断归属'));
  assert.ok(sp.includes('归组的自洽检验'));
  assert.ok(sp.includes('编号、标点、句子数量都不是拆分依据'));
  assert.ok(sp.includes('知识点主题'));
  assert.ok(sp.includes('带上所属小标题'));
  assert.ok(sp.includes('不漏板块'));
  assert.ok(sp.includes('逐字找到'));
  assert.ok(!sp.includes('遥感探测的特点'));
});

test('30000 上限按有效字数：3万字正文夹带换行/空白/加粗标记仍通过', () => {
  const body = '国'.repeat(30000);
  const decorated = body.match(/.{1,100}/g).map(s => '**' + s + '**').join('\n\n  ') + '  \n';
  assert.ok(decorated.length > 30000, '原始长度应已超过 30000');
  assert.equal(countEffectiveChars(decorated), 30000);
  assert.equal(countEffectiveChars(decorated + '字'), 30001);
});

console.log(`\n${passed} 项通过${process.exitCode ? '，存在失败' : '，全部通过'}\n`);
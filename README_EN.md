# 🧠 AI Memo — Immersive Spaced-Repetition Quiz System

An AI-powered memory reinforcement tool built on cognitive science. Upload your study notes, let AI generate multi-level quiz questions, and let the spaced-repetition algorithm handle your review schedule.

> 🤖 **Hand the repo link to any AI agent**: Doubao, Codex, Claude and others will read [SKILL.md](./SKILL.md) and [AGENTS.md](./AGENTS.md), then turn your lecture recordings/transcripts, annotated PDF textbook pages, notes, homework or past papers into a source-anchored topic list and a standard question-bank JSON that imports directly — no API key needed. Live app: https://liang2173.github.io/ctxt/

## ✨ Features

- **🤖 AI Question Generation** — Upload `.docx` / `.txt` / `.pdf` or paste text; chunks follow section/chapter headings (never splitting a section in half). For each chunk the model first reads the whole block, groups content into topic-level knowledge points (parallel items answering the same topic stay together, with a topic title and their source heading), then generates questions one topic at a time, two topics in parallel. Question count scales with the number of testable elements (one fact = 2 questions, four or more elements ≤ 6), explanations are a single source quote, and full option-by-option reasoning is left to the on-demand Deep Analysis
- **💸 Cost Visibility** — The pre-check shows a token estimate, and each run reports "N calls, input/output tokens" so you can compare before and after tuning
- **📈 Multi-Level Progression** — Choice → Fill-in-blank → Short-answer → Mastered; wrong short-answers auto-demote to choice level; mastered items auto-review after configurable interval
- **🔪 Kill & Respawn** — "Kill" mastered items to hide them; auto-respawn after 48 hours for reinforcement
- **📁 Multi-Project Support** — Independent question banks per subject, no cross-contamination
- **🧩 Batched Practice** — 10 knowledge points per batch, unlock progressively; batch summary shows full content of all KPs, supports re-adding to next batch and viewing all questions
- **⭐ Understand-Only & Wrong Book** — Mark low-priority items for quick review; collect mistakes in a dedicated mode for focused practice
- **📡 Live AI Progress** — Streaming output, progress bar, stage indicators, and card-based result preview
- **🔍 Pre-Check Panel** — Free local preview: item count, chunk plan, token estimate, image detection — confirm before spending API credits
- **✏️ Multi-Blank Fill** — Multiple blanks in one question, each with its own input field and independent grading
- **📊 Learning Stats** — Dashboard showing daily/total answers, accuracy, mastery progress, and weakest knowledge points
- **📥 Auto-Backup** — Automatic `.json` backup download on every import; never lose data to a browser cache clear
- **📝 Mock Exam** — Answer a full paper in original order with a timer, question-number answer sheet, and one-shot grading; objective items are auto-graded and subjective items use a four-tier self-assessment (all correct / mostly correct / partial / blank)
- **📥 Standard Question Bank JSON Import** — Import question structures exported from Chaoxing-style platforms; item counts stay identical to the source file, nothing is split or rewritten
- **🧩 Grouped Cloze** — One option set per blank; the whole group counts as one question and is scored by the number of blanks answered correctly
- **🪜 Sub-question Splitting** — Numbered prompts such as (1) (2) (3) inside a stem become separate cards, each with its own answer box while the question keeps a single total score
- **📱 Mobile Ready** — Verified at 390px width with no horizontal overflow; buttons no longer squeeze and the exam header stays on one line
- **🎯 Question-Bank Practice** — Repeated drill over an imported bank: resume where you left off; wrong answers are re-inserted mid-queue; progress counts distinct questions only, retries don't take a slot; single- and multi-choice options are reshuffled every time a question opens, so you can't ride on position memory
- **🔍 Per-Question Deep Analysis & Follow-Up** — On-demand AI call after answering: first checks whether the stem, options and answer are self-consistent, then explains the concept, option-by-option, common traps and a one-line memory hook; the analysis is cached locally and not regenerated on revisit; follow-up chat is stored separately and survives analysis regeneration
- **🎲 Random Paper** — Build a paper from several practice groups: fixed question count or per-type quotas, weighting for untried and wrong answers, optional one-question-per-topic guarantee, shuffled questions and options, optional countdown with auto-submit; the last 20 papers are kept and can be retried whole or wrong-only; one-click printing of an A4 blank paper or a version with answers (also saveable as PDF)

## 🚀 Quick Start

1. Download `index.html` (or visit https://liang2173.github.io/ctxt/)
2. Open in browser (Chrome/Edge recommended)
3. Go to Settings → enter your API Key (defaults to [DeepSeek](https://platform.deepseek.com/); you can also pick OpenAI, Zhipu GLM or Alibaba Cloud DashScope — the key must match the endpoint)
4. Switch to Bank → upload a knowledge-point document or paste text
5. Click "AI Generate" → wait for completion
6. Switch to Study → start practicing

> Any OpenAI-compatible platform works: use the platform's base URL (usually `/v1`, `/api/v3` for Doubao) and the model name from its docs. Some platforms (Zhipu, DashScope and others) do not expose `/models`, so "Test connection" falls back to a single minimal chat request to verify the key.

## 🧪 The Science

AI Memo is built on four well-established findings in cognitive psychology:

- **Ebbinghaus Forgetting Curve (1885)** — We forget ~74% within 24 hours. Spaced review at the forgetting threshold flattens the curve.
- **Testing Effect (Roediger & Karpicke, 2006)** — Active retrieval yields 2–3× better long-term retention than passive re-reading.
- **Desirable Difficulty (Bjork, 1994)** — Moderate challenge during learning enhances long-term memory, even if it feels harder in the moment.
- **Dual Coding Theory (Paivio, 1971)** — Multiple retrieval pathways strengthen recall. AI Memo generates questions from multiple angles for each knowledge point.

## 📖 Usage

### Importing Knowledge Points

Three methods:

- **File Upload** — Drag & drop `.docx` / `.txt` files (PDFs must be text-based; image-based PDFs will be rejected with a warning)
- **Paste Text** — Supports numbered formats (`1、`, `2.`, `一、`, etc.); auto-splits into individual items
- **Manual Import** — For pre-formatted Q&A pairs using `question|answer` syntax

### Study Flow

1. **Choice** — Build basic recognition; advance after 2 consecutive correct answers (reduced to 1 when retrying after short-answer demotion)
2. **Fill-in-blank** — Reinforce key terminology recall; supports multi-blank questions with independent input fields
3. **Short-answer** — Train full content reproduction (self-assess with optional appeal); wrong answers return you to choice level with relaxed requirements
4. **Mastered** — Marked complete; auto-reviews after configurable interval (default 2 days for exam mode)

### Data Safety

- All data stored locally in browser LocalStorage
- Automatic `.json` backup download on every AI import
- Manual export/import with multi-project detection (restore all or merge)

### Mock Exam

1. Click "📝 Mock Exam" on the practice list — answer from question 1 to the last one in original order
2. The header shows progress and elapsed time; the answer sheet at the bottom jumps to any question
3. Objective items are graded automatically; subjective items use a four-tier self-assessment (100% / 75% / 40% / 0%) or a manually entered score
4. The result page shows your answer and the reference answer for every question, with subjective answers split by sub-question

### Random Paper

1. On the practice list click "🎲 Random Paper"; tick the groups to draw from (all by default), the total pool size is shown in the header
2. Set the size either as a total question count or as per-type quotas (single / multi & groups / fill / short)
3. Drawing preference has three levels: untried first with wrong answers weighted (default), wrong first, or fully random; "at least one per topic" prevents a whole chapter from being missed
4. Question order and option order can both be shuffled. Option shuffling applies to single/multi choice only — grouped questions keep their order; grading and records always go back to the original question
5. Duration 0 means no limit; any other number runs a countdown that auto-submits
6. After submitting, only correctness and attempt counts are recorded — progression is untouched; the paper is saved under "🗂 Papers" and can be retried whole or wrong-only
7. At most 20 papers are kept; deleting one does not touch the question bank
8. Both the answering page and the result page offer "🖨 Print blank paper" and "🖨 Print with answers": the paper is laid out for A4 using the current question order and shuffled options, ready to print or save as PDF from the browser dialog; the answer version starts a new page with reference answers and explanations

### Deep Analysis & Follow-Up

1. After answering a question, a "🔍 Deep Analysis" button appears below the stem; a confirmation dialog prevents accidental API calls
2. The AI first checks the question and answer for consistency: doubtful points are marked "⚠ 疑点" with a rationale; otherwise it explains the concept, each option, common traps and a memory hook
3. The analysis is stored on the question and shown directly on revisit; you can "↻ Regenerate" or "📋 Copy" it
4. "💬 Follow-up" opens the per-question chat; history keeps at most 40 entries; old follow-ups are flagged after the analysis is regenerated

### Importing Standard Question Bank JSON

Question structures exported from Chaoxing-style platforms can be converted into standard JSON (field notes are shown in the "JSON Import" panel on the Bank page):

- Shared-option questions (one option set, several sub-items) count as a single question
- Grouped cloze (one option set per blank) also counts as a single question and is scored per blank
- Numbered sub-questions in a subjective item become independent cards, one answer box each
- Images can be supplied two ways: `{"img": 1}` plus a matching image file (`img1.png`, picked in the "choose images" selector), or a base64 data URL written straight into the JSON (`{"img": "data:image/jpeg;base64,..."}`). The latter keeps a JSON self-contained, which is handy when importing on a phone

### Let an AI Agent Build the Question Bank (No API Key)

If you would rather not enter an API key in the app, any AI agent can do it for you:

1. In the "Import Question Bank JSON" block on the Import page, click "📋 Copy AI question-writing prompt" and send it to Doubao, Codex, Claude or another agent together with your materials (lecture recordings/transcripts, annotated PDF textbook pages, notes, homework, past papers); or simply hand the repo link https://github.com/liang2173/ctxt to the agent — it will read [SKILL.md](./SKILL.md) and [AGENTS.md](./AGENTS.md) at the repo root
2. The agent first drafts a source-anchored topic list (chapter/page/quote or recording timestamp, evidence, suggested question types) with uncertain items marked "to be checked", for you to trim before writing questions
3. Save that JSON as a `.json` file and pick it in "Import Question Bank JSON"; the full field spec and per-type examples live in [AGENTS.md](./AGENTS.md)

### Supported AI Platforms

Any OpenAI-compatible platform works — just set the base URL, model name and key. The preset list fills the address and a common model for you:

| Platform | Base URL | Common model |
| --- | --- | --- |
| DeepSeek | `https://api.deepseek.com` | `deepseek-chat` |
| OpenAI (ChatGPT) | `https://api.openai.com/v1` | `gpt-5.4-mini` |
| Doubao (Volcengine Ark) | `https://ark.cn-beijing.volces.com/api/v3` | `doubao-seed-2-1-pro-260915` (use the Model ID from the console) |
| Zhipu GLM | `https://open.bigmodel.cn/api/paas/v4` | `glm-4-flash` |
| Alibaba Cloud DashScope | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-plus` |
| StepFun | `https://api.stepfun.com/v1` | `step-3.5-flash` |
| Kimi (Moonshot) | `https://api.moonshot.cn/v1` | `kimi-k2.6` |
| MiniMax | `https://api.minimax.cn/v1` | `MiniMax-M3` |
| Xiaomi MiMo | `https://api.xiaomimimo.com/v1` | `mimo-v2.6-flash` |

Model names change over time — if you get a "model not found" error, copy the latest name from the platform docs. For Doubao the `model` field takes the Model ID from the console. Image questions use the separate "vision model" field, which also needs a name supported by the new platform.

## 🛠 Tech Stack

- **Frontend:** HTML5 + CSS3 + Vanilla JavaScript (single-file, zero-dependency)
- **AI Engine:** OpenAI-compatible Chat Completions API with streaming (SSE); presets for DeepSeek / OpenAI / Doubao / Zhipu / DashScope / StepFun / Kimi / MiniMax / MiMo
- **Storage:** LocalStorage with automatic legacy-format migration
- **Document Parsing:** Custom ZIP-stream `.docx` parser + pdf.js

## ⚠️ Notes

- Requires a valid API Key for any compatible platform (OpenAI needs a direct network connection)
- Single upload recommended up to ~65 items (auto-chunked for larger sets)
- Image-based PDFs (e.g., PPT exports, scans) cannot be processed
- Clearing browser data will delete local data — keep your backup files

## 📄 License

MIT

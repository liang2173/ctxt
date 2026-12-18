# CLAUDE.md

本仓库是刷题应用「AI 智记」。处理任务前先读根目录的：

- `SKILL.md`：把学习资料整理成题库 JSON 的 Agent 工作流程（清点资料 → 分辨考点/非考点 → 考点清单确认 → 出题 → 自检）。
- `AGENTS.md`：题库 JSON 完整字段规范、各题型示例、任务分流和代码说明。

常见分流：

- 用户附了学习资料、说“帮我出题 / 整理成题库”：按 `SKILL.md` 流程，最后按 `AGENTS.md` 的格式输出题库 JSON。
- 用户要改代码：看 `AGENTS.md` 的任务 C；改 `src/` 后运行 `node build.mjs`，把 `dist/index.html` 复制到根目录 `index.html`，再跑 `node tests/run-tests.mjs`。
# dsh-ultramath Review & Upgrade Plan

> **状态**：待审阅。批准后按阶段执行。
> **范围**：迁移修复 → 合规与自包含 → 体验提升（进度可视化）→ 内容对标增强。
> **约束**：领域资产单一权威源仍为 UltraMath 主仓 `E:\数学建模`；插件包是发布镜像，模型库/角色指令禁止在插件包内直接改正文（回写主仓后再同步）。

## 背景与诊断结论（已核实）

1. **迁移遗漏（严重）**：独立仓 `E:\dsh-ultramath-repo`（git 远端 `Andiii208/dsh-ultramath`）停留在 **v0.3.0**，而主仓内的镜像副本 `E:\数学建模\dsh-ultramath` 已到 **v0.4.0**。逐文件 MD5 对比：60 个文件里 33 个不一致、1 个缺失（`scripts/standalone-repo.mjs`）。
2. **v0.4.0 的核心修复缺失**：`lib/index.js` 的「技能自动同步」(`syncSkillTrees`) 完全没进独立仓 —— 这正是「插件技能不可用」的修复。
3. **根 `SKILL.md` 残缺**：独立仓版本仅 22 行 / 1249 字节，**缺 YAML frontmatter（`name`/`description`）** 且截断到「## 1. 5 角色分工」为止，缺 §2–§5。DSH 的 skill-filesystem 靠 frontmatter 发现技能，这会导致技能不被识别。
4. **20 篇模型库文档陈旧**：与 `.claude/skills/模型库`（权威源）相比字节不一致。
5. **plugin_check 判 fail**（两个副本都是）：`types 未声明`、`peerDependencies 未声明`、`files 缺少 lib/src`、`not-in-hub`；且 `kind=bundle`，与 `AGENTS.md` 自述「kind=registry + pass」矛盾（文档过时）。
6. **不自包含**：作家/主控 persona 硬引用主仓 `模板/论文/`（论文模板），审稿依赖主仓 `审稿/check_*.py`、`scripts/review_loop/*`；这些都不在 npm 包内，换机器/换用户即失效。
7. **`README.zh.md` 实为 `README.md` 的字节级拷贝**（MD5 相同），并未真正翻译。

## 目标

- 把独立仓追平到 v0.4.0（迁移闭环），并补上「in-repo copy → 独立仓」的增量同步脚本，杜绝再次漂移。
- 让 `plugin_check` 回到 `verdict=pass`。
- 让插件**自包含**（论文模板 + 审稿脚本随包分发，字体作为文档化外部依赖）。
- 增加**进度可视化**与**逐步审核模式**，降低上手门槛。
- 对标 GitHub 高星数模技能，做有取舍的内容增强。

## 全局约束

- 模型库 33 篇正文与 5 角色 persona 的改动：先改主仓 `.claude/`，再同步到 `dsh-ultramath/`，最后同步到独立仓。
- 随机种子 `np.random.seed(42)`；图表仅 matplotlib；论文无 `\tableofcontents`/`\newpage`/正文分点。
- `lib/index.js` 纯 ESM，运行期依赖仅 `schemastery`。
- 中文字符串/文件名保持（与主仓一致）。
- 每次改动后跑 `npm test` + `node scripts/validate-package.mjs` + `plugin_check check`。

---

## Phase A — 迁移修复（P0，机械、可独立验收）

把独立仓 `E:\dsh-ultramath-repo` 追平到主仓内镜像副本 `E:\数学建模\dsh-ultramath`（v0.4.0）。

### Task A1：同步全部差异文件（v0.3.0 → v0.4.0）
**Files**（以 `E:\数学建模\dsh-ultramath` 为源，`E:\dsh-ultramath-repo` 为目标）：
- `SKILL.md`（77 行含 frontmatter，覆盖 §0–§5）
- `lib/index.js`（`syncSkillTrees` + `validateSkillMarkdown` + `bundledSkillSourceRoot` + `ultramathGuidance()`）
- `skills/模型库/` 下 20 篇不一致文档（博弈论与排队论、多目标优化、方法选择决策树、复杂网络与Agent-Based建模、国奖论文评审对照表、灰色系统类、机理分析类、竞赛类型适配、聚类分析类、论文架构设计、敏感性分析、评价类、数据预处理与特征工程、统计分析类、图论类、系统动力学、现代求解器、优化类、预测类、摘要写作增强）
- `scripts/validate-package.mjs`、`scripts/test-lib.mjs`、`scripts/standalone-repo.mjs`
- `dsh.plugin.json`、`package.json`、`package-lock.json`
- `README.md`、`README.zh.md`、`CHANGELOG.md`、`AGENTS.md`
- `.github/workflows/ci.yml`、`.github/workflows/publish.yml`

**Step 1**：目录级对比确认无遗漏（复用本次诊断的 MD5 脚本逻辑）。
**Step 2**：复制上述文件；`package.json`/`dsh.plugin.json` 版本号统一为 `0.4.0`。
**Step 3**：验证
```bash
npm ci && npm test                    # 21 例全过
node scripts/validate-package.mjs     # ALL_PASS（含 SKILL.md frontmatter/章节校验）
plugin_check check E:\dsh-ultramath-repo   # 记录 kind 与 verdict（Phase B 修复后应变 pass）
```
**Step 4**：`git add -A && git commit -m "sync: 追平主仓 v0.4.0（技能自动同步 + SKILL.md frontmatter + 20 篇模型库更新）"`

### Task A2：新增「in-repo copy → 独立仓」增量同步脚本
**Files**：
- Create: `scripts/sync-standalone.mjs`（置于主仓 `E:\数学建模\dsh-ultramath\scripts\`，并把 `scripts/` 加入主仓复制清单；独立仓侧可选加一份只读副本）
**Interfaces**：
- Consumes: `E:\数学建模\dsh-ultramath`（源）、`E:\dsh-ultramath-repo`（目标，git 仓库）
- Produces: 退出码 0=无漂移 / 1=有漂移（`--apply` 时写盘）
**Step 1**：实现 `sync-standalone.mjs`（仿 `sync_model_library.py`：字节级对比 + `--check`/`--apply`，排除 `node_modules`/`.git`/`*.tgz`）。
**Step 2**：`node scripts/sync-standalone.mjs --check` 应报告 0 漂移（A1 完成后）。
**Step 3**：在主仓 `AGENTS.md` 的「开发检查」加一条：发版前必须 `node scripts/sync-standalone.mjs --check` 通过。
**Step 4**：commit。

> **验收**：独立仓与主仓镜像副本字节一致（除 `node_modules`/`.git`/独立仓自有文档）。

---

## Phase B — 合规与自包含（P1）

### Task B1：plugin_check 回归 pass
**Files**：
- Create: `lib/index.d.ts`（最小声明）
- Modify: `package.json`（加 `types` + `peerDependencies` + 修正 `files`）

**Interfaces**：
- Produces: `plugin_check check` 返回 `verdict=pass`。

**Step 1**：写 `lib/index.d.ts`
```ts
export const name: string;
export const inject: string[];
export declare const Config: unknown;
export function apply(ctx: unknown, config?: unknown): void;
export function syncPresetTrees(sourceRoot: string, targetRoot: string, retire?: string[]): unknown;
export function validateAgentCordis(text: string): string[];
export function syncSkillTrees(sourceRoot: string, targetRoot: string, retire?: string[]): unknown;
export function validateSkillMarkdown(text: string): string[];
```
**Step 2**：`package.json` 增 `"types": "lib/index.d.ts"`；增 `"peerDependencies": { "cordis": "*" }`；`files` 追加 `"lib/index.d.ts"`、`"cordis.patch.yml"`（消除 incomplete-files 告警）。
**Step 3**：重跑 `plugin_check check`，确认 `verdict=pass` 且 kind 描述与文档一致；若 `not-in-hub` 仍为 warn（私有仓未收录属预期），在 `AGENTS.md` 注明即可。
**Step 4**：`npm test` + `validate-package` 后 commit。

### Task B2：修正过时文档（AGENTS.md / README / 仓库描述）
**Files**：
- Modify: `AGENTS.md`（kind 判定改为「bundle（plugin_check 实测）」；补 skill 同步契约与 A2 同步脚本检查项）
- Modify: `README.md` / `README.zh.md`（去掉「plugin_check pass」类错误断言；补自包含说明）

**Step 1**：按主仓 `E:\数学建模\dsh-ultramath\AGENTS.md`（3091 字节版）为基线改 `AGENTS.md`，并更新「开发检查」小节。
**Step 2**：真正翻译 `README.zh.md`（当前是 README.md 的拷贝）。
**Step 3**：GitHub 仓库 `Andiii208/dsh-ultramath` 描述去掉「plugin_check pass」，改为可核验表述。
**Step 4**：commit。

### Task B3：论文模板与审稿脚本随包分发（自包含）
**Files**：
- Create: `templates/论文/`（`.tex` 外壳 + 章节子文件 + `cumcmthesis.cls` + `format.cls` + `merge_tex.py`，从主仓 `模板/论文/` 复制，**排除 fonts/**）
- Create: `scripts/review_loop/`（`engine.py` `gates.py` `verify_all.py` `adjudicate.py` `evidence.py` `state.py` `findings_schema.json`）
- Create: `scripts/check_*.py`（`check_abstract_numbers` `check_abstract_page` `check_code_bugs` `check_consistency` `check_dimensions` `check_efficiency` `check_latex_assets` `check_project_consistency`）与 `审稿/check_ai_taste.py`、`check_figures.py`、`calibrate.py`
- Modify: `presets/ultramath-writer/agent.cordis.yml`（模板路径从「主仓 模板/论文/」改为随包 `SKILL_ROOT/templates/论文/`）
- Modify: `presets/ultramath/agent.cordis.yml`（Phase 3 模板路径同步改）
- Modify: `package.json`（`files` 加 `templates/**`、`scripts/check_*.py`、`scripts/review_loop/**`；注意 `scripts/` 之前未入包，需显式声明）
- Modify: `lib/index.js`（可选：`sync` 时把 `templates/` 也幂等同步到 `~/.dsh/skills/ultramath/` 或一个可写工作根，供 persona 引用）

**字体策略（决策点，需用户确认）**：
- 字体文件（SimSun/SimKai/Times 共 ~45MB）**不进包**；在 `README` + `SKILL.md` 写明：Windows 自带 SimSun/SimKai；Linux 需装 `fonts-noto-cjk`（或 `Fandol`）；`format.cls` 加字体 fallback（缺字体时用 Noto/Fandol 替代而非报错）。
- 备选（若要求零配置编译）：把 `format.cls` 的字体声明改为 `\setCJKmainfont[AutoFakeBold]{}` + fallback 链，让 xelatex 在无 SimSun 时自动降级。

**Step 1**：从主仓复制模板文本 + 审稿脚本（`cp`，排除 `__pycache__`/`*.pyc`/fonts）。
**Step 2**：改 writer/主控 persona 的模板路径引用。
**Step 3**：`format.cls` 增加字体 fallback 链。
**Step 4**：`npm pack --dry-run` 确认 `templates/` 与 `scripts/` 入包；`validate-package.mjs` 补一条「templates/论文/论文.tex 存在」。
**Step 5**：`npm test` + commit。

> **决策点 1**：是否随包分发 ~45MB 字体实现零配置编译？（默认：不分发，走 fallback + 文档）

---

## Phase C — 体验提升：进度可视化 + 逐步审核模式（P2）

### Task C1：进度清单约定 + todo 驱动（轻量、零 UI 依赖）
**Files**：
- Modify: `presets/ultramath/agent.cordis.yml`（persona 增加「进度维护」协议）
- Modify: `presets/ultramath-{mathematician,engineer,writer,reviewer}/agent.cordis.yml`（各自更新同一进度文件）

**Interfaces**：
- Produces: `PROJECT_ROOT/求解/进度.md`（固定字段：phase / status / 产物清单 / 门禁结果 / 时间戳）

**Step 1**：定义进度文件 schema（YAML frontmatter + 表格）：
```md
---
phase: 2
status: in_progress   # pending | in_progress | done | failed | rolled_back
current: 逐题编码
---
| Phase | 名称 | 状态 | 产物 | 门禁 |
|-------|------|------|------|------|
| 0 | 框架设计 | done | 求解/模型推导/框架设计.md | M0 通过 |
| 1 | 推导 | done | ... | M1 通过 |
| 2 | 编码 | in_progress | 问题1..N | P1 进行中 |
| 2.5 | 验算 | pending | — | — |
| 3 | 论文 | pending | — | — |
| 4 | 审稿 | pending | — | — |
```
**Step 2**：主控 persona 增加协议：每个 Phase 开始时 `todo_write` 建 6 条任务并置 `in_progress`；结束时置 `completed` + 更新 `进度.md`。
**Step 3**：四个角色 persona 的「交接摘要」改为同时写 `进度.md` 对应行。
**Step 4**：主控在收尾输出里用 GenUI `steps`/`progress` 组件渲染一次最终进度（模型侧能力，无需插件改动）。
**Step 5**：`validate-package.mjs` 不加校验（进度文件是运行期产物，非包内文件）；`npm test` + commit。

### Task C2：UI 面板进度仪表盘（形象展示，较强交付物）
**Files**：
- Create: `client/` 骨架 + `package.json` 加 `build:client`（tsdown 编译 UI，参照 `dev_scaffold_plugin` 的 ui-panel 形态）
- Modify: `lib/index.js`（新增一个只读路由/面板数据接口：读 `PROJECT_ROOT/求解/进度.md` 或由 agent 写入的 JSON，返回 phase 状态）
- Modify: `dsh.plugin.json`（可选：`contributes` 声明 panel）

**Interfaces**：
- Consumes: 运行期进度状态（由 persona 写入 `求解/进度.md` 或 `进度.json`）
- Produces: 浏览器侧 `steps` + `progress` + `badge` 仪表盘（Phase 0–4 六段，当前段高亮）

**Step 1**：用 `dev_scaffold_plugin` 的 hybrid/ui-panel 形态生成面板骨架，或手动加 `client/`（读进度 JSON → 渲染 steps/progress）。
**Step 2**：`lib/index.js` 增加一个轻量只读路由：扫描当前工作区 `求解/进度.json`，序列化为面板数据。
**Step 3**：构建：`dev_build_plugin E:\数学建模\dsh-ultramath`（或独立仓），确认 client bundle 产出。
**Step 4**：热注入验证：`dev_inject_plugin` 后打开面板，观察进度段随 agent 写文件实时变化。
**Step 5**：commit。

> **决策点 2**：UI 面板是否本轮做？（默认：先做 C1 轻量版，C2 作为可选项，需要 client 构建链路）

### Task C3：逐步审核模式（可选入口，对标 cumcm-step-review）
**Files**：
- Create: `presets/ultramath-review-stepwise/preset.yml` + `agent.cordis.yml`（可选新增预设）——或更轻：在根 `SKILL.md` 的「入口识别」加一行「逐步审核模式」路由。
- Modify: `SKILL.md`（§0 入口表加「逐步审核」行；§2 补逐步协议说明）

**Interfaces**：
- Produces: 用户说「用逐步审核模式」时，主控按「分析→用户确认→代码→写稿→用户确认→冻结」推进，而非一次跑通。

**Step 1**：决定形态（新增预设 vs SKILL.md 路由）——推荐「SKILL.md 路由 + 主控 persona 内模式开关」，避免维护第 6 套 cordis 配置。
**Step 2**：主控 persona 增加「逐步模式」协议段（与全自动模式互斥，按用户触发词选择）。
**Step 3**：`SKILL.md` 补路由表与协议引用。
**Step 4**：`npm test` + `validate-package` + commit。

---

## Phase D — 内容对标增强（P3，可选、有取舍）

以下来自 GitHub 高星数模技能对比，按性价比排序，**每项均需先回写主仓 `.claude/` 再同步**。

### 对比基线（已核实）

| 仓库 | ★ | 定位 | 可借鉴点 |
|------|----|------|---------|
| sweetcornna/mathodology | 114 | Claude Code/Codex 数模 skills（9 skill + 9 subagent + 2 workflow） | 独立三席盲评判审团、有界迭代预算、结构化 YAML handoff、`figqa.py`/`pdf_qa.sh` 随包 QA、`validate_repo.py` 单脚本校验、事务型 updater、MCP 证据检索 |
| yuanchen-home/cumcm-step-review | 48 | 单 SKILL.md 自包含分步审核 | 十部分分步审核 + 冻结协议、93 篇摘要语料方法论、期刊配色 7 套、drawio 非数据图、离线工具链（docx/latex/pdf/xlsx/paper_search）、`manifest.sha256.json` |
| mantou6666/Math-Modeling-Agent-Flow | 8 | 四阶段流水线 Solver→Paper→Finalizer→Growth | 提交终检、赛后复盘 |
| SUSU0409/SS-Agent | 8 | 科研论文 + 数模 agent 工作台 | 全流程 + 论文 |
| J0Jng/MathModelingAgents | 3 | LangGraph 16-agent | 辩论循环、增量写盘容灾 |
| Linference/math_model | 4 | 8-agent 对抗协作 | 5 道 Subagent 质检门禁、21 手册 + 6 cookbook |

**dsh-ultramath 相对优势**（应保留并强化）：DSH 原生 agent 预设（工具编排 subagent/workflow/goal/todo）、Phase 2.5 独立验算（信息隔离）、Phase 4 阻断项 B1-B9 + evidence_command、33 篇模型库 + 触发词索引。

### Task D1：结构化评审 scorecard（对标 mathodology 盲评）
- 主仓 `.claude/agents/agent_审稿人.md` 增加结构化 scorecard（YAML 字段：dimension/score/evidence_command/verdict），终审 subagent 输出 JSON 而非自由文本。
- 同步到 `presets/ultramath-reviewer/agent.cordis.yml`。

### Task D2：摘要写作方法论增强（对标 93 篇语料）
- 主仓 `摘要写作增强.md` 扩充「起草→二次验证→定稿」两阶段闭环 + 每问数值密度清单（现有 3.7KB 偏薄）。
- 同步回模型库。

### Task D3：图表 QA / 论文 QA 脚本随包（对标 figqa.py/pdf_qa.sh）
- 把主仓 `审稿/check_figures.py`、`scripts/check_latex_assets.py` 打包进插件（Phase B3 已覆盖脚本打包），并在 reviewer persona 里把「evidence_command」默认指向这些脚本。

### Task D4：证据检索引导（对标 free-search-mcp）
- writer persona 增加：文献检索用 `tool-web`（已有）+ 明确 GB/T 7714 引用双向核验命令；不引入 MCP（保持零外部依赖）。

### Task D5：`manifest.sha256.json` 版本清单（对标 cumcm-step-review）
- `validate-package.mjs` 增加「生成/校验 manifest」：对 `skills/`、`presets/`、`templates/` 生成 sha256 清单，`npm test` 里校验无漂移。

### Task D6：README.zh 真正翻译 + 中文 README 领先
- 完成 B2 的翻译，并保证 README 中英文结构孪生（对标 mathodology 的 README/README_en 双语文档规范）。

---

## 执行顺序与里程碑

1. **Phase A**（P0）→ 独立仓追平 v0.4.0，`npm test` 21 例全过。✅ 里程碑：迁移闭环
2. **Phase B**（P1）→ `plugin_check pass`，插件自包含。✅ 里程碑：合规 + 可移植
3. **Phase C**（P2）→ 进度清单 +（可选）UI 面板 +（可选）逐步模式。✅ 里程碑：可视化 + 简化
4. **Phase D**（P3）→ 内容对标增强（按决策取舍）。✅ 里程碑：竞争力

## 待用户确认的决策点

- **决策点 1**：论文模板字体（~45MB）是否随包分发？默认不（fallback + 文档）。
- **决策点 2**：UI 进度面板（C2，需 client 构建）本轮做吗？默认先做 C1 轻量版。
- **决策点 3**：逐步审核模式（C3）做成「新增第 6 预设」还是「主控 persona 模式开关」？推荐后者。
- **决策点 4**：Phase D 五项增强是否全做，还是只做 D1（评审 scorecard）+ D5（manifest）？
- **决策点 5**：同步策略——本轮是否同时把 Phase C/D 的 persona/模型库改动回写主仓 `E:\数学建模\.claude\`（遵循单一权威源），再镜像回插件包？

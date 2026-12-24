# Changelog

## Unreleased

- **fix(presets)**: Windows 下将 5 个预设置的终端工具栈从 Git Bash 切换到 `terminal-pwsh` / `persistent-pwsh`（对齐 DSH 官方 `minimal` 预设），修复 Windows 下 Git Bash 在 DSH 沙箱 / ConPTY 中启动即退（`PTY shell exited during startup`）导致 bash 工具不可用的问题。
- **fix(presets)**: 移除 `terminal-bash` 中硬编码的 Windows Git Bash `shellPath`（`C:\Program Files\Git\bin\bash.exe`），避免非 Windows 平台仍启用 bash 工具时指向不存在的 Windows 路径；非 Windows 保持默认 bash 行为。

## 0.6.3 (2026-08-24)

- **fix(compat)**: 修复「点预设无法从标准模式切换到 UltraMath」——DSH 主机升级 `@deepseek-ai/dsh-tool-fs-search` 后，其配置 schema 把 `sampleOverCapGlobResults` 从可选改为必填（无默认值）。ultramath 的 5 个预设（主控 + 数学家/工程师/作家/审稿人）的 `tool-fs-search` 条目未声明该字段，导致挂载校验被拒（`$.sampleOverCapGlobResults missing required value`），整个预设切换失败。现在 5 个预设的 `tool-fs-search` 条目补齐 `config: { sampleOverCapGlobResults: false }`（与 router-standard 标准预设一致），切换恢复正常。

## 0.6.2 (2026-08-24)

- **fix(eol)**: 修复「预设可见但无法创建会话」问题——部分 Windows 环境的安装链路（git autocrlf / 解包工具）会把 `agent.cordis.yml` 的行尾破坏成 CRLF 甚至 CR-only，导致 DSH 的 YAML 解析器把首行注释 `# ...` 与 `- id: persona` 合并为同一行（`#` 开头使整行成为注释，组成行为空）。`syncOnePreset`/`syncSkillTrees` 现在在复制时把文本行尾统一规范化为 LF（`copyFilePreserving` 写规范化字节，`sameFile` 做规范化比较），保证 `~/.dsh/.agent-presets/` 与 `~/.dsh/skills/ultramath/` 里永远是干净 LF，与安装链路的行尾状态无关。新增 CRLF 回归测试（29→30）。

## 0.6.1 (2026-08-24)

- **fix(crash)**: 修复 GitHub Issue #1 —— Windows 非 ASCII 路径下 `cpSync` 递归复制中文目录名硬崩溃整个 DSH 主机（0xC0000409）、`rmSync` 静默失效。`lib/index.js` 全部改为逐文件 `copyTree`/`removeTree`/`unlinkFile`（保留 mtime，幂等语义不变）；新增 6 例中文路径回归测试（23→29）。
- **fix(scripts)**: 审稿人 persona 证据脚本清单与随包内容对齐——只保留真实存在的 `check_figures.py`/`check_ai_taste.py`，删除对不存在的 `check_consistency.py`/`check_abstract_numbers.py`/`check_abstract_page.py` 的引用；`syncSkillTrees` 现在把 `scripts/`（check_*.py + review_loop/）一并幂等同步到 `~/.dsh/skills/ultramath/scripts/`，使 persona 的 `SKILL_ROOT/scripts/` 引用运行时可解析。
- **fix(validation)**: `validate-package.mjs` 新增审稿脚本引用一致性校验（presets/README 引用的每个 check_*.py 必须真实存在 + check_figures/check_ai_taste 必备），杜绝再次漂移。
- **fix(deps)**: `peerDependencies` 由 `cordis` 改为 `@deepseek-ai/cordis@^4.0.1`（与官方插件一致），消除 npm/pnpm 安装时拉入无关 `cordis@4.0.0-rc.8` 的问题。
- **fix(review_loop)**: `verify_all.py` 检查脚本路径由内部工作区的 `审稿/` 改为随包 `scripts/`（与 DSH 插件布局一致）；SKILL.md/README 中 review_loop 措辞降权为「审稿收敛」。
- **fix(writer)**: 摘要页数验证由不存在的 `grep 'abstract:end' 论文.aux` 改为 `pdfinfo 论文.pdf` 实际页数核对。
- **fix(figures)**: `check_figures.py` 的 figure_style 检查降级为信息记录（该模块按约定不进包），不再对无法使用的模块扣分/误报。
- **fix(retire)**: `apply()` 接线 retire 列表（当前为空，改名/移除资产时填表即生效）。
- **docs**: 删除与 README.md 字节相同的 README.zh.md（v0.5.0 changelog 的「真翻译」声明与实际不符，README.md 本身即为中文）；README 同步修正脚本清单与同步范围描述。

## 0.6.0 (2026-08-23)

- **feat(abstract)**: `摘要写作增强.md` 补实 93 篇国赛优秀摘要语料方法论精华（九条原则 + 三段式骨架 + 两阶段闭环「起草→二次验证」+ 评审 30 秒阅读路径 + 高频误区 + 硬性自检），3.8KB → 8.0KB。
- **feat(review)**: 审稿人新增结构化 scorecard（YAML，权重+0-100 分）+ 阈值表（国一≥85/floor70、国二≥75/floor60）+ 严重度阶梯（blocker/high/medium/low 映射 B1-B9）+ 学术诚信 7 类门控。
- **feat(judge)**: 主控 Phase 4 终审升级为三席独立盲评（A 旗舰通审/B 创新与决策/C 正确性可复现，防评分锚定，分歧>20 分证据仲裁，最多 2 轮重评）。
- **feat(manual)**: 主控新增 Friendly Mode 人工把关（触发词启用，关键决策点编号选项，与全自动互斥）。
- **feat(freeze)**: 工程师新增「数字冻结 + 传播检测」——`冻结数字.json` 让论文每个数字可追溯到 CSV/脚本输出，改代码后 grep 检测 stale 引用，接线已随包 `check_*.py`。

## 0.5.0 (2026-08-23)

- **feat(self-contained)**: 论文模板（`templates/论文/`：`.tex`/`.cls`/`merge_tex.py`，不含 fonts）与确定性审稿脚本（`scripts/check_*.py`、`scripts/review_loop/*`）随包分发；作家/主控 persona 改读随包 `SKILL_ROOT/templates/论文/`。
- **feat(runtime)**: `syncSkillTrees` 现在把 `templates/` 一并幂等同步到 `~/.dsh/skills/ultramath/templates/`，修复随包模板运行时不可达；新增 2 例测试（21→23）。
- **feat(fonts)**: `format.cls` 字体降级链（SimSun/SimKai → Noto CJK → Fandol），缺字体不报错；主仓模板与随包副本统一。
- **feat(progress)**: 全流程进度可视化协议——主控 persona 用 `todo_write` 驱动 6 阶段 + 维护 `求解/进度.md`，收尾渲染 steps/progress；4 角色交接摘要写入进度文件（已回写主仓 `.claude/agents/`）。
- **fix(compliance)**: 新增 `lib/index.d.ts`、`peerDependencies{cordis}`、补全 `files`（lib/src/templates/scripts），`plugin_check` 从 fail 修复到 0 error（仅余 not-in-hub 警告）。
- **docs**: `README.zh.md` 真翻译；`AGENTS.md` 修正 kind=bundle 判定与 sync-standalone 发版前置检查。
- **tooling**: 新增 `scripts/sync-standalone.mjs`（独立仓增量同步，`--check`/`--apply`）。

## 0.4.0 (2026-08-22)

- **fix(skill)**: 修复插件技能不可用问题——`lib/index.js` 现在会把 `SKILL.md` 与 `skills/模型库/` 幂等同步到 `~/.dsh/skills/ultramath/`，DSH 新会话可发现 `ultramath` 技能并读取模型库。
- **fix(skill)**: 重写根 `SKILL.md`，补齐 YAML frontmatter（`name` / `description`）与完整主入口内容（入口路由、5 角色分工、Phase 0-4、模型库索引、关键约束、交付清单）。
- **feat(validation)**: `validate-package.mjs` 增加根 `SKILL.md` frontmatter/必要章节校验，杜绝坏技能文件通过 CI。
- **feat(test)**: `test-lib.mjs` 新增 `validateSkillMarkdown` 与 `syncSkillTrees` 测试，覆盖首次同步/幂等/清理/恢复/retire/非法 SKILL.md。
- **feat(runtime)**: 插件公告 `systemPrompt` 现在包含同步后的模型库绝对路径。
- **fix(ci)**: `publish.yml` 校验前增加 `npm ci`，修复 `validate-package.mjs` import `schemastery` 时依赖未安装导致的发布失败。
- **chore**: 同步 0.3.0 基线（技能 frontmatter/触发词索引校验、`npm test`、README 重写、CHANGELOG）。

## 0.3.0 (2026-08-18)

- **test**: 新增 lib 单测（`scripts/test-lib.mjs`，node:test，12 例：agent.cordis 校验 / 幂等同步 / 多余文件清理 / retire / DSH_HOME 解析），新增 `npm test` 脚本与 `package-lock.json`。
- **scripts**: `validate-package.mjs` 增加技能 frontmatter（name/description）与触发词索引完整性校验（覆盖无遗漏、无死引用）。
- **skills**: `触发词索引.md` 补齐 5 篇新增技能（凸优化与非线性规划 / 启发式优化 / 全局敏感性分析 / LaTeX排版与编译 / 出版级图表规范）与 系统动力学.md，计数更正为 33。
- **ci**: 流水线增加 `npm ci` + `npm test` 步骤。
- **docs**: README 重写为可核验声明（安装 / 工作原理 / 阶段 / 验证命令），移除 plugin_check 徽章。

## 0.2.0 (2026-08-18)

- **feat(preset)**: 顶层 UltraMath 主控预设（自包含全流程角色切换）+ 数学家 / 工程师 / 作家 / 审稿人 4 个单阶段角色预设，版本 0.2.0。

## 0.1.0 (2026-08-18)

- **feat**: dsh-ultramath v0.1.0 数学建模竞赛多 Agent 求解插件：bundle 主形态（`cordis.patch.yml` insert id=ultramath）+ registry 元数据（`dsh.plugin.json`），33 篇模型库技能随包分发。

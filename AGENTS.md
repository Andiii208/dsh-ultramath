# dsh-ultramath 插件开发约定

> 本文件是 dsh-ultramath 插件包自身的开发约定，镜像主仓 UltraMath 的「单一权威源」结论。

## 单一权威源（Single Source of Truth）

- 领域资产的**唯一权威源**是 UltraMath 主仓 `E:\数学建模`。
- 本插件包是主仓资产的**发布镜像**：
  - `skills/模型库/` 镜像 `.claude/skills/模型库/`（33 篇：28 方法文档 + 5 新增 + 触发词索引）。
  - `presets/ultramath/`(主控,唯一入口,自包含全流程)镜像 `.claude/agents/agent_lead.md`;`presets/ultramath-{mathematician,engineer,writer,reviewer}/` 镜像 `.claude/agents/agent_{数学家,工程师,作家,审稿人}.md`。
- 修改领域资产必须先改主仓，再同步到插件包；禁止在插件包内直接改模型库正文或角色指令。
- 论文模板（`模板/论文/` 的 `.tex/.cls` 与 `merge_tex.py`，不含 fonts）与确定性审稿脚本（`审稿/check_*.py`、`scripts/review_loop/*`）自 v0.5.0 起随包分发到 `templates/` 与 `scripts/`；fonts 与 `figure_style.py` 仍不进包，由主仓引用。

## 形态与合规

- 双形态共存：`dsh.plugin.json`（registry 元数据；plugin_check 实测判定 kind=bundle，即 registry 元数据仅作 hub 目录收录、运行时装载走 `cordis.patch.yml` 的 bundle 机制）+ `package.json` 的 `main` + `dsh.bundle.patch` → `cordis.patch.yml` 的 `- insert:` 行（id=ultramath，避开官方核心 row）作为运行时装载机制（node 半侧经此路径把 presets 幂等同步到 ~/.dsh/.agent-presets/）。
- registry 元数据辅助：`dsh.plugin.json` 声明 `contributes.skills=["ultramath"]`，供 hub 目录收录与 plugin_check 校验。
- presets 同步只写 `~/.dsh/.agent-presets/{ultramath, ultramath-*}` 自有目录，幂等（字节相同跳过），并校验 `agent.cordis.yml` 结构（缺 name / name 前缀非法 / 重复 id 视为失败）。
- skills 同步只写 `~/.dsh/skills/ultramath/`（根 `SKILL.md` + `模型库/`），幂等并校验 SKILL.md frontmatter/必要章节；`~/.dsh/skills` 是 DSH skill-filesystem 的用户根，不要依赖 npm 包内 `skills/` 被自动扫描。
- 不改 DSH 核心源码。

## 开发检查

- `plugin_check check E:\数学建模\dsh-ultramath` 必须 `verdict=pass`；实测判定 `kind=bundle`（`dsh.plugin.json` 的 registry 元数据仅作 hub 目录收录，运行时装载走 `cordis.patch.yml` 的 bundle 机制）。当前 plugin_check 要求 `types`/`peerDependencies`/`files` 字段（本次升级已补齐）。
- 发版前必须运行 `node scripts/sync-standalone.mjs --check` 通过（在 `E:\数学建模\dsh-ultramath` 下）。
- `dsh --profile web --dump-config | grep ultramath` 确认 row-id 已注入。
- 发布前 README 必须含 `dsh plugin --profile web add …` 示例。

## 目录约定

- 中文文件名与注释保持（与主仓一致）。
- `lib/index.js` 为纯 ESM，运行期依赖仅 schemastery（Config schema）。
- skills 由 `lib/index.js` 在 apply 时幂等同步到 `~/.dsh/skills/ultramath/`（根 `SKILL.md` + `模型库/`，v0.4.0 已实现），DSH 的 `dsh-skill-filesystem` 会从 `~/.dsh/skills` 发现；不要依赖 npm 包内 `skills/` 被自动扫描。
- 5 个新增技能（出版级图表规范 / LaTeX排版与编译 / 凸优化与非线性规划 / 全局敏感性分析 / 启发式优化）为 t2 调研新增，同样以主仓 `.claude/skills/模型库/` 为回写目标。

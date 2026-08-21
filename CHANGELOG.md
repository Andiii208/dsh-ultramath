# Changelog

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

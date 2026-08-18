# Changelog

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

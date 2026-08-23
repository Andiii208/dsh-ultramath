<div align="center">

**dsh-ultramath** — UltraMath 数学建模竞赛多 Agent 求解插件

[![npm](https://img.shields.io/npm/v/dsh-ultramath)](https://www.npmjs.com/package/dsh-ultramath)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D22-brightgreen)](package.json)
[![dsh](https://img.shields.io/badge/DeepSeek%20Harness-plugin-4FC08D)](https://github.com/deepseek-ai/deepseek-harness)

</div>

# dsh-ultramath

UltraMath 数学建模竞赛多 Agent 求解插件：把获奖级数模方法论打包成 DeepSeek Harness 原生 agent 预设 + 技能包。**一个预设跑通「读题 → 框架 → 推导 → 编码 → 验算 → 论文 → 审稿」全流程**，是 DSH 生态里首个（也是目前唯一）数模竞赛专用插件。

> **为什么选它**：不是纯 markdown skill，而是带**工具编排的真 agent 预设**（subagent / workflow / todo / goal 全接入）；内置 33 篇模型库 + 独立验算 + B1-B9 阻断项 + 三席盲评 + 数字冻结防漂移，且自包含（论文模板与审稿脚本随包）。

## 安装

```bash
dsh plugin --profile web add github:Andiii208/dsh-ultramath
```

安装后新建会话：
- 预设选择器出现「UltraMath」主控 + 4 个单阶段角色（数学家 / 工程师 / 作家 / 审稿人）。
- 技能选择器出现 `ultramath` 主入口技能，模型库位于 `~/.dsh/skills/ultramath/模型库/`。

## 快速上手（直接复制）

**全自动跑通**：新建会话选「UltraMath」主控，直接贴题目 + 数据附件，全程不询问、一次跑完。

**只想做某一步**：

```
只做问题 1 的建模和求解，先不写论文
```

```
已有推导和结果，直接帮我写论文并编译
```

```
已成稿，只跑评审收敛（多视角评审 → 修复 → 终审）
```

**想要人工把关（Friendly Mode）**：

```
用人工把关模式：每个关键决策点停下来给我编号选项确认，再继续
```

（触发词：人工把关 / manual / 逐步 / 分步 / friendly）

**方法选型求助**：直接问「这类问题该用什么模型」，会按 `触发词索引.md` + `方法选择决策树.md` 推荐并加载对应模型库文档。

## 特性

- **UltraMath 主控 + 4 角色预设**：主控自包含全流程 + 数学家/工程师/作家/审稿人单阶段切入，启动时幂等同步到 `~/.dsh/.agent-presets/`。
- **33 篇模型库 + 93 篇语料摘要方法论**：`skills/模型库/` 33 篇方法文档（优化/评价/预测/图论/机理/统计/灰色/敏感性/聚类/博弈/多目标/系统动力学/稳定性/马氏链/动态优化/差分方程/概率随机/数据预处理/复杂网络等），另有补实的《摘要写作增强》（九条原则 + 三段式骨架 + 两阶段闭环 + 评审 30 秒阅读路径）。
- **全流程阶段 + 质量门禁**：Phase 0 框架 → 1 推导 → 2 编码 → 2.5 独立验算 → 3 论文 → 4 审稿，每阶段有门禁，审稿发现阻断项可回退。
- **三席独立盲评 + 结构化 scorecard**：Phase 4 终审派 3 个互不共享上下文的评委（旗舰通审 / 创新与决策 / 正确性可复现），结构化打分（国一≥85 / floor70，国二≥75 / floor60），分歧 >20 分走证据仲裁，不取平均。
- **数字冻结 + 传播检测**：`冻结数字.json` 让论文每个数字可追溯到 CSV/脚本输出；改代码后 grep 检测 stale 引用，杜绝「改代码忘改论文数字」。
- **学术诚信 7 类门控**：抄袭 / 数据造假 / 引用伪造 / 图片伪造 / 不可复现 / 匿名性违规 / 越权署名，任一触发一票否决。
- **自包含**：论文模板（`templates/论文/`，`.tex`/`.cls`，字体缺省自动降级）+ 审稿脚本（`scripts/check_*.py` + `scripts/review_loop/*`）随包分发。
- **进度可视化**：全流程维护 `求解/进度.md` + todo 驱动，收尾输出 steps/progress 可视化。

## 全流程

```
读题 → Phase 0 框架设计 → Phase 1 逐题推导 → Phase 2 逐题编码
     → Phase 2.5 独立验算 → Phase 3 论文 → Phase 4 审稿(三席盲评，可回退)
```

## 工作原理

- node 半侧在主机启动时把 `presets/` 下 5 个预设幂等同步到 `~/.dsh/.agent-presets/`（字节相同跳过，校验 `agent.cordis.yml` 结构）。
- 把根 `SKILL.md` + `skills/模型库/` + `templates/` 幂等同步到 `~/.dsh/skills/ultramath/`。
- 通过 `systemPrompt` 区块向模型公告插件存在性与边界。

## 开发与验证

```bash
npm ci
npm test            # lib 单测（node:test，23 例）
npm run check       # 包结构校验（SKILL.md / frontmatter / 触发词索引完整性 / presets）
node scripts/validate-package.mjs --pack   # npm pack 内容核验（发布前置）
```

## 相关仓库与致谢

- [Andiii208/UltraMath](https://github.com/Andiii208/UltraMath)：领域权威源（5 角色 Prompt、模型库、论文规范），本插件是其 DSH 发布镜像。
- 方法论提炼自开源数模 skills 的精华：摘要语料方法论（cumcm-step-review）、结构化评分与盲评（mathodology）、数字冻结与诚信门控（math-modeling-skills）——仅取精华互补，不复制文件。

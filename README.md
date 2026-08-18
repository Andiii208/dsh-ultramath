<div align="center">

**dsh-ultramath** — UltraMath 数学建模竞赛多 Agent 求解插件

[![npm](https://img.shields.io/npm/v/dsh-ultramath)](https://www.npmjs.com/package/dsh-ultramath)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D22-brightgreen)](package.json)
[![dsh](https://img.shields.io/badge/DeepSeek%20Harness-plugin-4FC08D)](https://github.com/deepseek-ai/deepseek-harness)
[![plugin_check](https://img.shields.io/badge/plugin_check-pass-2ea44f)](https://github.com/deepseek-ai/dsh-plugin-check)

</div>

# dsh-ultramath

UltraMath 数学建模竞赛多 Agent 求解插件（registry 判定 + bundle 机制完整：`dsh.plugin.json` 元数据 + `dsh.bundle.patch`→`cordis.patch.yml` 装载 node 半侧）。纯 node 半侧，无浏览器 UI，不改 DSH 核心源码。

## 特性

- **UltraMath 主控 + 4 角色预设**：主控 `UltraMath`(唯一入口,自包含全流程:读题→框架→推导→编码→验算→论文→审稿)+ 数学家/工程师/作家/审稿人(单阶段手动切入),启动时幂等同步到 `~/.dsh/.agent-presets/`。
- **33 篇模型库技能**：`skills/模型库/`（28 篇搬运 + 5 篇新增：出版级图表规范 / LaTeX排版与编译 / 凸优化与非线性规划 / 全局敏感性分析 / 启发式优化），作为 references 由根 SKILL.md 按需指向。
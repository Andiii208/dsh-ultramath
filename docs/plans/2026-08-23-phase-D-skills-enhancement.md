# Phase D 细化计划 — 取其精华·反臃肿 skills 增强

> **状态**：待审阅。批准后执行。
> **目标**：从三个高星数模 skills 提炼「精华」互补到 dsh-ultramath，**明确拒绝臃肿项**，不改现有 Phase 0-4 主架构。
> **单一权威源**：模型库改动先回写主仓 `.claude/skills/模型库/`，persona 改动先回写 `.claude/agents/`，再镜像插件包。

## 一、三个标杆的精华 vs 臃肿（已深挖到实现细节）

| 标杆 | ★ | 精华（可提炼） | 臃肿（明确不做） |
|------|----|--------------|----------------|
| xuec699-sudo/math-modeling-skills | 191 | 五人评审团(≥65放行)、数字冻结+传播检测(P1)、G1-G6 门控契约、学术诚信 7 类门控、Friendly Mode 编号选项、状态日志断点续跑 | 60+ 脚本、build_docx.py OMML、9000 字下限、Word 管线 |
| sweetcornna/mathodology | 114 | 三席盲评+结构化 scorecard+阈值(国一≥85/floor70)、严重度阶梯、有界迭代、figqa/pdf_qa 随包 | 9 skill+9 subagent、MCP 检索、drawio、事务型 updater |
| yuanchen-home/cumcm-step-review | 48 | 93 篇摘要语料方法论(9原则+三段式+两阶段闭环+30秒评审路径)、期刊配色、分步审核冻结协议 | 6 文件摘要目录、drawio、Word 工具链、manifest.sha256 |

## 二、反臃肿判定原则（每项先过这 4 关）

1. **是否填补真实缺口**（dsh-ultramath 已有 33 模型库 + Phase 0-4 + B1-B9 + 独立验算 + 已随包审稿脚本，重复的不加）。
2. **是否纯增量**（不动现有主流程，只加厚方法库/加严评审）。
3. **是否零外部依赖**（不加 MCP、不加新脚本栈、不加新 agent）。
4. **是否单文件收口**（提炼成 1 个文档/1 段 persona，不复制别人的多文件目录结构）。

## 三、执行项（3 核心 + 2 可选）

### D1（核心）摘要写作方法论增强 — 补实 93 篇语料精华
**落地**：`模型库/摘要写作增强.md`（现有 3.7KB → 约 7KB，单文件，不建子目录）
**提炼内容**（来自 cumcm-step-review 的 93 篇国赛优秀摘要方法论，我已完成精读）：
- 9 条写作原则（自成体系/逐问对应/量化结果/模型名具体/创新有证据/语言可检验/结果可验证/事实保真/公式清零）
- 三段式骨架：总起段 3 范式 + 逐题段「问题→方法→结果→结论」4 拍闭环 + 收束段 + 关键词
- 两阶段闭环：起草 8 步 → 二次验证 B1-B6（含「事实保真」硬约束——改写不虚构正文没有的证据）
- 评审 30 秒阅读路径：结构扫描→逐问找结果→找模型名→找创新→找验证
- 最高频 5 误区 + 硬性 ▲ 自检清单
- 篇幅控制（400-800 字随子问题数伸缩，高密度可放宽）
**反臃肿**：只取「方法论」，不搬 6 文件目录 + 93 篇语料原文 + example 案例。

### D2（核心）评审结构化 scorecard + 三席盲评升级
**落地**：`审稿人 persona`（.claude/agents/agent_审稿人.md + presets/ultramath-reviewer）+ `主控 persona` Phase 4 终审段
**提炼内容**（来自 mathodology 的 scorecard 契约 + xuec 的五人评审团）：
- 结构化 scorecard（YAML）：`criteria[{name,weight,score}] / weighted_total / implied_tier / fix_one_thing`，权重和=1.0，0-100 分
- 阈值表（CUMCM 定制）：国一 ≥85 / 单维 floor 70；国二 ≥75 / floor 60（校准：国一约前 5-8%，不虚高）
- 三独立席位盲评（Phase 4 终审从「1 个新鲜评委」升级为 3 席位并行，互不共享上下文、盲于目标档与阈值）：A 旗舰通审 / B 创新与决策效用 / C 正确性可复现
- 严重度阶梯：blocker/high/medium/low，映射现有 B1-B9 阻断项（blocker 一票否决），high 必须修，medium 需 owner
- 有界迭代：Phase 4 最多 2 轮重评（与现有「每 Phase 最多回退 1 次」对齐）；分歧>20 分触发 evidence 仲裁而非取平均
**反臃肿**：不引入 mathodology 的 9 个子 agent / lint_run.py / make_contact_sheet，scorecard 用轻量 YAML 块 + 现有 subagent 派活即可。

### D3（核心）数字冻结 + 传播检测
**落地**：`工程师 persona`（frozen 约定）+ `审稿人 persona`（接线已随包脚本）
**提炼内容**（来自 xuec 的 frozen_numbers.json + P1 传播规则）：
- 数字冻结约定：`求解/冻结数字.json` 记录每问关键数值 → 来源（`结果/*.csv` / 脚本输出行 / 公式），论文每个数字必须能追溯到冻结表
- 传播检测：改代码/方法/结果后，grep 工作区找论文中 stale 引用（P1 规则）
- 接线：审稿人 `evidence_command` 默认指向已随包的 `check_consistency.py` / `check_figures.py` / `check_ai_taste.py`（t2 已打包，但 persona 未接线）
**反臃肿**：只加 1 个 JSON 约定 + persona 接线，不搬 xuec 的 60+ 脚本 / frozen_numbers.py / quality_gate.py。

### D4（可选）学术诚信门控
**落地**：`审稿人 persona` 检查清单加「诚信 7 类」（抄袭/数据造假/引用缺失/公式图片伪造/结果不可复现/匿名性/越权署名）→ 扩展为 B10 或独立诚信段。
**反臃肿**：7 条清单文本，无脚本。

### D5（可选）Friendly Mode 人工检查点
**落地**：`主控 persona` 增加「人工把关模式」开关（与全自动互斥，按用户触发词选择）：关键决策用编号选项推进（读题拆问→建模路线→候选模型→确认后继续），不做 cumcm 的十部分逐字审核。
**反臃肿**：只加一个模式开关段，不新增第 6 套 cordis 预设、不建 Word 草稿审核载体。

## 四、明确不做的清单（反臃肿承诺）

- ❌ mathodology 的 9 skill + 9 subagent（dsh-ultramath 已有 5 角色，够用）
- ❌ MCP 证据检索 server（引入外部依赖，用现有 tool-web 即可）
- ❌ drawio 非数据图工具链（已有 matplotlib + 出版级图表规范.md）
- ❌ Word/OMML/`build_docx.py` 管线（dsh-ultramath 走 LaTeX）
- ❌ xuec 的 60+ 脚本栈 / frozen_numbers.py / quality_gate.py（保持精简）
- ❌ cumcm 的 6 文件摘要目录 + 93 篇语料原文 + manifest.sha256（只取方法论）
- ❌ 事务型 updater / 9000 字下限 / 分步十部分审核（架构级改动，非互补）

## 五、执行方式与验收

- 用 AgentTeams（engineer/writer/reviewer，`deepseek-v4-flash-0731`）落地。
- 任务拆分：D1(writer 回写模型库) / D2(writer 回写审稿人+主控 persona) / D3(engineer 接线脚本 + writer 回写工程师 persona) / D4+D5 可选。
- 验收：① 模型库 33→34 篇（摘要增强仍为原文件，计数不变，仅内容加厚）② persona grep 含 scorecard/冻结/诚信关键词 ③ `npm test` 23 例仍过 + `validate-package` ALL_PASS ④ 主仓→插件双仓 0 漂移 ⑤ plugin_check 无新 error。

## 六、决策点

1. 执行 D1+D2+D3 核心三项？（推荐）
2. D4 诚信门控 + D5 Friendly Mode 是否纳入？
3. D2 三席盲评阈值：用「国一≥85/floor70」还是放宽到「≥80/floor65」（避免虚高）？

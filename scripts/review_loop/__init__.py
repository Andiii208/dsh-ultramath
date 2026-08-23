"""UltraMath V13 — 评审闭环(Review Loop)确定性内核。

多轮"评审→修复→收敛"循环的运行时无关部分:状态账本、证据执行、
裁决、验证门、循环控制。LLM 侧编排由 .claude/workflows/review_loop.js
与 .claude/commands/shumo.md 完成,通过本包 CLI 交互。

设计原则:
- 可验证性优先:BLOCK/MAJOR finding 必须有可复现的 evidence_command,
  裁决层真跑命令,退出码 0 = claim 为真,非 0 = 误报剔除。
- 评审隔离:每个评审视角独立上下文,看不到他人结论。
- 去重跟踪:同一 finding 只计一次,后续轮只复验是否修好。
"""

__version__ = "13.0.0"
__all__ = [
    "adjudicate",
    "engine",
    "evidence",
    "state",
    "verify_all",
]

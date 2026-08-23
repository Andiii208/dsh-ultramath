"""证据执行器 — 真跑 finding.evidence_command 验证 claim。

约定: 证据命令退出码 0 = claim 为真(问题确实存在);非 0 = claim 未被证实。
BLOCK/MAJOR 必须有证据;NOTE/MINOR 不需要。此约定是"可验证性优先"的基石。
"""

from __future__ import annotations

import subprocess
from pathlib import Path
from typing import Any


def run_evidence(workspace: Path, command: str, timeout: int = 120) -> dict[str, Any]:
    """在 workspace 内执行证据命令,返回 PASS/FAIL/UNAVAILABLE 判定。"""
    if not command or not command.strip():
        return _unavailable("无 evidence_command")
    try:
        proc = subprocess.run(
            command,
            shell=True,
            cwd=str(workspace),
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout,
        )
    except subprocess.TimeoutExpired:
        return _unavailable(f"命令超时({timeout}s)")
    except OSError as error:
        return _unavailable(f"无法执行: {error}")
    tail = _tail_lines(proc.stdout + proc.stderr, limit=5)
    return {
        "status": "PASS" if proc.returncode == 0 else "FAIL",
        "exit_code": proc.returncode,
        "detail": tail,
    }


def _tail_lines(text: str, limit: int) -> str:
    """截取输出末尾 N 行,防止长输出撑爆上下文。"""
    lines = [line for line in text.strip().splitlines() if line.strip()]
    return "\n".join(lines[-limit:])


def _unavailable(reason: str) -> dict[str, Any]:
    """构造不可用判定(无命令/超时/执行失败)。"""
    return {"status": "UNAVAILABLE", "exit_code": None, "detail": reason}

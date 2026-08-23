"""评审循环状态账本读写 — V13。

账本落在 <题号>/审稿结果/review-loop-state.json,记录每轮 findings、
修复、验证结果与收敛原因,供审计与回溯。字段命名与 findings_schema 对齐。
"""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Any

STATE_FILENAME = "review-loop-state.json"


@dataclass
class ReviewLoopState:
    """一轮评审闭环的持久状态。"""

    problem_id: str
    max_rounds: int = 3
    max_no_new_rounds: int = 2
    rounds: list[dict[str, Any]] = field(default_factory=list)
    known_findings: list[str] = field(default_factory=list)
    converged: bool = False
    converge_reason: str | None = None
    final_report: str | None = None
    schema_version: str = "1.0"
    updated_at: str = ""

    def to_dict(self) -> dict[str, Any]:
        """导出可序列化字典,刷新时间戳。"""
        payload = asdict(self)
        payload["updated_at"] = datetime.now().isoformat(timespec="seconds")
        return payload


def new_state(
    problem_id: str, max_rounds: int = 3, max_no_new_rounds: int = 2
) -> ReviewLoopState:
    """创建空的循环状态。"""
    return ReviewLoopState(
        problem_id=problem_id,
        max_rounds=max_rounds,
        max_no_new_rounds=max_no_new_rounds,
        updated_at=datetime.now().isoformat(timespec="seconds"),
    )


def load_state(path: Path) -> ReviewLoopState:
    """读取账本;字段缺失时回退默认值,便于手工改本。"""
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    return ReviewLoopState(
        problem_id=str(data.get("problem_id", "")),
        max_rounds=int(data.get("max_rounds", 3)),
        max_no_new_rounds=int(data.get("max_no_new_rounds", 2)),
        rounds=list(data.get("rounds", [])),
        known_findings=[str(item) for item in data.get("known_findings", [])],
        converged=bool(data.get("converged", False)),
        converge_reason=data.get("converge_reason"),
        final_report=data.get("final_report"),
        schema_version=str(data.get("schema_version", "1.0")),
        updated_at=str(data.get("updated_at", "")),
    )


def save_state(state: ReviewLoopState, path: Path) -> Path:
    """原子写入账本(tmp + replace),避免并发读到半写文件。"""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_suffix(path.suffix + ".tmp")
    tmp_path.write_text(
        json.dumps(state.to_dict(), ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    tmp_path.replace(path)
    return path


def record_round(state: ReviewLoopState, round_no: int, payload: dict[str, Any]) -> None:
    """追加一轮记录并刷新时间戳。payload 含 findings/verified_blocking/verify 等。"""
    state.rounds.append({"round": round_no, **payload})
    state.updated_at = datetime.now().isoformat(timespec="seconds")


def state_path_for(problem_dir: Path) -> Path:
    """按项目约定定位账本路径:<题号>/审稿结果/review-loop-state.json。"""
    return Path(problem_dir) / "审稿结果" / STATE_FILENAME

"""循环控制器 — 汇总裁决、收敛判定、账本写入 (V13)。

确定性 CLI,由 .claude/workflows/review_loop.js 的 runner agent 调用:

    python scripts/review_loop/engine.py init 2026A --rounds 3 --max-no-new 2
    python scripts/review_loop/engine.py round 2026A --in-dir 审稿结果/round-1 --round 1
    python scripts/review_loop/engine.py record 2026A --round 1 --blocking 2 --new 3 --verify <json>
    python scripts/review_loop/engine.py verify 2026A
    python scripts/review_loop/engine.py reverify 2026A
    python scripts/review_loop/engine.py status 2026A

所有子命令读写 <题号>/审稿结果/review-loop-state.json,输出紧凑 JSON。
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

# 直接运行本脚本时,scripts/ 不在 sys.path,先引导以便导入 review_loop 包
_REPO_ROOT = Path(__file__).resolve().parents[2]
if str(_REPO_ROOT / "scripts") not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT / "scripts"))

from review_loop.adjudicate import adjudicate, reverify_open  # noqa: E402
from review_loop.state import (  # noqa: E402
    ReviewLoopState,
    load_state,
    new_state,
    record_round,
    save_state,
    state_path_for,
)
from review_loop.verify_all import resolve_workspace, verify_all  # noqa: E402


def run_round(
    workspace: Path,
    findings_dir: Path,
    state: ReviewLoopState,
    round_no: int,
) -> dict[str, Any]:
    """汇总 <findings_dir> 下所有评审视角的 finding,并入账本 known 集。"""
    known = set(state.known_findings)
    summary: dict[str, Any] = {
        "round": round_no,
        "new_findings": [],
        "verified_blocking": [],
        "false_positives": [],
        "by_reviewer": {},
    }
    for path in sorted(findings_dir.glob("*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        reviewer = str(data.get("reviewer", path.stem)) if isinstance(data, dict) else path.stem
        raws = data.get("findings", data) if isinstance(data, dict) else data
        if not isinstance(raws, list):
            continue
        result = adjudicate(raws, known, workspace, reviewer, round_no)
        summary["new_findings"].extend(result["findings"])
        summary["verified_blocking"].extend(result["verified_blocking"])
        summary["false_positives"].extend(result["false_positives"])
        summary["by_reviewer"][reviewer] = {
            "total": len(result["findings"]),
            "blocking": len(result["verified_blocking"]),
            "false_positives": len(result["false_positives"]),
        }
    state.known_findings = sorted(known)
    summary["blocking_count"] = len(summary["verified_blocking"])
    summary["new_count"] = len(summary["new_findings"])
    return summary


def _trailing_no_new_rounds(state: ReviewLoopState) -> int:
    """从账本尾部数连续 new_count=0 的轮数。"""
    streak = 0
    for payload in reversed(state.rounds):
        if payload.get("new_count", 1) == 0:
            streak += 1
        else:
            break
    return streak


def _decide_convergence(
    state: ReviewLoopState, blocking_count: int
) -> tuple[bool, str]:
    """收敛判定:无阻断 / 连续无新 finding / 达到预算。"""
    if blocking_count == 0:
        return True, "无 BLOCK/MAJOR 阻断项"
    streak = _trailing_no_new_rounds(state)
    if streak >= state.max_no_new_rounds:
        return True, f"连续 {state.max_no_new_rounds} 轮无新 finding(存在未解决阻断项,需人工介入)"
    if len(state.rounds) >= state.max_rounds:
        return True, f"达到迭代预算({state.max_rounds} 轮)"
    return False, ""


def record_and_converge(
    state: ReviewLoopState,
    round_no: int,
    blocking_count: int,
    new_count: int,
    verify_report: dict[str, Any] | None = None,
    fixes: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """写入一轮记录并更新收敛状态,返回收敛结果。"""
    round_payload: dict[str, Any] = {
        "round": round_no,
        "blocking_count": blocking_count,
        "new_count": new_count,
        "verify": verify_report,
        "fixes": fixes or [],
    }
    record_round(state, round_no, round_payload)
    converged, reason = _decide_convergence(state, blocking_count)
    state.converged = converged
    state.converge_reason = reason
    return {"converged": converged, "reason": reason}


def run_reverify(
    workspace: Path, state: ReviewLoopState
) -> list[dict[str, Any]]:
    """复验所有 OPEN finding,证据翻转即标记 FIXED。"""
    known = set(state.known_findings)
    resolved = reverify_open(state.rounds, workspace, known)
    state.known_findings = sorted(known)
    return resolved


def _load_or_create_state(workspace: Path, problem_id: str) -> ReviewLoopState:
    """加载既有账本;不存在则新建。"""
    path = state_path_for(workspace)
    if path.is_file():
        return load_state(path)
    return new_state(problem_id=problem_id)


def _print_json(payload: dict[str, Any]) -> None:
    print(json.dumps(payload, ensure_ascii=False, indent=2))


# ─── CLI 子命令 ────────────────────────────────────────────────

def _cmd_init(args: argparse.Namespace, root: Path) -> int:
    workspace = resolve_workspace(root, args.problem)
    path = state_path_for(workspace)
    state = new_state(
        problem_id=args.problem,
        max_rounds=args.rounds,
        max_no_new_rounds=args.max_no_new,
    )
    save_state(state, path)
    _print_json({"state": str(path), "converged": False})
    return 0


def _cmd_round(args: argparse.Namespace, root: Path) -> int:
    workspace = resolve_workspace(root, args.problem)
    state = _load_or_create_state(workspace, args.problem)
    findings_dir = (root / args.in_dir).resolve()
    if not findings_dir.is_dir():
        print(json.dumps({"error": f"findings 目录不存在: {findings_dir}"}, ensure_ascii=False))
        return 1
    summary = run_round(workspace, findings_dir, state, args.round)
    save_state(state, state_path_for(workspace))
    _print_json(summary)
    return 0


def _cmd_record(args: argparse.Namespace, root: Path) -> int:
    workspace = resolve_workspace(root, args.problem)
    state = _load_or_create_state(workspace, args.problem)
    verify_report = json.loads(args.verify) if args.verify else None
    fixes = json.loads(args.fixes) if args.fixes else None
    result = record_and_converge(
        state,
        round_no=args.round,
        blocking_count=args.blocking,
        new_count=args.new,
        verify_report=verify_report,
        fixes=fixes,
    )
    save_state(state, state_path_for(workspace))
    _print_json(result)
    return 0


def _cmd_verify(args: argparse.Namespace, root: Path) -> int:
    report = verify_all(root, args.problem)
    _print_json(report)
    return 0 if report["all_pass"] else 1


def _cmd_reverify(args: argparse.Namespace, root: Path) -> int:
    workspace = resolve_workspace(root, args.problem)
    state = _load_or_create_state(workspace, args.problem)
    resolved = run_reverify(workspace, state)
    save_state(state, state_path_for(workspace))
    _print_json({"resolved": len(resolved), "findings": resolved})
    return 0


def _cmd_finalize(args: argparse.Namespace, root: Path) -> int:
    """记录终审报告路径到账本。"""
    workspace = resolve_workspace(root, args.problem)
    state = _load_or_create_state(workspace, args.problem)
    state.final_report = args.report
    state.converged = True
    save_state(state, state_path_for(workspace))
    _print_json({"final_report": state.final_report, "converged": True})
    return 0


def _cmd_status(args: argparse.Namespace, root: Path) -> int:
    workspace = resolve_workspace(root, args.problem)
    state = _load_or_create_state(workspace, args.problem)
    _print_json(
        {
            "problem": state.problem_id,
            "rounds_done": len(state.rounds),
            "known_findings": len(state.known_findings),
            "converged": state.converged,
            "converge_reason": state.converge_reason,
            "final_report": state.final_report,
        }
    )
    return 0


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="评审循环确定性控制器")
    subparsers = parser.add_subparsers(dest="command", required=True)

    def add_common(sub: argparse.ArgumentParser) -> None:
        sub.add_argument("problem", help="赛题工作区,如 2026A")
        sub.add_argument("--root", default=".", help="仓库根目录(默认当前目录)")

    init_parser = subparsers.add_parser("init", help="初始化状态账本")
    add_common(init_parser)
    init_parser.add_argument("--rounds", type=int, default=3)
    init_parser.add_argument("--max-no-new", type=int, default=2)

    round_parser = subparsers.add_parser("round", help="汇总一批评审 finding")
    add_common(round_parser)
    round_parser.add_argument("--in-dir", required=True, help="findings JSON 目录")
    round_parser.add_argument("--round", type=int, required=True)

    record_parser = subparsers.add_parser("record", help="记录一轮并判定收敛")
    add_common(record_parser)
    record_parser.add_argument("--round", type=int, required=True)
    record_parser.add_argument("--blocking", type=int, default=0)
    record_parser.add_argument("--new", type=int, default=0)
    record_parser.add_argument("--verify", help="verify_all 结果 JSON 字符串")
    record_parser.add_argument("--fixes", help="本轮修复清单 JSON 字符串")

    verify_parser = subparsers.add_parser("verify", help="运行确定性验证门")
    add_common(verify_parser)

    reverify_parser = subparsers.add_parser("reverify", help="复验 OPEN findings")
    add_common(reverify_parser)

    status_parser = subparsers.add_parser("status", help="查看账本摘要")
    add_common(status_parser)

    finalize_parser = subparsers.add_parser("finalize", help="记录终审报告路径")
    add_common(finalize_parser)
    finalize_parser.add_argument("--report", required=True, help="终审报告路径")

    return parser


def main() -> None:
    """CLI 入口。--root 默认当前目录(通常即仓库根)。"""
    args = _build_parser().parse_args()
    repo_root = Path(args.root).resolve()
    dispatch = {
        "init": _cmd_init,
        "round": _cmd_round,
        "record": _cmd_record,
        "verify": _cmd_verify,
        "reverify": _cmd_reverify,
        "status": _cmd_status,
        "finalize": _cmd_finalize,
    }
    try:
        exit_code = dispatch[args.command](args, repo_root)
    except (ValueError, OSError, json.JSONDecodeError) as error:
        print(json.dumps({"error": str(error)}, ensure_ascii=False))
        sys.exit(1)
    sys.exit(exit_code)


if __name__ == "__main__":
    main()

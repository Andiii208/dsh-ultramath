"""确定性阶段门禁 — 供 ultramath workflow 的 runner agent 调用 (V13)。

把内联 python -c 门禁收敛成可单测的 CLI,输出统一 JSON:

    python scripts/review_loop/gates.py framework <题号> [--root ROOT]
    python scripts/review_loop/gates.py derivation <题号> [--root ROOT]
    python scripts/review_loop/gates.py coding <题号> [--root ROOT]
    python scripts/review_loop/gates.py verifier <题号> [--root ROOT]
    python scripts/review_loop/gates.py paper <题号> [--root ROOT]
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path
from typing import Any

# 直接运行本脚本时,scripts/ 不在 sys.path,先引导以便导入 review_loop 包
_REPO_ROOT = Path(__file__).resolve().parents[2]
if str(_REPO_ROOT / "scripts") not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT / "scripts"))

from review_loop.verify_all import _dir_has_files, resolve_workspace, verify_all  # noqa: E402

FRAMEWORK_KEYS = ("核心思想", "核心量", "递进", "命题树")


def _gate_framework(workspace: Path) -> dict[str, Any]:
    """框架设计门禁:文件存在且四项齐全。"""
    path = workspace / "求解/模型推导/框架设计.md"
    if not path.is_file():
        return {"passed": False, "missing": list(FRAMEWORK_KEYS), "detail": "框架设计.md 缺失"}
    text = path.read_text(encoding="utf-8", errors="replace")
    missing = [key for key in FRAMEWORK_KEYS if key not in text]
    return {
        "passed": not missing,
        "missing": missing,
        "detail": "框架设计完整" if not missing else "缺: " + ", ".join(missing),
    }


def _gate_derivation(root: Path, workspace: Path) -> dict[str, Any]:
    """推导门禁:量纲+效率门禁 + 推导文件非空。"""
    derive_dir = workspace / "求解/模型推导"
    files = sorted(derive_dir.glob("问题*_数学推导.md")) if derive_dir.is_dir() else []
    gate = subprocess.run(
        [sys.executable, str(root / "scripts/run_quality_gates.py"), "derivation", str(derive_dir), "--allow-warn"],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    return {
        "passed": gate.returncode == 0 and bool(files),
        "files": [item.name for item in files],
        "detail": f"推导文件 {len(files)} 份;门禁 exit={gate.returncode}",
    }


def _gate_coding(workspace: Path) -> dict[str, Any]:
    """编码门禁:每个问题的 结果/ 与 图片/ 均非空。"""
    solve_dir = workspace / "求解"
    empty: list[str] = []
    if solve_dir.is_dir():
        for question_dir in sorted(solve_dir.glob("问题*/")):
            if not _dir_has_files(question_dir / "结果") or not _dir_has_files(question_dir / "图片"):
                empty.append(question_dir.name)
    return {"passed": not empty, "empty": empty, "detail": "全部问题结果/图片非空" if not empty else "空: " + ", ".join(empty)}


def _gate_verifier(workspace: Path) -> dict[str, Any]:
    """验算门禁:verifier-report.md 存在。"""
    path = workspace / "求解/verifier-report.md"
    return {"passed": path.is_file(), "detail": "验算报告存在" if path.is_file() else "verifier-report.md 缺失"}


def _gate_paper(root: Path, problem: str) -> dict[str, Any]:
    """论文门禁:verify_all 全绿。"""
    report = verify_all(root, problem)
    return {
        "passed": report["all_pass"],
        "detail": "; ".join(f"{item['id']}={item['status']}" for item in report["checks"]),
        "all_pass": report["all_pass"],
    }


def _run_gate(name: str, root: Path, problem: str) -> dict[str, Any]:
    """按子命令名分派门禁。"""
    workspace = resolve_workspace(root, problem)
    dispatch = {
        "framework": lambda: _gate_framework(workspace),
        "derivation": lambda: _gate_derivation(root, workspace),
        "coding": lambda: _gate_coding(workspace),
        "verifier": lambda: _gate_verifier(workspace),
        "paper": lambda: _gate_paper(root, problem),
    }
    if name not in dispatch:
        raise ValueError(f"未知门禁: {name}")
    return dispatch[name]()


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="UltraMath 确定性阶段门禁")
    parser.add_argument("gate", choices=["framework", "derivation", "coding", "verifier", "paper"])
    parser.add_argument("problem", help="赛题工作区,如 2026A")
    parser.add_argument("--root", default=".", help="仓库根目录(默认当前目录)")
    return parser


def _bootstrap_paths() -> None:
    """把 scripts/ 加入 sys.path,供直接运行时导入 review_loop。"""
    scripts_dir = Path(__file__).resolve().parent.parent
    if str(scripts_dir) not in sys.path:
        sys.path.insert(0, str(scripts_dir))


def main() -> None:
    """CLI 入口,输出统一 JSON。"""
    _bootstrap_paths()
    args = _build_parser().parse_args()
    root = Path(args.root).resolve()
    try:
        payload = _run_gate(args.gate, root, args.problem)
    except (ValueError, OSError) as error:
        payload = {"passed": False, "detail": str(error)}
    print(json.dumps(payload, ensure_ascii=False, indent=2))
    sys.exit(0 if payload.get("passed", False) else 1)


if __name__ == "__main__":
    main()

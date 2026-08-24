"""确定性验证门 — 编译/代码可跑/格式/图表/AI味 → 机器可读 JSON (V13)。

评审循环的"证据基线":BLOCK/MAJOR finding 的证据命令、每轮修复后的
强制复验,都以本门为准。只读现有产物,不修改任何文件(compile 除外,
仅当 --compile 显式传入时才真正重编译)。
"""

from __future__ import annotations

import argparse
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

# 编译错误判定:LaTeX 硬错误行以 "!" 开头,或出现 "Emergency stop" / "Fatal error"
_COMPILE_ERROR_PATTERN = re.compile(r"(?m)^!\s|Emergency stop|Fatal error")

_CHECKER_SCRIPTS = ("check_figures.py", "check_ai_taste.py")


def resolve_workspace(root: Path, problem: str) -> Path:
    """定位赛题工作区,不存在则报错。"""
    workspace = (root / problem).resolve()
    if not workspace.is_dir():
        raise ValueError(f"工作区不存在: {workspace}")
    return workspace


def _dir_has_files(directory: Path) -> bool:
    """目录存在且含非隐藏文件。"""
    if not directory.is_dir():
        return False
    return any(path.is_file() and not path.name.startswith(".") for path in directory.iterdir())


def check_compile(paper_dir: Path) -> dict[str, Any]:
    """解析论文.log 统计编译错误;无 log 则 N/A。"""
    log_path = paper_dir / "论文.log"
    if not log_path.is_file():
        return {"id": "compile", "status": "N/A", "detail": "无 论文.log(未编译)"}
    text = log_path.read_text(encoding="utf-8", errors="replace")
    errors = len(_COMPILE_ERROR_PATTERN.findall(text))
    status = "PASS" if errors == 0 else "FAIL"
    return {"id": "compile", "status": status, "detail": f"错误行数={errors}"}


def check_code(problem_dir: Path) -> dict[str, Any]:
    """每个问题脚本 py_compile 通过,且 结果/ 与 图片/ 均非空。"""
    solve_dir = problem_dir / "求解"
    if not solve_dir.is_dir():
        return {"id": "code", "status": "N/A", "detail": "无 求解/"}
    scripts = sorted(solve_dir.glob("问题*/*.py"))
    if not scripts:
        return {"id": "code", "status": "FAIL", "detail": "未找到 问题*/*.py"}
    syntax_issues = _syntax_check(scripts)
    empty_dirs = [
        question_dir.name
        for question_dir in sorted(solve_dir.glob("问题*/"))
        if not _dir_has_files(question_dir / "结果")
        or not _dir_has_files(question_dir / "图片")
    ]
    detail = _code_detail(syntax_issues, empty_dirs)
    status = "PASS" if not syntax_issues and not empty_dirs else "FAIL"
    return {"id": "code", "status": status, "detail": detail}


def _syntax_check(scripts: list[Path]) -> list[str]:
    """对每个脚本做 py_compile,返回失败脚本名列表。"""
    issues: list[str] = []
    for script in scripts:
        result = subprocess.run(
            [sys.executable, "-m", "py_compile", str(script)],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        if result.returncode != 0:
            issues.append(f"{script.name}:语法错误")
    return issues


def _code_detail(syntax_issues: list[str], empty_dirs: list[str]) -> str:
    """组装代码检查的详情文本。"""
    parts: list[str] = []
    if syntax_issues:
        parts.append("语法: " + "; ".join(syntax_issues))
    if empty_dirs:
        parts.append("空结果/图片: " + "; ".join(empty_dirs))
    return "; ".join(parts) if parts else "全部脚本可编译,结果/图片非空"


def check_format(paper_dir: Path) -> dict[str, Any]:
    """格式合规:无目录页/无 newpage/含核心公式汇总节/摘要含数值(B1)。"""
    tex_path = paper_dir / "论文.tex"
    if not tex_path.is_file():
        return {"id": "format", "status": "N/A", "detail": "无 论文.tex"}
    text = tex_path.read_text(encoding="utf-8", errors="replace")
    issues: list[str] = []
    if "tableofcontents" in text:
        issues.append("含 \\tableofcontents (B8)")
    if "newpage" in text:
        issues.append("含 \\newpage")
    if "核心公式汇总与建模思路回顾" not in text:
        issues.append("缺核心公式汇总节 (B9)")
    abstract = re.search(r"\\begin\{abstract\}(.*?)\\end\{abstract\}", text, re.S)
    if abstract and not re.search(r"[0-9]", abstract.group(1)):
        issues.append("摘要无数值 (B1)")
    status = "PASS" if not issues else "FAIL"
    return {"id": "format", "status": status, "detail": "; ".join(issues) or "格式合规"}


def _run_checker_script(root: Path, script_name: str, args: list[str]) -> str:
    """调用 scripts/ 下的检查脚本,捕获输出。失败返回空串。"""
    # v0.6.1: 随包脚本位于 scripts/（内部工作区曾用 审稿/ 目录,DSH 插件布局为 scripts/）
    script_path = root / "scripts" / script_name
    if not script_path.is_file():
        return ""
    try:
        proc = subprocess.run(
            [sys.executable, str(script_path), *args],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=300,
        )
    except subprocess.TimeoutExpired:
        return ""
    return proc.stdout + proc.stderr


def check_figures(root: Path, solve_dir: Path) -> dict[str, Any]:
    """复用审稿/check_figures.py,解析平均分;平均分 >= 7 视为达标。"""
    if not solve_dir.is_dir():
        return {"id": "figures", "status": "N/A", "detail": "无 求解/"}
    output = _run_checker_script(root, "check_figures.py", [str(solve_dir)])
    match = re.search(r"平均分:\s*([0-9.]+)/10", output)
    if match is None:
        return {"id": "figures", "status": "WARN", "detail": "无法解析平均分"}
    average = float(match.group(1))
    status = "PASS" if average >= 7 else "WARN"
    return {"id": "figures", "status": status, "detail": f"平均分={average}/10"}


def check_ai_taste(root: Path, paper_dir: Path) -> dict[str, Any]:
    """复用审稿/check_ai_taste.py,解析 AI 味指数;<= 60 视为达标。"""
    tex_path = paper_dir / "论文.tex"
    if not tex_path.is_file():
        return {"id": "ai_taste", "status": "N/A", "detail": "无 论文.tex"}
    output = _run_checker_script(root, "check_ai_taste.py", [str(tex_path)])
    match = re.search(r"AI味指数：(\d+)/100", output)
    if match is None:
        return {"id": "ai_taste", "status": "WARN", "detail": "无法解析 AI 味指数"}
    score = int(match.group(1))
    status = "PASS" if score <= 60 else "WARN"
    return {"id": "ai_taste", "status": status, "detail": f"AI味指数={score}/100"}


def verify_all(root: Path, problem: str) -> dict[str, Any]:
    """汇总五类检查为机器可读结果。all_pass 只看编译/代码/格式硬门。"""
    workspace = resolve_workspace(root, problem)
    paper_dir = workspace / "论文"
    solve_dir = workspace / "求解"
    checks = [
        check_compile(paper_dir),
        check_code(workspace),
        check_format(paper_dir),
        check_figures(root, solve_dir),
        check_ai_taste(root, paper_dir),
    ]
    hard_checks = checks[:3]
    return {
        "problem": problem,
        "checks": checks,
        "all_pass": all(item["status"] == "PASS" for item in hard_checks),
        "warns": [item for item in checks if item["status"] == "WARN"],
    }


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="评审循环确定性验证门")
    parser.add_argument("problem", help="赛题工作区,如 2026A")
    parser.add_argument("--root", default=".", help="仓库根目录(默认当前目录)")
    return parser.parse_args()


def _bootstrap_paths() -> tuple[Path, Path]:
    """把仓库根与 scripts/ 加入 sys.path,支持脚本内跨目录导入。"""
    repo_root = Path(__file__).resolve().parents[2]
    scripts_dir = repo_root / "scripts"
    for candidate in (repo_root, scripts_dir):
        if str(candidate) not in sys.path:
            sys.path.insert(0, str(candidate))
    return repo_root, scripts_dir


def main() -> None:
    """CLI 入口: python scripts/review_loop/verify_all.py <题号> [--root]"""
    _repo_root, _scripts_dir = _bootstrap_paths()
    args = _parse_args()
    repo_root = Path(args.root).resolve()
    try:
        report = verify_all(repo_root, args.problem)
    except ValueError as error:
        print(f"[FAIL] {error}")
        sys.exit(1)
    import json

    print(json.dumps(report, ensure_ascii=False, indent=2))
    sys.exit(0 if report["all_pass"] else 1)


if __name__ == "__main__":
    main()

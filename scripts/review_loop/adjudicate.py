"""裁决层 — 去重、证据门禁、分级、指派 fixer (V13)。

把多个评审视角的原始 finding 规范化后:
1. 去重(同指纹只计一次,跨轮跟踪);
2. 对 BLOCK/MAJOR 执行证据门禁(真跑命令);
3. 按严重程度保留/降级/剔除,指派修复角色。
"""

from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path
from typing import Any

# 直接运行本脚本时,scripts/ 不在 sys.path,先引导以便导入 review_loop 包
_REPO_ROOT = Path(__file__).resolve().parents[2]
if str(_REPO_ROOT / "scripts") not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT / "scripts"))

from review_loop.evidence import run_evidence  # noqa: E402

BLOCKING_RULES = {"B1", "B2", "B3", "B4", "B5", "B6", "B7", "B8", "B9"}
SEVERITIES = {"BLOCK", "MAJOR", "MINOR", "NOTE"}
CATEGORIES = {
    "数学正确性", "假设合理性", "量纲一致性", "可复现性", "数值一致性",
    "代码质量", "论文表述", "格式合规", "创造性", "学术诚信", "其他",
}

CATEGORY_FIXER: dict[str, str] = {
    "数学正确性": "agent_m",
    "假设合理性": "agent_m",
    "量纲一致性": "agent_m",
    "可复现性": "agent_e",
    "数值一致性": "agent_e",
    "代码质量": "agent_e",
    "论文表述": "agent_w",
    "格式合规": "agent_w",
    "创造性": "agent_w",
    "学术诚信": "human",
    "其他": "agent_w",
}

DEFAULT_FIXER = "agent_w"

# 证据不可用时按严重程度逐级降档
_DOWNGRADE: dict[str, str] = {
    "BLOCK": "MAJOR",
    "MAJOR": "MINOR",
    "MINOR": "NOTE",
    "NOTE": "NOTE",
}


def normalize_finding(
    raw: dict[str, Any], reviewer: str, round_no: int, index: int
) -> dict[str, Any]:
    """补默认字段、约束取值,产出标准 finding 字典。"""
    category = raw.get("category", "其他")
    if category not in CATEGORIES:
        category = "其他"
    severity = raw.get("severity", "NOTE")
    if severity not in SEVERITIES:
        severity = "NOTE"
    blocking_rule = raw.get("blocking_rule")
    if blocking_rule not in BLOCKING_RULES:
        blocking_rule = None
    fixer = raw.get("fixer") or CATEGORY_FIXER.get(category, DEFAULT_FIXER)
    return {
        "finding_id": f"R{round_no}-{reviewer}-{index:02d}",
        "round": round_no,
        "reviewer": reviewer,
        "category": category,
        "severity": severity,
        "blocking_rule": blocking_rule,
        "claim": str(raw.get("claim", "")),
        "location": str(raw.get("location", "")),
        "evidence_command": str(raw.get("evidence_command", "")),
        "expected": str(raw.get("expected", "")),
        "fixer": fixer,
        "fix_status": "OPEN",
        "evidence_status": "PENDING",
        "evidence_detail": "",
        "created_round": round_no,
        "resolved_round": None,
    }


def fingerprint_of(finding: dict[str, Any]) -> str:
    """同一问题的稳定指纹:类别 + 位置 + 归一化 claim 前 60 字。"""
    claim = re.sub(r"\s+", "", str(finding.get("claim", "")))[:60]
    key = json.dumps(
        [finding.get("category", ""), finding.get("location", ""), claim],
        ensure_ascii=False,
        sort_keys=True,
    )
    return hashlib.sha256(key.encode("utf-8")).hexdigest()[:16]


def _apply_evidence_gate(finding: dict[str, Any], workspace: Path) -> dict[str, Any]:
    """BLOCK/MAJOR 必须有证据;NOTE/MINOR 免证据。"""
    if finding["severity"] in {"NOTE", "MINOR"}:
        finding["evidence_status"] = "NA"
        return finding
    result = run_evidence(workspace, finding["evidence_command"])
    finding["evidence_status"] = result["status"]
    finding["evidence_detail"] = result["detail"]
    if result["status"] == "PASS":
        return finding
    if result["status"] == "FAIL":
        finding["severity"] = "NOTE"  # 证据未证实 → 误报降级
        finding["evidence_detail"] = "证据未证实: " + result["detail"]
        return finding
    if finding["category"] == "学术诚信":
        finding["fixer"] = "human"  # 学术诚信存疑升级人工核
        return finding
    finding["severity"] = _DOWNGRADE.get(finding["severity"], "NOTE")
    finding["evidence_detail"] = "证据不可用: " + result["detail"]
    return finding


def adjudicate(
    raw_findings: list[dict[str, Any]],
    known_fingerprints: set[str],
    workspace: Path,
    reviewer: str = "review",
    round_no: int = 1,
) -> dict[str, Any]:
    """规范化 + 去重 + 证据门禁。known_fingerprints 传引用并原地更新。"""
    findings: list[dict[str, Any]] = []
    for index, raw in enumerate(raw_findings, start=1):
        finding = normalize_finding(raw, reviewer, round_no, index)
        fingerprint = fingerprint_of(finding)
        if fingerprint in known_fingerprints:
            continue  # 历史已见或本轮重复,不重复计
        known_fingerprints.add(fingerprint)
        findings.append(_apply_evidence_gate(finding, workspace))

    verified_blocking = [
        item for item in findings
        if item["severity"] in {"BLOCK", "MAJOR"}
        and item["evidence_status"] in {"PASS", "NA"}
    ]
    return {
        "reviewer": reviewer,
        "round": round_no,
        "findings": findings,
        "verified_blocking": verified_blocking,
        "false_positives": [item for item in findings if item["evidence_status"] == "FAIL"],
    }


def reverify_open(
    state_rounds: list[dict[str, Any]],
    workspace: Path,
    fingerprints: set[str],
) -> list[dict[str, Any]]:
    """复验未修复的 OPEN finding:证据命令翻转为 FAIL 说明问题已消失。

    遍历账本中所有 OPEN finding,重跑证据命令;
    若命令退出非 0(claim 不再成立)则标记 FIXED。
    """
    resolved: list[dict[str, Any]] = []
    for round_payload in state_rounds:
        for finding in round_payload.get("findings", []):
            if finding.get("fix_status") != "OPEN":
                continue
            result = run_evidence(workspace, finding.get("evidence_command", ""))
            if result["status"] == "FAIL":
                finding["fix_status"] = "FIXED"
                finding["resolved_round"] = round_payload.get("round")
                finding["evidence_detail"] = "复验通过: " + result["detail"]
                resolved.append(finding)
            fingerprints.discard(fingerprint_of(finding))
    return resolved

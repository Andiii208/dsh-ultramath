---
name: LaTeX排版与编译
description: cumcmthesis/mcmthesis 论文排版与编译调试 — 当任务涉及 LaTeX 排版、xelatex 编译错误、booktabs 三线表、交叉引用、页数控制时使用。
---

# 模型库 — LaTeX 排版与编译（cumcmthesis/mcmthesis）

## 适用场景

- 撰写 CUMCM 论文（cumcmthesis.cls v2.6）或 MCM/ICM 论文（mcmthesis）
- xelatex 编译报错/警告排查
- 公式排版、三线表、交叉引用、页数控制

## 原理

CUMCM/MCM 论文排版的核心约束来自竞赛规则与国标：

1. **模板规范**：CUMCM 官方 `cumcmthesis.cls` 用 XeLaTeX 编译（中文字体 SimSun/SimKai）；多文件架构下 `论文.tex` 是外壳（preamble + `\\input{}` 链），正文逐子文件填充，不改外壳。
2. **交叉引用自动化**：`\\cref{}` 自动生成「图1/表2/(3)」编号，避免手工编号在增删图后错位。
3. **三线表**：booktabs 的 `\\toprule/\\midrule/\\bottomrule` 是学术表格标准，禁止竖线与复杂网格。
4. **公式标点（GB/T 7714-2015）**：公式是句子的有机组成，显示公式末尾按语法地位加逗号或句号。
5. **两遍编译**：第一遍生成 .aux（记录引用），第二遍才能解析 `\\cref{}`，否则显示 `??`。
6. **页数控制**：CUMCM 2019+ 正文 ≤ 30 页、禁止目录页（`\\tableofcontents`）、摘要 = 1 页。

## 模板结构（cumcmthesis 多文件架构）

```
模板/论文/
├── 论文.tex          # 外壳文件（preamble + \input{} 链，不改动）
├── 0.摘要.tex        # 摘要 + \keywords{}
├── 1.问题重述.tex
├── 2.问题分析.tex
├── 3.模型假设.tex
├── 4.符号说明.tex
├── 5.模型建立求解.tex + 5.1.问题1建模.tex ...
├── 6.核心公式汇总.tex
├── 7.可行性分析.tex
├── 8.模型检验.tex
├── 9.评价改进.tex
├── 附录.tex
└── cumcmthesis.cls   # 官方文档类
```

## Python 代码模板（编译辅助脚本）

```python
import subprocess, sys, re, os

def compile_paper(tex_dir, tex_file="论文.tex"):
    """两遍 xelatex 编译 + 错误/排版检查，返回是否通过。"""
    os.chdir(tex_dir)
    for _ in range(2):
        r = subprocess.run(
            ["xelatex", "-interaction=nonstopmode", tex_file],
            capture_output=True, text=True)
    log = open(tex_file.replace(".tex", ".log"), encoding="utf-8",
               errors="ignore").read()
    err = re.findall(r"^!.*$", log, re.M)
    overfull = re.findall(r"Overfull.*$", log, re.M)
    has_toc = "tableofcontents" in open(tex_file, encoding="utf-8").read()
    print("Errors:", len(err))
    print("Overfull/Underfull:", len(overfull))
    print("has_tableofcontents:", has_toc)
    return len(err) == 0 and not has_toc

# 用法: python compile_paper.py 论文目录
if __name__ == "__main__":
    ok = compile_paper(sys.argv[1])
    sys.exit(0 if ok else 1)
```

## 公式排版与标点（GB/T 7714-2015）

- 行内公式：`$...$`；编号公式：`\\begin{equation}...\\end{equation}`
- 多行对齐：`align`；矩阵：`array`；分段：`cases`；粗体符号：`\\bm{}`
- **显示公式末尾按语法加标点**（句中逗号、句末句号）

```latex
\\begin{equation}
    s(\\theta) = b\\int_0^\\theta \\sqrt{1 + t^2}\\,\\mathrm{d}t，
    \\label{eq:arclength}
\\end{equation}
其中 $b = p/(2\\pi)$ 为比例常数。
```

## booktabs 三线表

```latex
\\begin{table}[!htbp]
  \\centering
  \\caption{参数对比}
  \\label{tab:cmp}
  \\begin{tabular}{ccl}
    \\toprule[1.5pt]
    参数 & 取值 & 说明 \\\\
    \\midrule[1pt]
    $\\alpha$ & 0.6 & 目标权重 \\\\
    $\\beta$ & 1.2 & 约束惩罚系数 \\\\
    \\bottomrule[1.5pt]
  \\end{tabular}
\\end{table}
```

**禁止复杂列宽公式**；跨页长表才用 `longtable`。

## 交叉引用（\cref{}）

- `\\cref{fig:xxx}` → "图1"；`\\cref{tab:xxx}` → "表1"；`\\cref{eq:xxx}` → "(1)"
- 多引用：`\\cref{fig:a,fig:b}` → "图1和2"
- **禁止手工写"如图X所示"的数字**，全部用 `\\cref{}`

## 编译错误排查

| 错误/警告 | 常见原因 | 修复 |
|----------|---------|------|
| `Undefined control sequence` | 命令拼错/缺宏包 | 检查命令名，补 `\\usepackage` |
| `Missing $ inserted` | 数学符号误入文本模式 | 加 `$...$` 包裹 |
| `Extra alignment tab` | 表格列数与 & 不匹配 | 数列数，补齐/删除 & |
| `File ... not found` | 缺类/字体/图片 | 补文件或改路径 |
| `Overfull hbox` | 行超出边距 | 换行/重排/缩小公式 |
| `Float too large` | 图表超出页面 | 缩小 `width` |
| 引用显示 `??` | 未跑第二遍 xelatex | 再编译一遍 |
| 中文不显示 | 未用 xelatex/缺字体 | 用 xelatex + SimSun/SimKai |

## 页数控制（正文 ≤ 30 页）

- 摘要 ≤ 900 字，编译后 = 1 页（`grep 'abstract:end' 论文.aux` 验证）
- 图片 `width=0.85\\linewidth` 以内，避免单图占整页
- 附录不限页数，但正文必须精简

## 适用 / 不适用场景

| 维度 | 适用 | 不适用 |
|------|------|--------|
| 竞赛 | CUMCM / MCM / ICM 正式论文 | 非正式笔记 |
| 编译器 | xelatex（中文字体） | pdflatex（中文需额外配置） |
| 表格 | booktabs 三线表 | 复杂网格表/竖线表 |
| 引用 | \cref{} 自动编号 | 手工编号 |
| 目录 | 禁止（2019+） | 生成目录页 |

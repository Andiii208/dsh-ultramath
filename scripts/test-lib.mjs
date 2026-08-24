// dsh-ultramath lib 单测(node:test,零外部依赖)
// 用法: node --test scripts/test-lib.mjs   (npm test)
// 覆盖: agent.cordis.yml 结构校验 / 预设幂等同步 / 技能幂等同步 / SKILL.md 校验 / DSH_HOME 解析
import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { dshHome, syncPresetTrees, syncSkillTrees, validateAgentCordis, validateSkillMarkdown } from "../lib/index.js";

/** 合法的 agent.cordis.yml 片段。 */
const VALID_CORDIS = `- id: ultramath-agent
  name: ./agent.md
`;

/** 合法的插件主入口 SKILL.md。 */
const VALID_SKILL = `---
name: ultramath
description: UltraMath 数学建模竞赛全自动求解 DSH 插件
---

## 0. 入口识别与根目录契约

SKILL_ROOT = 本技能安装目录
PROJECT_ROOT = 用户题目/项目目录

## 1. 5 角色分工

| 角色 | 职责 |
| ---- | ---- |
| 主控 | 全流程编排 |
| 数学家 | 推导 |
| 工程师 | 编码 |
| 作家 | 论文 |
| 审稿人 | 审查 |

## 2. 全流程阶段

Phase 0 框架 → Phase 1 推导 → Phase 2 编码 → Phase 3 论文 → Phase 4 审稿

## 3. 模型库索引

按需读取 SKILL_ROOT/模型库/触发词索引.md
`;

/** 在临时根下构造一个预设目录树,返回 sourceRoot。 */
function makeSourceTree(root, ids) {
  mkdirSync(root, { recursive: true });
  for (const id of ids) {
    const dir = join(root, id);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "preset.yml"), "# " + id + "\n");
    writeFileSync(join(dir, "agent.cordis.yml"), VALID_CORDIS);
  }
  return root;
}

/** 构造含中文目录名的源树（Issue #1 回归：cpSync/rmSync 中文路径崩溃）。 */
function makeChineseSourceTree(root, ids) {
  mkdirSync(root, { recursive: true });
  for (const id of ids) {
    const dir = join(root, id);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "preset.yml"), "# " + id + "\n");
    writeFileSync(join(dir, "agent.cordis.yml"), VALID_CORDIS);
    const subDir = join(dir, "子目录");
    mkdirSync(subDir, { recursive: true });
    writeFileSync(join(subDir, "数据.txt"), "数据内容\n");
  }
  return root;
}

/** 构造 agent.cordis.yml 用 CRLF 行尾的源树（v0.6.2 回归：行尾破坏导致注释吞掉 - id 行）。 */
function makeCrlfSourceTree(root, ids) {
  mkdirSync(root, { recursive: true });
  for (const id of ids) {
    const dir = join(root, id);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "preset.yml"), "# " + id + "\r\n");
    writeFileSync(join(dir, "agent.cordis.yml"), VALID_CORDIS.replace(/\n/g, "\r\n"));
  }
  return root;
}

/** 在技能源树中补充随包 scripts/（审稿脚本,含中文注释）。 */
function addScripts(source) {
  const dir = join(source, "scripts");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "check_figures.py"), "# -*- coding: utf-8 -*-\n# 图表检查(中文注释)\nprint('ok')\n");
  writeFileSync(join(dir, "check_ai_taste.py"), "# -*- coding: utf-8 -*-\n# AI 味检查\nprint('ok')\n");
  mkdirSync(join(dir, "review_loop"), { recursive: true });
  writeFileSync(join(dir, "review_loop", "engine.py"), "# -*- coding: utf-8 -*-\n# 审稿循环\nprint('ok')\n");
  writeFileSync(join(dir, "calibrate.py"), "# 开发期脚本,不应入技能树\n");
  writeFileSync(join(dir, "validate-package.mjs"), "// 开发期脚本,不应入技能树\n");
  return source;
}

/** 在临时根下构造插件包技能源树,返回 sourceRoot。 */
function makeSkillSource(root) {
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, "SKILL.md"), VALID_SKILL);
  const libDir = join(root, "skills", "模型库");
  mkdirSync(libDir, { recursive: true });
  writeFileSync(join(libDir, "优化类.md"), "---\nname: 优化类\ndescription: 优化类问题求解\n---\n# 优化类\n");
  writeFileSync(join(libDir, "触发词索引.md"), "# 触发词索引\n");
  return root;
}

/** 在技能源树中补充随包 templates/（论文模板,无 fonts）。 */
function addTemplates(source) {
  const dir = join(source, "templates", "论文");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "论文.tex"), "\\input{0.摘要}\n");
  writeFileSync(join(dir, "0.摘要.tex"), "% 摘要\n");
  writeFileSync(join(dir, "format.cls"), "% format\n");
  return source;
}

const WORKSPACES = [];
function tmpWorkspace() {
  const dir = mkdtempSync(join(tmpdir(), "ultramath-test-"));
  WORKSPACES.push(dir);
  return dir;
}

after(() => {
  for (const dir of WORKSPACES) rmSync(dir, { recursive: true, force: true });
});

describe("validateAgentCordis", () => {
  test("合法文档返回空问题列表", () => {
    assert.deepEqual(validateAgentCordis(VALID_CORDIS), []);
  });
  test("空文档报错", () => {
    assert.deepEqual(validateAgentCordis(""), ["document is empty"]);
  });
  test("缺 name 键报错", () => {
    const text = "- id: a\n  group: false\n";
    const errors = validateAgentCordis(text);
    assert.ok(errors.some((e) => e.includes('missing "name"')));
  });
  test("name 前缀非法报错", () => {
    const text = "- id: a\n  name: plain.md\n";
    const errors = validateAgentCordis(text);
    assert.ok(errors.some((e) => e.includes('must start with')));
  });
  test("重复 id 报错", () => {
    const text = "- id: a\n  name: ./a.md\n- id: a\n  name: ./b.md\n";
    const errors = validateAgentCordis(text);
    assert.ok(errors.some((e) => e.includes('duplicate row id')));
  });
  test("group:true 但 name 非 cordis:group 报错", () => {
    const text = "- id: a\n  name: ./a.md\n  group: true\n";
    const errors = validateAgentCordis(text);
    assert.ok(errors.some((e) => e.includes('"group: true" requires')));
  });
});

describe("syncPresetTrees", () => {
  test("首次同步 synced,二次同步 current(幂等)", () => {
    const root = tmpWorkspace();
    const source = makeSourceTree(join(root, "src"), ["ultramath"]);
    const target = join(root, "dst");
    const first = syncPresetTrees(source, target);
    assert.deepEqual(first.synced, ["ultramath"]);
    assert.deepEqual(first.failed, []);
    const second = syncPresetTrees(source, target);
    assert.deepEqual(second.current, ["ultramath"]);
    assert.deepEqual(second.synced, []);
  });

  test("目标多余文件被清理,字节不一致触发重同步", () => {
    const root = tmpWorkspace();
    const source = makeSourceTree(join(root, "src"), ["ultramath"]);
    const target = join(root, "dst");
    syncPresetTrees(source, target);
    const stray = join(target, "ultramath", "stray.tmp");
    writeFileSync(stray, "junk");
    const resync = syncPresetTrees(source, target);
    assert.deepEqual(resync.synced, ["ultramath"]);
    assert.ok(!existsSync(stray), "多余文件应被 pruneExtras 删除");
  });

  test("目标内容被改动后重新同步恢复字节一致", () => {
    const root = tmpWorkspace();
    const source = makeSourceTree(join(root, "src"), ["ultramath"]);
    const target = join(root, "dst");
    syncPresetTrees(source, target);
    const agent = join(target, "ultramath", "agent.cordis.yml");
    writeFileSync(agent, "- id: tampered\n  name: ./x.md\n");
    const resync = syncPresetTrees(source, target);
    assert.deepEqual(resync.synced, ["ultramath"]);
    assert.equal(readFileSync(agent, "utf8"), VALID_CORDIS, "目标应恢复为源内容");
  });

  test("retire 删除不再随包分发的目标目录", () => {
    const root = tmpWorkspace();
    const source = makeSourceTree(join(root, "src"), ["ultramath"]);
    const target = join(root, "dst");
    syncPresetTrees(source, target);
    const stale = join(target, "ultramath-old");
    mkdirSync(stale, { recursive: true });
    writeFileSync(join(stale, "agent.cordis.yml"), VALID_CORDIS);
    const result = syncPresetTrees(source, target, ["ultramath-old"]);
    assert.deepEqual(result.retired, ["ultramath-old"]);
    assert.ok(!existsSync(stale), "退役目录应被删除");
  });

  test("中文目录名首次同步 synced,二次 current(幂等) [Issue #1 回归]", () => {
    const root = tmpWorkspace();
    const source = makeChineseSourceTree(join(root, "src"), ["ultramath"]);
    const target = join(root, "dst");
    const first = syncPresetTrees(source, target);
    assert.deepEqual(first.synced, ["ultramath"]);
    assert.deepEqual(first.failed, []);
    assert.ok(existsSync(join(target, "ultramath", "子目录", "数据.txt")), "中文子目录应被复制");
    assert.equal(readFileSync(join(target, "ultramath", "子目录", "数据.txt"), "utf8"), "数据内容\n");
    const second = syncPresetTrees(source, target);
    assert.deepEqual(second.current, ["ultramath"]);
    assert.deepEqual(second.synced, []);
  });

  test("中文目录目标多余文件被清理", () => {
    const root = tmpWorkspace();
    const source = makeChineseSourceTree(join(root, "src"), ["ultramath"]);
    const target = join(root, "dst");
    syncPresetTrees(source, target);
    const stray = join(target, "ultramath", "子目录", "残留.tmp");
    writeFileSync(stray, "junk");
    const resync = syncPresetTrees(source, target);
    assert.deepEqual(resync.synced, ["ultramath"]);
    assert.ok(!existsSync(stray), "中文目录下多余文件应被清理");
  });

  test("中文目录改名后旧目录被 retire 删除", () => {
    const root = tmpWorkspace();
    const source = makeChineseSourceTree(join(root, "src"), ["ultramath"]);
    const target = join(root, "dst");
    syncPresetTrees(source, target);
    const stale = join(target, "ultramath-旧名");
    mkdirSync(stale, { recursive: true });
    writeFileSync(join(stale, "agent.cordis.yml"), VALID_CORDIS);
    const result = syncPresetTrees(source, target, ["ultramath-旧名"]);
    assert.deepEqual(result.retired, ["ultramath-旧名"]);
    assert.ok(!existsSync(stale), "中文名退役目录应被删除");
  });

  test("CRLF 源同步后目标为干净 LF 且幂等 [v0.6.2 行尾回归]", () => {
    const root = tmpWorkspace();
    const source = makeCrlfSourceTree(join(root, "src"), ["ultramath"]);
    const target = join(root, "dst");
    const first = syncPresetTrees(source, target);
    assert.deepEqual(first.synced, ["ultramath"]);
    assert.deepEqual(first.failed, []);
    const agent = join(target, "ultramath", "agent.cordis.yml");
    const targetRaw = readFileSync(agent, "utf8");
    assert.ok(!targetRaw.includes("\r"), "目标 agent.cordis.yml 不应含 CR，行尾应规范化为 LF");
    assert.equal(targetRaw, VALID_CORDIS, "目标应规范化为 LF 且内容与源一致（- id 独立成行，不被注释吞掉）");
    // 幂等：第二次同步应 current（规范化比较，源 CRLF vs 目标 LF 视为一致）
    const second = syncPresetTrees(source, target);
    assert.deepEqual(second.current, ["ultramath"]);
    assert.deepEqual(second.synced, []);
  });
});

describe("validateSkillMarkdown", () => {
  test("合法 SKILL.md 返回空问题列表", () => {
    assert.deepEqual(validateSkillMarkdown(VALID_SKILL), []);
  });

  test("缺少 YAML frontmatter 报错", () => {
    const text = "## 0. 入口\n";
    const errors = validateSkillMarkdown(text);
    assert.ok(errors.some((e) => e.includes("frontmatter")));
  });

  test("frontmatter 缺 name/description 报错", () => {
    const text = "---\nname: other\n---\n## 0. 入口\n";
    const errors = validateSkillMarkdown(text);
    assert.ok(errors.some((e) => e.includes("name")));
    assert.ok(errors.some((e) => e.includes("description")));
  });

  test("缺少必要章节报错", () => {
    const text = `---
name: ultramath
description: d
---
## 0. 入口
`;
    const errors = validateSkillMarkdown(text);
    assert.ok(errors.some((e) => e.includes("5 角色分工")));
    assert.ok(errors.some((e) => e.includes("模型库索引")));
    assert.ok(errors.some((e) => e.includes("SKILL_ROOT")));
  });
});

describe("syncSkillTrees", () => {
  test("首次同步生成 ultramath 技能目录,二次同步 current(幂等)", () => {
    const root = tmpWorkspace();
    const source = makeSkillSource(join(root, "src"));
    const target = join(root, "dst");
    const first = syncSkillTrees(source, target);
    assert.deepEqual(first.synced, ["ultramath"]);
    assert.deepEqual(first.failed, []);
    assert.ok(existsSync(join(target, "ultramath", "SKILL.md")));
    assert.ok(existsSync(join(target, "ultramath", "模型库", "优化类.md")));
    assert.ok(existsSync(join(target, "ultramath", "模型库", "触发词索引.md")));

    const second = syncSkillTrees(source, target);
    assert.deepEqual(second.current, ["ultramath"]);
    assert.deepEqual(second.synced, []);
  });

  test("目标多余文件被清理,字节不一致触发重同步", () => {
    const root = tmpWorkspace();
    const source = makeSkillSource(join(root, "src"));
    const target = join(root, "dst");
    syncSkillTrees(source, target);
    const stray = join(target, "ultramath", "stray.tmp");
    writeFileSync(stray, "junk");
    const resync = syncSkillTrees(source, target);
    assert.deepEqual(resync.synced, ["ultramath"]);
    assert.ok(!existsSync(stray), "多余文件应被清理");
  });

  test("目标 SKILL.md 被改动后重新同步恢复", () => {
    const root = tmpWorkspace();
    const source = makeSkillSource(join(root, "src"));
    const target = join(root, "dst");
    syncSkillTrees(source, target);
    const skill = join(target, "ultramath", "SKILL.md");
    writeFileSync(skill, "# tampered\n");
    const resync = syncSkillTrees(source, target);
    assert.deepEqual(resync.synced, ["ultramath"]);
    assert.equal(readFileSync(skill, "utf8"), VALID_SKILL);
  });

  test("retire 删除不再随包分发的目标技能目录", () => {
    const root = tmpWorkspace();
    const source = makeSkillSource(join(root, "src"));
    const target = join(root, "dst");
    syncSkillTrees(source, target);
    const stale = join(target, "ultramath-old");
    mkdirSync(stale, { recursive: true });
    writeFileSync(join(stale, "SKILL.md"), VALID_SKILL);
    const result = syncSkillTrees(source, target, ["ultramath-old"]);
    assert.deepEqual(result.retired, ["ultramath-old"]);
    assert.ok(!existsSync(stale), "退役技能目录应被删除");
  });

  test("源 SKILL.md 非法时进入 failed", () => {
    const root = tmpWorkspace();
    const source = makeSkillSource(join(root, "src"));
    writeFileSync(join(source, "SKILL.md"), "# bad\n");
    const target = join(root, "dst");
    const result = syncSkillTrees(source, target);
    assert.ok(result.failed.some((entry) => entry.id === "ultramath"), "非法 SKILL.md 应记录 failed");
  });

  test("templates 随技能树同步到目标(幂等)", () => {
    const root = tmpWorkspace();
    const source = addTemplates(makeSkillSource(join(root, "src")));
    const target = join(root, "dst");
    const first = syncSkillTrees(source, target);
    assert.deepEqual(first.synced, ["ultramath"]);
    assert.deepEqual(first.failed, []);
    assert.ok(existsSync(join(target, "ultramath", "templates", "论文", "论文.tex")));
    assert.ok(existsSync(join(target, "ultramath", "templates", "论文", "format.cls")));
    const second = syncSkillTrees(source, target);
    assert.deepEqual(second.current, ["ultramath"]);
    assert.deepEqual(second.synced, []);
  });

  test("源含 templates 但缺论文.tex 时进入 failed", () => {
    const root = tmpWorkspace();
    const source = addTemplates(makeSkillSource(join(root, "src")));
    rmSync(join(source, "templates", "论文", "论文.tex"));
    const target = join(root, "dst");
    const result = syncSkillTrees(source, target);
    const failed = result.failed.find((entry) => entry.id === "ultramath");
    assert.ok(failed && failed.error.includes("论文.tex"), "缺论文.tex 应记录 failed");
  });

  test("scripts/ 随技能树同步(check_*.py + review_loop,开发期脚本不入) [v0.6.1]", () => {
    const root = tmpWorkspace();
    const source = addScripts(makeSkillSource(join(root, "src")));
    const target = join(root, "dst");
    const first = syncSkillTrees(source, target);
    assert.deepEqual(first.synced, ["ultramath"]);
    assert.deepEqual(first.failed, []);
    assert.ok(existsSync(join(target, "ultramath", "scripts", "check_figures.py")), "check_figures.py 应同步");
    assert.ok(existsSync(join(target, "ultramath", "scripts", "check_ai_taste.py")), "check_ai_taste.py 应同步");
    assert.ok(existsSync(join(target, "ultramath", "scripts", "review_loop", "engine.py")), "review_loop/ 应同步");
    assert.ok(!existsSync(join(target, "ultramath", "scripts", "calibrate.py")), "开发期脚本 calibrate.py 不应同步");
    assert.ok(!existsSync(join(target, "ultramath", "scripts", "validate-package.mjs")), "开发期脚本 validate-package.mjs 不应同步");
    const second = syncSkillTrees(source, target);
    assert.deepEqual(second.current, ["ultramath"]);
    assert.deepEqual(second.synced, []);
  });

  test("源含 scripts 但缺 check_figures.py 时进入 failed", () => {
    const root = tmpWorkspace();
    const source = addScripts(makeSkillSource(join(root, "src")));
    rmSync(join(source, "scripts", "check_figures.py"));
    const target = join(root, "dst");
    const result = syncSkillTrees(source, target);
    const failed = result.failed.find((entry) => entry.id === "ultramath");
    assert.ok(failed && failed.error.includes("check_figures.py"), "缺 check_figures.py 应记录 failed");
  });

  test("中文脚本文件与中文技能目录共存时幂等同步 [Issue #1 回归]", () => {
    const root = tmpWorkspace();
    const source = addScripts(makeSkillSource(join(root, "src")));
    const target = join(root, "dst");
    syncSkillTrees(source, target);
    const resync = syncSkillTrees(source, target);
    assert.deepEqual(resync.current, ["ultramath"]);
    assert.deepEqual(resync.failed, []);
    const skillMd = readFileSync(join(target, "ultramath", "SKILL.md"), "utf8");
    assert.equal(skillMd, VALID_SKILL, "中文/脚本混合树幂等后内容不变");
  });
});

describe("dshHome", () => {
  const PREV = process.env.DSH_HOME;
  after(() => {
    if (PREV === undefined) delete process.env.DSH_HOME;
    else process.env.DSH_HOME = PREV;
  });

  test("DSH_HOME 优先", () => {
    process.env.DSH_HOME = join(tmpdir(), "dsh-home-test");
    assert.equal(dshHome(), join(tmpdir(), "dsh-home-test"));
  });

  test("未设置时回退到 ~/.dsh", async () => {
    delete process.env.DSH_HOME;
    const { homedir } = await import("node:os");
    assert.equal(dshHome(), join(homedir(), ".dsh"));
  });
});

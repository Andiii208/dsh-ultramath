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

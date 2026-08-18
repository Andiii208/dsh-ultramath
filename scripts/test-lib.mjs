// dsh-ultramath lib 单测(node:test,零外部依赖)
// 用法: node --test scripts/test-lib.mjs   (npm test)
// 覆盖: agent.cordis.yml 结构校验 / 预设幂等同步 / 多余文件清理 / retire 退役 / DSH_HOME 解析
import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { dshHome, syncPresetTrees, validateAgentCordis } from "../lib/index.js";

/** 合法的 agent.cordis.yml 片段。 */
const VALID_CORDIS = `- id: ultramath-agent
  name: ./agent.md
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

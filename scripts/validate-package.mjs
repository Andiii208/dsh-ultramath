// dsh-ultramath 包结构校验(CI 与本地 pre-publish 共用,零外部依赖)
// 用法: node scripts/validate-package.mjs [--quiet]
// 退出码: 0=通过 / 1=失败
import { execFileSync, execSync } from "node:child_process";
import { readdirSync, existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const QUIET = process.argv.includes("--quiet");
const errors = [];
const ok = (m) => { if (!QUIET) console.log("  OK " + m); };
const fail = (m) => errors.push(m);

// 1. JSON 清单可解析且字段完整
for (const f of ["package.json", "dsh.plugin.json"]) {
  try {
    const j = JSON.parse(readFileSync(join(ROOT, f), "utf8"));
    if (f === "package.json") {
      if (j.main !== "lib/index.js") fail("package.json main 应为 lib/index.js");
      if (!j.dsh || !j.dsh.bundle || !j.dsh.bundle.patch) fail("package.json 缺 dsh.bundle.patch");
      if (!j.publishConfig || j.publishConfig.access !== "public") fail("package.json 缺 publishConfig.access=public");
    } else {
      if (j.id !== "dsh-ultramath") fail("dsh.plugin.json id 应为 dsh-ultramath");
      if (!Array.isArray(j.contributes && j.contributes.skills) || !j.contributes.skills.includes("ultramath"))
        fail("dsh.plugin.json contributes.skills 缺 ultramath");
    }
    ok(f + " 解析通过");
  } catch (e) {
    fail(f + " 解析失败: " + e.message);
  }
}

// 2. lib/index.js 语法
try {
  execFileSync("node", ["--check", join(ROOT, "lib/index.js")], { stdio: "pipe" });
  ok("lib/index.js 语法检查通过");
} catch {
  fail("lib/index.js 语法检查失败");
}

// 3. cordis.patch.yml 关键行
const patch = readFileSync(join(ROOT, "cordis.patch.yml"), "utf8");
if (patch.indexOf("- insert:") >= 0 && patch.indexOf("id: ultramath") >= 0 && patch.indexOf("name: dsh-ultramath") >= 0) {
  ok("cordis.patch.yml 含 insert 行 id=ultramath");
} else {
  fail("cordis.patch.yml 缺 insert 行或 id/name 不正确");
}

// 4. presets 完整性(1 顶层主控 + 4 角色, 每个 2 文件)
const WORKERS = ["mathematician", "engineer", "writer", "reviewer"];
const presetDirs = ["ultramath"].concat(WORKERS.map((r) => "ultramath-" + r));
for (const name of presetDirs) {
  const dir = join(ROOT, "presets", name);
  if (existsSync(join(dir, "preset.yml")) && existsSync(join(dir, "agent.cordis.yml"))) {
    ok("presets/" + name + " 完整");
  } else {
    fail("presets/" + name + " 缺 preset.yml 或 agent.cordis.yml");
  }
}
// 4b. agent.cordis.yml 结构轻校验(顶层 id 唯一 + persona 行存在)
for (const name of presetDirs) {
  const cordis = readFileSync(join(ROOT, "presets", name, "agent.cordis.yml"), "utf8");
  const ids = [...cordis.matchAll(/^- id: (.+)$/gm)].map((m) => m[1]);
  if (new Set(ids).size !== ids.length) fail("presets/" + name + "/agent.cordis.yml 顶层 id 重复");
  if (!/name: '@deepseek-ai\/dsh-persona'/.test(cordis)) fail("presets/" + name + "/agent.cordis.yml 缺 persona 行");
}

// 5. 技能库完整性(>=33 个 md)
const skillsDir = join(ROOT, "skills", "模型库");
const skillFiles = existsSync(skillsDir)
  ? readdirSync(skillsDir).filter((f) => f.endsWith(".md"))
  : [];
if (skillFiles.length >= 33) ok("skills/模型库/ " + skillFiles.length + " 个 md");
else fail("skills/模型库/ 应 >=33 个 md,实际 " + skillFiles.length);

// 6. 必备根文件
for (const f of ["SKILL.md", "README.md", "README.zh.md", "LICENSE", "AGENTS.md", "cordis.patch.yml"]) {
  if (existsSync(join(ROOT, f))) ok(f + " 存在");
  else fail("缺根文件 " + f);
}


// --pack 模式: 额外执行 npm pack --dry-run 并校验打包内容物(CI 使用,避免内联 JS)
if (process.argv.includes("--pack")) {
  try {
    const out = execSync("npm pack --dry-run --json", { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 120000, cwd: ROOT, shell: true });
    const pack = JSON.parse(out.trim());
    const files = (pack[0] && pack[0].files || []).map((f) => f.path);
    const skills = files.filter((f) => f.startsWith("skills/"));
    const presets = files.filter((f) => f.startsWith("presets/"));
    if (files.length < 45) fail("npm pack 文件数过少: " + files.length);
    if (skills.length < 33) fail("npm pack 技能 < 33: " + skills.length);
    if (presets.length < 10) fail("npm pack 预设文件 < 10: " + presets.length);
    ok("npm pack: " + files.length + " files (" + skills.length + " skills, " + presets.length + " presets)");
  } catch (e) {
    fail("npm pack 失败: " + String(e.message || e).slice(0, 200));
  }
}

if (errors.length) {
  console.error("FAIL " + errors.length + " 项:");
  for (const e of errors) console.error("  - " + e);
  process.exit(1);
}
if (!QUIET) console.log("ALL_PASS dsh-ultramath package structure OK");
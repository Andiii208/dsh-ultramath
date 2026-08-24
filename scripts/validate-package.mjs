// dsh-ultramath 包结构校验(CI 与本地 pre-publish 共用,零外部依赖)
// 用法: node scripts/validate-package.mjs [--quiet]
// 退出码: 0=通过 / 1=失败
import { execFileSync, execSync } from "node:child_process";
import { readdirSync, existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { validateSkillMarkdown } from "../lib/index.js";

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
      if (!j.scripts || j.scripts.test !== "node --test scripts/test-lib.mjs") fail("package.json 缺 npm test 脚本");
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

// 5b. 技能 frontmatter(name/description)与触发词索引完整性
const SKILL_INDEX = "触发词索引.md";
function parseFrontmatter(text) {
  if (!text.startsWith("---")) return null;
  const end = text.indexOf("\n---", 3);
  if (end === -1) return null;
  const meta = {};
  for (const line of text.slice(3, end).split("\n")) {
    const m = /^([A-Za-z_][A-Za-z0-9_-]*):\s*(.*)$/.exec(line.trim());
    if (m) meta[m[1]] = m[2].trim();
  }
  return meta;
}
const FM_REQUIRED = ["name", "description"];
for (const f of skillFiles) {
  if (f === SKILL_INDEX) continue; // 索引表是路由辅助,不是独立技能,无需 frontmatter
  const meta = parseFrontmatter(readFileSync(join(skillsDir, f), "utf8"));
  if (!meta) {
    fail("skills/模型库/" + f + " 缺 YAML frontmatter(--- 开头)");
    continue;
  }
  for (const key of FM_REQUIRED) {
    if (!meta[key]) fail("skills/模型库/" + f + " frontmatter 缺 " + key);
  }
}
const indexPath = join(skillsDir, SKILL_INDEX);
if (existsSync(indexPath)) {
  const indexText = readFileSync(indexPath, "utf8");
  const referenced = new Set([...indexText.matchAll(/([^\s|`]+\.md)/g)].map((m) => m[1]));
  const files = new Set(skillFiles);
  files.delete(SKILL_INDEX);
  const unreferenced = [...files].filter((f) => !referenced.has(f));
  if (unreferenced.length > 0) fail(SKILL_INDEX + " 未收录: " + unreferenced.join(", "));
  const dead = [...referenced].filter((f) => !files.has(f));
  if (dead.length > 0) fail(SKILL_INDEX + " 引用不存在的文件: " + dead.join(", "));
  if (unreferenced.length === 0 && dead.length === 0) ok(SKILL_INDEX + " 覆盖全部 " + files.size + " 篇技能,无死引用");
} else {
  fail("skills/模型库/ 缺 " + SKILL_INDEX);
}

// 5c. 根 SKILL.md 主入口校验(frontmatter + 必要章节)
const rootSkill = readFileSync(join(ROOT, "SKILL.md"), "utf8");
const skillProblems = validateSkillMarkdown(rootSkill);
if (skillProblems.length > 0) {
  for (const p of skillProblems) fail("SKILL.md: " + p);
} else {
  ok("SKILL.md frontmatter/章节校验通过");
}

// 5d. 审稿脚本引用一致性：presets/README 引用的每个 check_*.py 必须真实存在
// (修复 v0.6.0 审稿人 persona 引用 3 个不存在脚本的问题;防再次漂移)
const SCRIPT_REF_RE = /check_[\w-]+\.py/g;
const scriptRefs = new Set();
for (const name of presetDirs) {
  const cordis = readFileSync(join(ROOT, "presets", name, "agent.cordis.yml"), "utf8");
  for (const m of cordis.matchAll(SCRIPT_REF_RE)) scriptRefs.add(m[0]);
}
for (const f of ["README.md"]) {
  const text = readFileSync(join(ROOT, f), "utf8");
  for (const m of text.matchAll(SCRIPT_REF_RE)) scriptRefs.add(m[0]);
}
const scriptsDir = join(ROOT, "scripts");
for (const scriptName of scriptRefs) {
  if (!existsSync(join(scriptsDir, scriptName))) {
    fail("审稿脚本被引用但不存在: " + scriptName);
  }
}
// 随包审稿脚本必备集（evidence_command 默认接线）
for (const required of ["check_figures.py", "check_ai_taste.py"]) {
  if (!existsSync(join(scriptsDir, required))) {
    fail("scripts/" + required + " 缺失(审稿证据脚本随包必备)");
  }
}
if (scriptRefs.size > 0 && [...scriptRefs].every((s) => existsSync(join(scriptsDir, s)))) {
  ok("审稿脚本引用一致性: " + scriptRefs.size + " 个引用全部存在");
}

// 6. 必备根文件
for (const f of ["SKILL.md", "README.md", "CHANGELOG.md", "LICENSE", "AGENTS.md", "cordis.patch.yml"]) {
  if (existsSync(join(ROOT, f))) ok(f + " 存在");
  else fail("缺根文件 " + f);
}

// 6b. 自包含资产完整性(论文模板随包,不含 fonts;审稿脚本随包)
if (existsSync(join(ROOT, "templates", "论文", "论文.tex"))) ok("templates/论文/论文.tex 存在(随包模板)");
else fail("templates/论文/论文.tex 缺失(自包含模板未随包)");
if (existsSync(join(ROOT, "scripts", "review_loop", "engine.py"))) ok("scripts/review_loop/engine.py 存在(审稿脚本随包)");
else fail("scripts/review_loop/engine.py 缺失(审稿脚本未随包)");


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

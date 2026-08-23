// dsh-ultramath 独立成仓脚本(Windows 安全,零外部依赖)
// 用法: node scripts/standalone-repo.mjs [目标目录] [owner]
// 默认: 目标 = ../dsh-ultramath-repo,owner = github 用户名(用于打印推送命令)
// 功能: 1) 运行包校验 2) 复制到独立目录 3) git init + 首次提交 4) 打印推 GitHub 命令
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PKG = join(dirname(fileURLToPath(import.meta.url)), "..");
const target = resolve(process.argv[2] || join(dirname(PKG), "dsh-ultramath-repo"));
const owner = process.argv[3] || "Andiii208";

// 1. 校验
console.log("[1/4] 运行包校验...");
execFileSync("node", [join(PKG, "scripts", "validate-package.mjs")], { stdio: "inherit" });

// 2. 复制(排除 node_modules / .git / *.tgz,其余全部保留)
console.log("[2/4] 复制到 " + target);
if (existsSync(target)) {
  console.error("目标目录已存在,请删除或换路径: " + target);
  process.exit(1);
}
mkdirSync(target, { recursive: true });
const skip = new Set(["node_modules", ".git"]);
for (const entry of readdirSync(PKG)) {
  if (skip.has(entry) || entry.endsWith(".tgz")) continue;
  cpSync(join(PKG, entry), join(target, entry), { recursive: true });
}

// 3. git init + commit
console.log("[3/4] git init + 首次提交...");
execFileSync("git", ["init", "-b", "main"], { cwd: target, stdio: "inherit" });
execFileSync("git", ["add", "-A"], { cwd: target, stdio: "inherit" });
execFileSync("git", ["commit", "-m", "feat: dsh-ultramath v0.4.0 数学建模竞赛多 Agent 求解插件(技能同步修复)"], { cwd: target, stdio: "inherit" });

// 4. 推送指引
console.log("[4/4] 完成 ✅ 下一步(推 GitHub):");
console.log("  cd " + target);
console.log("  git remote add origin https://github.com/" + owner + "/dsh-ultramath.git");
console.log("  git push -u origin main && git tag v0.4.0 && git push origin --tags");
console.log("然后: npm login && npm publish --access public");

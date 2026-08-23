// dsh-ultramath 独立仓增量同步脚本(Windows 安全,零外部依赖)
// 用法:
//   node scripts/sync-standalone.mjs                     # --check: 打印漂移清单;有漂移退出码 1,无漂移打印 OK 退出码 0
//   node scripts/sync-standalone.mjs --apply             # 复制漂移/缺失文件到目标,打印更新清单
//   node scripts/sync-standalone.mjs [--apply] [目标目录] # 覆盖默认目标(默认 E:\dsh-ultramath-repo)
// 语义: 以脚本所在包根为权威源,递归 MD5 对比 source 与 target 的每个文件;
//       排除 node_modules / .git / *.tgz;目标侧额外目录(docs、.agent-teams 等)原样保留,不做删除。
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join, dirname, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";

const PKG = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const target = resolve(args.filter((a) => a !== "--apply" && a !== "--check").pop() || "E:\\dsh-ultramath-repo");

const SKIP_DIRS = new Set(["node_modules", ".git"]);

function md5(file) {
  return createHash("md5").update(readFileSync(file)).digest("hex");
}

// 递归收集源文件(跳过 node_modules/.git,排除 *.tgz)
function walk(dir, base, out) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      walk(full, base, out);
    } else if (entry.isFile() && !entry.name.endsWith(".tgz")) {
      out.push({ rel: relative(base, full), full });
    }
  }
  return out;
}

function main() {
  const files = walk(PKG, PKG, []);
  const drifts = []; // { rel, status: 'DIFF' | 'MISS' }
  for (const f of files) {
    const dest = join(target, f.rel);
    if (!existsSync(dest)) {
      drifts.push({ rel: f.rel, status: "MISS", src: f.full });
      continue;
    }
    if (md5(f.full) !== md5(dest)) drifts.push({ rel: f.rel, status: "DIFF", src: f.full });
  }

  if (!APPLY) {
    if (drifts.length === 0) {
      console.log("OK 独立仓与权威源一致(" + files.length + " 个文件,无漂移)");
      process.exit(0);
    }
    console.log("漂移 " + drifts.length + " 项(对比 " + files.length + " 个文件,目标 " + target + "):");
    for (const d of drifts) console.log("  " + d.status + "  " + d.rel);
    process.exit(1);
  }

  // --apply
  if (!existsSync(target)) mkdirSync(target, { recursive: true });
  if (drifts.length === 0) {
    console.log("OK 无漂移,无需更新(" + files.length + " 个文件一致)");
    process.exit(0);
  }
  for (const d of drifts) {
    const dest = join(target, d.rel);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(d.src, dest);
    console.log("  " + (d.status === "MISS" ? "COPY" : "UPDATE") + "  " + d.rel);
  }
  console.log("已更新 " + drifts.length + " 项到 " + target);
}

try {
  main();
} catch (e) {
  console.error("sync-standalone 失败: " + (e && e.message ? e.message : String(e)));
  process.exit(1);
}

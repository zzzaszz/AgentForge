#!/usr/bin/env node
/**
 * 写操作守卫（PreToolUse）
 * 位置：<工作区根>/.claude/hooks/guard-writes.js
 * 注册：项目级 .claude/settings.json，matcher = Write|Edit|NotebookEdit
 *
 * 把文档约定里「不要手改」的几类文件变成硬约束：
 *   - 工作日志/            由 work-log.js 自动维护，手改会被下一轮重写覆盖
 *   - 根目录 工作日志.md    旧单文件位置，已废弃
 *   - dbhub.toml           含数据库凭据，且已列入 .gitignore 永不提交
 *   - .claude/hooks/.state 运行时暂存，由 hook 自己清理
 *
 * 约定：解析失败一律放行（fail-open），守卫不能因为自身异常阻断正常编辑。
 * 拦截用 exit 2 + stderr 说明；这是 PreToolUse 的通用阻断语义，不依赖版本特定的 JSON 结构。
 */

const path = require("path");

const PROTECTED_NAMES = new Set(["dbhub.toml", "工作日志.md"]);

function deny(file, reason) {
  process.stderr.write(`禁止写入 ${file}：${reason}\n`);
  process.exit(2);
}

function main() {
  let raw = "";
  try {
    raw = require("fs").readFileSync(0, "utf8");
  } catch {
    return;
  }
  if (!raw.trim()) return;

  let d;
  try {
    d = JSON.parse(raw);
  } catch {
    return;
  }

  const input = d.tool_input || {};
  const file = input.file_path || input.notebook_path || input.path || "";
  if (!file) return;

  const norm = String(file).replace(/\\/g, "/");
  const base = path.posix.basename(norm);

  if (PROTECTED_NAMES.has(base)) {
    if (base === "工作日志.md") deny(file, "旧单文件日志已废弃，日志由 工作日志/<月>/<周>.md 目录维护");
    deny(file, "含数据库凭据且永不提交；需要改连接请由用户直接编辑");
  }

  // 周文件（YYYY-MM-DD_YYYY-MM-DD.md）由 hook 生成；README 等说明文档允许手改
  if (/\/工作日志\//.test(norm) && /^\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}\.md$/.test(base)) {
    deny(file, "工作日志周文件由 .claude/hooks/work-log.js 自动维护，手改会被后续写入覆盖");
  }

  if (/\/\.claude\/hooks\/\.state\//.test(norm)) {
    deny(file, "hook 运行时暂存目录，由脚本自行维护");
  }

  process.exit(0);
}

main();
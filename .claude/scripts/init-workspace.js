#!/usr/bin/env node
/**
 * init-workspace —— 建立工作区标准目录骨架
 *
 * 用法：
 *   node .claude/scripts/init-workspace.js              在当前工作区根目录建骨架
 *   node .claude/scripts/init-workspace.js --dry-run    只打印将创建哪些目录
 *   node .claude/scripts/init-workspace.js --root <目录> 在指定目录预建（迁机时用）
 *
 * 根目录由脚本自身位置推导（.claude/scripts 的上两级），不写死盘符或绝对路径，
 * 整个工作区移动到别处后仍然可用。
 *
 * 幂等：已存在的目录跳过，只补缺失项；不创建 Git 仓库、不覆盖任何文件。
 * 目录名集中在 LAYOUT 里，需要改名只改这一处（同时同步根 CLAUDE.md §1 与 .ignore）。
 */

const fs = require("fs");
const path = require("path");

/** 标准骨架：dir 为一级目录，children 为常用二级容器（可为空） */
const LAYOUT = [
  { dir: "0-SvcCode", desc: "后端 Java 项目", children: ["OMS", "svc-oem", "SA", "Other"] },
  { dir: "0-Web_Code", desc: "前端项目", children: ["mf-vue2", "web2", "web3", "flt", "mf-mg", "mf-nginx"] },
  { dir: "测试截图", desc: "测试截图与验证产物" },
  { dir: "工作日志", desc: "按周记录的工作日志（work-log.js 自动写入）" },
  { dir: "文档", desc: "开发文档、方案、原型" },
  { dir: "DB", desc: "客户现场 SQL 脚本" },
  { dir: "tmp", desc: "临时脚本与中间产物（已忽略，任务结束可清空）" },
];

function main() {
  const argv = process.argv.slice(2);
  const dry = argv.includes("--dry-run");
  const ri = argv.indexOf("--root");
  const root = ri >= 0 && argv[ri + 1]
    ? path.resolve(argv[ri + 1])
    : path.resolve(__dirname, "..", "..");

  console.log(`工作区根目录: ${root}`);
  if (!fs.existsSync(root) && !dry) fs.mkdirSync(root, { recursive: true });
  console.log(dry ? "演练模式（--dry-run），不写盘" : "同步目录:");

  let created = 0;
  let existed = 0;
  const ensure = (rel) => {
    const p = path.join(root, rel);
    if (fs.existsSync(p)) {
      existed++;
      console.log(`  已存在  ${rel}`);
      return;
    }
    if (!dry) fs.mkdirSync(p, { recursive: true });
    created++;
    console.log(`  新建    ${rel}`);
  };

  for (const item of LAYOUT) {
    ensure(item.dir);
    for (const child of item.children || []) ensure(path.join(item.dir, child));
  }

  console.log(`\n完成：新建 ${created} 个，已存在 ${existed} 个。`);
  if (dry) console.log("（dry-run 未写盘）");
}

main();
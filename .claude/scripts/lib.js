/**
 * 自动化脚本共用工具库（.claude\scripts\lib.js）
 *
 * 被 pre-change-check / verify-change / repo-map / final-review 复用：
 * 检查逻辑只写这一份，Claude Code 与 Codex 都调用这些脚本，
 * 避免两套实现各自漂移（AGENTS.md「自动化脚本」一节的约定）。
 *
 * 约定：纯 node 内置模块、无第三方依赖；除 verify-change 的构建外全是只读操作；
 *       git 子命令失败返回 null 由调用方兜底——检查脚本不因单条命令失败而崩。
 */

const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

/** 工作区根目录（.claude\scripts 的上两级） */
const ROOT = path.resolve(__dirname, "..", "..");

/**
 * 域码 → 前端微应用 / 后端服务。
 * 只写 CLAUDE.md 里确认过的确定性映射；查不到的域码由 repo-map.js 走实搜兜底，
 * 不在这里臆测（D03/D06 等对应关系以《目录详解》与实际代码为准）。
 */
const DOMAIN_MAP = {
  D01: { fe: "mf-stdweb-sale", be: "inks-service-sale-master" },
  D05: { fe: "mf-stdweb-manu", be: "inks-service-manu-master" },
  D11: { fe: "mf-stdweb-pms", be: "inks-service-pms-master" },
  D96: { fe: "mf-stdweb-utils", be: "inks-service-utils-master" },
  SYS: { fe: "mf-stdweb-sys", be: "inks-service-system-master" },
};

/**
 * 专项知识触发：路径/改动文件命中即提醒先读。
 * 与根 CLAUDE.md §0 的场景触发表保持同一口径；unhintedKnowledge() 会列出
 * knowledge/ 下漏登记的条目，新增知识文件后跑一次 pre-change-check 即可发现。
 */
const KNOWLEDGE_HINTS = [
  { re: /ve-?table|SetColums/i, file: "ve-table-and-list.md", why: "单元格可编辑表格/列设置/表格高度" },
  { re: /attachment|Uts_Attachment|uploadfile|preview/i, file: "file-upload-preview.md", why: "附件上传/预览" },
  { re: /printwebbill|grid\+\+|\.grf|锐浪|打印/i, file: "cloud-print.md", why: "云打印/锐浪报文" },
  { re: /subreport|子表打印|只有表头|报表模板/i, file: "cloud-print-subreport-case.md", why: "子表打印不出来/模板排查" },
  { re: /formedit|getparam/i, file: "vue2-form-save.md", why: "formEdit 子表保存" },
  { re: /editpage|edit\.vue|formtemp|edititem|operate\.js|编辑页/i, file: "edit-page-layout.md", why: "编辑页表头排版/操作按钮" },
  { re: /searchpojo|scenedata|searchdata|advancedsearch|场景搜索/i, file: "list-page-search.md", why: "列表页场景搜索/高级搜索" },
  { re: /billgroup|symm07b8|分组树|group\.vue/i, file: "general-group-sysm07b8.md", why: "列表页分组树/通用分组" },
  { re: /precision|小数|tofixed|数量精度/i, file: "number-precision.md", why: "数量精度/长尾小数" },
  { re: /attributejson|sku|spu|属性列/i, file: "sku-attribute-columns.md", why: "货品 SKU/SPU 属性列" },
  { re: /opensub|openmicrowindow|showedit|详情窗口/i, file: "open-edit-window-normal-router.md", why: "打开另一单据编辑/详情窗口" },
  { re: /corner|badge|角标/i, file: "card-corner-badge.md", why: "卡片状态角标" },
  { re: /numpad|数字键盘/i, file: "pad-numpad-keyboard.md", why: "pad 端数量输入" },
  { re: /mapper\.xml|only_full_group_by|asynctask|轮询|polling/i, file: "backend-async-polling.md", why: "后端异步任务/新增接口" },
  { re: /controller|dto|pojo|返回字段/i, file: "backend-field-naming.md", why: "接口返回字段命名" },
  { re: /wk_wipnote|wk_wipqty|wipqty|workuid|workrefno|过数|加工单/i, file: "wip-and-wipqty-by-workno.md", why: "WIP/过数记录以加工单号为准" },
];

/** 通用检查清单类知识不挂触发词（任何改动都适用，挂上等于每次都提示） */
const GENERIC_KNOWLEDGE = new Set(["lessons-and-pitfalls.md"]);

/** knowledge/ 下存在但未被任何触发词覆盖的文件（通用类除外），用于暴露索引漂移 */
function unhintedKnowledge() {
  try {
    const files = fs.readdirSync(path.join(__dirname, "knowledge"))
      .filter((f) => f.endsWith(".md"));
    const hinted = new Set(KNOWLEDGE_HINTS.map((h) => h.file));
    return files.filter((f) => !hinted.has(f) && !GENERIC_KNOWLEDGE.has(f));
  } catch {
    return [];
  }
}

function isRepo(dir) {
  return fs.existsSync(path.join(dir, ".git"));
}

/** 执行 git 子命令；失败返回 null，由调用方兜底 */
function git(dir, args) {
  try {
    return execFileSync("git", args, { cwd: dir, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).trim();
  } catch {
    return null;
  }
}

/**
 * 工作区状态。解析 git status --porcelain=v1 --branch：
 *   首行 `## master...origin/master [ahead 1, behind 2]` + 逐文件 `XY path`
 * 为什么不用 v2：v1 的分支行与文件行格式更短更好解析，rename 的 `old -> new` 一次切割即可。
 */
function repoStatus(dir) {
  const out = git(dir, ["status", "--porcelain=v1", "--branch"]);
  if (out === null) return null;
  const lines = out.split("\n");
  const head = lines[0] || "";
  // 分支名可能含 `.`（如 release/1.2），不能用 [^.\s] 切；`...` 前的整体才是分支名
  const bm = head.match(/^## (\S+?)(?:\.{3}(\S+))?(?:\s+\[(.+)\])?$/);
  const branch = bm ? bm[1] : head.replace(/^##\s*/, "");
  const upstream = bm && bm[2] ? bm[2] : null;
  let ahead = 0, behind = 0;
  if (bm && bm[3]) {
    const a = bm[3].match(/ahead (\d+)/); if (a) ahead = +a[1];
    const b = bm[3].match(/behind (\d+)/); if (b) behind = +b[1];
  }
  const files = lines.slice(1).filter(Boolean).map((l) => {
    const xy = l.slice(0, 2);
    let p = l.slice(3);
    const arrow = p.indexOf(" -> ");
    if (arrow >= 0) p = p.slice(arrow + 4); // rename 取新路径
    return { xy, path: p };
  });
  return { branch, upstream, ahead, behind, files, clean: files.length === 0 };
}

/**
 * 技术栈识别：锁文件优先（CLAUDE.md §4.2 的强规则），pom.xml 次之。
 * 返回 unknown 时调用方应停下来问，而不是猜构建命令。
 */
function detectStack(dir) {
  const has = (f) => fs.existsSync(path.join(dir, f));
  const norm = dir.replace(/\\/g, "/");
  const npmLock = has("package-lock.json");
  const pnpmLock = has("pnpm-lock.yaml");
  const pom = has("pom.xml");
  const conflict = npmLock && pnpmLock;

  if (pom) return { stack: "java", pm: "maven", build: "mvn clean package -DskipTests", conflict, note: "" };

  // 目录归属优先：已知有越界锁文件的项目（web3 里多出 package-lock、mf-vue2 里多出 pnpm-lock），
  // 只按锁文件判定会静默选错包管理器，所以先按路径定技术栈。
  if (/\/0-Web_Code\/web3(\/|$)/.test(norm)) {
    if (pnpmLock || npmLock)
      return {
        stack: "vue3", pm: "pnpm", build: "pnpm build:prod", conflict,
        note: conflict ? "web3 项目同时存在两个锁文件，按 pnpm 构建（package-lock.json 属越界锁文件）" : "",
      };
  }
  if (/\/0-Web_Code\/(mf-vue2|web2)(\/|$)/.test(norm)) {
    if (npmLock || pnpmLock)
      return {
        stack: "vue2", pm: "npm", build: "npm run build:prod", conflict,
        note: conflict ? "Vue2 项目同时存在两个锁文件，按 npm 构建（pnpm-lock.yaml 属越界锁文件）" : "",
      };
  }

  if (npmLock) return { stack: "vue2", pm: "npm", build: "npm run build:prod", conflict, note: "" };
  if (pnpmLock) return { stack: "vue3", pm: "pnpm", build: "pnpm build:prod", conflict, note: "" };
  return { stack: "unknown", pm: null, build: null, conflict, note: "" };
}

/** 按任意文本（路径、改动文件列表）匹配专项知识触发词，返回去重后的 [{file, why}] */
function matchKnowledge(text) {
  const hits = [];
  for (const h of KNOWLEDGE_HINTS) {
    if (h.re.test(text) && !hits.some((x) => x.file === h.file)) hits.push({ file: h.file, why: h.why });
  }
  return hits;
}

module.exports = {
  ROOT, DOMAIN_MAP, KNOWLEDGE_HINTS, GENERIC_KNOWLEDGE,
  isRepo, git, repoStatus, detectStack, matchKnowledge, unhintedKnowledge,
};

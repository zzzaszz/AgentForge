# 通用分组（SYSM07B8 / CiBillGroup）——「提到通用分组就用这个，不要再建分组表」

> 2026-12-07 用户确认：**以后凡是"给列表页加分组功能"，分组数据一律走通用分组 `/system/SYSM07B8`，不要新建域内分组表（如 Qms_PointGroup），也不要复用 goods 的 Mat_Group（其 grouptype 分支硬编码、删除校验只查货品，动它是改标准服务）。**

## 后端（零开发）

分组数据存 system 库 `CiBillGroup` 表，system 服务 `SYSM07B8Controller extends CibillgroupController` 已提供全套接口，业务服务**不需要任何新代码**：

| 接口 | 用途 |
|---|---|
| `GET /system/SYSM07B8/getListByModuleCode?Code=<页面编码>` | 取本模块的分组列表（树数据源） |
| `GET /system/SYSM07B8/getEntity?key=<分组id>` | 单条 |
| `POST /system/SYSM07B8/create` / `update` | 维护（body 为 JSON） |
| `GET /system/SYSM07B8/delete?key=<分组id>` | 删除（公共接口，不校验业务表引用） |

`CiBillGroup` 关键字段：`id`、`Parentid`（单层分组全部填 `'0'`）、`ModuleCode`（= 页面编码，分组的归属隔离键）、`GroupCode`、`GroupName`、`EnabledMark`、`RowNum`、`Remark`、`Tenantid`。**无 Revision、无 deletemark（物理删）**。

## 业务表怎么挂分组（约定）

业务表建/用两个快照字段：`<业务>Groupid`（存 CiBillGroup.id）+ `GroupName`（存分组名快照，列表显示分组列不用联表）。检验项目 = `Qms_InspPoint.PointGroupid + GroupName`。

- **列表过滤走 `SearchPojo`**： mapper XML 里若已预留 `SearchPojo.<group字段>` 的 and/or 分支（QmsInsppointMapper.xml 就有 `SearchPojo.pointgroupid`），前端点树节点直接 `queryParams.SearchPojo = { pointgroupid: id }` + `SearchType=1` + `PageNum=1`，**controller 不用改**。XML 没预留时参照 and/or 分支补一段即可。
- **编辑页**：下拉数据源同 `getListByModuleCode?Code=<页面编码>`，`@change` 时同步 `formdata.groupname`（find 命中 option），清空时两者置 `''`。
- 搜索（`$search`）与点树节点都重设 `SearchPojo`，互相覆盖——行为即"搜索时清分组、点分组时清搜索"，与 D06M21S1/D91M01B1 一致，不必额外处理。

## 前端完整模式（照抄参考实现）

1. **树数据**：`getListByModuleCode?Code=页面编码` → map 成 `{id, pid: parentid, label: groupname}` → 拼根节点 `{id:'0', pid:'root', label:'xx分组'}` → `transData` 转树。
   **若限定单层分组（2026-12-07 用户确认 D06M04S1 口径）：map 时 `pid` 强制写 `'0'`（无视库里 parentid，防历史多层数据展示层级）；新增分组的 pid 恒传 `'0'`；树节点加号按钮 `v-show` 限定根节点 `data.id === '0'` 才显示（分组节点只留编辑/删除）。**
2. **左侧树**：`el-col :span=4` + `groupTitle`（标题+齿轮切编辑模式）+ `el-tree`，节点 hover 出编辑/加子/删按钮；点节点 → `tableList.searchGroupuid(id)`，点根节点传 `''`（清过滤）。
3. **分组维护弹窗**：每模块复制一份 `group.vue`（只改 `modulecode: "页面编码"`），表单：分组名称（`js-pinyin` 自动生成编码）+ 分组编码 + 排序 + 摘要；`props: ["idx","pid"]`，`v-if` 控制重建防残留。
4. **ListHeader**：加文件夹图标切换按钮（`el-icon-folder-opened/folder`），`props: ["showTree"]`，`$emit('btnshowGroup')`。
5. **高度**：带左侧树必按知识库 `ve-table-and-list.md` §9①补 三处一次实测——index `fitPageHeight`（容器=视口-顶部实测-4，树=容器-34，无搜索框版）+ tableList `fitTableHeight`（视口-表格顶部-40）+ 删 CSS 写死 height。

## 参考实现（按新旧排序）

| 页面 | 形态 | 备注 |
|---|---|---|
| `mf-stdweb-qms D06M21S1`（疵点管理） | el-table 老版 | 树/维护弹窗的原始样板 |
| `mf-stdweb-goods D91M01B1`（货品信息） | ve-table 新版 | **注意：货品分组不走通用分组**，它走 goods 服务 `Mat_Group`（D91M01S1），仅当"参考货品信息"指交互形态时抄它 |
| `mf-stdweb-qms D06M04S1`（检验项目，2026-12-07 本次） | ve-table + SearchPojo 过滤 | 最新样板：通用分组 + ve-table + 实测高度三件套齐全 |

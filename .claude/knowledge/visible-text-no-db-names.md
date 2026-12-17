# 用户可见文案不得出现表名/字段名

（2026-12-17 确认）凡是**会显示给用户看**的文案，一律用业务语言，不得出现数据库表名、字段名（如 `Wk_WorksheetItem.MachUid`、`Wpt_Code`、`Qms_Mrb` 这类标识）。

## 覆盖范围

后端与前端都要管：

- 后端返回给前端的**提示/说明性数据**：追溯链说明、断链清单（breaches）、区块数据文案、错误 message（`R.fail(...)`）、状态说明等。
- 前端页面上的 label、placeholder、提示语、空态文案。

## 不算违规的位置（不要误改）

- Java/前端代码**注释**里的表名（不显示给用户，反而是有用的定位信息）。
- MyBatis XML、SQL 里的表名字段名（本来就是查询用）。
- 前端 SearchPojo / 接口参数里的 `'Qms_xxx.field'` 格式（接口入参格式，不是显示文案，如 tableTh.vue 的 `$search` 字段白名单）。

## 为什么

现场业务人员看不懂表字段；暴露存储实现也不专业。断链/追溯说明的目的是让人知道**业务上缺了什么**，不是告诉人查哪张表。

## 写法对照（D06M08B1 getTraceCard 实例，2026-12-17 已清理）

| 原文案（违规） | 改后（业务语言） |
|---|---|
| `批次号取自 Wk_WorksheetItem.BatchNo` | `批次号取自工单行批次` |
| `Wpt_Code(WorkOrder/BatchNo)` | `追溯码按工单/批次关联` |
| `未找到加工单（Wk_WorksheetItem.MachUid/Machitemid）` | `未找到加工单（订单明细未关联加工单）` |
| `Wpt_Code 未找到工单/批次对应追溯码` | `未找到工单/批次对应的追溯码` |
| `Wk_WipQty 无过数记录` | `无工序过数记录` |
| `Wk_WorksheetMat 无工单物料记录` | `无工单物料投料记录` |

系统/平台名（如 WPT 报工平台）不算表名，可以保留。

## 动手前检查

- [ ] 写「XX 未找到 / XX 无记录 / 取自 XX」类文案时，字符串里不要拼表名字段名。
- [ ] 改完用 grep 验证：在 Java 文件里搜字符串常量中的表名模式（如 `grep -n '"[^"]*\b\(Qms\|Wk\|Wpt\|App\|Sa\|Sys\|Ci\|Uts\)_[A-Za-z]'`），命中行若不是注释即违规。
- [ ] 注意搜索正则别写漏：`[QWAS]ms?_` 这种写法**匹配不到 `Wk_`/`Wpt_`**（`ms?` 是字面 m），要用 `(Qms|Wk|Wpt|App|Sa|Sys|Ci|Uts)_` 枚举。
- [ ] 追溯/断链类数据会**落库进单据 JSON**（如 tracechainjson/conclusionjson）：改文案只影响新生成的数据，存量单据里的旧文案不会自动变。

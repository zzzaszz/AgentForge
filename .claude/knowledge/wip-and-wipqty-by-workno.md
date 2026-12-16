# WIP 与过数记录以加工单号（WorkUid）为准

## 约定（2026-12-15 用户确认）

涉及 WIP（`Wk_WipNote` / `Wk_WipNoteItem`）与过数记录（`Wk_WipQty`）的关联、汇总、匹配口径时，**一律以加工单号 `WorkUid` 为准，不以各自的 RefNo**。

| 表 | RefNo 含义 | 加工单号字段 |
|---|---|---|
| `Wk_WipNote`（WIP 主表） | WIP 单号 | `WorkUid`（加工单号） |
| `Wk_WipQty`（生产过数表） | 过数单号 | `WorkUid`（加工单号） |

- **加工单号就是 `WorkUid`**（不是 `WorkRefNo`，`WorkRefNo` 是加工单编码）。
- `Wk_WipNote.RefNo` 是 WIP 单号、`Wk_WipQty.RefNo` 是过数单号，二者是各自单据的流水号，**不能拿来互相关联、归集或作为加工单号口径**。
- WIP 与过数记录归到同一张加工单下核对时，关联/分组/过滤/去重都用 `WorkUid`。
- WIP 子表 `Wk_WipNoteItem` 与过数记录之间本身通过 `WipUid` / `WipRowNum` 关联，但跨表按加工单汇总/匹配时仍以 `WorkUid` 为准。

## 落地做法

- SQL 关联、分组、过滤：用 `WorkUid`，不要用 `Wk_WipNote.RefNo` 或 `Wk_WipQty.RefNo` 去 join 对方，也不要用 `WorkRefNo` 当作加工单号口径。
- 报表/列表/汇总口径均按 `WorkUid`。
- 已有查询中 `Wk_WipQty.WorkUid like concat('%', #{workuid}, '%')` 这类按加工单号过滤的写法符合此约定，可照抄。
# ve-table 列表页 / 列设置 / 枚举列

> 触发：写或改 mf-stdweb-* 的列表页、ve-table 列配置、虚拟滚动、弹窗表单、列设置（SetColums）、单元格内嵌下拉时读本文件。
> 来源：原 `~/.claude/CLAUDE.md` 第 2、9、10、12、14 条，2026-09-16 迁移。

---

## 1. ve-table 模板用法（原第 2 条）

生成的表格尽量使用 ve-table：

```vue
<ve-table
  ref="multipleTable"
  rowKeyFieldName="rowKeys"
  :max-height="tableHeight"
  :style="tableStyle"
  is-horizontal-resize
  :columns="columsData"
  :table-data="lst"
  border-x
  border-y
  :border-around="true"
  :columnHiddenOption="{ defaultHiddenColumnKeys: columnHidden }"
  :column-width-resize-option="{ enable: true, minWidth: 50 }"
  :checkbox-option="checkboxOption"
  :virtual-scroll-option="virtualScrollOption"
/>
```

**上面这份配置里两项都不能省，尤其 `:virtual-scroll-option`：**

- **`:virtual-scroll-option` 必须开**，它不是"行多了才需要"的性能选项。
  ve-table 的容器高度只在开启虚拟滚动时取 `max-height`，不开就取内部实测值（初始 0，靠 ResizeObserver 回填 → 0 高度量不出高度 → 自举失败）—— **结果是一行都不显示，整表空白**。
  → 2026-09-24 在 D05M10S1 就栽在这里：这张表只有 7 行，我按"不需要虚拟滚动"的判断把它省了，整表空白，用户第一轮反馈就是"高度有问题，目前无显示内容"。
  → **"业务上不需要"不等于"技术上可以不配"**：这个开关同时控制着容器高度的计算方式。
- `:scroll-width` 传列宽合计或 0 都行（它只影响 `<table>` 的 inline width，主题 CSS 有 `min-width: 100%` 兜底，不会塌缩）。

## 2. ve-table 虚拟滚动 rowKey（原第 9 条）

`rowKeyFieldName` 对应字段必须唯一稳定；数据缺 id 时会导致列宽/行高变化触发 `bodyRowHeightChange` 的 `findIndex=-1` 崩溃（读取 undefined.height）。

规避：为每行补独立 `_key` 字段作 rowKey（id 优先、行号兜底），并把取数接口与行 key 解耦。
注意：后端 SQL 改动必须重新编译才生效。

## 3. mf-stdweb-pms 中 ve-table 与弹窗避坑（参考 D11M16B1 表格 / D11M14S1 弹窗）（原第 10 条）

- **ve-table 高度塌缩为 0**：必须完整复制 `D11M16B1/components/tableList.vue` 的 ve-table 配置（`:max-height="window.innerHeight-160+'px'"` + `:scroll-width` 返回 0 + `:virtual-scroll-option` enable:true 并更新 rowScroll + `rowKeyFieldName="id"`），序号列用 `rowIndex+rowScroll+1`。禁止用 `.ve-table-container{min-height}` 兜底——数据少时会把表格撑高致分页器位置错，删掉又会塌缩为 0，二者不可兼得。
- **首次进入不显示数据（点搜索才出）**：`index.vue` mounted 必须先 `this.bindData()` 再 `$refs.tableList.getColumn()`。
- **分页器位置**：表格高度统一 `window.innerHeight-160`，分页器用 `.flex.j-s.a-c` + Pagination（单子元素靠左，项目惯例，不要改右对齐），page-container 用 `el-row>el-col` 包裹。
- **点击弹出 dialog 后背景/遮罩看不到**（半透明遮罩消失、背景直接透出）：根因待确认（自包含 el-dialog、外层 v-if 均尝试过未完全解决）。当前规避方向：el-dialog 放 index.vue 层包裹、formEdit.vue 只做纯内容组件、显式 `:z-index`，参考 D11M14S1；表格仍用 ve-table（参考 D11M16B1）。【此条待确认后修正】
- **类型编码按名称拼音自动生成**：用项目已有 js-pinyin（`pinyin.setOptions({checkPolyphone:false,charCase:1})` + `pinyin.getFullChars(name)`）；名称变化时若编码为空或为自动生成态则填充，用户手动改编码后设标志停止自动覆盖。

## 4. 批量编辑列表的枚举列：单元格内嵌透明下拉（原第 12 条）

ve-table 批量编辑列表的枚举列（如参数类型/控制类型），用"单元格内嵌透明下拉选择框"实现 input 样式，勿直接放可见 el-select 占满整格。完整实现参考 `SYSM06B1/components/elitem.vue` 的 `renderOverlaySelect` 方法（cfgtype、ctrltype 两列共用）：

- **结构**：外层 div + 透明覆盖层(el-select) + 可见内容层；下层铺一层 `opacity:0`、`z-index:1`、覆盖整格的 el-select（filterable，v-model 绑行字段），选项在 body 弹层显示。视觉上是"文本+角标"，点击即弹出筛选下拉。
- **对齐习惯**：枚举列可见内容"文字水平居中 + 下拉角标右对齐"——文本层 `justify-content:center`，左右各留约 18px（`padding:0 18px`，长文本加 ellipsis）避免与右侧角标重叠；角标用 `position:absolute; right:4px; top:50%; transform:translateY(-50%)` 贴格子右缘垂直居中；不要用 `space-between`（会把文字顶到左侧）。
- **坑**：透明覆盖层(z-index:1)会拦截物理点击，若未命中其内部 el-select（el-select 常因 `.wpselect` `z-index:-1` 压在层下），点击无反应、下拉打不开。规避：必须在外层 div 挂 `on-click`，统一 `document.getElementById(id).click()` 程序化触发（el-select 根 `@click.stop=toggleMenu`，物理点击能命中它时自会 stop，不会双重开关）；id 用 `column.field+"_"+row.rowKeys`（rowKeys 每行唯一且 watcher 先于首次渲染赋好；勿用 rownum，移动/删除后不稳）。
- **显示值要映射 label**（`cfgTypeList=[{label:'系统',value:0}...]`，`selectLabel(val,list)` 取值转文案），data 里存数值；选项 el-option label/value 分离。多个枚举列复用同一 `renderOverlaySelect(row,column,list)`。
- **固定枚举**（如 cfgtype 0/1/2）不要加 `allow-create`，避免把用户输入文本当脏字符串入库；需要筛选才加 filterable。
- 依赖 `@/styles/mycustom.scss` 的 `.wpselect`、`.writePacksn`（箭头样式）、`.textlinethrough`（作废划线）。
- **保存剥离 rowKeys 必须克隆行后删**（`Object.assign({},row)` 再 `$delete rowKeys`），勿直接删原行——保存失败时原行 rowKeys 丢失会破坏下拉/勾选。
- 该列不要设 `edit:true`，下拉填充/剪贴板只作用到 cfgname/cfgkey/cfgvalue/cfgoption 等可编辑文本列。

## 5. 列表"列设置"（SetColums）（参考 D11M16B1 / D11M19B1 列表，2026-09 实测）（原第 14 条）

- **`<SetColums>` 是全局组件**，由平台库 `@inksyun/webcomp` 提供（main.js: `import { install } from "@inksyun/webcomp"; Vue.use(install)`），标签必须写 `<SetColums>`（大写 C），listHeader.vue 里**不需要 import、不需要 components 注册**。不要 import `@/components/Setcolums`——那是本地旧版，只有少数老页面（D11M06B1、D11M03B1、EditGroupBtns）在用；混用会让两套行为不一致。
- **生效链路**：弹窗内改动只落在副本上 → 点"保存"由组件发请求 → `$emit("bindData")` → listHeader 转发 `@bindColumn` → index.vue `$refs.tableList.getColumn()` → 重拉配置 → initTable 重建列。组件的 `bindData()` 里是 `JSON.parse(JSON.stringify(this.tableForm))` **深拷贝**，所以**只拨开关不点保存不会生效**；也不要写 `watch("tableForm.item")` 之类的本地监听去"实时生效"，`tableForm.item` 根本不会被改，那是死代码。
- **两套保存接口不能混**（2026-11-26 D06M13B2~B5 抽屉页签实测，踩坑）：
  - **全局 `<SetColums>`（webcomp）**：个人设置 POST `/system/SYSM07B24/save`（组件内 `userParamApi`），重置走 `/SYSM07B24/deleteByCode`；"保存默认格式 / 租户默认"仍走 SYSM07B9。
  - **本地 `@/components/Setcolums/index.vue`**：只走 `/system/SYSM07B9/saveByCode`。
  - 页面的列初始化若走 `$initColumns`（`src/utils/getcolumn.js`，读 **SYSM07B6 元数据 + SYSM07B24 用户设置**），**必须用全局 `<SetColums>`**。误 import 本地旧组件时保存到 SYSM07B9，`$initColumns` 永远读不到，表现为"点保存成功、列设置不生效"。
  - 判断页面属于哪套：看 `getColumn` 里是 `$initColumns(...)`（新）还是 `/system/SYSM07B9/getBillEntityByCode`（旧）。
- **表格上手拖的列宽要带进列设置**：ve-table 拖拽后的宽度只存在子组件 `$refs.tableList.colgroups[i]._columnResizeWidth`，不会回写列配置。打开列设置前先同步：`colgroups` 里按 `key` 取 `_columnResizeWidth`，写回 `tableForm.item[].minwidth` 再传给 `<SetColums>`，否则弹窗里显示的还是旧宽度（2026-11-26 D06M13B1 抽屉实现）。
- **initTable 里隐藏列要直接不 push 进 customData**（`if (!item.displaymark) { columnHidden.push(...); return; }`），不要只依赖 `:columnHiddenOption`：ve-table 的 `defaultHiddenColumnKeys` 只在 `initColumns()` 里读一次，而 `initColumns()` 仅在 columns prop 变化时调用（`node_modules/vue-easytable/packages/ve-table/src/index.jsx:979`），且该数组为**空数组时不重置** hiddenColumns。参考 `D05M05M2/components/tableTh.vue` 对动态工序列的处理（displaymark=0 直接 return）。
- **动态列**（按后端配置/字典生成的列，如 D11M19B1 的资料类型列、D05M05M2 的工序列）要能进列设置并被记住，必须**在调用 `$getColumn` 之前就并进本地列配置**（itemcode 用业务码，如 typecode），不能等 `$getColumn` 返回后再插：`src/utils/getcolumn.js` 的 `mergeColumnData` 按 itemcode 在后端配置与本地配置间对齐——后端独有的列会被丢弃、本地独有的列被追加到末尾、顺序以后端保存的顺序为准。只在返回后插入的动态列永远匹配不上后端存的 displaymark/minwidth，每次刷新都会退回默认显示。

---

## 6. ve-table 单元格内嵌可编辑控件（下拉 / 时间 / 编辑框）（2026-09-24 D05M10S1 实测全线踩坑）

> 场景：表格每个单元格都是可编辑控件（日类型下拉、首班/末班时间、班次数与工时、备注），且行数据之间要联动（改时间自动算工时）。

### ① 整表不可见 = 容器高度塌缩为 0

根因在 ve-table 的 `tableContainerStyle()` 两个分支：

```js
if (this.isVirtualScroll) {
  tableContainerHeight = maxHeight;      // 开了虚拟滚动：容器高度 = max-height，确定值
} else {
  tableContainerHeight = this.tableHeight; // 没开：取内部实测高度，初始就是 0
}
```

`tableHeight` 初始值 `0`，靠 ResizeObserver 回填——**高度为 0 的容器量不出内容高度，自举失败，整张表永远不显示**。

- 规避：必须开 `:virtual-scroll-option="{ enable: true, scrolling: ({ startRowIndex }) => this.rowScroll = startRowIndex }"`，并配 `rowKeyFieldName`。
- **附带坑**：开了虚拟滚动后 `max-height` 会被**直接当成容器高度**。别给 `window.innerHeight - 300` 这种，表格只有几行时下方会空一大块；按「表头 + 行数 × 行高 + 合计行」给贴合的值（如 7 行表给 320px），窗口矮时再收窄。

### ② `:scroll-width` 传 0 不会导致塌缩

它只作为 `<table>` 的 inline width，主题 CSS 有 `min-width: 100%` 兜底。需要窄屏横向滚动就传列宽合计（`min-width:100%` 保证宽屏仍拉满）。

### ③ 改行数据后单元格不刷新——**别用 `keynum += 1` 重建整表**

- `renderBodyCell` 返回的是**静态 vnode**；ve-table 只 watch `tableData` 的**引用**（非 deep），改 row 字段不会重新渲染单元格。
- 重建整表会**销毁正在打开的下拉/时间面板**。典型症状：时间面板 spinner 滚一格就实时 emit 一次 input → 触发联动重算 → 重建 → 面板立刻消失（表现为"滚一格就没了"）。
- **正确做法**：把单元格内容做成响应式子组件（`props: { row, field }`，render 里读 `row[field]`），数据一变它自己刷，表格完全不用重建：

```js
const TextCell = {
  props: { row: { type: Object, required: true }, field: { type: String, required: true } },
  render(h) { return <span>{this.row[this.field]}</span>; },
};
```

### ④ `clearable` 默认 true——透明覆盖层里点得到那个看不见的 ×

- 症状：点单元格右侧 → **值被清空，且下拉/面板打不开**。
- 根因：`el-date/time-picker` 的 `clearable` **默认 true**，input 右侧有清除按钮；因为覆盖层是 `opacity:0`，用户看不见它。清除按钮带 `@click.stop`，事件不冒泡，外层 div 的 on-click 不触发 → 拿不到 focus、面板打不开。
- 规避：`clearable={false}`。

### ⑤ 触发元素**不能**用 0 尺寸（`width:0;height:0`）

- 症状：面板能弹出，但**滚轮无效、拖不动滚动条、点一下就关**。
- 根因：popper 拿触发元素的矩形算定位、边界检测和"是否点在面板内"的判定，0×0 时全部失真（`time-spinner` 用 `el-scrollbar`，滚动全靠 JS 处理 wrap 上的事件，判定失效就全废）。
- 做法：让触发元素**有真实尺寸**——`opacity:0` 的透明覆盖层铺满整格，里面放 `width:100%;height:100%` 的控件。
- 隐藏控件的容器要**绝对定位**脱离布局流（`position:absolute;left:0;top:0;width:100%;height:100%`）。否则控件被 `focus()` 后内部 input/图标撑开容器，撑动 flex 行把同行角标挤走且不恢复。
- 面板加 `appendToBody={true}`，避免被表格滚动容器裁剪。

### ⑥ 面板挂在 body 上，scoped 样式命不中它

`appendToBody` 的面板是 body 的子元素，**没有 `data-v-xxx` 祖先**，scoped 里的 `::v-deep` 对它无效。要给它加样式（如提高 z-index 防被页面元素压住）必须：

```js
// 模板：popper-class="week-time-popper"
// 文件里另开一个【非 scoped】style 块
<style lang="scss">
.week-time-popper { z-index: 3000 !important; }  // !important 才能盖过 element-ui 的 inline z-index
</style>
```

### ⑦ 角标（展开指示）的标准做法

绝对定位钉在格子右缘垂直居中，`pointer-events:none` 不接事件；点击统一由**外层 div 挂 on-click**程序化唤起（el-select 用 `el.click()`，el-date/time-picker 用 `el.focus()`）；id 用 `列field + "_" + 行唯一值`。

```jsx
<i class="writePacksn el-icon-time"
   style="position:absolute;right:4px;top:50%;transform:translateY(-50%);z-index:2;pointer-events:none;" />
```

### ⑧ `edit: true` 与 `renderBodyCell` 可以共存

ve-table 的编辑器是**独立浮层**（`EditInput` 绝对定位在表格容器上，不在 td 内），所以列上同时写 `edit: true` 和 `renderBodyCell` 不冲突：平时显示 renderBodyCell 的内容，双击时浮层输入框盖上来。配合：

```js
editOption: {
  cellValueChange: ({ row, column, changeValue }) => { /* changeValue 是字符串，转成目标类型 */ },
  // beforeCellValueChange 返回 false 可阻止写入
}
```

### ⑨ rowKeyFieldName 直接用现成的业务唯一字段

固定行数的表（周历一周 7 行）直接 `rowKeyFieldName="weekday"` 即可，不必再往行数据里塞 `rowKeys`。

### ⑩ 表格内元素由 ve-table 子组件渲染，scoped 样式要 `::v-deep`

`[data-v-x] .cls` 能命中 ve-table 根元素（继承父组件 scopeId）内的后代；直接写 `.cls` 不生效。单元格左右留白交给覆盖层/文字层控制时，把 td 的 padding 一起改掉（`::v-deep .ve-table-body-td { padding: 2px 0 }`）。

---

## 7. 【标准】单元格可编辑的 ve-table ——**下次直接照这套做**

> 2026-09-24 定标（D05M10S1 周历规则）。凡「一张小表、每格都要能改、格与格之间还要联动」的场景，一律用这套，不要重新发明。
> **参考实现（完整可运行）**：`0-Web_Code\mf-vue2\mfomsweb\mf-stdweb-manu\src\views\modules\D05\D05M10S1\components\weekTable.vue`

### 视觉 / 交互规范

| 单元格类型 | 平时显示 | 怎么编辑 |
|---|---|---|
| 文本、数字 | 纯文本（居中/左对齐） | **双击** → ve-table 内置输入框浮层 |
| 枚举、时间、日期 | 纯文本 + **右缘蓝色角标** | **点格子任意处** → 唤起下拉/时间面板 |

- 角标：`writePacksn` + 对应图标（`el-icon-arrow-down` / `el-icon-time` / `el-icon-date`），绝对定位钉在右缘垂直居中，`pointer-events:none`
- 表格底部：`footer-data` + `fixed-footer` 做合计行
- 表格下方：一行 legend 放合计数字、操作按钮和说明文字
- 下拉填充（`cell-autofill-option`）默认开，行标识列禁止填充

### ve-table 属性骨架（照抄）

```html
<ve-table
  ref="tableList"
  rowKeyFieldName="<业务唯一字段>"       <!-- 如 weekday，不必另造 rowKeys -->
  :max-height="tableMaxHeight"           <!-- ⚠ 开虚拟滚动后它就是容器高度，给贴合值，别给 100vh-300 -->
  :scroll-width="tableMinWidth"           <!-- 列宽合计 -->
  is-horizontal-resize
  :fixed-header="true"
  :columns="columsData"
  :table-data="lst"
  border-x
  border-y
  :border-around="true"
  :footer-data="footerData"
  :fixed-footer="true"
  :column-width-resize-option="{ enable: true, minWidth: 50 }"
  :virtual-scroll-option="virtualScrollOption"   <!-- ⚠ 必须，否则整表不可见 -->
  :cellSelectionOption="{ enable: true }"
  :edit-option="editOption"
  :cell-autofill-option="cellAutofillOption"
/>
```

### data 骨架

```js
rowScroll: 0,
virtualScrollOption: {                                     // 见第 6 节 ①
  enable: true,
  scrolling: ({ startRowIndex }) => { this.rowScroll = startRowIndex; },
},
editOption: {                                              // 双击编辑：编辑框给的是字符串
  cellValueChange: ({ row, column, changeValue }) => {
    if (column.field == "shiftcount") row.shiftcount = this.toNumber(changeValue, 0, 3);
  },
},
cellAutofillOption: {
  directionX: true,
  directionY: true,
  beforeAutofill: ({ sourceSelectionData }) =>
    this.fillKey(sourceSelectionData) != "<行唯一字段>",    // 行标识列禁止填充
  afterAutofill: ({ sourceSelectionData, targetSelectionData }) => { /* 需要联动的列在这里重算 */ },
},
```

### 单元格渲染器（三种，按列选用）

```js
// 1) 文本 / 数字：双击编辑。⚠ 不要用重建表格来刷新，见第 6 节 ③
{
  field: "shiftcount", key: "shiftcount", title: "班次数", width: 110, align: "center",
  edit: true,
  renderBodyCell: ({ row, column }, h) => <TextCell row={row} field={column.field} />,
}

// 2) 枚举（下拉）
renderBodyCell: ({ row, column }, h) =>
  this.renderOverlayCell({ row, column }, {
    icon: "el-icon-arrow-down",
    trigger: "click",
    render: (id) => (
      <el-select class="wpselect" style="width:100%;height:100%;" size="mini" id={id}
        v-model={row[column.field]} on-change={(val) => this.changeXxx(row, val)}>
        {this.xxxList.map((it, i) => <el-option key={i} label={it.label} value={it.value} />)}
      </el-select>
    ),
  }),

// 3) 时间 / 日期（同结构，触发器换成 focus）
renderBodyCell: ({ row, column }, h) =>
  this.renderOverlayCell({ row, column }, {
    icon: "el-icon-time",
    trigger: "focus",
    render: (id) => (
      <el-time-picker style="width:100%;height:100%;" size="small" id={id}
        value={row[column.field]} valueFormat="HH:mm" format="HH:mm"
        clearable={false}                 /* ⚠ 必须，见第 6 节 ④ */
        appendToBody={true}
        popperClass="week-time-popper"    /* ⚠ 配合非 scoped 样式提层级 */
        on-input={(val) => this.changeTime(row, column.field, val)} />
    ),
  }),
```

### renderOverlayCell / openCellEditor（照抄，只换图标和 trigger）

```js
// 透明覆盖层铺满整格 + 文字居中 + 角标右缘垂直居中不接事件
// 覆盖层会挡住物理点击，故外层 div 统一挂 on-click 程序化唤起
renderOverlayCell({ row, column }, cfg) {
  var id = column.field + "_" + row.<行唯一字段>;
  return (
    <div style="position:relative;height:100%;box-sizing:border-box;"
      on-click={() => this.openCellEditor(id, cfg.trigger)}>
      <div style="position:absolute;top:0;left:0;width:100%;height:100%;opacity:0;z-index:1;">
        {cfg.render(id)}
      </div>
      <div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;padding:0 18px;box-sizing:border-box;">
        <span style="overflow:hidden;white-space:nowrap;text-overflow:ellipsis;">
          <TextCell row={row} field={column.field} />
        </span>
      </div>
      <i class={"writePacksn " + cfg.icon}
        style="position:absolute;right:4px;top:50%;transform:translateY(-50%);z-index:2;pointer-events:none;font-weight:bold;font-size:14px;" />
    </div>
  );
},
// el-select 用 click()，el-date/time-picker 用 focus()
openCellEditor(id, method) {
  var el = document.getElementById(id);
  if (!el) return;
  method == "focus" ? el.focus() : el.click();
},
```

### 必备的两个响应式单元格组件（放在 SFC 的 `<script>` 顶部、`export default` 之前）

```js
// 文本：行数据被间接改动（联动重算 / 下拉填充）时自己刷新，绝不重建表格
const TextCell = {
  props: { row: { type: Object, required: true }, field: { type: String, required: true } },
  render(h) { return <span>{this.row[this.field]}</span>; },
};
// 状态标签之类同理，做成组件而不是渲染函数
```

### 样式骨架

```scss
<style lang="scss" scoped>
@import "@/styles/mycustom.scss";              // 提供 .wpselect / .writePacksn
::v-deep .ve-table-body-td { padding: 2px 0; }  // 左右留白交给覆盖层/文字层
::v-deep .ve-table-footer-td { padding: 4px; }
</style>

<!-- 面板样式：必须非 scoped（面板 appendToBody 后没有 data-v 祖先） -->
<style lang="scss">
.week-time-popper { z-index: 3000 !important; }
</style>
```

### 落地检查清单

- [ ] `:virtual-scroll-option` 开了（否则整表空白）
- [ ] `max-height` 按「表头 + 行数 × 行高 + 合计行」给的贴合值
- [ ] `rowKeyFieldName` 用的是行内唯一且稳定的业务字段
- [ ] 时间/日期选择器有 `clearable={false}`
- [ ] 隐藏控件有真实尺寸（`opacity:0` 覆盖层），没有用 `width:0;height:0`
- [ ] 面板有 `appendToBody` + `popper-class`，且样式在**非 scoped** 块里
- [ ] 单元格内容用 `TextCell` 之类的响应式组件，**全文没有 `keynum += 1` 重建表格**
- [ ] 值变化后不需要刷新别处时，不要动 `columns` / `table-data` 的引用

---

## 8. 内嵌控件的列**不能开 `overflow`（ellipsis）**——点击后整格上移、文字上半截被裁（2026-10-06 D11M22B1 实测）

> 现象：单元格里嵌了下拉控件的列（§4 的透明覆盖层枚举列、§7 的可编辑列），**点击展开时整格内容整体上移**，文字上半截被裁掉，且**不会自行复位**。
> 极易误判成"下拉样式问题"或"popper 定位问题"——**和下拉组件本身无关**，换成可见 el-select 一样复现。

### 根因：`overflow: hidden` 同时是一个可编程滚动容器

列配置写了 `overflow: 1`，ve-table 会把该格内容再包一层（`ve-table/src/body/body-td.jsx`）：

```html
<span class="ve-table-body-td-span-ellipsis" style="-webkit-line-clamp:1;"> …格子内容… </span>
```

对应 CSS（`vue-easytable/libs/theme-default/ve-table.css`，`.ve-table-body-td .ve-table-body-td-span-ellipsis`）：

```css
overflow: hidden;
display: -webkit-box;
-webkit-box-orient: vertical;
```

于是：

1. 点击格子 → 外层 div 程序化 `document.getElementById(id).click()`（§4 的唤起机制）；
2. el-select 的 `toggleMenu()` 内部会 `this.$refs.input.focus()`（`element-ui/packages/select/src/select.vue`）；
3. 浏览器要把刚获得焦点的 input 滚进可视区，**最近的滚动祖先恰好是这个 `overflow:hidden` 的 line-clamp 盒**（`overflow:hidden` 的元素 `scrollTop` 可写、可被 `scrollIntoView` 滚动，不只是"裁剪"）；
4. 它被滚动 → 整格内容上移 → 被自身 `overflow:hidden` 裁掉上半截 → `scrollTop` 停在那儿，**不复位**。

只"点击那一刻"出现、且与用什么下拉组件无关，就是因为触发点是 **focus**，不是渲染。

### 规避

- 该列 `overflow` 写 `0`，不要 `1`。文字省略交给可见内容层自己做（`overflow:hidden;white-space:nowrap;text-overflow:ellipsis`）。
- 再加一道兜底：`initTable` 里对内嵌控件的列**强制**关掉 ellipsis，防止列设置（SetColums）或后端元数据（CiMetaData，见 §5）把 `overflow` 又打开：

```js
const NO_ELLIPSIS_COLUMNS = ["softwarename", "status"];
// initTable 内
ellipsis: item.overflow && NO_ELLIPSIS_COLUMNS.indexOf(item.itemcode) == -1 ? { showTitle: true } : false,
```

- 代价：该列失去 ve-table 的 `title` 悬停提示（影响很小）。

### 配套：单元格垂直居中

同一格往往还有"行盒撑高"这个相邻问题——ve-table 主题里 `tr.ve-table-body-tr { height: 40px }`、`td.ve-table-body-td { height: inherit; overflow: hidden }`，而 el-select 是 inline-block、按 `vertical-align: baseline` 对齐会产生比控件本身更高的行盒，超出部分同样被裁。加上：

```scss
::v-deep .ve-table-body-td {
  padding: 2px 0;
  vertical-align: middle;   /* 表格单元格用 vertical-align 控制内容在行内垂直居中 */
}
```

**排查顺序**：先看该列 `overflow` 是否开着（本节 · `scrollTop` 位移），再看行盒是否被撑高（vertical-align）。两者都表现为"文字被裁"，但成因和修法不同。

---

## 9. 表格高度两坑：主列表贴不到视口底 / 弹窗固定 max-height 空白行·高度跳变·底部溢出——**高度一律 DOM 实测，不写死扣除值**（2026-12-01 mf-indweb-pcb D05M07B1PCB 实测）

> 参考实现：`0-Web_Code\mf-vue2\mfomsweb\mf-indweb-pcb\src\views\modules\D05\D05M07B1PCB\` 下 `components/tableTh.vue`（fitTableHeight）、`index.vue`（fitPageHeight）、`components/quickDialog.vue`（fitQuickTableHeight）。
> 共同教训：**凡是按「视口减固定像素」推算的高度，换部署形态必失效**——高度永远在 mounted 后实测 DOM 位置，不要算顶栏账。

### ① 主列表高度贴不到视口底 / 分页器不可见——固定扣除值随部署形态失效

- **现象**：主列表 max-height 按 `window.innerHeight - 固定值` 推算（先后试过 -160/-185/-230），分页器要么被盖住、要么列表底部离视口底留一大段空白；每换一个环境数字就失效，反复调都对不齐。
- **根因**：推算式里扣除的「顶栏实高、微前端主应用头部、主应用底部 tab 37px」**全部随部署形态变化**——同一页面在微前端（有 37px 底部 tab）和独立部署 dist（无 tab）里表现不同，顶栏结构（两行下拉 vs 一行）也会变。§3 的 `window.innerHeight-160`、WIP 老页面 D05M05P2 的 `calc(100vh - 105px - 37px)` 都是「在它们的环境里恰好对」的写死值，**跨环境复用页面时不能照抄**，要按本节实测法改写。
- **解法**（DOM 实测，自适应一切环境）：mounted 里 `$nextTick` 实测 + `resize` 监听（beforeDestroy 移除）：

```js
mounted() {
  this.$nextTick(() => { this.fitTableHeight(); });
  window.addEventListener("resize", this.fitTableHeight);
},
beforeDestroy() {
  window.removeEventListener("resize", this.fitTableHeight);
},
```

```js
// 表格 max-height：视口 - 表格顶部真实位置 - 分页行约36 - 余量4
// ref 挂在组件上（$refs.tableTh 是 ve-table 组件），量 $el
fitTableHeight() {
  var el = this.$refs.tableTh;
  if (!el || !el.$el) return;
  var h = window.innerHeight - el.$el.getBoundingClientRect().top - 40;
  this.tableMaxHeightPx = h > 300 ? h : 300;   // data 初始兜底 600
}
```

```js
// page-container / 左右面板同法：视口 - 容器顶部真实位置 - 余量4
// ref 挂在普通元素上，直接量
fitPageHeight() {
  var el = this.$refs.pageContainer;
  if (!el) return;
  var h = window.innerHeight - el.getBoundingClientRect().top - 4;
  this.pageHeight = h > 300 ? h : 300;
}
```

- 当前部署形态主应用底部无 tab，故不扣 37；**若在有底部 tab 的微前端环境用，把 40 改成 77（37+40）**——只需改这一处常量，实测框架不变。
- **分支判定先看主应用，别凭上次印象抄**（2026-12-05 D91M01B1Mat 第二次返工教训）：标准版主应用 `web3/mf-omsweb` 布局是 NavBar + TagsView（顶部页签）+ AppMain，**无底部 tab**，标准版页面一律用 40/4；77/41 的「有 tab」口径来自行业版 mf-indweb-pcb 实测环境。879c47c 曾把 77/41 错套到标准版 D91M01B1Mat，分页器悬空 41px。抄常量前先确认目标页面挂在哪个主应用下。
- **配套坑**：按「表头 + 首行 offsetHeight」实测时，若首行恰好是单行文本，其他多行文本的行会更高、实测值偏小——必须配合下面 ② 的 ellipsis 固定行高，实测才准。

### ①-补 左侧分组树列表页：容器/分组树/表格三处高度一次实测派生——**「分组高度」照抄本节**（2026-12-05 mf-stdweb-goods D91M01B1/D91M01B1Mat 实测）

> 参考实现：`0-Web_Code\mf-vue2\mfomsweb\mf-stdweb-goods\src\views\modules\D91\D91M01B1Mat\index.vue`（树上方带关键字搜索框，扣 78）、`D91M01B1\index.vue`（无搜索框，扣 34）。列表页带左侧分组树时，高度按本节照抄。

- **现象**：分组树写死 `height: 80vh`、容器写死 `calc(100vh - 105px - 37px)`，树未贴到页面最下方，树底与视口底之间留一段空白——vh/calc 写死值既不扣树上方实际占位（导航+页签+ListHeader+分组标题），也不随容器联动，两套写死口径互不一致。
- **解法**：index.vue 一处 `fitPageHeight` 实测，派生容器与树两个高度（mounted `$nextTick` 首测 + `resize` 监听、beforeDestroy 移除；高度与树数据无关，不等异步加载）：

```js
// 容器（含分组树+表格+分页器）：视口 - 容器顶部真实位置 - 余量4（标准版无底部tab，不扣37）
fitPageHeight() {
  var el = this.$refs.pageContainer;
  if (!el) return;
  var h = window.innerHeight - el.getBoundingClientRect().top - 4;
  this.pageHeight = h > 300 ? h : 300;
  var th = this.pageHeight - 34;   // 树上方仅分组标题30+余量4 → 扣34（D91M01B1）
  //                                树上方还有关键字搜索框44 → 扣78（30+44+4，D91M01B1Mat）
  this.treeHeight = th > 300 ? th : 300;
},
```

```html
<div class="page-container" ref="pageContainer" :style="{ height: pageHeight + 'px' }">
...
<el-tree :style="{ fontSize: '14px', height: treeHeight + 'px', overflow: 'auto', width: '100%' }">
```

- **配套两件**：① 表格 max-height 用 §9① 的 `fitTableHeight`（视口 - 表格顶部 - 40），三处口径一致（分页行36+余量4）；② CSS 里配套的写死 `height: calc(100vh - ...)` 一并删除，高度改由 `:style` 接管，避免双写冲突。

### ② 弹窗列表固定 max-height：空白行 / 高度跳变 / 底部溢出——三件套缺一不可

- **现象 A**：数据不满每页条数时，固定 max-height（380）底部多出空白占位行（开虚拟滚动后容器高度 = max-height，§6①，内容不满全是空白）。
- **现象 B**：为修 A 改成「按实际行数收敛 max-height」后，搜索结果只有 2 条时表格跟着变短、高度跳变——业务要求固定显示一页（10 条）的高度。
- **现象 C**：固定为「表头高 + 10×首行行高」后，长文本列（长货品规格/名称）自动换行撑高行至 2-3 行，10 行实际内容高远超固定值，**表格底部溢出弹窗**——ve-table 虚拟滚动按固定行高算 viewport，行高不齐时 max-height 管不住实际渲染高度。
- **解法**（三件套，缺一不可）：

1. **max-height 固定为「表头高 + 每页条数 × 行高」**：DOM 实测并缓存，不随 `list.length` 收缩。数据渲染后 `$nextTick` 调用：

```js
// data: quickMaxHeight: 380, quickRowH: 0, quickHeaderH: 0   // 后两个是实测缓存
fitQuickTableHeight() {
  var table = this.$refs.tableTh;
  if (!table || !table.$el) return;
  var firstRow = table.$el.querySelector(".ve-table-body-tr");
  var header = table.$el.querySelector(".ve-table-header");
  if (firstRow) this.quickRowH = firstRow.offsetHeight || 31;
  if (header) this.quickHeaderH = header.offsetHeight || 40;
  if (!this.quickRowH) { this.quickMaxHeight = 380; return; }  // 空数据沿用上次缓存，无缓存兜底 380
  this.quickMaxHeight = (this.quickHeaderH || 40) + 10 * this.quickRowH + 2;  // 10 = PageSize
}
```

2. **长文本列按列配置开 ellipsis**（与主列表 initTable 同款）——行高恒定单行，超出省略号 + title 悬停提示，固定高度才准：

```js
ellipsis: item.overflow ? { showTitle: true } : false,
```

3. **数据超过每页条数时表格内部滚动**（max-height 天然兜底，不用额外处理）。

> 与 §8 不矛盾：§8 禁 ellipsis 的是**单元格内嵌可编辑控件**的列（防整格上移）；纯展示的长文本列照开 ellipsis，两位列配置互不影响。

### ③ 抽屉/弹窗内页签内容区：flex 嵌套滚动链——**「百分比套百分比」必被长内容撑开**（2026-12-07 mf-stdweb-qms D06M13B1 8D 抽屉实测）

> 参考实现：`0-Web_Code\mf-vue2\mfomsweb\mf-stdweb-qms\src\views\modules\D06\D06M13B1\components\drawFormEdit.vue`。抽屉/弹窗内带页签切换的内容区高度问题照抄本节 ③~⑥。

- **现象**：抽屉顶部新增步骤进度条后，长内容时**页面出现整页滚动条、头部区域被顶出视口裁切**，内容区的 `overflow-y: auto` 始终不触发。
- **根因**：「百分比套百分比」的嵌套链——外层 `flex: 1`（**未设 `min-height: 0`**，flex 子项默认 `min-height: auto`，会被内容撑开）→ 中层 `height: 96%` → 内层 `height: calc(100% - 57px)`。长内容把整条链**从内往外撑开**，链上没有任何一层真正被约束，滚动漏到页面级。
- **解法**（照抄）：**滚动收敛在最内层内容区，祖先链每层解除「可被内容撑开」**：

```scss
.xsBody { flex: 1; min-height: 0; }     // 关键：不设 min-height:0 会被长内容撑开
.outer-div { height: 96%; display: flex; flex-direction: column; }
.header { flex-shrink: 0; }              // 页签条不压缩
.tab-content { flex: 1; min-height: 0; overflow-y: auto; }   // 唯一滚动点
```

### ④ flex 派生高度不进 Vue 响应式——子组件表格高度要**实测下传**（2026-12-07 同日实测）

- **现象**：子页签表格写死 `window.innerHeight - 400`，抽屉头部增减（加进度条/压缩边距）后立即失准；改用 computed 引用 `$refs` 也不行——clientHeight 不是响应式数据，**computed 引用 `$refs` 只会求值一次缓存**。
- **解法**：data 放 `tabContentH: 0`，实测后赋值，**三个时机都要调**（mounted、切页签 watch、window resize + beforeDestroy 移除）：

```js
// data: tabContentH: 0
mounted() {
  this.measureTabContent();
  window.addEventListener("resize", this.measureTabContent);
},
beforeDestroy() {
  window.removeEventListener("resize", this.measureTabContent);
},
// 切页签 watch 里：this.$nextTick(this.measureTabContent)
measureTabContent() {
  this.$nextTick(() => {
    var el = this.$refs.tabContent;
    if (el) this.tabContentH = el.clientHeight;
  });
},
```

```js
// 模板：:content-height="tabContentH" 传给子组件
// 子组件内：无实测值时退回原视口扣除兜底
this.tableMaxHeight = Number(this.contentHeight) - 76;   // 76 = 容器上下 padding 40 + 工具栏行高约 32
```

- **扣除必须 ≥ 实际占用**（2026-12-07 实测更正：46→76）：扣除小于实际占用时表格比包裹层高，包裹层 `overflow: auto` 会再出一条纵向滚动条。
- **v-show 场景 ref 放置点**：ref 必须放在**所有页签共用的外层容器**（始终可见），v-show 隐藏的是内层子块——ref 放在 v-show 的子块上，隐藏时 `clientHeight = 0`，量不到值。

### ⑤ 页签横线不贴合页签下划线——**header 不写死高度，float 靠 overflow:hidden 清**（2026-12-07 同日实测）

- **现象**：页签条下方的全宽横线与激活项的蓝色下划线脱节，不在同一条线上。
- **根因**：`.header` 写死 `height: 42px`（border-bottom 画在固定 42px 处），而页签 li 用 `float: left` **不撑起 ul 高度**，横线与 li 实际底边脱节。
- **解法**（照抄）：`.header` **去掉固定高度**（保留 `flex-shrink: 0` + `border-bottom` + `margin-bottom`），`ul.tab-tilte` 加 `overflow: hidden` 清除 float、由页签行自身撑起高度——header 底边 = 页签行底边，全宽灰线与激活项蓝色下划线（`border-bottom: 2px`）重合为同一条线，该口径对 li 内部行高变化鲁棒：

```scss
.header { /* 去掉写死的 height: 42px，保留 flex-shrink:0 + border-bottom + margin-bottom */ }
ul.tab-tilte { overflow: hidden; }   // 清除 li 的 float，由页签行自身撑起 header 高度
```

### ⑥ 抽屉/弹窗内新增头部元素的净高控制——**单行紧凑 + 从别处省回等量高度**（2026-12-07 同日实测）

- **做法**：抽屉/弹窗里新增头部元素时，做「单行紧凑」并从既有区域省回等量高度，让净占高趋近 0。本次实例：步骤进度条 8 格做成**单行**（Dn+名称+状态一行，`white-space: nowrap` + `overflow: hidden` + `text-overflow: ellipsis`，约 30px），同时收紧概要行 xsInfo 边距（margin 15→8、padding 16→10，省回 26px），**净占高约 8px**——1080 视口下详情内容仍一页放得下、不出现滚动条。
- 小屏超出时由 ③ 的 flex 链在 tab-content 内部滚动，**不要回退成整页滚动**。

### ⑦ 行少表格去空白：可见容器可删虚拟滚动，**v-show 隐藏页签内的表必须保留 + max-height 给贴合值**（2026-12-07 一日两坑）

- **现象 A（上午）**：开虚拟滚动（`virtual-scroll-option enable: true`）+ max-height，1 行数据的表格下方大片空白；包裹 div（`flex: 1` + `overflow: auto`）与表格高度不匹配时出现双滚动条。根因：虚拟滚动下 **max-height 语义从「上限」变成「占位高度」**，行数再少也按 max-height 占满（§6① 机制）。
- **现象 B（下午，回坑）**：按 A 的思路把抽屉 5 个子表的虚拟滚动删了 → 整表 `height: 0px` 塌缩不可见（`ve-table-container` style `max-height: 503px; height: 0px`，数据在 DOM 里但容器为 0）。根因正是 §7①：**不开虚拟滚动时容器高度取内部实测值（初始 0 靠 ResizeObserver 自举），而表格在 v-show 隐藏页签里首次渲染，0 高度量不出内容高度，自举失败**。
- **判定先问一个问题：这张表所在容器是 v-show 隐藏的页签面板吗？**
  - **不是**（普通列表页、始终可见的容器）：行数少的表可以删虚拟滚动，max-height 恢复「上限」语义；rowScroll 保留恒 0 即可。
  - **是**（抽屉/弹窗的 v-show 页签，如 D06M13B1 八个页签的子表）：**虚拟滚动绝不能删**——删了必踩 §7① 塌缩。去空白的正确解法是给 max-height **贴合值**：占位高度 ≈ 内容高度，行少时自然无空白、行多时内部滚动。可照抄公式：
    ```js
    var avail = container - 76;                        // 页签内容区实测高 - 内边距40 + 工具栏行高
    var fit = 46 + (this.lst || []).length * 38 + 12;  // 表头46 + 行数×行高38 + 余量12
    var h = Math.min(avail, fit);
    if (h < 120) { h = 120; }                          // 空表也要露出表头与空态提示
    return h + "px";
    ```
    依赖 `this.lst`（响应式），行数增减自动重算。行高 38 是 ellipsis 单行默认值；**列会自动换行的表不适用**（行高不齐，见 §6② 现象 C）。
- **教训**：§7① 与本条是一对约束——虚拟滚动开关同时控制「容器高度算法」（§7①）与「max-height 语义」（本条）。任何一条「不要开/要开虚拟滚动」的建议都是**有前提的**，动手前先确认前提（可见性、容器形态），否则修好一个坑会精确回踩另一个。
- **配套教训（批量删 JS 对象块）**：用 python 正则批量删除时，非贪婪匹配会被「行尾带逗号的嵌套闭合」（如 scrolling 回调的 `        },`）提前截断，留下悬空 `}` 语法错误（本次 5 个文件同时报错）——**批量改代码后必须立刻构建验证**，失败先看残留现场再修，不要盲目重跑。

### ⑧ 弹性区块区的表格高度：单次 DOM 快照推不出扣除常量——**扣除量必须构建后浏览器实测校准**（2026-12-17 mf-stdweb-qms D06M08B1 实测）

> 场景：编辑页表头常驻 + 区块页签弹性区（`flex: 1` 吃视口剩余）内放 BlockItemTable，ve-table 的 `max-height = 实测容器高 − 扣除量`。参考实现 `0-Web_Code\mf-vue2\mfomsweb\mf-stdweb-qms\src\views\modules\D06\D06M08B1\components\BlockItemTable.vue`（catchHight）。

- **坑 1：用单次 DOM 快照推 ve-table 内部「固定差值」**。用户给的 DOM 快照（`max-height: 227; height: 215`）→ 推断「height 比 max-height 小 12 是组件常量」→ 推出扣除 80。**错**。三组实测快照对比，差值根本没有规律：

  | max-height | height（内联） | 差值 | 数据状态 |
  |---|---|---|---|
  | 227 | 215 | -12 | 9 行，超限内部滚动 |
  | 204 | 212 | +8 | 3 行，未超限 |
  | 166 | 166 | 0 | 3 行，未超限 |

  `ve-table-container` 的 `height`/`max-height` 内联值是组件**自己按数据/滚动状态动态计算写入**的，只可观测、不可作为推算依据。
- **坑 2：弹性容器的基准漂移**。容器 = flex 剩余（视口剩余），两次快照容器分别 **319 / 246**（窗口状态不同）。把一次快照的容器值当稳定基准做几何推算，基准本身在漂移。
- **结果**：推算值 -80 错误；用户浏览器手动实测 **-40** 才正确（表格底框贴容器底）。最终代码 `getBoundingClientRect().height - 40`——40 是实测校准值（工具栏 44 + 表头 40 + 缓冲的净效果），不是几何推算。
- **根因坑（已定案）：「删除按钮变成清除内容」——补空行撑满方案的根本缺陷**（2026-12-17 最终定案）：为了消除「数据少时表格下方空白」引入 displayRows 补空行（渲染行数恒等于区块容量）。后果：ItemGroupBtns 删除**正确执行**（rows 数据层正确减少），但补空行立刻填充删除的位置——渲染行数不变、被删行变空行，**删除操作在视觉上变成「清除内容」**，且用户反复删除也看不出行数变化（反复返工的真相）。**撤销补空行**，`:table-data` 直传 rows，回归其他编辑页（D06M13B1 等 ItemGroupBtns 标准用法）的一致行为：**数据几行显示几行，删除后行数减少、下方留白——留白是标准形态，不要用补空行填充**。
- **保留的有效修复（同轮定案）**：① 全选改原行引用（旧实现 `JSON.parse(JSON.stringify(rows))` 副本与 rows 脱钩）；② `clearSelection`（删除/清选后必经回调）补 `prepareRows()` 重排 rownum——ItemGroupBtns.deleteRows 是同引用 splice，不触发 rows 引用 watch 且组件内不重排，断号 rownum 会让后续上移/下移/删除定位错乱；③ 扣除量 -40 实测校准（见上）；④ ve-table 虚拟滚动渲染源 `virtualScrollVisibleData` 只在 tableData **引用变化**或滚动时重建（watch 无 deep）——列表页数据整组替换（新引用）所以未暴露，**同引用原位增删的页面要注意**。
- **流程教训（同案）**：像素级参数（扣除量、行高）连续四轮「推算→构建→部署→反馈」每轮只试一个推算值，消耗四次用户验证。第一次拿到用户 DOM 时就应转入实测校准流程：给 2-3 个候选值一次试完，或请用户 F12 现场调。
- **正确姿势**：
  1. 这类扣除量**必须构建部署后浏览器实测校准**；静态几何推算（工具栏 44 + 表头 40 − 内部差 12 …）只能给初始候选，逐项相加必然累积误差；
  2. 迭代收敛手段：让用户 F12 现场改 style 试值，或**一次给 2-3 个候选值**各试一次——不要每轮只给一个推算值，每轮消耗一次用户验证；
  3. 本坑是 §9 开篇规则（「高度一律 DOM 实测，不写死扣除值」）的变体：那次是「写死扣除值跨部署形态失效」，这次是「用几何推算代替实测校准」——同一条规则的两个面。
- **配套手法（数据不满时撑满弹性区块区）**：ve-table 无 `height` 属性、`max-height` 是上限语义（官方文档确认，数据少必贴内容），弹性区块区要求表格框底框贴到下一分组线时，用 **displayRows 补空行**：computed 里在原行后补 `{ rowKeys: 'blank-row-N', __blank: true }`，数量 `floor((tableHeight − 表头40) / 行高40) − rows.length`，ve-table 的 `table-data` 用 displayRows；**空行不进 rows、不参与保存**（collectJson 序列化原始 rows），勾选/上移/下移/删除按 rowKeys 回原数组查找天然只作用于真实行；空行内输入不生效（落在补行临时对象上）。行高估算用 40（ve-table 默认 rowHeight；DOM 量出 38.x 是含边框的均值，估小会少补一行、留一段空白）。与 ⑦ 的关系：⑦「贴合值」适合固定高度容器（表格贴内容、容器内允许留白）；本条适合弹性区块区（要求表格占满到底、空白收进表格框内部）。

## 10. 单元格编辑控件 / easytable 列表样式通用规范（2026-12-19 定标，全局适用）

> 凡 ve-table（easytable）列表或编辑页子表，单元格内控件的选择与样式一律按本节，不要针对某个业务模块另立写法。

### ① 按数据类型选编辑方式
| 单元格类型 | 平时显示 | 编辑方式 |
|---|---|---|
| 文本、数字 | 纯文本 | ve-table 内置编辑：列配 `edit: !审核只读` + `:editOption`，双击/点击出内置输入框 |
| 日期、时间、下拉 | 纯文本（可加右缘图标角标） | **必须保留原生选择器**（el-date-picker / el-time-picker / el-select），用 §7 透明覆盖层铺满整格，点击整格程序化 focus()/click() 唤起 |
| 状态 | `el-tag`（启用/停用、有效/失效） | 操作列文字按钮切换（停用/启用），**不用 el-switch** |

- **禁止**在单元格里常驻 `el-input / el-date-picker / el-switch` 直接显示：整行会套一圈输入框盒子，与系统其它页面不一致。
- **禁止**把日期/时间列改成 ve-table 内置文本编辑：内置编辑器只是文本框，日期选择会退化成手输日期（返工点）。

### ② 日期列标准写法（纯文本 + 覆盖层选择器，参考 D91M06B1 elitem `renderDateCell`）
```jsx
renderDateCell: ({ row, column }, h) => {   // ⚠ 写成对象箭头属性，不要写成方法简写（见 ③）
  var field = column.field;
  var id = field + "_" + (row.rowKeys || row.rownum);
  var showVal = field === "enddate" && !row[field] ? "长期" : this.fmtDay(row[field]);
  return (
    <div style="position:relative;height:100%;box-sizing:border-box;"
         on-click={() => this.openCellEditor(id, "focus")}>
      <div style="position:absolute;top:0;left:0;width:100%;height:100%;opacity:0;z-index:1;">
        <el-date-picker id={id} style="width:100%;height:100%;" size="mini" type="date"
          value-format="yyyy-MM-dd" format="yyyy-MM-dd" value={row[field] || ""}
          clearable={false} append-to-body={true} popper-class="rel-date-popper"
          disabled={!!this.formdata.assessor}
          on-input={(val) => this.onDateChange(row, field, val)} />
      </div>
      <div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;padding:0 16px;box-sizing:border-box;">
        <span>{showVal}</span>
      </div>
      {!this.formdata.assessor ? <i class="writePacksn el-icon-date"
        style="position:absolute;right:4px;top:50%;transform:translateY(-50%);z-index:2;pointer-events:none;font-size:13px;" /> : null}
    </div>
  );
},
```
- `clearable={false}`、覆盖层真实尺寸、`append-to-body` + 非 scoped `popper-class` 提 z-index 等关键点见 §6④⑤⑥、§7。
- 加载数据时先把日期字段统一规范为 `yyyy-MM-dd` 字符串（`fmtDay`），空值 null；编辑回调再 `fmtDay(val)` 回写，显示「长期」只在渲染层处理，存库/提交不写「长期」。
- 列宽要留足（`yyyy-MM-dd` 建议 ≥ 130px），否则展示文字被裁。

### ③ ve-table 内置编辑（文本/数字）注意
- `edit` 是列定义快照属性，**不是响应式的**：审核状态（`formdata.assessor`）变化后要重新 `initTable()` 重建列，否则只读态仍可编辑、或可编辑态仍只读。
- `editOption.cellValueChange({ row, column, changeValue })` 里 `row[field]` 已被 ve-table 写成字符串 `changeValue`，回调中做 `Number()`、重算联动（如比例 = 替代用量 ÷ 主料用量）、格式化。
- **JSX 渲染函数的 this / h 坑（两次实测返工）**：
  - 写成 `methods` 对象方法简写 `renderDateCell({row,column}, h) { return <div/> }` → Babel 报 `Duplicate declaration "h"`；
  - 写成 `methods` 里的箭头属性 `renderDateCell: ({row,column}, h) => { ... }` → 箭头捕获的是模块定义时的 `this`（undefined），ve-table 调用时运行期报 `Cannot read properties of undefined (reading 'fmtDay')`；
  - **正确做法**：在 `initTable()` 内定义局部箭头函数 `const renderDateCell = ({ row, column }, h) => { ...JSX... }`（捕获 `initTable` 的组件 `this`，同时拿到 ve-table 传入的 `h`），列里直接 `renderBodyCell: renderDateCell`；或改用 `h(...)` 手动建节点。
- 内置编辑框紧凑样式：`.tableBox ::v-deep .ve-table .ve-table-edit-input-container .ve-table-edit-input { height:28px; line-height:24px; padding:1px 5px; font-size:12px; }`；单元格紧凑：`::v-deep .ve-table-body-td { padding:2px 4px !important; }`、`::v-deep .ve-table-body-tr { height:32px !important; }`。

### ④ rowKeys 与新增行
- `ve-table` 勾选依赖 `rowKeyFieldName="rowKeys"`，每行必须有稳定 `rowKeys`（后端行用 `id`，新增行 `new-时间戳-序号`）。
- Vue2 数组 `push` 不触发 `watch: lst`：**新增行 push 当时就要设好 `rowKeys / rownum / priority`**，否则勾选、上移下移、删除定位异常。

### ⑤ easytable 列表页
- 单据编号/名称做成 `el-button type="text"` 点击进编辑时，**不要再额外加「操作」列**（重复入口）。
- 表格高度一律 DOM 实测（§9），列表头结构对齐原页面见 `edit-page-layout.md` §15。
- 子组件根宽度由父级容器控制时，注意子组件根 `width:100%` 与父级 inline style 的覆盖关系（inline style 优先；必要时去掉子根 width）。


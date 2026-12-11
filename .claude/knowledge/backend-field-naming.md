# 后端接口返回字段统一全小写

## 约定（2026-12-09 用户确认）

后端接口**返回给前端**的 JSON 字段名一律**全小写、单词直接拼接**，不用驼峰、不用下划线。

- 正确：`statusbarjson`
- 错误：`statusBarJson`、`status_bar_json`、`StatusBarJson`

只约束"返回给前端的字段名"；**数据库列名不受约束**，可继续用 PascalCase（如 `StatusBarJson`）。

## 为什么

前端读取口径统一，避免同一接口在不同端出现 `statusBarJson` / `statusbarjson` 两种写法；也避免下划线转驼峰的映射歧义。

## 落地做法

1. Java 侧字段与访问器直接用小写：
   ```java
   private String statusbarjson;
   public String getStatusbarjson() { return statusbarjson; }
   public void setStatusbarjson(String statusbarjson) { this.statusbarjson = statusbarjson; }
   ```
   Jackson / fastjson 由 getter 推导 JSON key，得到 `statusbarjson`，无需 `@JsonProperty`。
2. MyBatis 自动映射大小写不敏感，列 `StatusBarJson` 可正常映射到属性 `statusbarjson`；XML 的 `#{}` 参数名与 `@Param` 名保持一致即可。
3. 内部方法名不受约束（如 `updateStatusBarJson` 保持原样）；只有返回字段/属性名全小写。
4. 前端按全小写字段读取（如 `formdata.statusbarjson`）。

## 已落地示例

- eam 单据状态栏：12 张审核表 Entity/Pojo/Mapper/XML/Service/Controller 全链 `statusBarJson` → `statusbarjson`，前端 `mf-stdweb-eam/src/utils/statusBar.js` 按 `formdata.statusbarjson` 读取。

关联：[[backend-async-polling]]
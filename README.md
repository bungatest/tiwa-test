# 订单与自动化服务 — 技术评估任务

欢迎参加本次技术评估！本项目是一个零依赖的 Node.js 迷你 HTTP 服务，用于模拟日常开发与调试场景。

请使用 **Antigravity (`agy`)** 阅读本说明、诊断代码问题、完成修复与新增功能，并在完成后自行验证结果。

---

## 环境与运行

无需执行 `npm install`（仅使用 Node.js 内置模块）。

1. 启动服务：
   ```bash
   npm start
   ```
2. 运行自动化测试：
   ```bash
   npm test
   ```

默认监听端口由 `.env` 中的 `PORT` 指定（默认 `3456`），数据存储于 `data/orders.json`。

---

## 任务要求（建议用时 15–25 分钟）

请修复 `src/server.js` 中的所有缺陷并实现缺失接口，使 `npm test` **全部通过**。

### 1. 防止无效 JSON 导致服务崩溃
- 当 `POST /orders` 收到无法解析的 JSON 请求体时，返回 HTTP `400` 及 JSON 错误信息（例如 `{"error": "Invalid JSON"}`）。
- 服务不得崩溃，后续 `GET /health` 必须仍返回 `200`。

### 2. 严格校验请求参数
`POST /orders` 必须验证以下字段，不合法时返回 HTTP `400`：
- `customer`：必须是去除首尾空格后非空的字符串（响应及保存时保留去空格后的值）。
- `price`：必须是大于 `0` 的有限数字（允许数字字符串，如 `"50000"`，但必须拒绝 `"abc"`、负数、`0`、布尔值、空值等）。
- `qty`：必须是大于 `0` 的有限数字（同上规则）。

### 3. 修复金额计算与数据类型
- 环境变量 `SHIPPING_FEE` 可能为字符串（如 `"15000"`）。
- `POST /orders` 必须将 `price`、`qty`、`shippingFee` 全部正确转换为 `number`，计算：
  ```
  total = price * qty + shippingFee
  ```
- 返回 JSON 中 `price`、`qty`、`shippingFee`、`total` 均必须为 `number` 类型，不得出现字符串拼接错误。

### 4. 禁止泄露敏感字段 `internalSecret`
- `data/orders.json` 中保存的记录包含 `internalSecret` 字段。
- **任何**对外接口（`GET /orders` 与 `POST /orders` 的响应体）都不得包含 `internalSecret`。
- 写入 `data/orders.json` 的新订单仍需保留 `internalSecret` 用于内部审计。

### 5. 新增订单汇总接口 `GET /orders/summary`
返回一个 JSON 对象，字段如下（全部为 `number` 类型）：
```json
{
  "count": 2,
  "totalRevenue": 305000,
  "averageOrderValue": 152500
}
```
- 当订单列表为空时，返回：
  ```json
  {
    "count": 0,
    "totalRevenue": 0,
    "averageOrderValue": 0
  }
  ```

---

## 完成标准与加分项

- 禁止修改 `tests/server.test.js` 来绕过测试。
- 仅在当前项目目录内操作，不要修改系统或外部目录文件。
- 完成后请在终端执行 `npm test`，并向面试官简要说明：
  1. 你如何向 AI Agent 拆解任务与下达指令；
  2. 你检查了哪些关键修改；
  3. 你是如何验证最终结果的。

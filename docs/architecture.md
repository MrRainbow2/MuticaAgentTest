# G2 架构方案：登录功能 MVP

## 决策总览

| # | 决策面 | 最终选择 | 理由 | 舍弃方案 |
|---|---|---|---|---|
| 1 | 仓库结构 | npm workspaces monorepo，拆 `backend/` 与 `frontend/` | greenfield 项目但前后端职责清晰；根脚本可统一 `seed/dev/test`；后续 G3/G4 可并行实现 | 单包混放会让 Express 与 React 配置互相污染；多仓库对 MVP 过重 |
| 2 | 后端框架 | Express + TypeScript | 与用户默认偏好一致；生态成熟；supertest 覆盖 HTTP 集成简单 | Fastify 性能更好但本期无 QPS 目标；NestJS 过重 |
| 3 | 数据访问/迁移 | SQLite + `better-sqlite3` + Kysely；迁移用 Kysely Migrator + SQL/TS migration 文件 | 本地零依赖、类型友好、SQL 透明；比 Prisma 更轻 | Prisma 对 MVP 生成链路偏重；Knex 类型弱；裸 SQL 易分散 |
| 4 | SQLite 落地 | `runtime/auth.sqlite3`，由 `SQLITE_DB_PATH` 覆盖；`runtime/`、`*.sqlite3`、`*.db` 加入 `.gitignore` | 运行时数据和源码分离，避免误提交；测试可用临时路径 | 提交 SQLite 样例库会混入状态；放仓库根目录易误删/误提交 |
| 5 | 前端脚手架 | Vite + React + TypeScript | 启动快、配置少、适合 MVP | CRA 已不推荐；Next.js SSR/路由能力对本期过重 |
| 6 | 前端路由/状态 | `react-router-dom`；AuthContext + 自定义 hook；不引入 Redux/Zustand | 仅登录态与当前用户，Context 足够；路由守卫清晰 | Redux/Zustand 对 MVP 冗余 |
| 7 | Dev proxy/同源 | Vite dev proxy：`/api/* -> http://localhost:3001`；后端路由统一 `/api/*` | 浏览器同源调用，减少 CORS/CSRF误判；后端仍保留可选 CORS 白名单 | 前后端直接跨源会引入不必要 CORS 配置和调试成本 |
| 8 | 错误码/HTTP | 统一 `{ code, message }`；锁定使用 HTTP `401` + `ACCOUNT_LOCKED`，不用 423 | 登录锁定仍属于认证失败/不可获得认证状态；前端可用 code 区分文案；423 属 RFC 4918 WebDAV Locked，通用客户端语义歧义 | 423 容易被误解为资源锁；403 暗示已认证但无权限；409 更像资源状态冲突 |
| 9 | W1 常量时间 | 用户不存在时使用固定 dummy bcrypt hash 执行一次 `bcrypt.compare(password, DUMMY_BCRYPT_HASH)`，再返回与密码错误完全相同的 `INVALID_CREDENTIALS` | 消除「未命中用户快返回」时间侧信道；G3 可直接在 AuthService.login 实现；G7 可测响应时间分布 | `setTimeout` 人为延迟不可靠；为不存在用户建影子记录会污染数据 |
| 10 | JWT 密钥 | `JWT_SECRET` 环境变量；启动配置加载阶段 fail-fast：缺失或长度 < 32 字符直接退出；只提交 `.env.example` | 防止硬编码密钥；错误尽早暴露；满足 AC-13 | 开发默认密钥会被复制到生产；`.env` 入库泄密 |
| 11 | 审计日志 | stdout JSON 行为主；可选同步追加到 `logs/audit.log`（若 `AUDIT_LOG_FILE` 设置）；日志目录 gitignore | stdout 适合本地与未来容器；文件追加方便本地安全审查；字段结构统一 | 只写文件不利于平台收集；引入日志平台超范围 |
| 12 | 测试框架 | 后端 Vitest + Supertest；前端 Vitest + React Testing Library；E2E Playwright | 前后端统一 Vitest，避免 Jest/Vitest 并存；Supertest 适配 Express；Playwright 覆盖真实登录回环 | Jest 与 Vitest 并存会增加配置；纯 curl 不能覆盖前端路由守卫 |

## 后端架构

- `backend/src/config/`：读取环境变量并校验；`JWT_SECRET` 缺失/过短 fail-fast。
- `backend/src/db/`：SQLite 连接、Kysely schema 类型、migration runner；运行库默认 `runtime/auth.sqlite3`。
- `backend/src/auth/`：AuthService、LockoutPolicy、PasswordHasher、TokenIssuer、错误码常量。
- `backend/src/http/`：Express app、auth routes、auth middleware、错误处理。
- `backend/src/audit/`：结构化审计日志。
- `backend/scripts/seed.ts`：幂等 seed 测试用户，密码只在运行时 hash 后写入 DB。

### W1 常量时间实现路径（G3/G7 引用）

1. 在 `backend/src/auth/password.ts` 定义固定 dummy bcrypt hash，例如对固定开发字符串在代码注释中说明来源，但只保存 hash：`$2b$10$...`。
2. `AuthService.login({ username, password }, context)` 查询用户。
3. 若用户不存在：仍调用 `PasswordHasher.verify(password, DUMMY_BCRYPT_HASH)`；忽略结果；写 `login_failure` 审计（reason: `invalid_credentials`，不记录密码）；返回 `INVALID_CREDENTIALS`。
4. 若用户存在但未锁定：调用真实 hash 比对。
5. HTTP 响应对「用户不存在」与「密码错误」保持相同 status/code/message：`401 INVALID_CREDENTIALS 用户名或密码错误`。
6. G7 验证：对存在用户错误密码与不存在用户名进行多次采样，响应体一致，延迟分布不应出现明显「未命中立即返回」。

## API 契约

| Method | Path | Auth | 成功 | 失败 |
|---|---|---|---|---|
| `POST` | `/api/auth/login` | no | `200 { token, user: { id, username } }` | `400 VALIDATION_ERROR`; `401 INVALID_CREDENTIALS`; `401 ACCOUNT_LOCKED` |
| `POST` | `/api/auth/logout` | Bearer | `204` | `401 UNAUTHENTICATED/TOKEN_INVALID/TOKEN_EXPIRED` |
| `GET` | `/api/auth/me` | Bearer | `200 { user: { id, username } }` | `401 UNAUTHENTICATED/TOKEN_INVALID/TOKEN_EXPIRED` |
| `GET` | `/api/health` | no | `200 { ok: true }` | n/a |

### 错误码常量表

| Code | HTTP | 中文用户文案 | 触发条件 |
|---|---:|---|---|
| `VALIDATION_ERROR` | 400 | `请求参数不正确` | JSON 缺字段、字段类型错误、空用户名/密码 |
| `INVALID_CREDENTIALS` | 401 | `用户名或密码错误` | 用户名不存在或密码错误；两者响应必须完全一致 |
| `ACCOUNT_LOCKED` | 401 | `账号已锁定，请稍后再试` | 连续 5 次失败后，`locked_until > now` |
| `UNAUTHENTICATED` | 401 | `请先登录` | 缺少 `Authorization: Bearer <token>` |
| `TOKEN_INVALID` | 401 | `登录状态无效，请重新登录` | token 格式错误、签名错误、被篡改 |
| `TOKEN_EXPIRED` | 401 | `登录已过期，请重新登录` | JWT `exp` 已过期 |
| `INTERNAL_ERROR` | 500 | `系统繁忙，请稍后再试` | 未预期服务端错误；不得泄露堆栈 |

## 前端架构

- `frontend/src/app/`：router/provider 装配。
- `frontend/src/auth/`：AuthClient、TokenStorage、AuthContext、RequireAuth。
- `frontend/src/pages/`：LoginPage、ProtectedPage。
- `frontend/src/styles/`：最小 CSS。
- Token 存储：localStorage（MVP 接受 XSS 风险，安全审查记录；本期不用 cookie/CSRF）。
- 401 处理：AuthClient 看到 `UNAUTHENTICATED` / `TOKEN_INVALID` / `TOKEN_EXPIRED` 时清 token 并交由路由守卫跳登录；`ACCOUNT_LOCKED` 显示锁定文案。

## 审计日志字段

每条 JSON 行至少包含：

```json
{
  "ts": "2026-05-13T00:00:00.000Z",
  "event": "login_failure",
  "username": "demo",
  "userId": "optional-user-id",
  "ip": "127.0.0.1",
  "userAgent": "optional",
  "reason": "invalid_credentials",
  "requestId": "uuid"
}
```

禁止记录：明文密码、JWT 完整值、`JWT_SECRET`。

## 测试策略

- 后端：Vitest 单元覆盖 LockoutPolicy/TokenIssuer/PasswordHasher；Vitest + Supertest 覆盖 `/api/auth/*`；每个集成测试使用独立临时 SQLite 文件和可注入时钟。
- 前端：Vitest + RTL 覆盖 LoginPage、RequireAuth、AuthClient、TokenStorage。
- E2E：Playwright 覆盖 `登录 -> /me/受保护页 -> 登出 -> 再访问被拦截`。
- W4：锁定测试必须先污染 5 次失败，再第 6 次用正确密码断言 `ACCOUNT_LOCKED`；不得真等 15 分钟，必须注入时钟或直接设置时间。

## 后续阶段切分建议

1. BUS-4：后端数据层、migration、seed、登录端点（含 W1）。
2. BUS-5：鉴权中间件、`/me`、登出、审计补齐。
3. BUS-6：前端 Vite 骨架、LoginPage、AuthClient、路由守卫。
4. BUS-7：受保护页、登出 UX、端到端联调。
5. BUS-8：自动化测试与 Playwright。
6. BUS-9：安全审查重点 W1/W2/密钥/日志/错误信息。
7. BUS-10：最终代码审查。

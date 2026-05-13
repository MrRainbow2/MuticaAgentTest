# MuticaAgentTest 登录 MVP

本仓库将实现一个最小的前后端登录回环：用户名 + 密码登录、JWT 鉴权、受保护页面、登出、SQLite 本地持久化、审计日志。当前提交只包含 G2 架构方案与目录骨架，不包含业务实现代码。

## 启动顺序

```bash
npm install
cp .env.example .env
# 编辑 .env 中的 JWT_SECRET，使用本地随机字符串（至少 32 字符）
npm run seed
npm run dev
```

- 后端默认端口：`http://localhost:3001`
- 前端默认端口：`http://localhost:5173`
- 前端通过 Vite dev proxy 将 `/api/*` 转发到后端，浏览器视角保持同源调用。

## 开发测试账号

G3 后端阶段需要由 seed 脚本幂等创建以下开发账号（仅限本地开发，不得用于生产）：

| username | password | 说明 |
|---|---|---|
| `demo` | `DemoPassword123!` | 普通登录回环验证 |
| `locked-demo` | `DemoPassword123!` | 可用于锁定/解锁测试 |

> 明文密码只允许出现在 README 作为本地开发约定；数据库、日志、代码和 `.env` 中不得保存明文密码。

## 环境变量

| 变量 | 必填 | 默认/示例 | 说明 |
|---|---:|---|---|
| `JWT_SECRET` | 是 | `replace-with-a-local-random-secret-at-least-32-chars` | JWT HS256 签名密钥；启动时缺失或过短必须 fail-fast |
| `JWT_EXPIRES_IN` | 是 | `24h` | 访问令牌有效期 |
| `BCRYPT_COST` | 是 | `10` | bcrypt cost，不得低于 10 |
| `LOCKOUT_MAX_FAILURES` | 是 | `5` | 连续失败锁定阈值 |
| `LOCKOUT_WINDOW_MINUTES` | 是 | `15` | 锁定窗口 |
| `SQLITE_DB_PATH` | 是 | `runtime/auth.sqlite3` | SQLite 运行时文件路径，已被 `.gitignore` 排除 |
| `BACKEND_PORT` | 是 | `3001` | Express 服务端口 |
| `FRONTEND_ORIGIN` | 否 | `http://localhost:5173` | 仅在绕过 dev proxy、跨源访问时用于 CORS 白名单 |

## 架构文档

完整 G2 决策见 [`docs/architecture.md`](docs/architecture.md)。

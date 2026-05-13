# MuticaAgentTest

最小登录功能 MVP：前端使用 Vite + React + TypeScript，后端按后续 G3 阶段提供 `/api/login`、`/api/me`、`/api/logout`。

## 启动顺序

```bash
npm install
npm run seed   # G3 后端阶段提供；用于预置开发测试账号
npm run dev
```

前端开发服务器默认运行在 <http://127.0.0.1:5173>，Vite 将 `/api/*` 代理到 `VITE_API_PROXY_TARGET`，默认 `http://127.0.0.1:3001`。

## 开发测试账号

G3 seed 阶段会固化最终账号。当前 PRD 默认测试账号约定如下，仅限开发环境：

- 用户名：`demo`
- 密码：`demo123456`

不要将真实用户密码、JWT 密钥或 `.env` 文件提交到仓库。

## 环境变量

复制 `.env.example` 到 `.env` 后按需修改：

```bash
VITE_API_PROXY_TARGET=http://127.0.0.1:3001
```

后端 JWT 密钥由 G3 后端阶段在后端 `.env.example` 中定义；前端不保存、不读取 JWT 签名密钥。

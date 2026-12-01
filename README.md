# SakuraOS · 双人专属私密情侣空间

基于 **Cloudflare Workers (Static Assets) + Hono + D1 + R2 + Zero Trust Access** 构建的完全私密、仅限双人访问、长期零运维成本的全栈情侣空间。采用低饱和度**樱花粉 × 毛玻璃**视觉，支持浅色（樱花浅色）与深色（暗夜莓果）双主题，兼顾安卓 PWA 全屏原生体验与桌面端 macOS 毛玻璃工作台。

---

## 一、核心功能一览

- **桌面五大互动小组件**：
  - **恋爱时钟**：自然历法逐级借位精确到秒、两位补零滚动里程表（不满 1 年自动隐藏 `XX年`）、下一纪念日环形倒计时。
  - **双人实时心情**：Apple Find My 风格双人头像气泡，Portal 顶层浮窗预设 + 自定义心情同步并异步微信提醒对方。
  - **想对你说**：樱花粉渐变顶栏、支持「悄悄封存，等 TA 点开拆封」、拆封仪式感震动动画与「收到啦 ♥」漂浮爱心回应、往期历史翻阅。
  - **今天吃什么**：三行 iOS 惯性滚轮拨盘 + 震动反馈 + 自由增删候选菜单。
  - **Cloudflare R2 空间监控**：直接聚合 D1 `media` 表字节大小，实时按「缩略图 / 无损原图 / 短视频」三段可视化。
- **五大核心应用**：
  - **碎碎念 / 共同日记**：支持多图本地压缩 WebP + 无损原图双轨直传 R2、实时上传进度条、点赞、评论与原图预览。
  - **私密相册与视频墙**：全部 / 精选集 / 视频筛选、照片 WebP 压缩与短视频第 0.5s 自动截帧、全屏毛玻璃 Lightbox、R2 原生 HTTP 206 Range 视频流畅拖动、收藏、删除（同步清理 R2）与无损原件下载。
  - **恋爱时间轴**：浮动磨砂月份胶囊分组、玫瑰粉竖线串联重要里程碑。
  - **情侣清单**：100 件小事 / 探店打卡 / 旅行愿望，进度条统计与勾选粉色涟漪扩散动效。
  - **系统设置**：展示 Cloudflare Access 身份与 30 天免登剩余时长、PWA 安全状态、PushPlus / 企业微信双通道与分事件推送开关及一键测试推送。

---

## 二、本地开发与联调

### 1. 安装依赖并初始化本地 D1 数据库

```bash
npm install
npm run db:migrate:local
```

### 2. 配置本地免鉴权 Mock（仅限 `localhost` / `127.0.0.1`）

项目根目录已提供 `.dev.vars`（已加入 `.gitignore`，严禁提交至仓库）：

```ini
DEV_MOCK_USER="A"
```

### 3. 启动本地全栈服务

```bash
# 方式 A：构建前端后通过 Wrangler 一体化运行（推荐，最贴近生产同域环境）
npm run build
npm run dev:worker
# 访问 http://127.0.0.1:8787

# 方式 B：前端热更新联调（需同时运行 dev:worker）
npm run dev
# 访问 http://localhost:5173（/api 自动代理到 127.0.0.1:8787）
```

> 本地开发未配置 R2 S3 API Secret 时，文件上传与读取会自动安全回退到本地 Wrangler `MEDIA_BUCKET` binding（支持完整 HTTP 206 Range 播放）；生产环境严格走 `aws4fetch` 生成的 R2 预签名直传与短期签名下载，不经由 Worker 代理大文件。

---

## 三、Cloudflare 生产环境部署指南

### 第 1 步：准备域名与 Cloudflare 资源

1. 将你的专属域名托管到 Cloudflare DNS（例如 `home.yourdomain.com`）。
2. 登录 Wrangler 并创建 D1 数据库与私有 R2 Bucket：

```bash
npx wrangler login
npx wrangler d1 create sakura-os-db
npx wrangler r2 bucket create sakura-os-media
```

3. 将上一步返回的 `database_id` 填入 `wrangler.jsonc`，并同步更新以下 `vars` 字段：
   - `USER_A_EMAIL` / `USER_A_NAME`
   - `USER_B_EMAIL` / `USER_B_NAME`
   - `R2_ACCOUNT_ID`（Cloudflare Dashboard 右侧栏 Account ID）
   - `SITE_URL`（如 `https://home.yourdomain.com`）

4. 在 `wrangler.jsonc` 中为 Worker 绑定自定义域名路由（保持 `"workers_dev": false` 防止绕过 Access）：

```jsonc
"routes": [
  { "pattern": "home.yourdomain.com", "custom_domain": true }
]
```

5. 对线上 D1 执行建表迁移：

```bash
npm run db:migrate:remote
```

---

### 第 2 步：配置私有 R2 存储桶与 CORS（严禁开启公开访问）

1. **保持 Bucket 私有**：在 Cloudflare Dashboard → **R2** → `sakura-os-media` → **Settings** 中，确认 **Public Development URL** 与 **Custom Domains** 均处于关闭状态。
2. **创建 R2 S3 API Token**：进入 **R2 → Manage R2 API Tokens → Create API Token**，授予 `sakura-os-media` 的 **Object Read & Write** 权限，保存生成的 `Access Key ID` 和 `Secret Access Key`。
3. **配置 R2 CORS 策略**：在 `sakura-os-media` → **Settings → CORS Policy** 中填入以下 JSON（将域名替换为你的实际域名）：

```json
[
  {
    "AllowedOrigins": [
      "https://home.yourdomain.com",
      "http://localhost:5173",
      "http://127.0.0.1:8787"
    ],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["Content-Type", "Range", "If-None-Match"],
    "ExposeHeaders": ["ETag", "Content-Length", "Content-Range", "Accept-Ranges"],
    "MaxAgeSeconds": 3600
  }
]
```

> 说明：`PUT` 用于浏览器直传 WebP 缩略图、无损原图与短视频；`GET` + `Range` / `Content-Range` / `Accept-Ranges` 用于私密相册与短视频原生分段流畅拖动。

---

### 第 3 步：配置 Cloudflare Zero Trust Access（双人白名单）

1. 打开 **Cloudflare Zero Trust → Access → Applications → Add an application → Self-hosted**。
2. **Application domain**：填写 `home.yourdomain.com`（Path 留空以保护全站）。
3. **Session Duration**：设为 **`1 month`**（安卓 PWA 30 天免重复验证）。
4. **Access Policy**：
   - Action：`Allow`
   - Include → **Emails**：仅填入两人的邮箱（必须与 `wrangler.jsonc` 中 `USER_A_EMAIL` / `USER_B_EMAIL` 完全一致）。
5. 创建完成后，复制：
   - **Team Domain**（如 `https://your-team.cloudflareaccess.com`）→ 填入 `wrangler.jsonc` 的 `CF_ACCESS_TEAM_DOMAIN`
   - **Application Audience (AUD) Tag** → 填入 `wrangler.jsonc` 的 `CF_ACCESS_AUD`

---

### 第 4 步：写入敏感 Secrets（严禁写入代码仓库）

```bash
# 必填：R2 S3 预签名密钥
npx wrangler secret put R2_ACCESS_KEY_ID
npx wrangler secret put R2_SECRET_ACCESS_KEY

# 可选（微信推送 - PushPlus 通道：A 操作推给 B，B 操作推给 A）
npx wrangler secret put PUSHPLUS_TOKEN_A
npx wrangler secret put PUSHPLUS_TOKEN_B
# 若使用一对多群组推送，可额外配置：
# npx wrangler secret put PUSHPLUS_TOPIC

# 可选（微信推送 - 企业微信机器人通道）
npx wrangler secret put WECOM_WEBHOOK_URL
```

---

### 第 5 步：构建并部署上线

```bash
npm run typecheck
npm run deploy
```

---

## 四、上线前生产安全与 PWA 核对清单

| 检查项 | 预期行为 | 校验位置 |
| :--- | :--- | :--- |
| **禁止默认 workers.dev** | `workers_dev: false`，无法绕过自定义域 Access | `wrangler.jsonc` |
| **API 优先进入 Worker** | `assets.run_worker_first: ["/api/*"]` | `wrangler.jsonc` |
| **双人邮箱白名单** | 非白名单邮箱即使拿到有效 Access Token 也返回 `403` | `src/worker/middleware/auth.ts` |
| **本地 Mock 隔离** | 生产未注入 `DEV_MOCK_USER` 且校验非 `localhost`，Mock 分支永不触发 | `src/worker/middleware/auth.ts` |
| **R2 私有与直传** | Bucket 不公开；列表返回 2 小时短期签名 GET URL；上传不经过 Worker | `src/worker/services/r2Sign.ts` |
| **PWA SW 放行规则** | `navigateFallbackDenylist: [/^\/api\//, /^\/cdn-cgi\//]` 且 `/api/*`、`/cdn-cgi/*` 为 `NetworkOnly` | `vite.config.ts` / `dist/sw.js` |
| **Access 30 天过期自恢复** | `apiFetch` 检测到 `401`、`opaqueredirect` 或 HTML 登录页响应时，提示并 `window.location.reload()` | `src/client/lib/api.ts` |
| **安卓 PWA 安装** | Chrome/Edge 打开站点后可「添加到主屏幕」，以 `standalone` 全屏运行 | `public/manifest.webmanifest` |

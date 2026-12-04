# SakuraOS · 双人专属私密情侣空间

基于 **Cloudflare Workers (Static Assets) + Hono + D1 + R2** 构建的完全私密、仅限双人访问、长期零运维成本的全栈情侣空间。采用低饱和度**樱花粉 × 毛玻璃**视觉，支持浅色（樱花浅色）与深色（暗夜莓果）双主题，兼顾安卓 PWA 全屏原生体验与桌面端 macOS 毛玻璃工作台。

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
  - **系统设置**：展示当前登录身份与会话剩余有效期、PWA 安全状态、退出/切换身份入口、PushPlus / 企业微信与原生通知通道开关及一键测试推送。

---

## 二、本地开发与联调

### 1. 安装依赖并初始化本地 D1 数据库

```bash
npm install
npm run db:migrate:local
```

### 2. 身份识别机制（邮箱或用户名直登）

首次访问站点时，输入 `wrangler.jsonc` 中配置的 `USER_A_EMAIL` / `USER_A_NAME` 或 `USER_B_EMAIL` / `USER_B_NAME`（不区分大小写）即可完成身份识别，服务端通过 HMAC-SHA256 签发 `sakura_session` HttpOnly Cookie（永久有效，滑动续期，主动退出前保持登录），无需配置 Cloudflare Zero Trust Access。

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

### 4. 使用已同步的本地副本双端验收

已核验的副本位于 `.wrangler/synced-preview/state/`。`.wrangler/synced-preview/private/` 保存仅供本机使用的原始 D1 导出、R2 清单与下载对象，以及独立的会话配置和就绪标记。两个目录都由 `.gitignore` 排除。Windows 目录访问权限仅授予当前用户和 SYSTEM。预览中的 A、B 显示名和登录名分别为 `preview-a`、`preview-b`，两种身份分别对应原数据的 A、B。

```bash
npm run typecheck
npm run build
npm run preview:synced
```

在真实 Chrome、Edge 或 Chromium 打开 `http://127.0.0.1:8797/`。预览绑定到 `127.0.0.1`，并以 `--local` 启用独立的 D1、R2 持久化目录。请保留原始导出，在可恢复的预览副本上测试写入和迁移。日常开发仍可使用上面的普通本地启动方式。

Android 需要 JDK 17、Gradle 8.7、Android SDK 35 和 ADB。Windows 上本项目目录含中文，AGP 8.5.2 会拒绝原地构建。以下命令将原生工程复制到 ASCII 路径构建，排除构建产物和生产凭据。先设置 `JAVA_HOME`、`ANDROID_HOME` 和 Gradle 的路径，再用 `adb devices -l` 确认 MuMu 的序列号。示例使用本机 MuMu 的 `127.0.0.1:5557`。

```powershell
$previewAndroid = 'D:\Android\sakura-preview-tools\sakura-android'
robocopy android $previewAndroid /E /XD .gradle build /XF local.properties google-services.json *.jks *.keystore *.p12 *.pfx .env* .dev.vars*
if ($LASTEXITCODE -ge 8) { throw 'Android 工程复制失败' }
gradle -p $previewAndroid -PlocalPreview assembleLocalPreview
adb -s 127.0.0.1:5557 reverse tcp:8797 tcp:8797
adb -s 127.0.0.1:5557 install -r "$previewAndroid\app\build\outputs\apk\localPreview\app-localPreview.apk"
adb -s 127.0.0.1:5557 shell am start -n com.sakuraos.app.preview/com.sakuraos.app.MainActivity
```

本机已准备上述工具，位于 `D:\Android\sakura-preview-tools\`，SDK 位于其 `sdk\` 子目录。

打开标为「SakuraOS 本地预览」的 App 验证登录、首页和真实内容。此调试包的包名为 `com.sakuraos.app.preview`，WebView 固定访问同一个回环地址。预览服务禁用所有通知发送通道，运行副本不含生产设备登记，媒体由本地 R2 提供。同步副本与验收记录见 [开发日志索引](docs/dev-logs/README.md)。

---

## 三、Cloudflare 生产环境部署指南

本节的建库、远端迁移、Secret 配置和部署都会修改生产资源。按 [项目发布授权规则](AGENTS.md#2-本地优先与发布授权)，仅执行用户明确要求的线上操作。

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

4. 在 `wrangler.jsonc` 中为 Worker 绑定自定义域名路由（建议保持 `"workers_dev": false` 仅通过专属域名访问）：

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

### 第 3 步：配置双人身份白名单（邮箱 / 用户名）

直接在 `wrangler.jsonc` 的 `vars` 中维护两人的身份信息（前端登录框支持直接输入其中任一邮箱或用户名）：

- `USER_A_EMAIL` / `USER_A_NAME`
- `USER_B_EMAIL` / `USER_B_NAME`

> 如需使用独立随机签名密钥签发会话 Cookie，可额外执行 `npx wrangler secret put SESSION_SECRET`（未配置时默认基于环境参数派生签名密钥）。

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

### 第 5 步：本地验收通过并获得明确指示后发布

```bash
npm run deploy
```

---

## 四、上线前生产安全与 PWA 核对清单

| 检查项 | 预期行为 | 校验位置 |
| :--- | :--- | :--- |
| **禁止默认 workers.dev** | `workers_dev: false`，仅通过自定义域名访问 | `wrangler.jsonc` |
| **API 优先进入 Worker** | `assets.run_worker_first: ["/api/*"]` | `wrangler.jsonc` |
| **双人邮箱/用户名识别** | 仅白名单邮箱或用户名可登录签发 `sakura_session`；未登录访问 `/api/*` 返回 `401` | `src/worker/routes/auth.ts` / `src/worker/middleware/auth.ts` |
| **本地 R2 回退隔离** | `isDevMock` 仅在请求来自 `localhost` / `127.0.0.1` 时启用，生产始终走 R2 预签名 | `src/worker/middleware/auth.ts` / `src/worker/services/r2Sign.ts` |
| **R2 私有与直传** | Bucket 不公开；列表返回 2 小时短期签名 GET URL；上传不经过 Worker | `src/worker/services/r2Sign.ts` |
| **PWA SW 放行规则** | `navigateFallbackDenylist: [/^\/api\//, /^\/cdn-cgi\//]` 且 `/api/*`、`/cdn-cgi/*` 为 `NetworkOnly` | `vite.config.ts` / `dist/sw.js` |
| **登录态失效自恢复** | `apiFetch` 检测到 `401` / `AUTH_REQUIRED` 时自动切回邮箱/用户名识别界面 | `src/client/lib/api.ts` / `src/client/App.tsx` |
| **安卓 PWA 安装** | Chrome/Edge 打开站点后可「添加到主屏幕」，以 `standalone` 全屏运行 | `public/manifest.webmanifest` |

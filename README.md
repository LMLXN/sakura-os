<div align="center">

# 🌸 SakuraOS

**为两个人打造的零运维、完全私密全栈情侣空间**

日系奶油手账 × 软萌美学 · 明暗双主题与珠光液态流沙背景 · PWA + 原生 Android 双端畅享

<p>
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=111827" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Hono-4-E36002?style=flat-square&logo=hono&logoColor=white" alt="Hono" />
  <img src="https://img.shields.io/badge/Cloudflare-Workers_%2B_D1_%2B_R2-F38020?style=flat-square&logo=cloudflare&logoColor=white" alt="Cloudflare Workers + D1 + R2" />
  <img src="https://img.shields.io/badge/Client-PWA_%2B_Android-3DDC84?style=flat-square&logo=android&logoColor=111827" alt="PWA + Android" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-F472B6?style=flat-square" alt="MIT License" /></a>
</p>

<p>
  <a href="#核心亮点">核心亮点</a> ·
  <a href="#功能矩阵">功能矩阵</a> ·
  <a href="#系统架构">系统架构</a> ·
  <a href="#10-分钟免费部署到-cloudflare">10 分钟免费部署</a> ·
  <a href="#本地开发与联调">本地开发</a> ·
  <a href="#android-客户端与-release-下载">Android 与 Release</a> ·
  <a href="#开发日志与开源协议">开源协议</a>
</p>

</div>

---

> [!NOTE]
> **SakuraOS** 基于 **Cloudflare Workers (Static Assets) + Hono + D1 + 私有 R2** 构建，无需租用服务器、无需配置复杂数据库集群，仅凭白名单身份即可进入独属两个人的温柔私密空间。

## 核心亮点

- **🔒 双人私密，长期零运维**：仅白名单内的两位成员可通过邮箱或用户名直登，服务端使用 **HMAC-SHA256 HttpOnly Cookie** 签发永久滑动会话，无需额外配置外部鉴权网关；R2 存储桶全程保持私有，读写均走短期预签名直连。
- **🎀 日系奶油手账 × 软萌美学**：融合手作和纸胶带、印章角标、拍立得照片手帖、火漆信封与粉彩圆盘视觉，首页顶部提供宽敞双行手账小语横幅并支持双人随时自定义增删句子，兼顾桌面端 macOS 工作台与移动端单手顺滑交互。
- **🫧 明暗双主题 + 珠光液态流沙交互背景**：支持「樱花浅色」与「暗夜莓果」双主题；内置 WebGL 丝绸液态流沙与珠光闪片粒子层，响应手机陀螺仪倾斜、晃动湍流与指尖/鼠标水波交互，并提供省电静音模式。
- **📱 PWA + 原生 Android 双端协同**：浏览器即可一键「添加到主屏幕」以独立全屏运行；配套原生 Kotlin Android 壳（WebView + Edge-to-Edge 沉浸式全面屏 + 推送保活通道），随时随地秒开互动。
- **☁️ 免费 Cloudflare 全家桶架构**：前端静态资源、边缘 API、关系型数据库与对象存储全部运行在 Cloudflare 边缘网络，双人日常图文与短视频使用基本落入免费额度内。

---

## 功能矩阵

### 桌面五大互动小组件

| 小组件 | 能力与交互细节 |
| :--- | :--- |
| **💗 恋爱时钟** | 默认按天记录 **「♡ 我们相爱了 ♡」**，精确到秒的两位滚动里程表；支持一键切换自然历法「按年月」模式并持久化偏好；附带下一纪念日周期进度与环形倒计时。 |
| **🐰 双人实时心情** | Apple Find My 风格双人头像气泡（支持自由裁剪上传头像与开屏无缝融合动效）；预设与自定义心情均可随时编辑增删，更新后实时异步推送提醒对方。 |
| **💌 想对你说（火漆信封）** | 奶油手账信笺与火漆封缄体验；支持「悄悄封存，等 TA 点开拆封」、拆封仪式感微震动、快捷「收到啦 ♥」漂浮爱心回应、未拆封内容修改/撤回及往期历史翻阅。 |
| **🎡 今天吃什么（全池和纸轮盘）** | 真实粉彩和纸转盘，全候选池随机抽签；扇区单字语义关键词居中放大呈现（悬停/提示可看完整菜名），正向旋转指针落点与自由增删候选菜单。 |
| **📊 R2 存储空间监控** | 直接聚合 D1 `media` 元数据字节数，实时按「缩略图 / 无损原图 / 短视频」三段可视化呈现精确占比与剩余容量。 |

### 五大核心应用

| 应用模块 | 核心特性 |
| :--- | :--- |
| **📔 碎碎念 / 共同日记** | 手账风 **3 图网格**排版，支持多图本地 WebP 压缩 + 无损原图双轨直传 R2、单文件异常隔离与失败一键重试、实时进度条、点赞、评论与原图查看；桌面与移动导航徽标精准统计对方未读动态条数（0 条隐藏、超 99 显示 `99+`），打开浏览即刻消去并跨端持久化已读水位。 |
| **🖼️ 私密相册与视频墙** | 支持 **「双方都可见 / 仅自己可见」** 可见性分区隔离；列表卡片与首页拍立得手帖均采用纯图片极简奶油手账相框（视频仅保留极简播放图标），点开即进入竖/横图自适应全屏详情灯箱（完整展示标题、日期、上传者、可见范围与体积等元信息，支持左右切换/键盘/滑动切图、同源鉴权自动兜底加载、HTTP 206 Range 视频流畅拖动、收藏、权限切换、同步删源与无损原件保存）。 |
| **🗓️ 恋爱时间轴** | 浮动磨砂月份胶囊分组、手账玫瑰粉虚线竖轴串联每一段共同回忆与重要纪念节点。 |
| **✅ 情侣 100 件小事清单** | 预置 100 条约会与日常心动小事，支持自由编辑类别与子条目、完成进度统计与勾选粉色涟漪扩散动效。 |
| **⚙️ 三通道推送与隐私设置** | 查看登录身份、永久滑动会话与 PWA 安全状态；支持 **PushPlus / 企业微信**、**ntfy**（免谷歌保活）、**Firebase FCM**（原生推送）三通道独立开关、分事件类型细粒度提醒、一键测试推送、双人头像管理、自定义本人昵称（全站与推送实时同步，支持恢复默认）及安全退出/切换身份。 |

---

## 系统架构

```mermaid
flowchart LR
    subgraph Clients["双端客户端"]
        Web["Web / PWA 客户端\n(React 19 + Tailwind CSS v4 + WebGL 背景)"]
        Android["Android 原生客户端\n(Kotlin WebView + Edge-to-Edge + 通知桥接)"]
    end

    subgraph Edge["Cloudflare Workers 边缘层"]
        Assets["Static Assets\n(SPA 静态资源 + SW 缓存)"]
        Hono["Hono API 网关\n(/api/* · HMAC-SHA256 会话 · Zod 校验)"]
        Signer["R2 预签名服务\n(aws4fetch 短期直传 / 下载签名)"]
    end

    subgraph Storage["数据与私有存储"]
        D1[("Cloudflare D1\n(SQLite 业务表与媒体元数据)")]
        R2[("Cloudflare R2 私有桶\n(WebP 缩略图 / 无损原图 / 短视频)")]
    end

    subgraph Notify["三通道消息推送"]
        WeChat["PushPlus / 企业微信机器人"]
        Ntfy["ntfy 推送通道"]
        FCM["Firebase Cloud Messaging"]
    end

    Web -->|"HTTPS / PWA"| Assets
    Android -->|"WebView / 原生桥接"| Assets
    Web -->|"API 请求"| Hono
    Android -->|"API 请求"| Hono
    Hono -->|"SQL 读写"| D1
    Hono -->|"生成短期签名 URL"| Signer
    Web -.->|"PUT 直传 / GET Range 播放"| R2
    Android -.->|"PUT 直传 / GET Range 播放"| R2
    Hono -->|"异步提醒"| WeChat
    Hono -->|"异步提醒"| Ntfy
    Hono -->|"异步提醒"| FCM
```

<details>
<summary>📂 仓库目录结构一览</summary>

```text
sakura-os/
├── src/
│   ├── client/              # React 19 + Vite + Tailwind CSS v4 前端（小组件、子应用、液态流沙背景、PWA）
│   └── worker/              # Cloudflare Workers + Hono 后端（鉴权、API 路由、R2 预签名、三通道推送）
├── migrations/              # Cloudflare D1 SQL 迁移脚本（表结构、设备令牌、100 件小事、相册可见性）
├── android/                 # 原生 Kotlin Android WebView 工程（支持 Edge-to-Edge 与本地预览变体）
├── public/                  # PWA manifest 与图标资源
├── scripts/                 # 本地预览启动辅助脚本
├── docs/
│   ├── dev-logs/            # 按日归档的开发变更日志与索引
│   └── releases/            # 各版本 Release 说明模板
├── .github/workflows/       # Android 构建与自动 Release 工作流
├── wrangler.jsonc           # Cloudflare Workers 部署配置
└── LICENSE                  # MIT 开源协议
```

</details>

---

## 10 分钟免费部署到 Cloudflare

### 前置准备

- 一个 [Cloudflare](https://dash.cloudflare.com/) 免费账号，并将你自己的域名托管到 Cloudflare DNS（下文统一以 `home.yourdomain.com` 示意）
- 本机安装 [Node.js](https://nodejs.org/) `>= 20` 与 Git

### 第 1 步：克隆仓库并安装依赖

```bash
git clone https://github.com/LMLXN/sakura-os.git
cd sakura-os
npm install
```

### 第 2 步：创建 Cloudflare D1 数据库与私有 R2 存储桶

```bash
npx wrangler login
npx wrangler d1 create sakura-os-db
npx wrangler r2 bucket create sakura-os-media
```

记下命令输出的 `database_id` 以及 Cloudflare Dashboard 右侧栏显示的 **Account ID**。

### 第 3 步：更新 `wrangler.jsonc` 并初始化远端数据库

编辑根目录 `wrangler.jsonc`，将域名、数据库 ID、R2 Account ID 与双人白名单替换为自己的配置（建议保持 `"workers_dev": false`，仅通过自定义域名访问）：

```jsonc
{
  "workers_dev": false,
  "routes": [
    { "pattern": "home.yourdomain.com", "custom_domain": true }
  ],
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "sakura-os-db",
      "database_id": "<your-d1-database-id>",
      "migrations_dir": "migrations"
    }
  ],
  "vars": {
    "USER_A_EMAIL": "partner-a@example.com",
    "USER_A_NAME": "PartnerA",
    "USER_B_EMAIL": "partner-b@example.com",
    "USER_B_NAME": "PartnerB",
    "R2_ACCOUNT_ID": "<your-cloudflare-account-id>",
    "R2_BUCKET_NAME": "sakura-os-media",
    "R2_LIMIT_GB": "10",
    "SITE_URL": "https://home.yourdomain.com"
  }
}
```

随后对远端 D1 执行全部表结构与初始数据迁移：

```bash
npm run db:migrate:remote
```

### 第 4 步：配置私有 R2 存储桶与 CORS（严禁开启公开访问）

1. **保持 Bucket 私有**：在 Cloudflare Dashboard → **R2** → `sakura-os-media` → **Settings** 中，确认 **Public Development URL** 与 **Custom Domains** 均处于**关闭**状态。
2. **创建 R2 S3 API Token**：进入 **R2 → Manage R2 API Tokens → Create API Token**，仅授予 `sakura-os-media` 的 **Object Read & Write** 权限，妥善保存 `Access Key ID` 与 `Secret Access Key`。
3. **配置 R2 CORS Policy**：在 `sakura-os-media` → **Settings → CORS Policy** 中填入以下 JSON（将域名替换为你的实际域名）：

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

### 第 5 步：写入敏感 Secrets（严禁写入代码仓库）

```bash
# 必填：R2 S3 预签名密钥
npx wrangler secret put R2_ACCESS_KEY_ID
npx wrangler secret put R2_SECRET_ACCESS_KEY

# 推荐：会话 Cookie 独立随机签名密钥（未设置时默认基于环境参数派生）
npx wrangler secret put SESSION_SECRET

# 可选通道 1（微信推送 - PushPlus：A 操作推给 B，B 操作推给 A）
npx wrangler secret put PUSHPLUS_TOKEN_A
npx wrangler secret put PUSHPLUS_TOKEN_B
# 若使用一对多群组推送，可额外设置：
# npx wrangler secret put PUSHPLUS_TOPIC

# 可选通道 1 备选（企业微信群机器人）
npx wrangler secret put WECOM_WEBHOOK_URL

# 可选通道 2（ntfy 推送，适合国内免谷歌环境 Android 保活提醒）
npx wrangler secret put NTFY_SERVER      # 可选，默认 https://ntfy.sh
npx wrangler secret put NTFY_TOKEN       # 可选，私有 ntfy 服务鉴权令牌
npx wrangler secret put NTFY_TOPIC_A
npx wrangler secret put NTFY_TOPIC_B

# 可选通道 3（Firebase Cloud Messaging 原生 Android 推送）
npx wrangler secret put FCM_SERVICE_ACCOUNT_JSON
```

### 第 6 步：一键构建并部署上线

```bash
npm run typecheck
npm run deploy
```

部署完成后访问 `https://home.yourdomain.com`，输入 `USER_A_EMAIL`/`USER_A_NAME` 或 `USER_B_EMAIL`/`USER_B_NAME` 即可进入空间。

### 环境变量与 Secrets 完整清单

| 变量名 | 配置位置 | 是否必填 | 说明 |
| :--- | :--- | :---: | :--- |
| `USER_A_EMAIL` / `USER_A_NAME` | `wrangler.jsonc` (`vars`) | 必填 | 成员 A 的白名单登录邮箱与默认显示昵称（登录不区分大小写，登录后可在设置中自定义） |
| `USER_B_EMAIL` / `USER_B_NAME` | `wrangler.jsonc` (`vars`) | 必填 | 成员 B 的白名单登录邮箱与默认显示昵称（登录不区分大小写，登录后可在设置中自定义） |
| `R2_ACCOUNT_ID` | `wrangler.jsonc` (`vars`) | 必填 | Cloudflare Account ID，用于拼装 R2 S3 Endpoint |
| `R2_BUCKET_NAME` | `wrangler.jsonc` (`vars`) | 必填 | 私有 R2 Bucket 名称（如 `sakura-os-media`） |
| `R2_LIMIT_GB` | `wrangler.jsonc` (`vars`) | 必填 | 存储空间监控面板显示的配额上限（GB，免费额度通常填 `"10"`） |
| `SITE_URL` | `wrangler.jsonc` (`vars`) | 必填 | 站点完整 HTTPS 地址（如 `https://home.yourdomain.com`），用于推送卡片直达链接 |
| `R2_ACCESS_KEY_ID` | Wrangler Secret | 必填 | R2 S3 API Access Key ID，用于签发短期预签名直传与下载 URL |
| `R2_SECRET_ACCESS_KEY` | Wrangler Secret | 必填 | R2 S3 API Secret Access Key |
| `SESSION_SECRET` | Wrangler Secret | 推荐 | `sakura_session` Cookie 的 HMAC-SHA256 独立签名密钥 |
| `PUSHPLUS_TOKEN_A` / `PUSHPLUS_TOKEN_B` | Wrangler Secret | 可选 | 成员 A/B 各自的 PushPlus 推送 Token |
| `PUSHPLUS_TOPIC` | Wrangler Secret | 可选 | PushPlus 一对多群组编码 |
| `WECOM_WEBHOOK_URL` | Wrangler Secret | 可选 | 企业微信机器人 Webhook URL |
| `NTFY_SERVER` / `NTFY_TOKEN` | Wrangler Secret | 可选 | 自定义 ntfy 服务地址（默认 `https://ntfy.sh`）与访问令牌 |
| `NTFY_TOPIC_A` / `NTFY_TOPIC_B` | Wrangler Secret | 可选 | 成员 A/B 各自的 ntfy 订阅主题名 |
| `FCM_SERVICE_ACCOUNT_JSON` | Wrangler Secret | 可选 | Firebase Service Account JSON 原文，用于服务端直推 FCM v1 |

<details>
<summary>🛡️ 上线前生产安全与 PWA 核对清单</summary>

| 检查项 | 预期行为 | 校验位置 |
| :--- | :--- | :--- |
| **禁止默认 `workers.dev`** | `workers_dev: false`，仅通过自定义域名访问 | `wrangler.jsonc` |
| **API 优先进入 Worker** | `assets.run_worker_first: ["/api/*"]` | `wrangler.jsonc` |
| **双人白名单身份识别** | 仅白名单邮箱或用户名可登录签发 `sakura_session`；未登录访问 `/api/*` 返回 `401` | `src/worker/routes/auth.ts` / `src/worker/middleware/auth.ts` |
| **本地 R2 回退隔离** | `isDevMock` 仅在请求来自 `localhost` / `127.0.0.1` 时启用，生产始终走 R2 预签名 | `src/worker/middleware/auth.ts` / `src/worker/services/r2Sign.ts` |
| **R2 私有与直传** | Bucket 不公开；列表返回 2 小时短期签名 GET URL；大文件上传不经由 Worker 中转 | `src/worker/services/r2Sign.ts` |
| **PWA SW 放行规则** | `navigateFallbackDenylist: [/^\/api\//, /^\/cdn-cgi\//]` 且 `/api/*`、`/cdn-cgi/*` 为 `NetworkOnly` | `vite.config.ts` / `dist/sw.js` |
| **登录态失效自恢复** | `apiFetch` 检测到 `401` / `AUTH_REQUIRED` 时自动切回登录门禁界面 | `src/client/lib/api.ts` / `src/client/App.tsx` |
| **移动端 PWA 安装** | Chrome / Edge 打开站点后可「添加到主屏幕」，以 `standalone` 全屏运行 | `public/manifest.webmanifest` |

</details>

---

## 本地开发与联调

### 1. 基础本地全栈启动

首次在本地运行前，先安装依赖并初始化本地 D1 数据库：

```bash
npm install
npm run db:migrate:local
```

根据需要选择一体化模式或前后端分离热更新模式：

```bash
# 方式 A：构建前端后通过 Wrangler 一体化运行（推荐，最贴近生产同域环境）
npm run build
npm run dev:worker
# 访问 http://127.0.0.1:8787

# 方式 B：前端热更新联调（需另开终端先运行 npm run dev:worker）
npm run dev
# 访问 http://localhost:5173（/api 自动代理到 127.0.0.1:8787）
```

> 本地开发未配置 R2 S3 API Secret 时，文件上传与读取会自动回退到本地 Wrangler `MEDIA_BUCKET` binding（完整支持 HTTP 206 Range 视频拖动）；生产环境则严格走 `aws4fetch` 预签名直连 R2。

### 2. 独立本地预览环境与双端验收

项目提供独立的回环预览配置（`wrangler.preview.jsonc` + `npm run preview:synced`），用于在不触碰任何生产数据的前提下完成桌面端浏览器与 Android 模拟器双端联调：

- 仅监听回环地址 `http://127.0.0.1:8797/`，使用完全隔离的本地 D1 / R2 持久化目录（位于 `.gitignore` 排除的 `.wrangler/synced-preview/`）；
- 使用本地测试身份 `preview-a` / `preview-b`，并通过 `LOCAL_PREVIEW=1` 自动禁用所有外部消息推送通道与生产预签名。

```bash
npm run typecheck
npm run build
npm run preview:synced
```

启动后在 Chrome / Edge / Chromium 中访问 `http://127.0.0.1:8797/` 即可体验 Web 端。

如需同步验证 **Android 原生预览包**（需准备 JDK 17、Gradle 8.7、Android SDK 35 与 ADB）：

- 本地预览变体使用独立包名 `com.sakuraos.app.preview`，不会覆盖正式版 App 及其数据，WebView 固定指向 `http://127.0.0.1:8797`；
- Windows 环境下若项目路径包含非 ASCII（中文）字符，AGP 8.5.2 会拒绝原地编译，可先将 `android/` 干净复制到纯 ASCII 目录并排除本地构建缓存与敏感凭据后再构建安装：

```powershell
# 示例：复制到纯 ASCII 临时构建目录（排除缓存与任何凭据）
$previewAndroid = 'C:\sakura-android-build'
robocopy android $previewAndroid /E /XD .gradle build /XF local.properties google-services.json *.jks *.keystore *.p12 *.pfx .env* .dev.vars*
if ($LASTEXITCODE -ge 8) { throw 'Android 工程复制失败' }

# 构建独立本地预览调试包
gradle -p $previewAndroid -PlocalPreview assembleLocalPreview

# 使用 adb devices -l 确认你的模拟器/真机序列号，将 <device-serial> 替换为实际值
adb -s <device-serial> reverse tcp:8797 tcp:8797
adb -s <device-serial> install -r "$previewAndroid\app\build\outputs\apk\localPreview\app-localPreview.apk"
adb -s <device-serial> shell am start -n com.sakuraos.app.preview/com.sakuraos.app.MainActivity
```

---

## Android 客户端与 Release 下载

SakuraOS 通过 GitHub Actions 自动化工作流（[`.github/workflows/release.yml`](.github/workflows/release.yml)）在每次发布版本标签（如 `v1.0.0`）或手动触发时，自动完成类型检查、Web 构建、Android APK 编译并归档到 **GitHub Releases**：

| Release 附件 | 说明 |
| :--- | :--- |
| `SakuraOS-<tag>.apk` | 原生 Android WebView 客户端（Android 8.0+ / API 26+），支持全面屏沉浸、下拉刷新、相册媒体上传下载与消息提醒桥接 |
| `SakuraOS-web-dist-<tag>.zip` | 预构建的 Web 静态产物压缩包（仅含 `dist/`，不含任何本地状态、环境变量或私密媒体） |

### 在你自己的 Fork 中自动构建 Android APK

1. 修改 `android/app/build.gradle.kts` 中的 `SITE_URL` 为你自己的专属域名（例如 `https://home.yourdomain.com`）。
2. （可选）在仓库 **Settings → Secrets and variables → Actions** 中配置以下 Secrets：
   - `FIREBASE_GOOGLE_SERVICES_JSON`：Firebase `google-services.json` 原文或 Base64（未配置时自动跳过 FCM，国内保活与 ntfy 仍可工作）
   - `ANDROID_KEYSTORE_BASE64`、`ANDROID_KEYSTORE_PASSWORD`、`ANDROID_KEY_ALIAS`、`ANDROID_KEY_PASSWORD`：正式签名密钥库（未配置时安全回退 debug 签名）
3. 推送符合 `v*` 规则的标签（如 `git tag v1.0.0 && git push origin v1.0.0`）或在 Actions 页面手动运行 **Release SakuraOS** 工作流，即可自动生成包含 APK 与 Web 构建包的 Release（若存在 `docs/releases/<tag>.md` 将自动作为发布说明）。

> [!WARNING]
> **未来对外公开前的脱敏注意事项**
>
> 若当前仓库处于私密自用状态，在将来准备改为 **Public（公开开源）** 或向外部用户分发前，请务必完成以下检查：
> 1. 将 `wrangler.jsonc` 中的私人域名、个人邮箱、昵称、Cloudflare Account ID 与 D1 Database ID 替换为通用示例占位符（或拆分为 `wrangler.example.jsonc`）；
> 2. 将 `android/app/build.gradle.kts` 中写死的线上 `SITE_URL` 改为通过 Gradle 属性 / 环境变量注入，避免公开仓库或公开发布的 APK 指向个人私有站点；
> 3. 核查开发日志、Git 提交历史与 Release 附件，确保不包含任何私人域名、个人邮箱、头像、截图、密钥、证书或本地数据副本。

---

## 开发日志与开源协议

- **开发变更日志**：完整的迭代记录与本地/双端验证记录请查阅 [开发变更日志索引](docs/dev-logs/README.md)（按 [AGENTS.md](AGENTS.md) 规范按日归档）。
- **版本发布说明**：各里程碑版本更新摘要存放于 [`docs/releases/`](docs/releases/v1.0.0.md)。
- **开源协议**：本项目基于 **[MIT License](LICENSE)** 开源，欢迎在保留版权声明的前提下自由使用、改造与二次创作。

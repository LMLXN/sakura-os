# SakuraOS —— 双人专属私密情侣空间工程交接规范 (AI Coding Handoff Spec)

> **给 AI 编程助手的指令**：请将本文档作为项目的**唯一权威技术与产品规范（Source of Truth）**，并结合同目录下的交互视觉原型参考文件 `SakuraOS.jsx` 进行全栈开发。请严格遵守本文档中的 Cloudflare 架构约束、安全规则、PWA 缓存避坑要求及分阶段交付顺序；不要擅自引入重型 Node.js 依赖或偏离 Apple HIG 樱花粉设计系统。

---

## 1. 项目概览与核心目标

打造一个**完全私密、仅限双人访问、长期零运维成本**的 Cloudflare 全栈情侣网站 **SakuraOS**：
* **核心体验**：结合「Apple iOS / iPadOS 主屏幕小组件 + macOS 毛玻璃桌面」交互，整体采用低饱和度**樱花粉 × 毛玻璃**视觉，支持樱花浅色与暗夜莓果深色双主题。
* **主力终端**：安卓手机 **PWA**（添加到主屏幕全屏运行，像独立原生 App），兼顾电脑端 macOS 桌面浏览器。
* **网络环境**：国内访问（具备代理环境），前端必须极致轻量，严禁引入体积庞大的中文字体包，直接使用系统原生字体栈。
* **隐私与成本**：全站由 **Cloudflare Zero Trust Access** 拦截保护，仅放行双人白名单邮箱；使用 **Cloudflare Workers + D1 + R2**，充分利用免费额度。

---

## 2. 技术栈选型（严格锁定）

| 层级 | 推荐选型 | 说明 |
| :--- | :--- | :--- |
| **构建与托管** | **Cloudflare Workers (Static Assets)** + Vite | 单体统一部署，前后端同域，彻底规避跨域与 Cookie 鉴权问题 |
| **前端框架** | React 18/19 + TypeScript + Tailwind CSS + `lucide-react` | 与参考原型 `SakuraOS.jsx` 保持 100% 视觉与组件结构一致 |
| **PWA 方案** | `vite-plugin-pwa` (Workbox `injectManifest` 或严格 `runtimeCaching`) | 支持安卓添加到桌面；必须严格放行 Access 与 API 路径 |
| **后端框架** | **Hono** (运行于 Cloudflare Workers) | 轻量、TypeScript 原生、Zod 校验友好 |
| **数据库** | **Cloudflare D1** (SQLite) | 存储动态、心情、留言、清单、时间轴及 R2 媒体元数据 |
| **对象存储** | **Cloudflare R2** | 10GB 免费存储 + 零流出流量费；存 WebP 缩略图、无损原图与短视频 |
| **R2 预签名库** | **`aws4fetch`** | Workers 专用极轻量 S3 V4 签名库（**禁止**引入庞大的 `@aws-sdk/client-s3`） |
| **JWT 验签库** | **`jose`** | 用于验证 Cloudflare Access 请求头 `Cf-Access-Jwt-Assertion` |
| **前端图片压缩** | `browser-image-compression` 或原生 Canvas `toBlob('image/webp')` | 上传前在手机浏览器端生成 ~200KB WebP 展示图 |
| **手机消息推送** | 微信推送（**PushPlus** / **企业微信 Webhook**） | 后端 Workers 通过 `ctx.waitUntil()` 异步触发，免代理直达安卓微信 |

---

## 3. 推荐项目目录结构

```text
sakura-os/
├── wrangler.jsonc              # Cloudflare Workers + Static Assets + D1 + R2 配置
├── package.json
├── vite.config.ts              # Vite + Tailwind + vite-plugin-pwa 配置
├── migrations/
│   └── 0001_init.sql           # D1 数据库初始化脚本
├── src/
│   ├── client/                 # React 前端源码（基于 SakuraOS.jsx 拆分）
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   ├── index.css           # 自定义动画 keyframes 与滚动条样式
│   │   ├── lib/
│   │   │   ├── api.ts          # 封装 fetch 请求、401/Access 过期重载处理
│   │   │   ├── calendar.ts     # 恋爱时钟精确历法借位计算工具
│   │   │   └── mediaUpload.ts  # 前端 WebP 压缩 + R2 预签名直传逻辑
│   │   ├── components/
│   │   │   ├── RollingClock.tsx        # 两位补零滚动数字里程表组件
│   │   │   ├── widgets/
│   │   │   │   ├── LoveClockWidget.tsx # 恋爱时钟与纪念日卡片
│   │   │   │   ├── MoodWidget.tsx      # 双人实时心情（Find My 风格）
│   │   │   │   ├── WhisperWidget.tsx   # 「想对你说」信封拆封 & 收到啦 ♥
│   │   │   │   ├── FoodWheelWidget.tsx # 今天吃什么（iOS 滚轮 + 震动）
│   │   │   │   └── R2StorageWidget.tsx # R2 空间分段进度条
│   │   │   └── apps/
│   │   │       ├── JournalApp.tsx      # 碎碎念 / 共同日记
│   │   │       ├── GalleryApp.tsx      # 私密相册与视频墙 + Lightbox
│   │   │       ├── TimelineApp.tsx     # 恋爱时间轴
│   │   │       ├── BucketApp.tsx       # 情侣清单（粉色涟漪勾选）
│   │   │       └── SettingsApp.tsx     # Access 状态、R2 信息与微信推送开关
│   └── worker/                 # Cloudflare Workers + Hono 后端源码
│       ├── index.ts            # Hono 路由入口与全局错误处理
│       ├── types.ts            # Env Bindings 与用户类型定义
│       ├── middleware/
│       │   └── auth.ts         # CF Access JWT 校验 + 本地开发 Mock 中间件
│       ├── services/
│       │   ├── r2Sign.ts       # aws4fetch 生成 R2 Presigned PUT/GET URL
│       │   └── wechatPush.ts   # PushPlus / 企业微信异步推送服务
│       └── routes/
│           ├── bootstrap.ts    # 首屏聚合接口（减少移动端 RTT）
│           ├── widgets.ts      # 纪念日、心情、想对你说、吃什么接口
│           ├── moments.ts      # 碎碎念 CRUD、点赞、评论
│           ├── gallery.ts      # 媒体上传签发、确认入库、列表、精选、原件获取
│           ├── timeline.ts     # 时间轴 CRUD
│           ├── bucket.ts       # 情侣清单 CRUD 与打卡
│           └── settings.ts     # 推送偏好配置与测试推送
└── public/
    ├── manifest.webmanifest    # PWA 清单（standalone、粉色 theme_color）
    └── icons/                  # 192x192 & 512x512 樱花粉 App 图标
```

---

## 4. Cloudflare 配置与环境变量规范

### 4.1 `wrangler.jsonc` 核心骨架

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "sakura-os",
  "main": "src/worker/index.ts",
  "compatibility_date": "2026-01-01",
  "workers_dev": false, // 禁止暴露默认 workers.dev，防止绕过 Access
  "assets": {
    "directory": "./dist",
    "binding": "ASSETS",
    "not_found_handling": "single-page-application",
    "run_worker_first": ["/api/*"] // 确保所有 API 请求优先进入 Hono
  },
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "sakura-os-db",
      "database_id": "<REPLACE_WITH_D1_ID>"
    }
  ],
  "r2_buckets": [
    {
      "binding": "MEDIA_BUCKET",
      "bucket_name": "sakura-os-media"
    }
  ],
  "vars": {
    "USER_A_EMAIL": "a@example.com",
    "USER_A_NAME": "小桃",
    "USER_B_EMAIL": "b@example.com",
    "USER_B_NAME": "阿柚",
    "CF_ACCESS_TEAM_DOMAIN": "https://<your-team>.cloudflareaccess.com",
    "CF_ACCESS_AUD": "<REPLACE_WITH_ACCESS_AUD>",
    "R2_ACCOUNT_ID": "<REPLACE_WITH_CF_ACCOUNT_ID>",
    "R2_BUCKET_NAME": "sakura-os-media",
    "R2_LIMIT_GB": "10",
    "SITE_URL": "https://home.yourdomain.com"
  }
}
```

### 4.2 敏感 Secrets（通过 `wrangler secret put` 注入，严禁写入代码仓库）
* `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY`：R2 S3 API Token，用于 `aws4fetch` 签发预签名直传与私有下载链接。
* `PUSHPLUS_TOKEN_A` / `PUSHPLUS_TOKEN_B`：分别对应两人的 PushPlus Token（A 操作推送给 B，B 操作推送给 A；若使用一对多群组也可配置 `PUSHPLUS_TOPIC`）。
* `WECOM_WEBHOOK_URL`：可选，企业微信群机器人 Webhook URL（当通道切换为 `wecom` 时使用）。
* 本地开发变量（仅写入 `.dev.vars`，加入 `.gitignore`）：`DEV_MOCK_USER="A"`，允许本地 `wrangler dev` 免 Access 调试，生产环境严禁启用。

---

## 5. D1 数据库表结构（`migrations/0001_init.sql`）

请直接采用以下 SQLite Schema（所有时间使用 ISO 8601 字符串或 Unix 毫秒时间戳，JSON 字段尽量克制以便聚合查询）：

```sql
-- 1. 全局键值对设置（恋爱时钟配置、微信推送通道与各事件开关）
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

-- 2. 双人实时心情（固定 2 行：user_id = 'A' | 'B'）
CREATE TABLE IF NOT EXISTS moods (
  user_id TEXT PRIMARY KEY CHECK (user_id IN ('A', 'B')),
  emoji TEXT NOT NULL,
  label TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

-- 3. 「想对你说」留言表（支持悄悄封存、拆封状态与「收到啦 ♥」回应）
CREATE TABLE IF NOT EXISTS whispers (
  id TEXT PRIMARY KEY,
  author TEXT NOT NULL CHECK (author IN ('A', 'B')),
  content TEXT NOT NULL,
  sealed INTEGER NOT NULL DEFAULT 1,        -- 1=发送时封存，0=直接展示
  opened INTEGER NOT NULL DEFAULT 0,        -- 1=已拆封
  opened_at INTEGER,
  received_by TEXT NOT NULL DEFAULT '[]',   -- JSON 数组，如 '["B"]'
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_whispers_created ON whispers(created_at DESC);

-- 4. 「今天吃什么」候选池
CREATE TABLE IF NOT EXISTS foods (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_by TEXT NOT NULL CHECK (created_by IN ('A', 'B')),
  created_at INTEGER NOT NULL
);

-- 5. 媒体元数据表（R2 双轨存储核心：同时支撑相册、碎碎念配图、R2 空间精确统计）
CREATE TABLE IF NOT EXISTS media (
  id TEXT PRIMARY KEY,
  author TEXT NOT NULL CHECK (author IN ('A', 'B')),
  media_type TEXT NOT NULL CHECK (media_type IN ('photo', 'video')),
  title TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  taken_date TEXT NOT NULL,                 -- YYYY-MM-DD
  thumb_key TEXT,                           -- R2 key: thumbs/xxxx.webp（图片展示图或视频封面）
  thumb_size_bytes INTEGER NOT NULL DEFAULT 0,
  original_key TEXT NOT NULL,               -- R2 key: originals/xxxx.heic 或 videos/xxxx.mp4
  original_size_bytes INTEGER NOT NULL DEFAULT 0,
  mime_type TEXT NOT NULL,
  duration_sec INTEGER,                     -- 视频时长（秒）
  favorite INTEGER NOT NULL DEFAULT 0,      -- 是否加入精选集
  show_in_gallery INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_media_created ON media(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_media_type ON media(media_type);

-- 6. 碎碎念 / 共同日记
CREATE TABLE IF NOT EXISTS moments (
  id TEXT PRIMARY KEY,
  author TEXT NOT NULL CHECK (author IN ('A', 'B')),
  content TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  media_ids TEXT NOT NULL DEFAULT '[]',     -- JSON 数组，关联 media.id
  likes TEXT NOT NULL DEFAULT '[]',         -- JSON 数组，如 '["A","B"]'
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_moments_created ON moments(created_at DESC);

-- 7. 碎碎念评论
CREATE TABLE IF NOT EXISTS moment_comments (
  id TEXT PRIMARY KEY,
  moment_id TEXT NOT NULL,
  author TEXT NOT NULL CHECK (author IN ('A', 'B')),
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (moment_id) REFERENCES moments(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_comments_moment ON moment_comments(moment_id, created_at ASC);

-- 8. 恋爱时间轴
CREATE TABLE IF NOT EXISTS timeline (
  id TEXT PRIMARY KEY,
  author TEXT NOT NULL CHECK (author IN ('A', 'B')),
  event_date TEXT NOT NULL,                 -- YYYY-MM-DD
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  tag TEXT NOT NULL DEFAULT '特别时刻',
  media_id TEXT,                            -- 可选关联封面媒体
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_timeline_date ON timeline(event_date DESC);

-- 9. 情侣清单（100件小事 / 探店打卡 / 旅行愿望）
CREATE TABLE IF NOT EXISTS bucket_items (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,                   -- '100件小事' | '探店打卡' | '旅行愿望'
  title TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  done_date TEXT,                           -- YYYY-MM-DD
  media_id TEXT,                            -- 可选打卡照片
  created_by TEXT NOT NULL CHECK (created_by IN ('A', 'B')),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bucket_created ON bucket_items(created_at DESC);
```

---

## 6. 核心工程规范与避坑指南（必须严格实现）

### 6.1 Cloudflare Zero Trust Access 鉴权与身份映射
1. **生产环境校验**：在 `src/worker/middleware/auth.ts` 中提取请求头 `Cf-Access-Jwt-Assertion`（若缺失则回退尝试 Cookie `CF_Authorization`）。
2. 使用 `jose` 的 `createRemoteJWKSet(new URL(`${env.CF_ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`))` 验证 JWT 签名、过期时间以及 `aud === env.CF_ACCESS_AUD`。
3. 从 JWT Payload 提取 `email`（转小写对比）：
   * 匹配 `env.USER_A_EMAIL` -> 注入上下文 `user = { id: 'A', name: env.USER_A_NAME, email }`
   * 匹配 `env.USER_B_EMAIL` -> 注入上下文 `user = { id: 'B', name: env.USER_B_NAME, email }`
   * 其余任何邮箱 -> 直接返回 `403 Forbidden`。
4. **本地开发模式**：仅当 `env.DEV_MOCK_USER` 存在且请求来自 `localhost` / `127.0.0.1` 时，允许通过请求头 `X-Dev-User: A|B` 切换身份以便联调。

### 6.2 R2 双轨存储、预签名直传与私有视频 Range 播放
1. **照片上传双轨流程**：
   * 手机选中照片后，前端使用 Canvas/压缩库生成一份最大边长 1600px、质量 0.82 的 WebP 缩略图（约 150~250KB），同时保留原始文件（HEIC/JPG/PNG/DNG）。
   * 请求 `POST /api/gallery/presign` 获取两个 R2 Presigned PUT URL（分别对应 `thumbs/{uuid}.webp` 与 `originals/{uuid}.{ext}`）。
   * 前端直接并行 `PUT` 上传到 R2（**不经由 Worker 代理大文件，彻底绕开 Workers 100MB 请求体限制**）。
   * 上传完毕后调用 `POST /api/gallery/confirm` 将 `media` 记录（含精确字节大小 `thumb_size_bytes`、`original_size_bytes`）写入 D1。
2. **短视频直传与流畅播放**：
   * 前端尝试用 `<video>` + `<canvas>` 截取第 0.5 秒作为 WebP 封面图（若失败则跳过封面，直接展示渐变占位），视频本体通过 R2 Presigned PUT URL 直传。
   * **私有媒体安全访问（关键）**：因为网站完全私密，**禁止开启 R2 Bucket 公开访问**。推荐采用以下方案：
     * 列表接口返回每条媒体的**短期 R2 Presigned GET URL**（如有效期 2 小时，使用 `aws4fetch` 在 Worker 内零网络开销本地签名生成），前端 `<img>` 和 `<video>` 直接访问该签名链接。
     * **优势**：R2 原生完美支持 `HTTP 206 Partial Content (Range)` 分片拖动，且无需配置跨子域 Cookie，安卓 PWA 内播放视频丝滑无卡顿。
     * 注意在 Cloudflare R2 Bucket 设置中配置 **CORS 规则**，允许来自 `https://home.yourdomain.com` 和 `http://localhost:5173` 的 `GET, PUT, HEAD` 请求。
3. **R2 空间监控统计**：
   * 在 `/api/bootstrap` 中直接通过一条 SQL 聚合统计 D1 `media` 表：
     * 缩略图总量：`SUM(thumb_size_bytes)`
     * 无损原图总量：`SUM(CASE WHEN media_type = 'photo' THEN original_size_bytes ELSE 0 END)`
     * 短视频总量：`SUM(CASE WHEN media_type = 'video' THEN original_size_bytes ELSE 0 END)`

### 6.3 微信推送（非阻塞实现）
1. 所有触发推送的写接口（发「想对你说」、拆封后点亮「收到啦 ♥」、改心情、发碎碎念、评论、传相册、勾选清单），在完成 D1 写入后，检查 `app_settings` 中的推送开关：
   * 使用 `c.executionCtx.waitUntil(sendWechatPush(...))` 异步发送，**绝不阻塞主接口响应**，且内部 `try/catch` 吞掉网络异常防止影响正常业务。
2. **接收方路由**：如果当前操作者是 `A`，则推送给 `B`（反之亦然）；测试推送接口 `POST /api/settings/test-push` 推送给当前操作者本人用于验证。
3. **双通道适配**：
   * `pushplus`：`POST https://www.pushplus.plus/send`，Body `{ token, title: "SakuraOS 提醒", content, template: "txt" }`，文案附带直达链接 `env.SITE_URL`。
   * `wecom`：`POST env.WECOM_WEBHOOK_URL`，Body `{ msgtype: "markdown", markdown: { content } }`。

### 6.4 安卓 PWA 与 Service Worker 防坑铁律（极重要）
配置 `vite-plugin-pwa` 时**必须满足以下规则**，否则 30 天 Cloudflare Access 免登过期时 PWA 会白屏卡死：
1. `navigateFallbackDenylist: [/^\/api\//, /^\/cdn-cgi\//]`
2. 对 `/cdn-cgi/access/*` 和 `/api/*` 强制配置 `NetworkOnly` 策略，**严禁缓存任何 API 响应或 Access 重定向页面**。
3. 前端 `api.ts` 拦截器：当 `fetch('/api/...')` 收到 `401`、`403` 或响应被重定向至 Cloudflare Access 登录页（`res.type === 'opaqueredirect'` 或返回 HTML 而非 JSON）时，提示「登录态已过期，正在重新验证」并执行 `window.location.reload()` 唤起 Access 邮箱验证。

---

## 7. REST API 契约清单

所有接口挂载于 `/api`，均经过 `authMiddleware` 鉴权：

* `GET /api/bootstrap`：一次性返回首屏全部数据（当前用户与伴侣信息、恋爱时钟设置、双人心情、最新 10 条「想对你说」、吃什么菜单、R2 空间统计、推送设置），极大加快国内手机首屏打开速度。
* `PUT /api/settings/anniversary`：更新在一起时间（含秒）、下一个纪念日标题与日期。
* `PUT /api/mood`：更新当前用户心情 `{ emoji, label }` -> 异步推送微信。
* `GET /api/whispers` / `POST /api/whispers`：获取往期「想对你说」 / 发送新留言 `{ content, sealed }` -> 异步推送微信。
* `POST /api/whispers/:id/unseal`：拆封悄悄话（置 `opened = 1`）。
* `POST /api/whispers/:id/receive`：切换点亮「收到啦 ♥」 -> 点亮且非本人所发时异步推送微信。
* `POST /api/foods` / `DELETE /api/foods/:id`：增删「今天吃什么」菜单项。
* `GET /api/moments` / `POST /api/moments` / `POST /api/moments/:id/like` / `POST /api/moments/:id/comments`：碎碎念流、发布、点赞、评论。
* `POST /api/gallery/presign`：签发 R2 直传 Presigned PUT URL。
* `POST /api/gallery/confirm`：确认文件直传完成并写入 `media` 表 -> 异步推送微信。
* `GET /api/gallery?tab=all|favorites|videos`：分页拉取相册（返回含短期签名链接的 `thumbUrl` / `originalUrl`）。
* `PATCH /api/gallery/:id/favorite` / `DELETE /api/gallery/:id`：切换精选集 / 删除媒体（同步清理 R2 文件与 D1 记录）。
* `GET /api/timeline` / `POST /api/timeline` / `DELETE /api/timeline/:id`：恋爱时间轴增删查。
* `GET /api/bucket` / `POST /api/bucket` / `PATCH /api/bucket/:id/toggle` / `DELETE /api/bucket/:id`：情侣清单增删查与打卡。
* `PUT /api/settings/push` / `POST /api/settings/test-push`：保存推送通道与事件开关 / 发送测试通知。

---

## 8. 前端视觉与交互细节规范（以 `SakuraOS.jsx` 为准）

AI 在拆分和实现前端组件时，**必须完整保留原型 `SakuraOS.jsx` 中已确认的设计与动效**：

1. **视觉系统**：
   * 背景：动态弥散流体渐变壁纸（浅色 `#FFF9FB` / `#FCE7F3` / `#FFE4E6`；深色 `#180C15` 暗夜莓果紫）。
   * 容器：`rounded-[22px]`、`backdrop-blur-xl`、半透明奶白基底 + 1px 高光描边。
   * 强调色：玫瑰浆果粉 `#F43F5E` / `#EC4899`；全局使用系统无衬线字体栈 + 数字 `tabular-nums`。
   * 双端自适应：移动端（`< 768px`）默认 PWA 主屏幕网格 + 底部悬浮毛玻璃 Dock + iOS 底部滑出圆角 Sheet；桌面端呈现 macOS 顶栏 + 12 列桌面网格 + 居中模态窗口 + 底部悬浮 Dock。
2. **恋爱时钟组件 (`RollingClock.tsx`) —— 严格还原**：
   * 按自然历法逐级借位精确计算 `年 / 月 / 日 / 时 / 分 / 秒`，每秒实时更新。
   * **统一两位数补零格式**：如 `01年07月12日` `08时05分09秒`。
   * **不满一年自动隐藏年**：当 `years === 0` 时不渲染 `XX年`，仅显示 `07月12日` `08时05分09秒`。
   * **垂直滚动里程表动效防错位写法**：单数字组件必须采用**固定容器尺寸（`width: 0.64em; height: 1.3em; lineHeight: 1`）+ `absolute inset-0 flex items-center justify-center` 单步滚入/滚出 Keyframe 动画（`digitOutUp` / `digitInUp`）**，且外层行使用 `items-center`（禁止使用 10 格长条 `translateY` + `items-baseline`，避免个位秒数偏移错位）。
3. **「想对你说」组件 (`WhisperWidget.tsx`)**：
   * 樱花粉渐变顶栏，显示信封图标、「想对你说」、历史条数角标按钮和「写一句想对你说」按钮。
   * 支持发送时勾选「悄悄封存，等 TA 点开拆封」；未拆封时展示樱花封口封面与「轻触拆封」按钮；拆封后展示暖心正文与带漂浮爱心微动效的「收到啦 ♥」按钮。
4. **「今天吃什么」与「情侣清单」**：
   * 吃什么抽取结束时调用 `navigator.vibrate?.(20)` 轻触震动；
   * 情侣清单勾选时播放粉色涟漪扩散动效（`animate-pink-ripple`）。

---

## 9. 分阶段实施路线（请 AI 按顺序逐步交付）

请按以下 3 个 Phase 推进，每完成一个 Phase 后向我汇报验证方法，确认通过后再进入下一阶段：

### Phase 1：骨架、鉴权、高频桌面小组件与碎碎念（MVP 上线）
1. 初始化 Vite + React + Tailwind + Hono + Wrangler 项目，配置 `wrangler.jsonc` 和 D1 迁移脚本 `0001_init.sql`。
2. 实现 `auth.ts`（CF Access JWT 验证 + 本地 Mock）、`wechatPush.ts`（PushPlus + 企业微信）及 `/api/bootstrap`。
3. 迁移 `SakuraOS.jsx` 视觉外壳、浅/深色切换（本地 `localStorage` 持久化）、安卓 PWA `manifest` 与安全的 Service Worker 配置。
4. 联调上线五大桌面组件中的：**恋爱时钟（滚动数字）、双人心情、「想对你说」、今天吃什么**，以及 **碎碎念模块**（含前端压缩 WebP + R2 预签名直传）和 **设置页推送开关**。

### Phase 2：私密相册与视频墙、时间轴、情侣清单与 R2 监控
1. 完善 R2 `aws4fetch` 预签名直传与短期签名下载，支持大视频直传与 HTTP Range 流畅播放。
2. 联调上线 **私密相册与视频墙**（全部/精选集/视频筛选、全屏毛玻璃 Lightbox、无损原件查看下载）及首页 **R2 空间监控进度条** 真实数据。
3. 联调上线 **恋爱时间轴** 和 **情侣清单**。

### Phase 3：体验打磨与生产部署校验
1. 补充加载骨架屏、上传进度条（XHR `upload.onprogress`）、图片懒加载与错误重试提示。
2. 编写 `README.md` 部署文档，核对 R2 CORS、Cloudflare Access 策略与 PWA 离线回退行为。

---

## 10. 开发者（人工）前置准备清单

在让 AI 执行 `wrangler deploy` 上线前，你只需在网页后台提前准备好以下 5 项（约 10 分钟）：
1. **Cloudflare 域名**：将你的专属域名托管到 Cloudflare DNS（如 `home.yourdomain.com`）。
2. **创建 D1 与 R2**：在 Cloudflare Dashboard 或命令行执行 `wrangler d1 create sakura-os-db`、`wrangler r2 bucket create sakura-os-media`，并生成一组具备该 Bucket 读写权限的 **R2 API Token**（拿到 Access Key ID & Secret），同时在 R2 Bucket 设置里配置好 CORS。
3. **配置 Zero Trust Access**：进入 Cloudflare Zero Trust -> Access -> Applications -> 新增 Self-hosted 应用，绑定 `home.yourdomain.com`，策略（Policy）仅放行你们两人的邮箱（Session Duration 设为 `1 month`），复制 **Team Domain** 和 **Application Audience (AUD) Tag**。
4. **准备微信推送凭据**：登录 PushPlus 获取双方 Token（或在企业微信建群添加机器人获取 Webhook URL）。
5. **写入 Secrets**：部署前运行 `wrangler secret put` 依次录入上述 Token 与密钥。
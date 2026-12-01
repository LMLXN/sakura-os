import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Heart,
  Calendar,
  Utensils,
  Mail,
  MailOpen,
  HardDrive,
  BookOpen,
  Image as ImageIcon,
  Clock,
  CheckCircle2,
  Circle,
  Settings,
  Smartphone,
  Monitor,
  Sun,
  Moon,
  Bell,
  Plus,
  X,
  Download,
  Send,
  MapPin,
  Play,
  ShieldCheck,
  Sparkles,
  RefreshCw,
  MessageCircle,
  Upload,
  History,
  Edit3,
  Wifi,
  Battery,
  ListChecks,
  Lock,
  Globe,
  Check
} from 'lucide-react';

// ============================================================================
// 1. 专属艺术插画 SVG 资源库（保证零外链破图，贴合 Apple 照片级清新质感）
// ============================================================================
const MemoryArtwork = ({ scene, className = 'w-full h-full' }) => {
  switch (scene) {
    case 'sakura-walk':
      return (
        <svg viewBox="0 0 400 300" className={className} preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="sky1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FDE2EB" />
              <stop offset="55%" stopColor="#FFF5F7" />
              <stop offset="100%" stopColor="#FBCFE8" />
            </linearGradient>
            <radialGradient id="sun1" cx="72%" cy="28%" r="28%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#FBCFE8" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="400" height="300" fill="url(#sky1)" />
          <circle cx="290" cy="82" r="78" fill="url(#sun1)" />
          <path d="M0 220 Q120 190 240 215 T400 205 L400 300 L0 300 Z" fill="#F9A8D4" opacity="0.35" />
          <path d="M0 245 Q180 225 400 250 L400 300 L0 300 Z" fill="#F472B6" opacity="0.25" />
          <path d="M-10 40 Q85 80 185 55 Q230 45 270 72" stroke="#831843" strokeWidth="4" fill="none" opacity="0.45" strokeLinecap="round" />
          <g fill="#F43F5E" opacity="0.65">
            <circle cx="70" cy="65" r="14" opacity="0.55" />
            <circle cx="95" cy="52" r="18" fill="#FDA4AF" />
            <circle cx="132" cy="68" r="15" fill="#FB7185" opacity="0.6" />
            <circle cx="170" cy="54" r="20" fill="#FBCFE8" opacity="0.9" />
            <circle cx="215" cy="52" r="13" fill="#FDA4AF" />
            <circle cx="255" cy="68" r="16" fill="#F9A8D4" />
          </g>
          <g fill="#FB7185" opacity="0.7">
            <ellipse cx="110" cy="135" rx="6" ry="3" transform="rotate(28 110 135)" />
            <ellipse cx="220" cy="118" rx="5" ry="2.5" transform="rotate(-22 220 118)" />
            <ellipse cx="315" cy="152" rx="6" ry="3" transform="rotate(42 315 152)" />
            <ellipse cx="168" cy="182" rx="5" ry="2.5" transform="rotate(-35 168 182)" />
            <ellipse cx="275" cy="198" rx="4.5" ry="2" transform="rotate(15 275 198)" />
          </g>
        </svg>
      );
    case 'sunset-coast':
      return (
        <svg viewBox="0 0 400 300" className={className} preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="coastSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FDA4AF" />
              <stop offset="50%" stopColor="#FED7AA" />
              <stop offset="100%" stopColor="#FEF3C7" />
            </linearGradient>
            <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FB7185" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#9D174D" stopOpacity="0.82" />
            </linearGradient>
          </defs>
          <rect width="400" height="190" fill="url(#coastSky)" />
          <circle cx="200" cy="162" r="46" fill="#FFF7ED" opacity="0.95" />
          <rect y="175" width="400" height="125" fill="url(#sea)" />
          <g fill="#FFF7ED" opacity="0.65">
            <rect x="155" y="190" width="90" height="4" rx="2" />
            <rect x="170" y="204" width="60" height="3.5" rx="2" />
            <rect x="180" y="218" width="40" height="3" rx="1.5" />
            <rect x="188" y="232" width="24" height="2.5" rx="1.5" />
          </g>
          <path d="M0 265 Q120 250 240 270 T400 262 L400 300 L0 300 Z" fill="#4C0519" opacity="0.35" />
        </svg>
      );
    case 'rainy-cafe':
      return (
        <svg viewBox="0 0 400 300" className={className} preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="cafeBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3B1D2E" />
              <stop offset="100%" stopColor="#831843" />
            </linearGradient>
            <radialGradient id="lampGlow" cx="50%" cy="32%" r="48%">
              <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#F472B6" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="400" height="300" fill="url(#cafeBg)" />
          <circle cx="200" cy="95" r="130" fill="url(#lampGlow)" />
          <rect x="36" y="24" width="328" height="165" rx="16" fill="#FFF1F2" opacity="0.12" stroke="#FBCFE8" strokeOpacity="0.3" strokeWidth="2" />
          <g stroke="#FBCFE8" strokeWidth="1.5" opacity="0.45" strokeLinecap="round">
            <line x1="88" y1="48" x2="82" y2="68" />
            <line x1="142" y1="62" x2="136" y2="85" />
            <line x1="255" y1="50" x2="249" y2="72" />
            <line x1="312" y1="74" x2="306" y2="96" />
          </g>
          <rect x="0" y="218" width="400" height="82" fill="#2A1220" opacity="0.75" />
          <rect x="115" y="182" width="54" height="46" rx="10" fill="#FFF1F2" />
          <path d="M169 193 Q184 193 184 205 Q184 217 169 217" fill="none" stroke="#FFF1F2" strokeWidth="5" />
          <rect x="232" y="186" width="54" height="42" rx="10" fill="#FBCFE8" />
          <path d="M286 196 Q300 196 300 207 Q300 218 286 218" fill="none" stroke="#FBCFE8" strokeWidth="5" />
          <path d="M135 168 Q142 155 135 144 M150 168 Q157 155 150 144" stroke="#FFF1F2" strokeWidth="2.5" fill="none" opacity="0.6" strokeLinecap="round" />
          <path d="M254 172 Q261 160 254 150" stroke="#FBCFE8" strokeWidth="2.5" fill="none" opacity="0.6" strokeLinecap="round" />
        </svg>
      );
    case 'starry-camp':
      return (
        <svg viewBox="0 0 400 300" className={className} preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="nightSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E1028" />
              <stop offset="65%" stopColor="#4A1942" />
              <stop offset="100%" stopColor="#9D174D" />
            </linearGradient>
          </defs>
          <rect width="400" height="300" fill="url(#nightSky)" />
          <g fill="#FFF1F2">
            <circle cx="52" cy="48" r="2" opacity="0.9" />
            <circle cx="118" cy="72" r="1.5" opacity="0.7" />
            <circle cx="168" cy="36" r="2.2" opacity="0.85" />
            <circle cx="242" cy="64" r="1.5" opacity="0.75" />
            <circle cx="315" cy="42" r="2.5" opacity="0.9" />
            <circle cx="352" cy="96" r="1.5" opacity="0.65" />
            <circle cx="88" cy="112" r="1.2" opacity="0.6" />
          </g>
          <path d="M312 88 A22 22 0 1 1 286 64 A18 18 0 1 0 312 88 Z" fill="#FDE68A" opacity="0.9" />
          <path d="M0 225 L95 155 L195 215 L295 148 L400 220 L400 300 L0 300 Z" fill="#2A1128" />
          <polygon points="150,248 205,186 260,248" fill="#FDE68A" opacity="0.92" />
          <polygon points="195,248 205,212 215,248" fill="#BE185D" opacity="0.7" />
        </svg>
      );
    case 'home-cooking':
      return (
        <svg viewBox="0 0 400 300" className={className} preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="tableBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF1F2" />
              <stop offset="100%" stopColor="#FFE4E6" />
            </linearGradient>
          </defs>
          <rect width="400" height="300" fill="url(#tableBg)" />
          <rect x="44" y="34" width="312" height="232" rx="28" fill="#FFFFFF" opacity="0.75" />
          <circle cx="200" cy="150" r="82" fill="#FDA4AF" opacity="0.35" />
          <circle cx="200" cy="150" r="70" fill="#FB7185" />
          <circle cx="200" cy="150" r="58" fill="#FFF7ED" />
          <circle cx="182" cy="136" r="15" fill="#F43F5E" opacity="0.75" />
          <circle cx="218" cy="138" r="14" fill="#FBBF24" opacity="0.85" />
          <circle cx="198" cy="166" r="16" fill="#34D399" opacity="0.7" />
          <circle cx="222" cy="164" r="11" fill="#F97316" opacity="0.75" />
          <line x1="292" y1="74" x2="328" y2="228" stroke="#9F1239" strokeWidth="5" strokeLinecap="round" opacity="0.6" />
          <line x1="306" y1="72" x2="342" y2="226" stroke="#9F1239" strokeWidth="5" strokeLinecap="round" opacity="0.6" />
        </svg>
      );
    case 'ferris-wheel':
    default:
      return (
        <svg viewBox="0 0 400 300" className={className} preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C084FC" stopOpacity="0.65" />
              <stop offset="55%" stopColor="#F9A8D4" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#FED7AA" />
            </linearGradient>
          </defs>
          <rect width="400" height="300" fill="url(#dusk)" />
          <circle cx="200" cy="140" r="76" fill="none" stroke="#FFFFFF" strokeWidth="3.5" opacity="0.9" />
          <circle cx="200" cy="140" r="52" fill="none" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.65" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const x = 200 + Math.cos(rad) * 76;
            const y = 140 + Math.sin(rad) * 76;
            return (
              <g key={deg}>
                <line x1="200" y1="140" x2={x} y2={y} stroke="#FFFFFF" strokeWidth="1.5" opacity="0.6" />
                <circle cx={x} cy={y} r="7" fill="#FFF1F2" />
              </g>
            );
          })}
          <line x1="200" y1="140" x2="155" y2="265" stroke="#831843" strokeWidth="5" opacity="0.45" strokeLinecap="round" />
          <line x1="200" y1="140" x2="245" y2="265" stroke="#831843" strokeWidth="5" opacity="0.45" strokeLinecap="round" />
          <rect y="252" width="400" height="48" fill="#831843" opacity="0.28" />
        </svg>
      );
  }
};

// ============================================================================
// 2. 初始模拟数据与常量配置（自然温柔的日常口吻）
// ============================================================================
const USERS = {
  A: {
    id: 'A',
    name: '小桃',
    email: 'tao@ourspace.cc',
    avatarBg: 'from-rose-400 to-pink-500',
    initial: '桃',
    badge: '🍑'
  },
  B: {
    id: 'B',
    name: '阿柚',
    email: 'you@ourspace.cc',
    avatarBg: 'from-fuchsia-400 to-rose-400',
    initial: '柚',
    badge: '🍊'
  }
};

const MOOD_PRESETS = [
  { emoji: '🐟', label: '摸鱼中' },
  { emoji: '🍲', label: '想吃火锅' },
  { emoji: '🧸', label: '求贴贴' },
  { emoji: '✨', label: '元气满满' },
  { emoji: '💭', label: '想你啦' },
  { emoji: '🎧', label: '在听歌' },
  { emoji: '🌙', label: '准备睡了' }
];

const INITIAL_FOODS = [
  '潮汕牛肉火锅',
  '日式豚骨拉面',
  '寿喜烧放题',
  '炭火厚切烤肉',
  '麻辣香锅',
  '泰式冬阴功',
  '在家煮番茄肥牛面',
  '顺德粥底火锅'
];

// 「想对你说」初始留言数据（支持悄悄封存 & 收到啦 ♥ 回应）
const INITIAL_WHISPERS = [
  {
    id: 'w1',
    author: 'B',
    text: '今天降温挺明显的，下班路过楼下记得把围巾系上。冰箱第二层给你留了刚切好的草莓，晚上回来慢慢吃。',
    time: '今天 18:20',
    sealed: true,
    opened: false,
    receivedBy: []
  },
  {
    id: 'w2',
    author: 'A',
    text: '这周末天气预报说有太阳，我们可以早点出门去江边骑车，顺路再去吃上次那家姜撞奶。',
    time: '昨天 22:15',
    sealed: false,
    opened: true,
    receivedBy: ['B']
  },
  {
    id: 'w3',
    author: 'B',
    text: '最近加班辛苦啦，等周五忙完我们什么攻略也不做，就舒舒服服睡个懒觉。',
    time: '11月28日 23:04',
    sealed: false,
    opened: true,
    receivedBy: ['A']
  }
];

const INITIAL_MOMENTS = [
  {
    id: 'm1',
    author: 'A',
    time: '今天 19:42',
    location: '城西老街 · 樱花步道',
    text: '下班路过街口的时候晚霞刚好铺开，顺手买了两盒草莓大福带回去。走完这段路一万步整，吹着晚风很放松。',
    photos: [
      { id: 'mp1', scene: 'sakura-walk' },
      { id: 'mp2', scene: 'home-cooking' }
    ],
    likes: ['B'],
    comments: [
      { id: 'c1', author: 'B', text: '我刚出地铁口，大福留一个给我', time: '19:45' }
    ]
  },
  {
    id: 'm2',
    author: 'B',
    time: '11月29日 21:10',
    location: '滨海栈道',
    text: '赶在日落前十分钟到了海边，海风虽然有点凉，但拍出来的橘子海原图完全不用调色。回家煮了锅热汤面，舒服。',
    photos: [{ id: 'mp3', scene: 'sunset-coast' }],
    likes: ['A', 'B'],
    comments: [
      { id: 'c2', author: 'A', text: '原图我已经收藏进相册精选集啦', time: '21:18' }
    ]
  },
  {
    id: 'm3',
    author: 'A',
    time: '11月24日 15:30',
    location: '南山手冲咖啡馆',
    text: '下雨天躲在窗边喝热拿铁，你敲代码我看书，一整个下午都没怎么碰手机。',
    photos: [{ id: 'mp4', scene: 'rainy-cafe' }],
    likes: ['B'],
    comments: []
  }
];

const INITIAL_GALLERY = [
  {
    id: 'g1',
    title: '街角晚风与樱花',
    date: '2026-11-30',
    location: '城西老街',
    type: 'photo',
    scene: 'sakura-walk',
    favorite: true,
    webpSize: '184 KB WebP',
    originalSize: '4.6 MB HEIC',
    author: 'A'
  },
  {
    id: 'g2',
    title: '橘子海日落延时',
    date: '2026-11-29',
    location: '滨海栈道',
    type: 'video',
    duration: '00:28',
    scene: 'sunset-coast',
    favorite: true,
    webpSize: 'Range 分片流',
    originalSize: '18.4 MB MP4',
    author: 'B'
  },
  {
    id: 'g3',
    title: '雨天窗边两杯拿铁',
    date: '2026-11-24',
    location: '南山咖啡馆',
    type: 'photo',
    scene: 'rainy-cafe',
    favorite: false,
    webpSize: '162 KB WebP',
    originalSize: '3.9 MB HEIC',
    author: 'A'
  },
  {
    id: 'g4',
    title: '山顶星空露营夜',
    date: '2026-10-18',
    location: '青云山露营地',
    type: 'photo',
    scene: 'starry-camp',
    favorite: true,
    webpSize: '215 KB WebP',
    originalSize: '5.8 MB DNG',
    author: 'B'
  },
  {
    id: 'g5',
    title: '周末寿喜烧开锅实录',
    date: '2026-10-05',
    location: '我们的小窝',
    type: 'video',
    duration: '00:16',
    scene: 'home-cooking',
    favorite: false,
    webpSize: 'Range 分片流',
    originalSize: '12.6 MB MP4',
    author: 'A'
  },
  {
    id: 'g6',
    title: '游乐园傍晚摩天轮',
    date: '2026-09-12',
    location: '星海湾公园',
    type: 'photo',
    scene: 'ferris-wheel',
    favorite: true,
    webpSize: '198 KB WebP',
    originalSize: '4.2 MB HEIC',
    author: 'B'
  }
];

const INITIAL_TIMELINE = [
  {
    id: 't1',
    monthGroup: '2026年 11月',
    date: '2026-11-29',
    title: '一起看今年最完整的海上日落',
    desc: '临时起意开车去海边，刚好赶上落日余晖，在礁石边录了一段 28 秒的海浪声。',
    tag: '周末出逃',
    author: 'B'
  },
  {
    id: 't2',
    monthGroup: '2026年 10月',
    date: '2026-10-18',
    title: '第一次山顶过夜露营',
    desc: '半夜起风有点凉，两个人在帐篷里煮热红酒看星星，聊到凌晨两点半。',
    tag: '初次体验',
    author: 'A'
  },
  {
    id: 't3',
    monthGroup: '2026年 4月',
    date: '2026-04-18',
    title: '在一起一周年纪念日',
    desc: '重回了第一次一起吃饭的那家小店，交换了提前准备好的手写信。',
    tag: '纪念日',
    author: 'A'
  },
  {
    id: 't4',
    monthGroup: '2025年 4月',
    date: '2025-04-18',
    title: '正式在一起的第一天',
    desc: '晚饭后沿着江边走了整整两圈，晚风很轻，很多日常故事从这一天开始有了记录。',
    tag: '故事起点',
    author: 'B'
  }
];

const INITIAL_BUCKET = [
  { id: 'b1', category: '100件小事', title: '一起去海边看一次完整的日落', done: true, doneDate: '2026-11-29' },
  { id: 'b2', category: '100件小事', title: '在山顶露营看满天星星', done: true, doneDate: '2026-10-18' },
  { id: 'b3', category: '100件小事', title: '早起逛菜市场做一顿丰盛午餐', done: true, doneDate: '2026-10-05' },
  { id: 'b4', category: '100件小事', title: '搭一座只属于我们俩的私密网站', done: true, doneDate: '2026-12-01' },
  { id: 'b5', category: '100件小事', title: '跨年夜一起听一场现场 Live', done: false, doneDate: null },
  { id: 'b6', category: '探店打卡', title: '老城区潮汕鲜切牛肉火锅', done: true, doneDate: '2026-11-12' },
  { id: 'b7', category: '探店打卡', title: '南山安静的雨天手冲咖啡馆', done: true, doneDate: '2026-11-24' },
  { id: 'b8', category: '探店打卡', title: '藏在巷子里的手工焦糖布丁店', done: false, doneDate: null },
  { id: 'b9', category: '旅行愿望', title: '去大理洱海环湖骑行两天', done: false, doneDate: null },
  { id: 'b10', category: '旅行愿望', title: '冬天去北方看一场真正的大雪', done: false, doneDate: null }
];

// ============================================================================
// 2.5 恋爱时钟精确历法计算工具（支持年/月/日/时/分/秒借位）
// ============================================================================
function parseLocalDateTime(value) {
  if (!value) return new Date();
  const [datePart, timePart = '00:00'] = value.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh = 0, mm = 0, ss = 0] = timePart.split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh, mm, ss);
}

function formatDateTimeLocal(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function createRelativeStartDateTime({
  years = 0,
  months = 0,
  days = 0,
  hours = 0,
  minutes = 0,
  seconds = 0
}) {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  d.setMonth(d.getMonth() - months);
  d.setDate(d.getDate() - days);
  d.setHours(d.getHours() - hours);
  d.setMinutes(d.getMinutes() - minutes);
  d.setSeconds(d.getSeconds() - seconds);
  return formatDateTimeLocal(d);
}

function computeCalendarDuration(startDateTimeStr, now) {
  const start = parseLocalDateTime(startDateTimeStr);
  if (Number.isNaN(start.getTime()) || now <= start) {
    return { years: 0, months: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  let days = now.getDate() - start.getDate();
  let hours = now.getHours() - start.getHours();
  let minutes = now.getMinutes() - start.getMinutes();
  let seconds = now.getSeconds() - start.getSeconds();

  // 逐级借位，确保历法差值严格准确
  if (seconds < 0) {
    seconds += 60;
    minutes -= 1;
  }
  if (minutes < 0) {
    minutes += 60;
    hours -= 1;
  }
  if (hours < 0) {
    hours += 24;
    days -= 1;
  }
  if (days < 0) {
    const prevMonthDays = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    days += prevMonthDays;
    months -= 1;
    if (days < 0) {
      const twoMonthsAgoDays = new Date(now.getFullYear(), now.getMonth() - 1, 0).getDate();
      days += twoMonthsAgoDays;
      months -= 1;
    }
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }

  return {
    years: Math.max(0, years),
    months: Math.max(0, months),
    days: Math.max(0, days),
    hours: Math.max(0, hours),
    minutes: Math.max(0, minutes),
    seconds: Math.max(0, seconds)
  };
}

// 滚动式单数字里程表组件（采用绝对定位居中 + 单步滚入/滚出，彻底避免多格偏移累积与基线错位）
function RollingDigit({ digit }) {
  const safeDigit = Number.isFinite(digit) ? Math.min(9, Math.max(0, digit)) : 0;
  const [display, setDisplay] = useState({
    curr: safeDigit,
    prev: null,
    rollKey: 0
  });

  useEffect(() => {
    setDisplay((state) => {
      if (state.curr === safeDigit) return state;
      return {
        curr: safeDigit,
        prev: state.curr,
        rollKey: state.rollKey + 1
      };
    });
  }, [safeDigit]);

  useEffect(() => {
    if (display.prev === null) return;
    const currentKey = display.rollKey;
    const timer = setTimeout(() => {
      setDisplay((state) =>
        state.rollKey === currentKey ? { ...state, prev: null } : state
      );
    }, 380);
    return () => clearTimeout(timer);
  }, [display.rollKey, display.prev]);

  return (
    <span
      className="relative inline-flex items-center justify-center overflow-hidden tabular-nums select-none align-middle"
      style={{ width: '0.64em', height: '1.3em', lineHeight: 1 }}
    >
      {display.prev !== null && (
        <span
          key={`prev-${display.rollKey}`}
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center leading-none pointer-events-none animate-digit-out"
        >
          {display.prev}
        </span>
      )}
      <span
        key={`curr-${display.rollKey}`}
        className={`absolute inset-0 flex items-center justify-center leading-none ${
          display.rollKey > 0 ? 'animate-digit-in' : ''
        }`}
      >
        {display.curr}
      </span>
    </span>
  );
}

// 统一两位数补零滚动组件（01 / 07 / 12 ...）
function RollingTwoDigit({ value, className = '' }) {
  const str = String(Math.max(0, Math.floor(value || 0))).padStart(2, '0');
  return (
    <span className={`inline-flex items-center ${className}`}>
      {str.split('').map((ch, idx) => (
        <RollingDigit key={idx} digit={Number(ch)} />
      ))}
    </span>
  );
}

// ============================================================================
// 3. 主应用组件
// ============================================================================
export default function App() {
  // 顶部原型预览控制状态
  const [viewMode, setViewMode] = useState('mobile'); // 'mobile' | 'desktop'
  const [currentUser, setCurrentUser] = useState('A'); // 'A' | 'B'
  const [isDark, setIsDark] = useState(false);
  const [activeApp, setActiveApp] = useState(null); // null | 'journal' | 'gallery' | 'timeline' | 'bucket' | 'settings'
  const [isSmallScreen, setIsSmallScreen] = useState(false);

  // 微信推送模拟 & 底部轻提示
  const [wechatToast, setWechatToast] = useState(null);
  const [actionToast, setActionToast] = useState(null);
  const wechatTimerRef = useRef(null);
  const actionTimerRef = useRef(null);

  // 微信推送通道开关与通道类型
  const [pushChannel, setPushChannel] = useState('pushplus'); // 'pushplus' | 'wecom'
  const [pushPrefs, setPushPrefs] = useState({
    whisper: true,
    mood: true,
    journal: true,
    gallery: true,
    bucket: true
  });

  // 核心组件 1：恋爱时钟与纪念日（默认初始化为 01年07月12日 08时05分52秒前，8秒内即可看到跨分滚动）
  const [anniversary, setAnniversary] = useState(() => ({
    startDateTime: createRelativeStartDateTime({
      years: 1,
      months: 7,
      days: 12,
      hours: 8,
      minutes: 5,
      seconds: 52
    }),
    nextTitle: '在一起两周年',
    nextDate: '2027-04-18'
  }));
  const [editingAnniv, setEditingAnniv] = useState(false);

  // 核心组件 2：双人实时心情
  const [moods, setMoods] = useState({
    A: { emoji: '🍲', label: '想吃火锅', time: '12 分钟前' },
    B: { emoji: '🐟', label: '摸鱼中', time: '刚刚' }
  });
  const [moodPickerOpen, setMoodPickerOpen] = useState(false);
  const [customMoodInput, setCustomMoodInput] = useState('');

  // 核心组件 3：「想对你说」升级模块状态
  const [whispers, setWhispers] = useState(INITIAL_WHISPERS);
  const [writingWhisper, setWritingWhisper] = useState(false);
  const [whisperDraft, setWhisperDraft] = useState('');
  const [sealOnSend, setSealOnSend] = useState(true);
  const [showWhisperHistory, setShowWhisperHistory] = useState(false);
  const [heartBurstId, setHeartBurstId] = useState(null);
  const [justUnsealedId, setJustUnsealedId] = useState(null);

  // 核心组件 4：今天吃什么
  const [foods, setFoods] = useState(INITIAL_FOODS);
  const [selectedFoodIdx, setSelectedFoodIdx] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinHighlight, setSpinHighlight] = useState(false);
  const [editingFoods, setEditingFoods] = useState(false);
  const [newFoodInput, setNewFoodInput] = useState('');

  // 核心组件 5：Cloudflare R2 动态存储空间（单位 MB，免费层 10GB）
  const [r2Usage, setR2Usage] = useState({
    webpMB: 310,
    originalMB: 1680,
    videoMB: 920,
    limitGB: 10.0
  });

  // 五大应用模块数据
  const [moments, setMoments] = useState(INITIAL_MOMENTS);
  const [gallery, setGallery] = useState(INITIAL_GALLERY);
  const [timeline, setTimeline] = useState(INITIAL_TIMELINE);
  const [bucketList, setBucketList] = useState(INITIAL_BUCKET);

  // 每秒驱动一次的全局实时时钟（同时驱动状态栏时间与恋爱时钟）
  const [nowDate, setNowDate] = useState(() => new Date());

  const nowTime = useMemo(() => {
    const hh = String(nowDate.getHours()).padStart(2, '0');
    const mm = String(nowDate.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }, [nowDate]);

  useEffect(() => {
    const checkWidth = () => setIsSmallScreen(window.innerWidth < 768);
    checkWidth();
    window.addEventListener('resize', checkWidth);

    const timer = setInterval(() => {
      setNowDate(new Date());
    }, 1000);

    return () => {
      window.removeEventListener('resize', checkWidth);
      clearInterval(timer);
      clearTimeout(wechatTimerRef.current);
      clearTimeout(actionTimerRef.current);
    };
  }, []);

  // 底部轻提示
  const showToast = (msg) => {
    setActionToast(msg);
    clearTimeout(actionTimerRef.current);
    actionTimerRef.current = setTimeout(() => setActionToast(null), 2600);
  };

  // 触发模拟微信推送横幅
  const triggerWechatPush = (type, content) => {
    if (type !== 'test' && pushPrefs[type] === false) return;
    const sender = USERS[currentUser].name;
    const receiver = USERS[currentUser === 'A' ? 'B' : 'A'].name;
    const channelName = pushChannel === 'pushplus' ? '微信 · PushPlus' : '企业微信提醒';
    setWechatToast({
      channelName,
      sender,
      receiver,
      content,
      time: '刚刚'
    });
    clearTimeout(wechatTimerRef.current);
    wechatTimerRef.current = setTimeout(() => setWechatToast(null), 4200);
  };

  // 恋爱时钟实时历法计算与下一纪念日倒计时（统一两位数补零格式）
  const annivStats = useMemo(() => {
    const duration = computeCalendarDuration(anniversary.startDateTime, nowDate);
    const pad2 = (n) => String(n).padStart(2, '0');

    const yy = pad2(duration.years);
    const mo = pad2(duration.months);
    const dd = pad2(duration.days);
    const hh = pad2(duration.hours);
    const mm = pad2(duration.minutes);
    const ss = pad2(duration.seconds);

    // 不满一年时不显示 XX年，其余统一两位数补零
    const fullText =
      duration.years >= 1
        ? `${yy}年${mo}月${dd}日${hh}时${mm}分${ss}秒`
        : `${mo}月${dd}日${hh}时${mm}分${ss}秒`;

    const today = new Date(nowDate);
    today.setHours(0, 0, 0, 0);
    const next = new Date(anniversary.nextDate);
    next.setHours(0, 0, 0, 0);

    const daysLeft = Math.max(0, Math.ceil((next - today) / 86400000));
    const yearCycle = 365;
    const progress = Math.min(1, Math.max(0.06, 1 - (daysLeft % yearCycle) / yearCycle));

    return {
      ...duration,
      yy,
      mo,
      dd,
      hh,
      mm,
      ss,
      fullText,
      daysLeft,
      progress
    };
  }, [anniversary, nowDate]);

  // 快捷演示：已满 1 年 / 不满 1 年 / 跨分跨日级联滚动
  const applyDemoOverOneYear = () => {
    setAnniversary((prev) => ({
      ...prev,
      startDateTime: createRelativeStartDateTime({
        years: 1,
        months: 7,
        days: 12,
        hours: 8,
        minutes: 5,
        seconds: 54
      }),
      nextTitle: '在一起两周年',
      nextDate: '2027-04-18'
    }));
    showToast('已切换为「已满1年 (01年07月)」演示');
  };

  const applyDemoUnderOneYear = () => {
    const startStr = createRelativeStartDateTime({
      years: 0,
      months: 7,
      days: 18,
      hours: 6,
      minutes: 12,
      seconds: 54
    });
    const firstAnniv = parseLocalDateTime(startStr);
    firstAnniv.setFullYear(firstAnniv.getFullYear() + 1);
    const nextDateStr = `${firstAnniv.getFullYear()}-${String(firstAnniv.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(firstAnniv.getDate()).padStart(2, '0')}`;

    setAnniversary((prev) => ({
      ...prev,
      startDateTime: startStr,
      nextTitle: '在一起一周年',
      nextDate: nextDateStr
    }));
    showToast('已切换为「不满1年」演示（自动隐藏 XX年）');
  };

  const applyDemoCascadeRoll = () => {
    setAnniversary((prev) => ({
      ...prev,
      startDateTime: createRelativeStartDateTime({
        years: 1,
        months: 7,
        days: 12,
        hours: 23,
        minutes: 59,
        seconds: 57
      })
    }));
    showToast('3 秒后将触发跨分 / 跨时 / 跨日多位级联滚动 ✨');
  };

  // R2 统计计算
  const r2Stats = useMemo(() => {
    const totalMB = r2Usage.webpMB + r2Usage.originalMB + r2Usage.videoMB;
    const totalGB = (totalMB / 1024).toFixed(2);
    const limitMB = r2Usage.limitGB * 1024;
    const webpPct = Math.min(100, (r2Usage.webpMB / limitMB) * 100);
    const origPct = Math.min(100 - webpPct, (r2Usage.originalMB / limitMB) * 100);
    const videoPct = Math.min(100 - webpPct - origPct, (r2Usage.videoMB / limitMB) * 100);
    return { totalGB, webpPct, origPct, videoPct };
  }, [r2Usage]);

  // 更新心情
  const handleSelectMood = (emoji, label) => {
    setMoods((prev) => ({
      ...prev,
      [currentUser]: { emoji, label, time: '刚刚' }
    }));
    setMoodPickerOpen(false);
    setCustomMoodInput('');
    triggerWechatPush('mood', `更新了桌面心情：${label} ${emoji}`);
  };

  // 「想对你说」：发送新留言
  const handleSendWhisper = (e) => {
    e.preventDefault();
    const text = whisperDraft.trim();
    if (!text) return;
    const newWhisper = {
      id: `w-${Date.now()}`,
      author: currentUser,
      text,
      time: `今天 ${nowTime}`,
      sealed: sealOnSend,
      opened: !sealOnSend,
      receivedBy: []
    };
    setWhispers((prev) => [newWhisper, ...prev]);
    setWhisperDraft('');
    setWritingWhisper(false);
    setShowWhisperHistory(false);

    if (sealOnSend) {
      triggerWechatPush('whisper', `在「想对你说」给你封存了一句新悄悄话，点击拆封 💌`);
      showToast('已悄悄封存并置顶，等待 TA 点开拆封');
    } else {
      triggerWechatPush(
        'whisper',
        `在「想对你说」留了新话：「${text.slice(0, 18)}${text.length > 18 ? '…' : ''}」`
      );
      showToast('已置顶到「想对你说」');
    }
  };

  // 「想对你说」：轻触拆封小信封
  const handleUnsealWhisper = (id) => {
    setWhispers((prev) =>
      prev.map((w) => (w.id === id ? { ...w, opened: true } : w))
    );
    setJustUnsealedId(id);
    if (navigator.vibrate) {
      try {
        navigator.vibrate(15);
      } catch (_) {}
    }
    setTimeout(() => setJustUnsealedId(null), 900);
  };

  // 「想对你说」：点亮「收到啦 ♥」回应
  const handleReceiveWhisper = (whisper) => {
    const alreadyReceived = whisper.receivedBy.includes(currentUser);
    setWhispers((prev) =>
      prev.map((w) => {
        if (w.id !== whisper.id) return w;
        return {
          ...w,
          receivedBy: alreadyReceived
            ? w.receivedBy.filter((u) => u !== currentUser)
            : [...w.receivedBy, currentUser]
        };
      })
    );

    if (!alreadyReceived) {
      setHeartBurstId(whisper.id);
      setTimeout(() => setHeartBurstId(null), 850);
      if (whisper.author !== currentUser) {
        triggerWechatPush('whisper', `点亮了「收到啦 ♥」，回应了你的「想对你说」`);
      } else {
        showToast('已点亮「收到啦 ♥」');
      }
    }
  };

  // 今天吃什么：惯性滚轮抽取
  const handleSpinFood = () => {
    if (isSpinning || foods.length === 0) return;
    setIsSpinning(true);
    setSpinHighlight(false);
    let ticks = 0;
    const totalTicks = 16 + Math.floor(Math.random() * 8);
    let current = selectedFoodIdx;

    const step = () => {
      ticks += 1;
      current = (current + 1) % foods.length;
      setSelectedFoodIdx(current);
      if (ticks < totalTicks) {
        const delay = 55 + Math.pow(ticks / totalTicks, 2.4) * 210;
        setTimeout(step, delay);
      } else {
        setIsSpinning(false);
        setSpinHighlight(true);
        if (navigator.vibrate) {
          try {
            navigator.vibrate(20);
          } catch (_) {}
        }
        setTimeout(() => setSpinHighlight(false), 1800);
      }
    };
    step();
  };

  const handleAddFood = (e) => {
    e.preventDefault();
    const val = newFoodInput.trim();
    if (!val) return;
    setFoods((prev) => [...prev, val]);
    setNewFoodInput('');
    showToast(`已加入候选菜单：${val}`);
  };

  const handleRemoveFood = (idx) => {
    if (foods.length <= 1) {
      showToast('至少保留一道候选美食吧');
      return;
    }
    setFoods((prev) => prev.filter((_, i) => i !== idx));
    setSelectedFoodIdx(0);
  };

  // Apple HIG 毛玻璃视觉 Token
  const glassCard = isDark
    ? 'bg-[#2A1523]/72 border-pink-200/15 shadow-[0_12px_36px_-10px_rgba(0,0,0,0.55)] text-pink-50'
    : 'bg-white/72 border-white/85 shadow-[0_12px_34px_-10px_rgba(244,63,94,0.14)] text-slate-800';

  const glassSubtle = isDark
    ? 'bg-white/6 border-pink-200/10 text-pink-100'
    : 'bg-white/60 border-pink-100/85 text-slate-700';

  const mutedText = isDark ? 'text-pink-200/60' : 'text-slate-500';
  const strongText = isDark ? 'text-pink-50' : 'text-slate-900';

  // Dock 应用配置
  const DOCK_APPS = [
    { id: 'journal', label: '碎碎念', icon: BookOpen, grad: 'from-rose-400 to-pink-500', badge: moments.length },
    { id: 'gallery', label: '相册', icon: ImageIcon, grad: 'from-pink-400 to-fuchsia-500' },
    { id: 'timeline', label: '时间轴', icon: Clock, grad: 'from-orange-300 to-rose-400' },
    { id: 'bucket', label: '清单', icon: ListChecks, grad: 'from-rose-500 to-pink-600' },
    { id: 'settings', label: '设置', icon: Settings, grad: 'from-slate-400 to-rose-400' }
  ];

  // ==========================================================================
  // 4. 桌面五大互动小组件区（手机端与 macOS 桌面端自适应）
  // ==========================================================================
  const renderWidgets = (isDesktopLayout) => {
    const prevFoodIdx = (selectedFoodIdx - 1 + foods.length) % foods.length;
    const nextFoodIdx = (selectedFoodIdx + 1) % foods.length;
    const circleRadius = 26;
    const circleCircumference = 2 * Math.PI * circleRadius;
    const strokeDashoffset = circleCircumference * (1 - annivStats.progress);

    const latestWhisper = whispers[0];
    const latestAuthor = latestWhisper ? USERS[latestWhisper.author] : USERS.A;
    const isLatestSealed = latestWhisper && latestWhisper.sealed && !latestWhisper.opened;
    const hasReceivedLatest = latestWhisper?.receivedBy.includes(currentUser);
    const otherReceivedLatest = latestWhisper?.receivedBy.some((u) => u !== latestWhisper.author);

    return (
      <div className={isDesktopLayout ? 'grid grid-cols-12 gap-5' : 'grid grid-cols-2 gap-3.5'}>
        {/* Widget 1: 恋爱时钟与纪念日（实时秒级更新，不满一年隐藏 X年） */}
        <div
          onClick={() => setEditingAnniv(true)}
          className={`${isDesktopLayout ? 'col-span-4' : 'col-span-1'} ${glassCard} backdrop-blur-xl border rounded-[22px] p-4 flex flex-col justify-between cursor-pointer active:scale-[0.98] transition-all relative overflow-hidden group`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wide text-rose-500 flex items-center gap-1">
              <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
              恋爱时钟
            </span>
            <Edit3 className={`w-3.5 h-3.5 opacity-60 group-hover:opacity-100 transition-opacity ${mutedText}`} />
          </div>

          {/* 核心实时计时区：统一两位数补零 + 逐位垂直滚动里程表动效（不满一年隐藏 XX年） */}
          <div className="my-2 space-y-1.5">
            <div
              className={`font-bold tracking-tight tabular-nums leading-none flex flex-wrap items-center gap-y-0.5 ${
                isDesktopLayout ? 'text-[17px]' : 'text-[14px]'
              } ${strongText}`}
            >
              {annivStats.years >= 1 && (
                <span className="inline-flex items-center">
                  <RollingTwoDigit value={annivStats.years} />
                  <span className="text-[11px] font-medium text-rose-500 mx-[1px] leading-none">年</span>
                </span>
              )}
              <span className="inline-flex items-center">
                <RollingTwoDigit value={annivStats.months} />
                <span className="text-[11px] font-medium text-rose-500 mx-[1px] leading-none">月</span>
              </span>
              <span className="inline-flex items-center">
                <RollingTwoDigit value={annivStats.days} />
                <span className="text-[11px] font-medium text-rose-500 ml-[1px] leading-none">日</span>
              </span>
            </div>

            <div
              className={`inline-flex items-center tabular-nums font-semibold leading-none rounded-xl px-2 py-1 border ${
                isDark
                  ? 'bg-rose-500/15 border-rose-400/20 text-pink-100'
                  : 'bg-rose-50/90 border-rose-200/70 text-rose-600'
              } ${isDesktopLayout ? 'text-[13px]' : 'text-[11px]'}`}
            >
              <RollingTwoDigit value={annivStats.hours} />
              <span className="text-[10px] opacity-75 mx-[1px] leading-none">时</span>
              <RollingTwoDigit value={annivStats.minutes} />
              <span className="text-[10px] opacity-75 mx-[1px] leading-none">分</span>
              <RollingTwoDigit
                value={annivStats.seconds}
                className="text-rose-500 dark:text-rose-300"
              />
              <span className="text-[10px] opacity-75 ml-[1px] leading-none">秒</span>
            </div>
          </div>

          {/* 底部纪念日倒计时 + 玫瑰粉环形进度条 */}
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-rose-200/25">
            <div className="min-w-0">
              <p className={`text-[10px] truncate ${mutedText}`}>
                距{anniversary.nextTitle}
              </p>
              <p className={`text-[11px] font-semibold tabular-nums ${strongText}`}>
                还有 <span className="text-rose-500">{annivStats.daysLeft}</span> 天
              </p>
            </div>

            <div className="relative w-11 h-11 shrink-0 flex items-center justify-center">
              <svg className="w-11 h-11 -rotate-90" viewBox="0 0 64 64">
                <circle
                  cx="32"
                  cy="32"
                  r={circleRadius}
                  fill="none"
                  stroke={isDark ? 'rgba(255,255,255,0.08)' : 'rgba(244,63,94,0.12)'}
                  strokeWidth="5"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={circleRadius}
                  fill="none"
                  stroke="url(#roseRing)"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={circleCircumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-700"
                />
                <defs>
                  <linearGradient id="roseRing" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#F43F5E" />
                    <stop offset="100%" stopColor="#EC4899" />
                  </linearGradient>
                </defs>
              </svg>
              <span className="absolute text-[9px] font-semibold tabular-nums text-rose-500">
                {Math.round(annivStats.progress * 100)}%
              </span>
            </div>
          </div>
        </div>

        {/* Widget 2: 双人实时心情 (2×2 - Apple Find My 风格) */}
        <div
          className={`${isDesktopLayout ? 'col-span-4' : 'col-span-1'} ${glassCard} backdrop-blur-xl border rounded-[22px] p-4 flex flex-col justify-between relative`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wide text-pink-500 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              双人心情
            </span>
            <span className={`text-[10px] ${mutedText}`}>点自己切换</span>
          </div>

          <div className="grid grid-cols-2 gap-2 my-2">
            {['A', 'B'].map((uid) => {
              const user = USERS[uid];
              const m = moods[uid];
              const isMe = currentUser === uid;
              return (
                <button
                  key={uid}
                  type="button"
                  onClick={() => {
                    if (isMe) {
                      setMoodPickerOpen((v) => !v);
                    } else {
                      showToast(`请先在顶部切换为「${user.name}」修改 TA 的心情`);
                    }
                  }}
                  className={`flex flex-col items-center p-1.5 rounded-2xl transition-all ${
                    isMe
                      ? isDark
                        ? 'bg-pink-500/15 ring-1 ring-pink-400/40 active:scale-95 cursor-pointer'
                        : 'bg-rose-50/90 ring-1 ring-rose-300/60 active:scale-95 cursor-pointer'
                      : 'opacity-90 cursor-default'
                  }`}
                >
                  <div className="relative">
                    {isMe && (
                      <span className="absolute -inset-1 rounded-full bg-rose-400/35 animate-ping-slow" />
                    )}
                    <div
                      className={`relative w-10 h-10 rounded-full bg-gradient-to-br ${user.avatarBg} text-white font-semibold text-sm flex items-center justify-center shadow-sm`}
                    >
                      {user.initial}
                    </div>
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[10px] shadow ${
                        isDark ? 'bg-[#2A1523]' : 'bg-white'
                      }`}
                    >
                      {m.emoji}
                    </span>
                  </div>
                  <span className={`text-[11px] font-semibold mt-1.5 truncate max-w-full ${strongText}`}>
                    {m.label}
                  </span>
                  <span className={`text-[9px] ${mutedText}`}>
                    {user.name} · {m.time}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 胶囊心情选择器浮层 */}
          {moodPickerOpen && (
            <div
              className={`absolute left-0 right-0 top-full mt-2 z-30 p-3 rounded-[22px] border backdrop-blur-2xl shadow-xl animate-fade-in ${
                isDark ? 'bg-[#2C1625]/96 border-pink-200/20' : 'bg-white/96 border-rose-100'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className={`text-xs font-semibold ${strongText}`}>
                  更新「{USERS[currentUser].name}」的心情
                </span>
                <button
                  onClick={() => setMoodPickerOpen(false)}
                  className={`p-1 rounded-full ${mutedText} hover:text-rose-500`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {MOOD_PRESETS.map((item) => (
                  <button
                    key={item.label}
                    onClick={() => handleSelectMood(item.emoji, item.label)}
                    className={`px-2.5 py-1 rounded-full text-xs flex items-center gap-1 transition-all active:scale-95 ${
                      isDark
                        ? 'bg-white/10 hover:bg-rose-500/30 text-pink-50'
                        : 'bg-rose-50 hover:bg-rose-100 text-slate-700'
                    }`}
                  >
                    <span>{item.emoji}</span>
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!customMoodInput.trim()) return;
                  handleSelectMood('🌸', customMoodInput.trim().slice(0, 10));
                }}
                className="flex gap-1.5"
              >
                <input
                  value={customMoodInput}
                  onChange={(e) => setCustomMoodInput(e.target.value)}
                  placeholder="自定义状态…"
                  className={`flex-1 min-w-0 text-xs px-3 py-1.5 rounded-full border outline-none ${
                    isDark
                      ? 'bg-black/25 border-pink-200/15 text-pink-50 placeholder:text-pink-200/40'
                      : 'bg-rose-50/50 border-rose-200/70 text-slate-800'
                  }`}
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-rose-500 text-white active:scale-95 transition-transform"
                >
                  同步
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Widget 3: 「想对你说」核心升级卡片（樱花粉信封仪式感 + 收到啦 ♥ + 往期记录） */}
        <div
          className={`${isDesktopLayout ? 'col-span-4' : 'col-span-2'} ${glassCard} backdrop-blur-xl border rounded-[22px] overflow-hidden flex flex-col relative`}
        >
          {/* 顶栏：信封/爱心图标 + 标题 + 历史留言条数角标 + 写一句入口 */}
          <div
            className={`px-4 py-2.5 flex items-center justify-between border-b ${
              isDark
                ? 'bg-gradient-to-r from-rose-500/20 via-pink-500/15 to-fuchsia-500/15 border-pink-200/10'
                : 'bg-gradient-to-r from-rose-100/85 via-pink-100/75 to-rose-50/85 border-rose-200/50'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="relative flex items-center justify-center">
                {isLatestSealed ? (
                  <Mail className="w-3.5 h-3.5 text-rose-500" />
                ) : (
                  <MailOpen className="w-3.5 h-3.5 text-rose-500" />
                )}
              </div>
              <span className={`text-xs font-bold tracking-tight ${strongText}`}>想对你说</span>
              <button
                onClick={() => {
                  setShowWhisperHistory((v) => !v);
                  setWritingWhisper(false);
                }}
                className={`ml-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums flex items-center gap-1 transition-all active:scale-95 ${
                  showWhisperHistory
                    ? 'bg-rose-500 text-white shadow-sm'
                    : isDark
                    ? 'bg-white/10 text-pink-200 hover:bg-white/15'
                    : 'bg-white/80 text-rose-600 border border-rose-200/60 hover:bg-white'
                }`}
                title="查看往期留言"
              >
                <History className="w-2.5 h-2.5" />
                {whispers.length} 条
              </button>
            </div>

            <button
              onClick={() => {
                setWritingWhisper((v) => !v);
                setShowWhisperHistory(false);
                setWhisperDraft('');
              }}
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-sm active:scale-95 transition-transform shrink-0"
            >
              {writingWhisper ? '收起' : '写一句想对你说'}
            </button>
          </div>

          {/* 卡片主内容区 */}
          <div className="p-4 flex-1 flex flex-col justify-between">
            {writingWhisper ? (
              /* 状态 A：撰写新留言（支持勾选「悄悄封存，等 TA 点开拆封」） */
              <form onSubmit={handleSendWhisper} className="space-y-2.5 animate-fade-in">
                <textarea
                  rows={2}
                  value={whisperDraft}
                  onChange={(e) => setWhisperDraft(e.target.value)}
                  placeholder={`以「${USERS[currentUser].name}」的身份，写一句想对 ${
                    USERS[currentUser === 'A' ? 'B' : 'A'].name
                  } 说的话…`}
                  className={`w-full text-xs p-2.5 rounded-2xl border outline-none resize-none leading-relaxed ${
                    isDark
                      ? 'bg-black/25 border-pink-200/15 text-pink-50 placeholder:text-pink-200/40'
                      : 'bg-white/85 border-rose-200/80 text-slate-800'
                  }`}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSealOnSend((v) => !v)}
                    className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full border transition-all ${
                      sealOnSend
                        ? isDark
                          ? 'bg-rose-500/20 border-rose-400/40 text-pink-100'
                          : 'bg-rose-50 border-rose-300/80 text-rose-600 font-medium'
                        : isDark
                        ? 'bg-white/5 border-white/10 text-pink-200/60'
                        : 'bg-white/60 border-slate-200 text-slate-500'
                    }`}
                  >
                    <Lock className="w-3 h-3" />
                    <span>悄悄封存，等 TA 点开拆封</span>
                    {sealOnSend && <Check className="w-3 h-3 text-rose-500" />}
                  </button>

                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-sm active:scale-95 transition-transform flex items-center gap-1"
                  >
                    <Send className="w-3 h-3" />
                    发送并推送
                  </button>
                </div>
              </form>
            ) : showWhisperHistory ? (
              /* 状态 B：翻阅往期「想对你说」留言记录列表 */
              <div className="space-y-2 max-h-36 overflow-y-auto pr-1 custom-scroll animate-fade-in">
                {whispers.map((w) => {
                  const u = USERS[w.author];
                  const locked = w.sealed && !w.opened;
                  return (
                    <div
                      key={w.id}
                      className={`text-xs p-2.5 rounded-2xl border transition-all ${glassSubtle}`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="flex items-center gap-1.5 font-semibold">
                          <span
                            className={`w-4 h-4 rounded-full bg-gradient-to-br ${u.avatarBg} text-[9px] text-white inline-flex items-center justify-center`}
                          >
                            {u.initial}
                          </span>
                          {u.name}
                        </span>
                        <span className={`text-[10px] tabular-nums ${mutedText}`}>{w.time}</span>
                      </div>
                      {locked ? (
                        <button
                          onClick={() => handleUnsealWhisper(w.id)}
                          className="text-[11px] text-rose-500 font-medium flex items-center gap-1 hover:underline"
                        >
                          <Mail className="w-3 h-3" />
                          这是一封悄悄封存的留言，轻触拆封
                        </button>
                      ) : (
                        <p className="leading-relaxed opacity-90">{w.text}</p>
                      )}
                      {w.receivedBy.length > 0 && (
                        <div className="mt-1.5 text-[10px] text-rose-500 flex items-center gap-1">
                          <Heart className="w-2.5 h-2.5 fill-rose-500" />
                          <span>
                            {w.receivedBy.map((id) => USERS[id].name).join('、')} 已收到
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : isLatestSealed ? (
              /* 状态 C：未拆封小信封仪式感封面 */
              <button
                type="button"
                onClick={() => handleUnsealWhisper(latestWhisper.id)}
                className={`w-full rounded-2xl p-3.5 border text-left transition-all group relative overflow-hidden active:scale-[0.98] ${
                  isDark
                    ? 'bg-gradient-to-br from-rose-950/60 via-[#35172A]/80 to-pink-950/60 border-rose-400/25 hover:border-rose-400/50'
                    : 'bg-gradient-to-br from-[#FFF1F5] via-[#FFE4EC] to-[#FCE7F3] border-rose-200/80 hover:border-rose-300 shadow-inner'
                }`}
              >
                {/* 装饰性信封折痕线条 */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-400 to-pink-500 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                        <Mail className="w-5 h-5" />
                      </div>
                      <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-white text-rose-500 flex items-center justify-center shadow-sm">
                        <Heart className="w-2.5 h-2.5 fill-rose-500" />
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className={`text-xs font-bold flex items-center gap-1.5 ${strongText}`}>
                        <span>来自 {latestAuthor.name} 的悄悄话</span>
                      </div>
                      <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                        {latestWhisper.author === currentUser
                          ? '已悄悄封存等待 TA 查看 · 轻触可预览拆封'
                          : '已贴上樱花封口 · 轻触拆封阅读'}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-full bg-white/85 dark:bg-rose-500/30 text-rose-500 dark:text-pink-100 text-[11px] font-semibold shadow-sm group-hover:bg-rose-500 group-hover:text-white transition-colors">
                    轻触拆封
                  </span>
                </div>
              </button>
            ) : (
              /* 状态 D：已拆封主视觉暖心话 + 「收到啦 ♥」回应动效 */
              <div
                className={`flex flex-col justify-between h-full ${
                  justUnsealedId === latestWhisper?.id ? 'animate-unseal' : ''
                }`}
              >
                <p className={`text-[13px] leading-relaxed font-medium ${strongText}`}>
                  “{latestWhisper?.text}”
                </p>

                <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-rose-200/30">
                  <div className={`flex items-center gap-1.5 text-[11px] min-w-0 ${mutedText}`}>
                    <span
                      className={`w-5 h-5 rounded-full bg-gradient-to-br ${latestAuthor.avatarBg} text-[10px] text-white font-semibold inline-flex items-center justify-center shrink-0`}
                    >
                      {latestAuthor.initial}
                    </span>
                    <span className="font-medium truncate">{latestAuthor.name}</span>
                    <span>·</span>
                    <span className="tabular-nums shrink-0">{latestWhisper?.time}</span>
                  </div>

                  {/* 点亮「收到啦 ♥」互动按钮（带弹出爱心微动效） */}
                  <div className="relative shrink-0">
                    {heartBurstId === latestWhisper?.id && (
                      <div className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 flex gap-1 animate-heart-float">
                        <Heart className="w-3 h-3 fill-rose-500 text-rose-500" />
                        <Heart className="w-2.5 h-2.5 fill-pink-400 text-pink-400 -mt-1" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => handleReceiveWhisper(latestWhisper)}
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition-all active:scale-90 ${
                        hasReceivedLatest || otherReceivedLatest
                          ? 'bg-rose-500 text-white shadow-sm shadow-rose-500/25'
                          : isDark
                          ? 'bg-rose-500/18 text-pink-200 hover:bg-rose-500/30 border border-rose-400/25'
                          : 'bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200/70'
                      }`}
                    >
                      <Heart
                        className={`w-3 h-3 transition-transform ${
                          hasReceivedLatest || otherReceivedLatest
                            ? 'fill-white text-white scale-110'
                            : 'text-rose-500'
                        }`}
                      />
                      <span>
                        {hasReceivedLatest
                          ? '已收到 ♥'
                          : otherReceivedLatest
                          ? 'TA 收到啦 ♥'
                          : '收到啦 ♥'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Widget 4: 今天吃什么 (4×2 - iOS Picker Wheel 滚轮拨盘) */}
        <div
          className={`${isDesktopLayout ? 'col-span-7' : 'col-span-2'} ${glassCard} backdrop-blur-xl border rounded-[22px] p-4 flex flex-col justify-between`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold flex items-center gap-1.5 text-rose-500">
              <Utensils className="w-3.5 h-3.5" />
              今天吃什么
            </span>
            <button
              onClick={() => setEditingFoods((v) => !v)}
              className={`text-[11px] px-2.5 py-0.5 rounded-full border transition-colors ${
                editingFoods
                  ? 'bg-rose-500 text-white border-rose-500'
                  : isDark
                  ? 'border-pink-200/20 text-pink-200 hover:bg-white/10'
                  : 'border-rose-200 text-rose-600 hover:bg-rose-50'
              }`}
            >
              {editingFoods ? '完成' : '+ 编辑菜单'}
            </button>
          </div>

          {editingFoods ? (
            <div className="space-y-2.5">
              <form onSubmit={handleAddFood} className="flex gap-2">
                <input
                  value={newFoodInput}
                  onChange={(e) => setNewFoodInput(e.target.value)}
                  placeholder="输入想吃的店或菜名…"
                  className={`flex-1 text-xs px-3 py-2 rounded-full border outline-none ${
                    isDark
                      ? 'bg-black/25 border-pink-200/15 text-pink-50 placeholder:text-pink-200/40'
                      : 'bg-white/80 border-rose-200 text-slate-800'
                  }`}
                />
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-rose-500 text-white active:scale-95 transition-transform"
                >
                  添加
                </button>
              </form>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto custom-scroll">
                {foods.map((item, idx) => (
                  <span
                    key={`${item}-${idx}`}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] border ${glassSubtle}`}
                  >
                    {item}
                    <button
                      onClick={() => handleRemoveFood(idx)}
                      className="text-rose-400 hover:text-rose-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <div
                className={`flex-1 relative h-24 rounded-2xl overflow-hidden flex flex-col items-center justify-center select-none border ${
                  isDark ? 'bg-black/20 border-pink-200/10' : 'bg-rose-50/45 border-rose-100'
                }`}
              >
                <div
                  className={`absolute inset-x-3 top-1/2 -translate-y-1/2 h-9 rounded-xl border transition-all duration-300 ${
                    spinHighlight
                      ? 'bg-rose-500/15 border-rose-400 shadow-[0_0_16px_rgba(244,63,94,0.25)]'
                      : isDark
                      ? 'bg-white/8 border-pink-200/15'
                      : 'bg-white/85 border-rose-200/70'
                  }`}
                />
                <div className={`relative z-10 text-xs opacity-40 scale-90 transition-all ${mutedText}`}>
                  {foods[prevFoodIdx]}
                </div>
                <div
                  className={`relative z-10 my-1.5 text-sm font-bold tracking-tight transition-all ${
                    spinHighlight ? 'text-rose-500 scale-105' : strongText
                  }`}
                >
                  {foods[selectedFoodIdx]}
                </div>
                <div className={`relative z-10 text-xs opacity-40 scale-90 transition-all ${mutedText}`}>
                  {foods[nextFoodIdx]}
                </div>
              </div>

              <button
                onClick={handleSpinFood}
                disabled={isSpinning}
                className="shrink-0 px-4 py-3 rounded-2xl bg-gradient-to-br from-rose-500 to-pink-500 text-white text-xs font-semibold shadow-md shadow-rose-500/25 active:scale-95 transition-all flex flex-col items-center gap-1 disabled:opacity-75"
              >
                <RefreshCw className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
                <span>{isSpinning ? '抽取中' : '随机转一下'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Widget 5: R2 空间监控 (4×1 - iPhone 储存空间分段进度条) */}
        <div
          className={`${isDesktopLayout ? 'col-span-5' : 'col-span-2'} ${glassCard} backdrop-blur-xl border rounded-[22px] p-4 flex flex-col justify-between`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-rose-500" />
              Cloudflare R2 空间
            </span>
            <span className={`text-xs font-semibold tabular-nums ${strongText}`}>
              {r2Stats.totalGB} GB{' '}
              <span className={`font-normal ${mutedText}`}>/ {r2Usage.limitGB.toFixed(1)} GB</span>
            </span>
          </div>

          <div
            className={`w-full h-3.5 rounded-full overflow-hidden flex gap-0.5 p-0.5 ${
              isDark ? 'bg-white/10' : 'bg-slate-200/75'
            }`}
          >
            <div
              style={{ width: `${Math.max(4, r2Stats.webpPct)}%` }}
              className="h-full rounded-l-full bg-pink-400 transition-all duration-500"
              title="缩略图 WebP"
            />
            <div
              style={{ width: `${Math.max(8, r2Stats.origPct)}%` }}
              className="h-full bg-rose-500 transition-all duration-500"
              title="无损原图"
            />
            <div
              style={{ width: `${Math.max(6, r2Stats.videoPct)}%` }}
              className="h-full rounded-r-full bg-purple-400 transition-all duration-500"
              title="短视频"
            />
          </div>

          <div className={`flex flex-wrap items-center justify-between gap-2 mt-3 text-[10px] ${mutedText}`}>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-pink-400" />
              缩略图 ({r2Usage.webpMB} MB)
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              无损原图 ({(r2Usage.originalMB / 1024).toFixed(2)} GB)
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-purple-400" />
              短视频 ({r2Usage.videoMB} MB)
            </span>
          </div>
        </div>
      </div>
    );
  };

  // ==========================================================================
  // 5. 五大核心应用模块路由
  // ==========================================================================
  const renderActiveAppContent = () => {
    switch (activeApp) {
      case 'journal':
        return (
          <JournalModule
            moments={moments}
            setMoments={setMoments}
            currentUser={currentUser}
            isDark={isDark}
            nowTime={nowTime}
            onR2Add={(webpMB, origMB) =>
              setR2Usage((u) => ({
                ...u,
                webpMB: Math.round(u.webpMB + webpMB),
                originalMB: Math.round(u.originalMB + origMB)
              }))
            }
            onPush={(msg) => triggerWechatPush('journal', msg)}
            showToast={showToast}
          />
        );
      case 'gallery':
        return (
          <GalleryModule
            gallery={gallery}
            setGallery={setGallery}
            currentUser={currentUser}
            isDark={isDark}
            onR2Add={(type, sizeMB) =>
              setR2Usage((u) =>
                type === 'video'
                  ? { ...u, videoMB: Math.round(u.videoMB + sizeMB) }
                  : {
                      ...u,
                      webpMB: Math.round(u.webpMB + 0.3),
                      originalMB: Math.round(u.originalMB + sizeMB)
                    }
              )
            }
            onPush={(msg) => triggerWechatPush('gallery', msg)}
            showToast={showToast}
          />
        );
      case 'timeline':
        return (
          <TimelineModule
            timeline={timeline}
            setTimeline={setTimeline}
            currentUser={currentUser}
            isDark={isDark}
            showToast={showToast}
          />
        );
      case 'bucket':
        return (
          <BucketModule
            bucketList={bucketList}
            setBucketList={setBucketList}
            isDark={isDark}
            onPush={(msg) => triggerWechatPush('bucket', msg)}
            showToast={showToast}
          />
        );
      case 'settings':
        return (
          <SettingsModule
            currentUser={currentUser}
            pushChannel={pushChannel}
            setPushChannel={setPushChannel}
            pushPrefs={pushPrefs}
            setPushPrefs={setPushPrefs}
            isDark={isDark}
            onTestPush={() =>
              triggerWechatPush('test', '测试推送正常：双人空间已连通微信通知 💌')
            }
          />
        );
      default:
        return null;
    }
  };

  const activeAppMeta = DOCK_APPS.find((a) => a.id === activeApp);
  const useMobileFrame = viewMode === 'mobile' && !isSmallScreen;

  // ==========================================================================
  // 6. 主视图渲染
  // ==========================================================================
  return (
    <div
      className={`min-h-screen w-full relative overflow-x-hidden transition-colors duration-500 selection:bg-rose-200 selection:text-rose-900 ${
        isDark ? 'bg-[#180C15] text-pink-50' : 'bg-[#FFF9FB] text-slate-800'
      }`}
      style={{
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", "Helvetica Neue", sans-serif'
      }}
    >
      <style>{`
        @keyframes floatOrb {
          0%, 100% { transform: translate(0px, 0px) scale(1); }
          50% { transform: translate(24px, -18px) scale(1.06); }
        }
        @keyframes slideDownToast {
          0% { transform: translate(-50%, -120%) scale(0.95); opacity: 0; }
          100% { transform: translate(-50%, 0) scale(1); opacity: 1; }
        }
        @keyframes sheetUp {
          0% { transform: translateY(36px) scale(0.98); opacity: 0; }
          100% { transform: translateY(0) scale(1); opacity: 1; }
        }
        @keyframes fadeIn {
          0% { opacity: 0; transform: translateY(6px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes unsealPop {
          0% { opacity: 0; transform: scale(0.95) translateY(8px); }
          60% { opacity: 1; transform: scale(1.01) translateY(0); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes heartFloat {
          0% { opacity: 0; transform: translate(-50%, 4px) scale(0.7); }
          30% { opacity: 1; transform: translate(-50%, -8px) scale(1.1); }
          100% { opacity: 0; transform: translate(-50%, -24px) scale(0.9); }
        }
        @keyframes pinkRipple {
          0% { transform: scale(0.7); opacity: 0.75; }
          100% { transform: scale(2.1); opacity: 0; }
        }
        @keyframes pingSlow {
          0% { transform: scale(1); opacity: 0.65; }
          80%, 100% { transform: scale(1.38); opacity: 0; }
        }
        @keyframes digitOutUp {
          0% { transform: translate3d(0, 0%, 0); opacity: 1; }
          100% { transform: translate3d(0, -100%, 0); opacity: 0; }
        }
        @keyframes digitInUp {
          0% { transform: translate3d(0, 100%, 0); opacity: 0; }
          100% { transform: translate3d(0, 0%, 0); opacity: 1; }
        }
        .animate-orb { animation: floatOrb 12s ease-in-out infinite; }
        .animate-orb-delay { animation: floatOrb 15s ease-in-out infinite reverse; }
        .animate-toast { animation: slideDownToast 0.36s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .animate-sheet { animation: sheetUp 0.32s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .animate-fade-in { animation: fadeIn 0.22s ease-out forwards; }
        .animate-unseal { animation: unsealPop 0.42s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .animate-heart-float { animation: heartFloat 0.85s ease-out forwards; }
        .animate-pink-ripple { animation: pinkRipple 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .animate-ping-slow { animation: pingSlow 2.4s cubic-bezier(0, 0, 0.2, 1) infinite; }
        .animate-digit-out { animation: digitOutUp 340ms cubic-bezier(0.22, 1, 0.36, 1) both; }
        .animate-digit-in { animation: digitInUp 340ms cubic-bezier(0.22, 1, 0.36, 1) both; }
        .custom-scroll::-webkit-scrollbar { width: 5px; height: 5px; }
        .custom-scroll::-webkit-scrollbar-thumb { background: rgba(244, 63, 94, 0.25); border-radius: 99px; }
        .custom-scroll::-webkit-scrollbar-track { background: transparent; }
      `}</style>

      {/* 动态流体弥散渐变壁纸 */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        {isDark ? (
          <>
            <div className="absolute -top-24 -left-24 w-[460px] h-[460px] rounded-full bg-rose-900/38 blur-[110px] animate-orb" />
            <div className="absolute top-1/3 -right-20 w-[420px] h-[420px] rounded-full bg-fuchsia-900/30 blur-[120px] animate-orb-delay" />
            <div className="absolute -bottom-24 left-1/3 w-[500px] h-[380px] rounded-full bg-pink-950/55 blur-[110px]" />
          </>
        ) : (
          <>
            <div className="absolute inset-0 bg-gradient-to-br from-[#FFF9FB] via-[#FCE7F3]/75 to-[#FFE4E6]/85" />
            <div className="absolute -top-20 -left-16 w-[440px] h-[440px] rounded-full bg-[#FBCFE8]/55 blur-[100px] animate-orb" />
            <div className="absolute top-1/4 -right-24 w-[420px] h-[420px] rounded-full bg-[#F5D0FE]/45 blur-[110px] animate-orb-delay" />
            <div className="absolute -bottom-24 left-1/4 w-[480px] h-[360px] rounded-full bg-[#FFE4E6]/90 blur-[100px]" />
          </>
        )}
      </div>

      {/* 顶部模拟安卓微信推送通知横幅 */}
      {wechatToast && (
        <div
          onClick={() => setWechatToast(null)}
          className="fixed top-4 left-1/2 z-50 w-[92%] max-w-[390px] cursor-pointer animate-toast"
        >
          <div
            className={`rounded-[22px] p-3.5 backdrop-blur-2xl border shadow-2xl flex items-start gap-3 ${
              isDark
                ? 'bg-[#261421]/95 border-pink-200/20 text-pink-50'
                : 'bg-white/95 border-white text-slate-800 shadow-rose-900/12'
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-[#07C160] flex items-center justify-center text-white shrink-0 shadow-sm">
              <MessageCircle className="w-5 h-5 fill-white text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold flex items-center gap-1.5 truncate">
                  {wechatToast.channelName}
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-medium shrink-0">
                    送达 {wechatToast.receiver}
                  </span>
                </span>
                <span className={`text-[10px] shrink-0 ${mutedText}`}>{wechatToast.time}</span>
              </div>
              <p className={`text-xs mt-1 leading-snug ${isDark ? 'text-pink-100/90' : 'text-slate-600'}`}>
                <span className="font-semibold text-rose-500">{wechatToast.sender}</span>{' '}
                {wechatToast.content}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 底部轻量 Toast 提示 */}
      {actionToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-900/90 text-white text-xs font-medium shadow-lg backdrop-blur-md animate-fade-in">
          {actionToast}
        </div>
      )}

      {/* 顶部原型控制栏 */}
      <header className="relative z-30 w-full px-3 pt-3 pb-2 flex justify-center">
        <div
          className={`inline-flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-full backdrop-blur-2xl border text-xs ${
            isDark
              ? 'bg-[#2A1523]/80 border-pink-200/15 shadow-lg'
              : 'bg-white/75 border-white/90 shadow-sm shadow-rose-200/50'
          }`}
        >
          {!isSmallScreen && (
            <div
              className={`flex items-center p-0.5 rounded-full ${
                isDark ? 'bg-black/30' : 'bg-rose-100/70'
              }`}
            >
              <button
                onClick={() => setViewMode('mobile')}
                className={`px-3 py-1 rounded-full flex items-center gap-1.5 font-medium transition-all ${
                  viewMode === 'mobile'
                    ? 'bg-white text-rose-600 shadow-sm'
                    : isDark
                    ? 'text-pink-200/70 hover:text-pink-50'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                安卓 PWA
              </button>
              <button
                onClick={() => setViewMode('desktop')}
                className={`px-3 py-1 rounded-full flex items-center gap-1.5 font-medium transition-all ${
                  viewMode === 'desktop'
                    ? 'bg-white text-rose-600 shadow-sm'
                    : isDark
                    ? 'text-pink-200/70 hover:text-pink-50'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                macOS 桌面
              </button>
            </div>
          )}

          {/* 双人身份切换 */}
          <div
            className={`flex items-center p-0.5 rounded-full ${
              isDark ? 'bg-black/30' : 'bg-rose-100/70'
            }`}
            title="模拟 Cloudflare Zero Trust Access 邮箱身份鉴权"
          >
            {['A', 'B'].map((uid) => (
              <button
                key={uid}
                onClick={() => {
                  setCurrentUser(uid);
                  showToast(`已切换为 ${USERS[uid].name} (${USERS[uid].email})`);
                }}
                className={`px-2.5 py-1 rounded-full flex items-center gap-1 font-medium transition-all ${
                  currentUser === uid
                    ? 'bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-sm'
                    : isDark
                    ? 'text-pink-200/70'
                    : 'text-slate-600'
                }`}
              >
                <span>{USERS[uid].badge}</span>
                <span>{USERS[uid].name}</span>
              </button>
            ))}
          </div>

          {/* 主题切换 */}
          <button
            onClick={() => setIsDark((v) => !v)}
            className={`px-2.5 py-1.5 rounded-full flex items-center gap-1 font-medium transition-all active:scale-95 ${
              isDark ? 'bg-white/10 text-pink-100' : 'bg-rose-50 text-rose-600'
            }`}
          >
            {isDark ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isDark ? '暗夜莓果' : '樱花浅色'}</span>
          </button>

          {/* 测试微信推送 */}
          <button
            onClick={() =>
              triggerWechatPush('test', '在「想对你说」给你留了新悄悄话，回家路记得慢点走 🍓')
            }
            className="px-3 py-1.5 rounded-full bg-[#07C160]/15 text-[#07C160] hover:bg-[#07C160]/25 font-medium flex items-center gap-1 active:scale-95 transition-all"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>测试微信推送</span>
          </button>
        </div>
      </header>

      {/* ==================================================================== */}
      {/* 视口 A: 安卓 PWA 手机端模式                                           */}
      {/* ==================================================================== */}
      {viewMode === 'mobile' || isSmallScreen ? (
        <main className="relative z-10 flex justify-center items-start px-2 sm:px-4 pb-8 pt-1">
          <div
            className={`relative w-full overflow-hidden flex flex-col transition-all duration-500 ${
              useMobileFrame
                ? `max-w-[412px] h-[820px] rounded-[46px] border-[8px] shadow-[0_28px_70px_-15px_rgba(190,24,93,0.28)] ${
                    isDark ? 'border-[#331B2B] bg-[#180C15]/88' : 'border-white/95 bg-[#FFF7FA]/78'
                  }`
                : 'max-w-[480px] min-h-[calc(100vh-80px)] rounded-[32px]'
            } backdrop-blur-xl`}
          >
            {/* 手机状态栏 */}
            <div className={`px-6 pt-3 pb-1.5 flex items-center justify-between text-[11px] font-semibold ${strongText}`}>
              <span className="tabular-nums">{nowTime}</span>
              {useMobileFrame && (
                <div className={`w-20 h-5 rounded-full ${isDark ? 'bg-black/60' : 'bg-slate-900/85'}`} />
              )}
              <div className="flex items-center gap-1.5">
                <Wifi className="w-3.5 h-3.5" />
                <Battery className="w-4 h-4" />
              </div>
            </div>

            {/* 手机主屏幕可滚动区域 */}
            <div className="flex-1 overflow-y-auto px-4 pt-2 pb-28 custom-scroll">
              <div className="flex items-center justify-between mb-4 px-1">
                <div>
                  <h1 className={`text-xl font-bold tracking-tight ${strongText}`}>
                    你好，{USERS[currentUser].name}
                  </h1>
                  <p className={`text-[11px] flex items-center gap-1 mt-0.5 ${mutedText}`}>
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                    SakuraOS · 双人私密空间已加密
                  </p>
                </div>
                <button
                  onClick={() => setActiveApp('settings')}
                  className={`w-10 h-10 rounded-full bg-gradient-to-br ${USERS[currentUser].avatarBg} text-white font-bold text-sm shadow-md flex items-center justify-center active:scale-95 transition-transform`}
                >
                  {USERS[currentUser].initial}
                </button>
              </div>

              {renderWidgets(false)}
            </div>

            {/* 底部悬浮毛玻璃 Dock 栏 */}
            <div className="absolute bottom-4 inset-x-4 z-20">
              <div
                className={`px-3 py-2.5 rounded-[28px] backdrop-blur-2xl border flex items-center justify-around ${
                  isDark
                    ? 'bg-[#2B1524]/82 border-pink-200/18 shadow-2xl'
                    : 'bg-white/78 border-white/90 shadow-[0_14px_34px_-8px_rgba(244,63,94,0.22)]'
                }`}
              >
                {DOCK_APPS.map((app) => {
                  const Icon = app.icon;
                  const isActive = activeApp === app.id;
                  return (
                    <button
                      key={app.id}
                      onClick={() => setActiveApp(app.id)}
                      className="flex flex-col items-center gap-1 group active:scale-90 transition-transform"
                    >
                      <div
                        className={`relative w-11 h-11 rounded-[15px] bg-gradient-to-br ${app.grad} text-white flex items-center justify-center shadow-md transition-transform group-hover:-translate-y-0.5 ${
                          isActive ? 'ring-2 ring-rose-400 ring-offset-2 ring-offset-transparent' : ''
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                        {app.badge && (
                          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center border border-white">
                            {app.badge}
                          </span>
                        )}
                      </div>
                      <span className={`text-[10px] font-medium ${mutedText}`}>{app.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 手机端 iOS 风格底部滑出圆角卡片（Sheet） */}
            {activeApp && (
              <div className="absolute inset-0 z-30 flex flex-col justify-end bg-black/25 backdrop-blur-[2px]">
                <div
                  className={`h-[90%] w-full rounded-t-[32px] flex flex-col overflow-hidden border-t shadow-2xl animate-sheet ${
                    isDark
                      ? 'bg-[#1F101A]/95 border-pink-200/15'
                      : 'bg-[#FFF9FB]/95 border-white'
                  } backdrop-blur-2xl`}
                >
                  <div className="pt-2.5 pb-2 px-5 flex flex-col items-center border-b border-rose-200/20">
                    <div
                      onClick={() => setActiveApp(null)}
                      className="w-10 h-1 rounded-full bg-rose-300/60 mb-2.5 cursor-pointer"
                    />
                    <div className="w-full flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {activeAppMeta && (
                          <div
                            className={`w-7 h-7 rounded-lg bg-gradient-to-br ${activeAppMeta.grad} text-white flex items-center justify-center`}
                          >
                            <activeAppMeta.icon className="w-4 h-4" />
                          </div>
                        )}
                        <h2 className={`text-base font-bold ${strongText}`}>
                          {activeAppMeta?.label}
                        </h2>
                      </div>
                      <button
                        onClick={() => setActiveApp(null)}
                        className={`w-7 h-7 rounded-full flex items-center justify-center active:scale-90 transition-transform ${
                          isDark ? 'bg-white/10 text-pink-100' : 'bg-rose-100/80 text-rose-600'
                        }`}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 custom-scroll">
                    {renderActiveAppContent()}
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      ) : (
        /* ================================================================== */
        /* 视口 B: macOS 电脑桌面端模式                                         */
        /* ================================================================== */
        <main className="relative z-10 max-w-6xl mx-auto px-5 pb-28 pt-2">
          <div
            className={`mb-6 px-5 py-2 rounded-2xl backdrop-blur-2xl border flex items-center justify-between text-xs ${
              isDark
                ? 'bg-[#2A1523]/65 border-pink-200/15 text-pink-100'
                : 'bg-white/65 border-white/85 text-slate-700 shadow-sm'
            }`}
          >
            <div className="flex items-center gap-4">
              <span className="font-bold tracking-tight text-rose-500 flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 fill-rose-500" />
                SakuraOS
              </span>
              <span className="font-medium">{activeApp ? activeAppMeta?.label : '我们的专属桌面'}</span>
              <span className={`hidden md:inline ${mutedText}`}>
                Cloudflare Workers · D1 · R2
              </span>
            </div>
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1 text-emerald-500 font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                Access 双人白名单
              </span>
              <span className="flex items-center gap-1.5 font-medium">
                <span>{USERS[currentUser].badge}</span>
                <span>{USERS[currentUser].name}</span>
              </span>
              <span className="tabular-nums font-medium">{nowTime}</span>
            </div>
          </div>

          {renderWidgets(true)}

          <div className="mt-6 grid grid-cols-5 gap-4">
            {DOCK_APPS.map((app) => {
              const Icon = app.icon;
              return (
                <button
                  key={app.id}
                  onClick={() => setActiveApp(app.id)}
                  className={`${glassCard} backdrop-blur-xl border rounded-[22px] p-4 flex items-center gap-3.5 text-left hover:-translate-y-0.5 active:scale-[0.98] transition-all`}
                >
                  <div
                    className={`w-12 h-12 rounded-[16px] bg-gradient-to-br ${app.grad} text-white flex items-center justify-center shadow-md shrink-0`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className={`text-sm font-bold truncate ${strongText}`}>{app.label}</div>
                    <div className={`text-[11px] truncate ${mutedText}`}>点击打开应用</div>
                  </div>
                </button>
              );
            })}
          </div>

          {activeApp && (
            <div
              onClick={() => setActiveApp(null)}
              className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[3px] flex items-center justify-center p-6"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className={`w-full max-w-3xl max-h-[82vh] rounded-[28px] border shadow-2xl flex flex-col overflow-hidden animate-sheet backdrop-blur-2xl ${
                  isDark
                    ? 'bg-[#21111C]/92 border-pink-200/20'
                    : 'bg-[#FFF9FB]/92 border-white'
                }`}
              >
                <div
                  className={`px-5 py-3.5 border-b flex items-center justify-between ${
                    isDark ? 'border-pink-200/12 bg-white/5' : 'border-rose-100 bg-white/60'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setActiveApp(null)}
                      className="w-3.5 h-3.5 rounded-full bg-[#FF5F56] hover:brightness-90 transition"
                      title="关闭窗口"
                    />
                    <span className="w-3.5 h-3.5 rounded-full bg-[#FFBD2E]" />
                    <span className="w-3.5 h-3.5 rounded-full bg-[#27C93F]" />
                  </div>
                  <div className={`text-sm font-bold flex items-center gap-2 ${strongText}`}>
                    {activeAppMeta && <activeAppMeta.icon className="w-4 h-4 text-rose-500" />}
                    {activeAppMeta?.label}
                  </div>
                  <div className={`text-[11px] ${mutedText}`}>{USERS[currentUser].email}</div>
                </div>

                <div className="flex-1 overflow-y-auto p-6 custom-scroll">
                  {renderActiveAppContent()}
                </div>
              </div>
            </div>
          )}

          {/* 底部悬浮 macOS Dock */}
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30">
            <div
              className={`px-4 py-2.5 rounded-[26px] backdrop-blur-2xl border flex items-center gap-3.5 ${
                isDark
                  ? 'bg-[#2A1523]/80 border-pink-200/18 shadow-2xl'
                  : 'bg-white/75 border-white/95 shadow-[0_18px_40px_-10px_rgba(244,63,94,0.24)]'
              }`}
            >
              {DOCK_APPS.map((app) => {
                const Icon = app.icon;
                const isActive = activeApp === app.id;
                return (
                  <button
                    key={app.id}
                    onClick={() => setActiveApp(app.id)}
                    className="relative group flex flex-col items-center transition-transform hover:-translate-y-2 hover:scale-110 active:scale-95"
                  >
                    <span className="absolute -top-8 px-2 py-0.5 rounded-md bg-slate-900/85 text-white text-[10px] opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
                      {app.label}
                    </span>
                    <div
                      className={`w-12 h-12 rounded-[15px] bg-gradient-to-br ${app.grad} text-white flex items-center justify-center shadow-md`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    {isActive && <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1" />}
                  </button>
                );
              })}
            </div>
          </div>
        </main>
      )}

      {/* 恋爱时钟编辑弹窗 */}
      {editingAnniv && (
        <div
          onClick={() => setEditingAnniv(false)}
          className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-[26px] border p-5 shadow-2xl backdrop-blur-2xl ${
              isDark
                ? 'bg-[#261320]/96 border-pink-200/20 text-pink-50'
                : 'bg-white/96 border-rose-100 text-slate-800'
            }`}
          >
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-rose-500" />
                自定义恋爱时钟与纪念日
              </h3>
              <button
                onClick={() => setEditingAnniv(false)}
                className={`p-1 rounded-full ${mutedText} hover:text-rose-500`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 实时效果预览条（同步展示滚动数字） */}
            <div
              className={`mb-3.5 p-3 rounded-2xl border text-center ${
                isDark
                  ? 'bg-rose-500/12 border-rose-400/20'
                  : 'bg-gradient-to-r from-rose-50 via-pink-50 to-rose-50 border-rose-200/70'
              }`}
            >
              <div className={`text-[10px] mb-1 ${mutedText}`}>
                当前实时滚动效果（{annivStats.years >= 1 ? '已满1年 · 显示年' : '不满1年 · 自动隐藏年'}）
              </div>
              <div className="text-sm font-bold text-rose-500 tabular-nums tracking-tight leading-none inline-flex items-center justify-center flex-wrap gap-y-1">
                {annivStats.years >= 1 && (
                  <span className="inline-flex items-center">
                    <RollingTwoDigit value={annivStats.years} />
                    <span className="text-[11px] font-medium mx-[1px] leading-none">年</span>
                  </span>
                )}
                <span className="inline-flex items-center">
                  <RollingTwoDigit value={annivStats.months} />
                  <span className="text-[11px] font-medium mx-[1px] leading-none">月</span>
                </span>
                <span className="inline-flex items-center">
                  <RollingTwoDigit value={annivStats.days} />
                  <span className="text-[11px] font-medium mx-[1px] leading-none">日</span>
                </span>
                <span className="w-1" />
                <span className="inline-flex items-center">
                  <RollingTwoDigit value={annivStats.hours} />
                  <span className="text-[11px] font-medium mx-[1px] leading-none">时</span>
                </span>
                <span className="inline-flex items-center">
                  <RollingTwoDigit value={annivStats.minutes} />
                  <span className="text-[11px] font-medium mx-[1px] leading-none">分</span>
                </span>
                <span className="inline-flex items-center">
                  <RollingTwoDigit value={annivStats.seconds} />
                  <span className="text-[11px] font-medium ml-[1px] leading-none">秒</span>
                </span>
              </div>
            </div>

            {/* 一键快捷演示按钮 */}
            <div className="grid grid-cols-2 gap-2 mb-2">
              <button
                type="button"
                onClick={applyDemoOverOneYear}
                className={`py-2 px-2.5 rounded-xl text-[11px] font-semibold border transition-all active:scale-95 ${
                  annivStats.years >= 1
                    ? 'bg-rose-500 text-white border-rose-500 shadow-sm'
                    : isDark
                    ? 'bg-white/8 border-pink-200/15 text-pink-100 hover:bg-white/12'
                    : 'bg-rose-50/80 border-rose-200 text-rose-600 hover:bg-rose-100/70'
                }`}
              >
                演示：已满1年 (01年07月)
              </button>
              <button
                type="button"
                onClick={applyDemoUnderOneYear}
                className={`py-2 px-2.5 rounded-xl text-[11px] font-semibold border transition-all active:scale-95 ${
                  annivStats.years === 0
                    ? 'bg-rose-500 text-white border-rose-500 shadow-sm'
                    : isDark
                    ? 'bg-white/8 border-pink-200/15 text-pink-100 hover:bg-white/12'
                    : 'bg-rose-50/80 border-rose-200 text-rose-600 hover:bg-rose-100/70'
                }`}
              >
                演示：不满1年 (隐藏年)
              </button>
            </div>
            <button
              type="button"
              onClick={applyDemoCascadeRoll}
              className={`w-full mb-3.5 py-2 px-3 rounded-xl text-[11px] font-semibold border transition-all active:scale-95 flex items-center justify-center gap-1.5 ${
                isDark
                  ? 'bg-pink-500/15 border-pink-400/30 text-pink-200 hover:bg-pink-500/25'
                  : 'bg-white border-rose-200 text-rose-600 hover:bg-rose-50'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-rose-500" />
              测试跨分 / 跨日多位级联滚动（3秒触发）
            </button>

            <div className="space-y-3 text-xs">
              <div>
                <label className={`block mb-1 ${mutedText}`}>在一起的日期与时间</label>
                <input
                  type="datetime-local"
                  step="1"
                  value={anniversary.startDateTime}
                  onChange={(e) =>
                    setAnniversary((a) => ({ ...a, startDateTime: e.target.value }))
                  }
                  className={`w-full px-3 py-2 rounded-xl border outline-none tabular-nums ${
                    isDark ? 'bg-black/25 border-pink-200/15' : 'bg-rose-50/50 border-rose-200'
                  }`}
                />
              </div>
              <div>
                <label className={`block mb-1 ${mutedText}`}>下一个重要纪念日</label>
                <input
                  type="text"
                  value={anniversary.nextTitle}
                  onChange={(e) => setAnniversary((a) => ({ ...a, nextTitle: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl border outline-none ${
                    isDark ? 'bg-black/25 border-pink-200/15' : 'bg-rose-50/50 border-rose-200'
                  }`}
                />
              </div>
              <div>
                <label className={`block mb-1 ${mutedText}`}>纪念日日期</label>
                <input
                  type="date"
                  value={anniversary.nextDate}
                  onChange={(e) => setAnniversary((a) => ({ ...a, nextDate: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl border outline-none tabular-nums ${
                    isDark ? 'bg-black/25 border-pink-200/15' : 'bg-rose-50/50 border-rose-200'
                  }`}
                />
              </div>
              <button
                onClick={() => {
                  setEditingAnniv(false);
                  showToast('恋爱时钟设置已更新');
                }}
                className="w-full mt-2 py-2.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-white font-semibold active:scale-95 transition-transform"
              >
                保存修改
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 模块 1: 碎碎念 / 共同日记（Apple Journal 风格 + 真实本地多图选择）
// ============================================================================
function JournalModule({ moments, setMoments, currentUser, isDark, nowTime, onR2Add, onPush, showToast }) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [text, setText] = useState('');
  const [location, setLocation] = useState('');
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [commentDrafts, setCommentDrafts] = useState({});

  const cardStyle = isDark
    ? 'bg-white/6 border-pink-200/12 text-pink-50'
    : 'bg-white/85 border-rose-100/90 text-slate-800 shadow-sm';
  const muted = isDark ? 'text-pink-200/60' : 'text-slate-500';

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const mapped = files.map((file) => ({
      id: `local-${Date.now()}-${Math.random()}`,
      url: URL.createObjectURL(file),
      sizeMB: Math.max(0.5, file.size / (1024 * 1024))
    }));
    setUploadedFiles((prev) => [...prev, ...mapped]);
  };

  const handlePublish = (e) => {
    e.preventDefault();
    if (!text.trim() && uploadedFiles.length === 0) return;

    const newMoment = {
      id: `m-${Date.now()}`,
      author: currentUser,
      time: `今天 ${nowTime}`,
      location: location.trim() || '我们的专属空间',
      text: text.trim() || '分享了新的日常照片',
      photos: uploadedFiles.map((f) => ({ id: f.id, url: f.url })),
      likes: [],
      comments: []
    };

    setMoments((prev) => [newMoment, ...prev]);

    if (uploadedFiles.length > 0) {
      const totalOrigMB = uploadedFiles.reduce((acc, f) => acc + f.sizeMB, 0);
      onR2Add(uploadedFiles.length * 0.25, totalOrigMB);
    }

    onPush(
      `发了一条新碎碎念：「${newMoment.text.slice(0, 20)}${
        newMoment.text.length > 20 ? '…' : ''
      }」`
    );

    setText('');
    setLocation('');
    setUploadedFiles([]);
    setComposerOpen(false);
    showToast('已发布到 D1 数据库，原图已直传 R2');
  };

  const toggleLike = (id) => {
    setMoments((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        const hasLiked = m.likes.includes(currentUser);
        return {
          ...m,
          likes: hasLiked
            ? m.likes.filter((u) => u !== currentUser)
            : [...m.likes, currentUser]
        };
      })
    );
  };

  const handleAddComment = (momentId) => {
    const draft = (commentDrafts[momentId] || '').trim();
    if (!draft) return;
    setMoments((prev) =>
      prev.map((m) =>
        m.id === momentId
          ? {
              ...m,
              comments: [
                ...m.comments,
                { id: `c-${Date.now()}`, author: currentUser, text: draft, time: '刚刚' }
              ]
            }
          : m
      )
    );
    setCommentDrafts((d) => ({ ...d, [momentId]: '' }));
    onPush(`回复了碎碎念：「${draft.slice(0, 18)}」`);
  };

  return (
    <div className="space-y-4">
      <div className={`rounded-[22px] border p-4 ${cardStyle}`}>
        {!composerOpen ? (
          <button
            onClick={() => setComposerOpen(true)}
            className="w-full flex items-center justify-between text-left group"
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-9 h-9 rounded-full bg-gradient-to-br ${USERS[currentUser].avatarBg} text-white font-semibold text-sm flex items-center justify-center`}
              >
                {USERS[currentUser].initial}
              </div>
              <span className={`text-sm ${muted}`}>记下今天的小事、照片或心情…</span>
            </div>
            <span className="px-3.5 py-1.5 rounded-full bg-rose-500 text-white text-xs font-semibold group-active:scale-95 transition-transform">
              写一条
            </span>
          </button>
        ) : (
          <form onSubmit={handlePublish} className="space-y-3 animate-fade-in">
            <textarea
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="记录此刻的想法或今天发生的日常…"
              className={`w-full text-sm p-3 rounded-2xl border outline-none resize-none ${
                isDark
                  ? 'bg-black/25 border-pink-200/15 text-pink-50 placeholder:text-pink-200/40'
                  : 'bg-rose-50/45 border-rose-200/80 text-slate-800'
              }`}
            />

            {uploadedFiles.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {uploadedFiles.map((f) => (
                  <div key={f.id} className="relative aspect-square rounded-xl overflow-hidden">
                    <img src={f.url} alt="preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setUploadedFiles((prev) => prev.filter((item) => item.id !== f.id))
                      }
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label className="px-3 py-1.5 rounded-full bg-rose-500/12 text-rose-500 text-xs font-medium cursor-pointer flex items-center gap-1.5 hover:bg-rose-500/20">
                  <Upload className="w-3.5 h-3.5" />
                  添加本地照片
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                <div className="relative">
                  <MapPin className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${muted}`} />
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="添加地点"
                    className={`pl-7 pr-3 py-1.5 w-32 text-xs rounded-full border outline-none ${
                      isDark
                        ? 'bg-black/20 border-pink-200/15 text-pink-50'
                        : 'bg-white border-rose-200 text-slate-700'
                    }`}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className={`px-3 py-1.5 rounded-full text-xs ${muted}`}
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-white text-xs font-semibold active:scale-95 transition-transform"
                >
                  发布动态
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {moments.map((m) => {
        const user = USERS[m.author];
        const liked = m.likes.includes(currentUser);
        return (
          <article key={m.id} className={`rounded-[22px] border p-4 space-y-3 ${cardStyle}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-full bg-gradient-to-br ${user.avatarBg} text-white font-semibold text-sm flex items-center justify-center`}
                >
                  {user.initial}
                </div>
                <div>
                  <div className="text-sm font-bold">{user.name}</div>
                  <div className={`text-[11px] flex items-center gap-1.5 ${muted}`}>
                    <span>{m.time}</span>
                    {m.location && (
                      <>
                        <span>·</span>
                        <span className="flex items-center gap-0.5">
                          <MapPin className="w-3 h-3" />
                          {m.location}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <p className="text-[13.5px] leading-relaxed whitespace-pre-wrap">{m.text}</p>

            {m.photos && m.photos.length > 0 && (
              <div
                className={`grid gap-2 ${
                  m.photos.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                }`}
              >
                {m.photos.map((p) => (
                  <div
                    key={p.id}
                    className={`rounded-2xl overflow-hidden ${
                      m.photos.length === 1 ? 'aspect-[16/10]' : 'aspect-[4/3]'
                    }`}
                  >
                    {p.url ? (
                      <img src={p.url} alt="moment" className="w-full h-full object-cover" />
                    ) : (
                      <MemoryArtwork scene={p.scene} />
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <button
                onClick={() => toggleLike(m.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-all active:scale-90 ${
                  liked
                    ? 'bg-rose-500/15 text-rose-500'
                    : isDark
                    ? 'bg-white/6 text-pink-200/70'
                    : 'bg-rose-50 text-slate-600'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
                <span className="tabular-nums">{m.likes.length || '喜欢'}</span>
              </button>
              <span className={`text-[11px] ${muted}`}>{m.comments.length} 条回复</span>
            </div>

            {m.comments.length > 0 && (
              <div
                className={`rounded-2xl p-3 space-y-2 ${
                  isDark ? 'bg-black/20' : 'bg-rose-50/55'
                }`}
              >
                {m.comments.map((c) => (
                  <div key={c.id} className="text-xs flex items-baseline justify-between gap-2">
                    <div>
                      <span className="font-semibold text-rose-500 mr-1.5">
                        {USERS[c.author].name}：
                      </span>
                      <span>{c.text}</span>
                    </div>
                    <span className={`text-[10px] shrink-0 ${muted}`}>{c.time}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                value={commentDrafts[m.id] || ''}
                onChange={(e) =>
                  setCommentDrafts((prev) => ({ ...prev, [m.id]: e.target.value }))
                }
                onKeyDown={(e) => e.key === 'Enter' && handleAddComment(m.id)}
                placeholder="回复一句…"
                className={`flex-1 text-xs px-3.5 py-2 rounded-full border outline-none ${
                  isDark
                    ? 'bg-black/20 border-pink-200/15 text-pink-50 placeholder:text-pink-200/35'
                    : 'bg-white border-rose-100 text-slate-800'
                }`}
              />
              <button
                onClick={() => handleAddComment(m.id)}
                className="p-2 rounded-full bg-rose-500 text-white active:scale-90 transition-transform"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

// ============================================================================
// 模块 2: 私密相册与视频墙（Apple Photos 风格 + R2 双轨原图/原视频）
// ============================================================================
function GalleryModule({ gallery, setGallery, currentUser, isDark, onR2Add, onPush, showToast }) {
  const [tab, setTab] = useState('all'); // 'all' | 'favorites' | 'videos'
  const [selectedItem, setSelectedItem] = useState(null);
  const [downloading, setDownloading] = useState(false);

  const muted = isDark ? 'text-pink-200/60' : 'text-slate-500';

  const filtered = useMemo(() => {
    if (tab === 'favorites') return gallery.filter((g) => g.favorite);
    if (tab === 'videos') return gallery.filter((g) => g.type === 'video');
    return gallery;
  }, [gallery, tab]);

  const handleUploadMedia = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    files.forEach((file) => {
      const isVideo = file.type.startsWith('video/');
      const sizeMB = Math.max(0.8, file.size / (1024 * 1024));
      const newItem = {
        id: `g-${Date.now()}-${Math.random()}`,
        title: file.name.replace(/\.[^.]+$/, '').slice(0, 16) || (isVideo ? '新日常视频' : '新回忆照片'),
        date: new Date().toISOString().slice(0, 10),
        location: '本地直传 R2',
        type: isVideo ? 'video' : 'photo',
        duration: isVideo ? '原画视频' : undefined,
        url: URL.createObjectURL(file),
        favorite: false,
        webpSize: isVideo ? 'Range 分片流' : '196 KB WebP',
        originalSize: `${sizeMB.toFixed(1)} MB ${isVideo ? 'MP4' : '原图'}`,
        author: currentUser
      };
      setGallery((prev) => [newItem, ...prev]);
      onR2Add(isVideo ? 'video' : 'photo', sizeMB);
    });

    onPush(`往私密相册上传了 ${files.length} 个新回忆 📸`);
    showToast('已生成 WebP 预览并直传无损文件至 R2');
  };

  const toggleFavorite = (id) => {
    setGallery((prev) =>
      prev.map((item) => (item.id === id ? { ...item, favorite: !item.favorite } : item))
    );
    if (selectedItem && selectedItem.id === id) {
      setSelectedItem((s) => ({ ...s, favorite: !s.favorite }));
    }
  };

  const handleDownloadOriginal = () => {
    setDownloading(true);
    setTimeout(() => {
      setDownloading(false);
      showToast(`已从 R2 拉取无损原件 (${selectedItem?.originalSize})`);
    }, 850);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className={`inline-flex p-1 rounded-full text-xs font-medium ${
            isDark ? 'bg-white/10' : 'bg-rose-100/75'
          }`}
        >
          {[
            { id: 'all', label: '全部' },
            { id: 'favorites', label: '精选集' },
            { id: 'videos', label: '视频' }
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1 rounded-full transition-all ${
                tab === t.id
                  ? isDark
                    ? 'bg-rose-500 text-white shadow-sm'
                    : 'bg-white text-rose-600 shadow-sm'
                  : muted
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <label className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-white text-xs font-semibold cursor-pointer flex items-center gap-1.5 active:scale-95 transition-transform shadow-sm">
          <Upload className="w-3.5 h-3.5" />
          传照片 / 短视频
          <input
            type="file"
            accept="image/*,video/*"
            multiple
            onChange={handleUploadMedia}
            className="hidden"
          />
        </label>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {filtered.map((item) => (
          <div
            key={item.id}
            onClick={() => setSelectedItem(item)}
            className={`group relative aspect-[4/3] rounded-[20px] overflow-hidden cursor-pointer border transition-all hover:scale-[1.02] active:scale-95 ${
              isDark ? 'border-pink-200/15' : 'border-white shadow-sm'
            }`}
          >
            {item.url ? (
              item.type === 'video' ? (
                <video src={item.url} className="w-full h-full object-cover" muted playsInline />
              ) : (
                <img src={item.url} alt={item.title} className="w-full h-full object-cover" />
              )
            ) : (
              <MemoryArtwork scene={item.scene} />
            )}

            <div className="absolute top-2 inset-x-2 flex items-center justify-between">
              {item.type === 'video' ? (
                <span className="px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-md text-white text-[10px] font-medium flex items-center gap-1">
                  <Play className="w-2.5 h-2.5 fill-white" />
                  {item.duration}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-black/35 backdrop-blur-md text-white/95 text-[9px] font-medium">
                  WebP + 原图
                </span>
              )}
              {item.favorite && (
                <span className="w-6 h-6 rounded-full bg-white/85 flex items-center justify-center shadow-sm">
                  <Heart className="w-3 h-3 fill-rose-500 text-rose-500" />
                </span>
              )}
            </div>

            <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/65 via-black/25 to-transparent text-white">
              <div className="text-xs font-semibold truncate">{item.title}</div>
              <div className="text-[10px] opacity-80 tabular-nums">{item.date}</div>
            </div>
          </div>
        ))}
      </div>

      {/* 全屏毛玻璃 Lightbox */}
      {selectedItem && (
        <div
          onClick={() => setSelectedItem(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xl flex flex-col items-center justify-between p-4 sm:p-6 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl flex items-center justify-between text-white"
          >
            <div>
              <h3 className="text-sm font-bold">{selectedItem.title}</h3>
              <p className="text-[11px] text-white/70">
                {selectedItem.date} · {selectedItem.location} · 上传者：{USERS[selectedItem.author].name}
              </p>
            </div>
            <button
              onClick={() => setSelectedItem(null)}
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl aspect-[16/10] rounded-[24px] overflow-hidden shadow-2xl border border-white/15 relative bg-black"
          >
            {selectedItem.url ? (
              selectedItem.type === 'video' ? (
                <video src={selectedItem.url} controls autoPlay className="w-full h-full object-contain" />
              ) : (
                <img src={selectedItem.url} alt={selectedItem.title} className="w-full h-full object-contain" />
              )
            ) : (
              <div className="w-full h-full relative">
                <MemoryArtwork scene={selectedItem.scene} />
                {selectedItem.type === 'video' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/25 text-white">
                    <div className="w-14 h-14 rounded-full bg-white/25 backdrop-blur-md flex items-center justify-center border border-white/40 mb-2">
                      <Play className="w-6 h-6 fill-white ml-0.5" />
                    </div>
                    <span className="text-xs bg-black/45 px-3 py-1 rounded-full backdrop-blur-md">
                      R2 HTTP Range 分片流畅播放演示（支持点击上方上传本地视频）
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl px-4 py-3 rounded-[22px] bg-white/12 backdrop-blur-2xl border border-white/20 text-white flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="px-2.5 py-1 rounded-full bg-rose-500/30 border border-rose-300/30">
                极速展示：{selectedItem.webpSize}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/10">
                R2 无损原件：{selectedItem.originalSize}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => toggleFavorite(selectedItem.id)}
                className="p-2 rounded-full bg-white/15 hover:bg-white/25 active:scale-90 transition-transform"
                title="加入精选集"
              >
                <Heart
                  className={`w-4 h-4 ${
                    selectedItem.favorite ? 'fill-rose-400 text-rose-400' : 'text-white'
                  }`}
                />
              </button>
              <button
                onClick={handleDownloadOriginal}
                disabled={downloading}
                className="px-4 py-2 rounded-full bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                {downloading ? '正在从 R2 拉取…' : '查看 / 下载无损原件'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 模块 3: 恋爱时间轴（磨砂月份浮动胶囊 + 动态新增里程碑）
// ============================================================================
function TimelineModule({ timeline, setTimeline, currentUser, isDark, showToast }) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [desc, setDesc] = useState('');
  const [tag, setTag] = useState('特别时刻');

  const cardStyle = isDark
    ? 'bg-white/6 border-pink-200/12 text-pink-50'
    : 'bg-white/85 border-rose-100 text-slate-800 shadow-sm';
  const muted = isDark ? 'text-pink-200/60' : 'text-slate-500';

  const handleAddMilestone = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    const [y, m] = date.split('-');
    const newItem = {
      id: `t-${Date.now()}`,
      monthGroup: `${y}年 ${parseInt(m, 10)}月`,
      date,
      title: title.trim(),
      desc: desc.trim() || '记下这一天的点滴回忆。',
      tag: tag.trim() || '特别时刻',
      author: currentUser
    };
    setTimeline((prev) => [newItem, ...prev]);
    setTitle('');
    setDesc('');
    setAdding(false);
    showToast('新节点已保存到恋爱时间轴');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className={`text-xs ${muted}`}>按时间串联我们走过的每一个重要节点</p>
        <button
          onClick={() => setAdding((v) => !v)}
          className="px-3.5 py-1.5 rounded-full bg-rose-500 text-white text-xs font-semibold flex items-center gap-1 active:scale-95 transition-transform"
        >
          <Plus className="w-3.5 h-3.5" />
          {adding ? '收起' : '记录新节点'}
        </button>
      </div>

      {adding && (
        <form onSubmit={handleAddMilestone} className={`rounded-[22px] border p-4 space-y-3 animate-fade-in ${cardStyle}`}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="节点标题（如：第一次一起看雪）"
              className={`text-xs px-3 py-2 rounded-xl border outline-none ${
                isDark ? 'bg-black/25 border-pink-200/15' : 'bg-rose-50/45 border-rose-200'
              }`}
            />
            <div className="flex gap-2">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={`flex-1 text-xs px-3 py-2 rounded-xl border outline-none ${
                  isDark ? 'bg-black/25 border-pink-200/15' : 'bg-rose-50/45 border-rose-200'
                }`}
              />
              <input
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="标签"
                className={`w-24 text-xs px-3 py-2 rounded-xl border outline-none ${
                  isDark ? 'bg-black/25 border-pink-200/15' : 'bg-rose-50/45 border-rose-200'
                }`}
              />
            </div>
          </div>
          <textarea
            rows={2}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="补充一点当天的细节…"
            className={`w-full text-xs p-3 rounded-xl border outline-none resize-none ${
              isDark ? 'bg-black/25 border-pink-200/15' : 'bg-rose-50/45 border-rose-200'
            }`}
          />
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-1.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-white text-xs font-semibold active:scale-95 transition-transform"
            >
              保存到时间轴
            </button>
          </div>
        </form>
      )}

      <div className="relative pl-5 space-y-5 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-[2px] before:bg-gradient-to-b before:from-rose-400 before:via-pink-300 before:to-rose-200/40">
        {timeline.map((item) => (
          <div key={item.id} className="relative">
            <span className="absolute -left-[20px] top-1.5 w-3.5 h-3.5 rounded-full bg-rose-500 ring-4 ring-rose-200/60 dark:ring-rose-500/25" />

            <div className="mb-2 sticky top-0 z-10">
              <span
                className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold backdrop-blur-md border ${
                  isDark
                    ? 'bg-rose-500/22 border-rose-400/25 text-pink-200'
                    : 'bg-rose-100/85 border-rose-200/70 text-rose-600'
                }`}
              >
                {item.monthGroup}
              </span>
            </div>

            <div className={`rounded-[22px] border p-4 ${cardStyle}`}>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <h3 className="text-sm font-bold">{item.title}</h3>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full shrink-0 ${
                    isDark ? 'bg-white/10 text-pink-200' : 'bg-rose-50 text-rose-500'
                  }`}
                >
                  {item.tag}
                </span>
              </div>
              <p className={`text-xs leading-relaxed ${muted}`}>{item.desc}</p>
              <div className={`mt-2.5 flex items-center justify-between text-[10px] tabular-nums ${muted}`}>
                <span>{item.date}</span>
                <span>由 {USERS[item.author].name} 记录</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 模块 4: 情侣清单（Apple 提醒事项风 + 粉色涟漪勾选动效）
// ============================================================================
function BucketModule({ bucketList, setBucketList, isDark, onPush, showToast }) {
  const [category, setCategory] = useState('全部');
  const [newTitle, setNewTitle] = useState('');
  const [newCat, setNewCat] = useState('100件小事');
  const [rippleId, setRippleId] = useState(null);

  const categories = ['全部', '100件小事', '探店打卡', '旅行愿望'];
  const muted = isDark ? 'text-pink-200/60' : 'text-slate-500';
  const cardStyle = isDark
    ? 'bg-white/6 border-pink-200/12 text-pink-50'
    : 'bg-white/85 border-rose-100 text-slate-800 shadow-sm';

  const completedCount = bucketList.filter((i) => i.done).length;
  const pct = bucketList.length ? Math.round((completedCount / bucketList.length) * 100) : 0;

  const filtered = useMemo(() => {
    if (category === '全部') return bucketList;
    return bucketList.filter((item) => item.category === category);
  }, [bucketList, category]);

  const toggleItem = (id) => {
    const today = new Date().toISOString().slice(0, 10);
    setBucketList((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextDone = !item.done;
        if (nextDone) {
          setRippleId(id);
          setTimeout(() => setRippleId(null), 600);
          onPush(`打卡完成了情侣清单：「${item.title}」 🎉`);
          showToast('打卡完成！已记录完成日期');
        }
        return {
          ...item,
          done: nextDone,
          doneDate: nextDone ? today : null
        };
      })
    );
  };

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setBucketList((prev) => [
      {
        id: `b-${Date.now()}`,
        category: newCat,
        title: newTitle.trim(),
        done: false,
        doneDate: null
      },
      ...prev
    ]);
    setNewTitle('');
    showToast('已加入情侣清单');
  };

  return (
    <div className="space-y-4">
      <div className={`rounded-[22px] border p-4 ${cardStyle}`}>
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-semibold">共同完成进度</span>
          <span className="font-bold text-rose-500 tabular-nums">
            已完成 {completedCount} / {bucketList.length} ({pct}%)
          </span>
        </div>
        <div className={`w-full h-2.5 rounded-full overflow-hidden ${isDark ? 'bg-white/10' : 'bg-rose-100'}`}>
          <div
            style={{ width: `${pct}%` }}
            className="h-full rounded-full bg-gradient-to-r from-rose-500 to-pink-400 transition-all duration-500"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
              category === cat
                ? 'bg-rose-500 text-white shadow-sm'
                : isDark
                ? 'bg-white/8 text-pink-200/75'
                : 'bg-white/80 text-slate-600 border border-rose-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <form onSubmit={handleAdd} className="flex flex-wrap sm:flex-nowrap gap-2">
        <select
          value={newCat}
          onChange={(e) => setNewCat(e.target.value)}
          className={`text-xs px-3 py-2 rounded-full border outline-none ${
            isDark ? 'bg-[#2A1523] border-pink-200/15 text-pink-50' : 'bg-white border-rose-200 text-slate-700'
          }`}
        >
          <option value="100件小事">100件小事</option>
          <option value="探店打卡">探店打卡</option>
          <option value="旅行愿望">旅行愿望</option>
        </select>
        <input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="写下一个想一起做的事…"
          className={`flex-1 min-w-[160px] text-xs px-3.5 py-2 rounded-full border outline-none ${
            isDark
              ? 'bg-black/25 border-pink-200/15 text-pink-50 placeholder:text-pink-200/40'
              : 'bg-white border-rose-200 text-slate-800'
          }`}
        />
        <button
          type="submit"
          className="px-4 py-2 rounded-full bg-rose-500 text-white text-xs font-semibold active:scale-95 transition-transform"
        >
          添加
        </button>
      </form>

      <div className="space-y-2">
        {filtered.map((item) => (
          <button
            key={item.id}
            onClick={() => toggleItem(item.id)}
            className={`w-full rounded-[18px] border px-3.5 py-3 flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99] ${cardStyle}`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative flex items-center justify-center shrink-0">
                {rippleId === item.id && (
                  <span className="absolute inset-0 rounded-full bg-rose-400/50 animate-pink-ripple pointer-events-none" />
                )}
                {item.done ? (
                  <CheckCircle2 className="w-5 h-5 text-rose-500 fill-rose-500/15 relative z-10" />
                ) : (
                  <Circle className="w-5 h-5 text-rose-300 relative z-10" />
                )}
              </div>
              <div className="min-w-0">
                <div className={`text-xs font-medium truncate ${item.done ? 'line-through opacity-55' : ''}`}>
                  {item.title}
                </div>
                <div className={`text-[10px] mt-0.5 ${muted}`}>
                  {item.category}
                  {item.doneDate && ` · 打卡于 ${item.doneDate}`}
                </div>
              </div>
            </div>
            {item.done && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/12 text-rose-500 shrink-0 font-medium">
                已达成
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 模块 5: 系统状态、Cloudflare Zero Trust Access、R2 域名与微信推送设置
// ============================================================================
function SettingsModule({ currentUser, pushChannel, setPushChannel, pushPrefs, setPushPrefs, isDark, onTestPush }) {
  const cardStyle = isDark
    ? 'bg-white/6 border-pink-200/12 text-pink-50'
    : 'bg-white/85 border-rose-100 text-slate-800 shadow-sm';
  const muted = isDark ? 'text-pink-200/60' : 'text-slate-500';

  const togglePref = (key) => {
    setPushPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const prefRows = [
    { key: 'whisper', label: '「想对你说」新留言与拆封回应', desc: '写下悄悄话或点亮「收到啦 ♥」时推送' },
    { key: 'mood', label: '双人心情状态更新', desc: '切换桌面心情气泡时实时提醒对方' },
    { key: 'journal', label: '发布新碎碎念 / 评论回复', desc: '一方发动态或回复留言时立刻通知' },
    { key: 'gallery', label: '私密相册上传新照片 / 视频', desc: 'R2 预签名直传完成后触发提醒' },
    { key: 'bucket', label: '情侣清单打卡完成', desc: '勾选完成 100 件小事或探店时触发' }
  ];

  return (
    <div className="space-y-4">
      {/* Cloudflare Zero Trust Access & 域名/PWA 状态 */}
      <div className={`rounded-[22px] border p-4 space-y-3 ${cardStyle}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Cloudflare Access 与空间配置</h3>
              <p className={`text-[11px] ${muted}`}>仅放行双人白名单邮箱 · 30 天免登</p>
            </div>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 text-[10px] font-semibold">
            已保护
          </span>
        </div>

        <div
          className={`rounded-2xl p-3 text-xs space-y-2 ${
            isDark ? 'bg-black/25' : 'bg-rose-50/55'
          }`}
        >
          <div className="flex justify-between gap-2">
            <span className={muted}>当前鉴权身份</span>
            <span className="font-semibold">
              {USERS[currentUser].name} ({USERS[currentUser].email})
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className={muted}>Access 30天免登剩余</span>
            <span className="font-semibold text-rose-500 tabular-nums">27 天 14 小时</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className={muted}>主站与 R2 专属域名</span>
            <span className="font-medium flex items-center gap-1">
              <Globe className="w-3 h-3 text-rose-400" />
              home / media.ourspace.love
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className={muted}>PWA 离线与登录安全</span>
            <span className="font-medium text-emerald-500">已安装 · /cdn-cgi/access/* 跳过缓存</span>
          </div>
        </div>
      </div>

      {/* 微信推送通道配置（PushPlus / 企业微信） */}
      <div className={`rounded-[22px] border p-4 space-y-3 ${cardStyle}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#07C160]/15 text-[#07C160] flex items-center justify-center">
              <MessageCircle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">微信推送通道（免代理直达）</h3>
              <p className={`text-[11px] ${muted}`}>Workers 后端 Webhook 自动触发对方微信提醒</p>
            </div>
          </div>

          <div
            className={`inline-flex p-0.5 rounded-full text-[11px] font-medium ${
              isDark ? 'bg-black/30' : 'bg-rose-100/70'
            }`}
          >
            <button
              onClick={() => setPushChannel('pushplus')}
              className={`px-2.5 py-1 rounded-full transition-all ${
                pushChannel === 'pushplus'
                  ? 'bg-[#07C160] text-white shadow-sm'
                  : muted
              }`}
            >
              PushPlus
            </button>
            <button
              onClick={() => setPushChannel('wecom')}
              className={`px-2.5 py-1 rounded-full transition-all ${
                pushChannel === 'wecom'
                  ? 'bg-[#07C160] text-white shadow-sm'
                  : muted
              }`}
            >
              企业微信
            </button>
          </div>
        </div>

        <div className="divide-y divide-rose-200/20">
          {prefRows.map((row) => (
            <div key={row.key} className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium">{row.label}</div>
                <div className={`text-[10px] ${muted}`}>{row.desc}</div>
              </div>
              <button
                onClick={() => togglePref(row.key)}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                  pushPrefs[row.key]
                    ? 'bg-rose-500'
                    : isDark
                    ? 'bg-white/15'
                    : 'bg-slate-200'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                    pushPrefs[row.key] ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>

        <button
          onClick={onTestPush}
          className="w-full py-2.5 rounded-full bg-[#07C160] hover:bg-[#06ad56] text-white text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-all shadow-sm"
        >
          <Bell className="w-3.5 h-3.5" />
          发送一条测试微信推送
        </button>
      </div>
    </div>
  );
}
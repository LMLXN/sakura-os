import { Suspense, lazy, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  Camera,
  Clock,
  Heart,
  Moon,
  Package,
  RefreshCw,
  ShieldCheck,
  Sun,
  X
} from 'lucide-react';
import { formatPhotoDisplayTitle } from './lib/calendar';
import {
  formatUnreadBadge,
  isWatermarkAtLeast,
  mergeMomentsWatermark
} from '../shared/momentsUnread';
import {
  ApiError,
  apiFetch,
  logoutSession,
  registerAuthRequiredHandler
} from './lib/api';
import {
  registerNativeNotificationTapHandler,
  syncNativePushBridge,
  syncStatusBarTheme
} from './lib/nativeBridge';
import { lockBodyScroll, registerOverlayBack } from './lib/overlayBack';
import { mediaUrlMemory } from '../shared/galleryMedia';
import type {
  AnniversaryConfig,
  AppId,
  BootstrapPayload,
  FoodItem,
  GalleryItem,
  HeaderSloganItem,
  MediaVisibility,
  MomentsReadWatermark,
  MoodPresetItem,
  PushConfig,
  R2UsageSummary,
  UserId,
  UserProfile,
  WhisperItem
} from './types';
import { LoveClockWidget } from './components/widgets/LoveClockWidget';
import { MoodWidget } from './components/widgets/MoodWidget';
import { WhisperWidget } from './components/widgets/WhisperWidget';
import { FoodWheelWidget } from './components/widgets/FoodWheelWidget';
import { R2StorageWidget } from './components/widgets/R2StorageWidget';
import { GalleryApp, GalleryLightbox } from './components/apps/GalleryApp';
import {
  BucketSkeleton,
  DesktopSkeleton,
  JournalSkeleton,
  TimelineSkeleton
} from './components/Skeletons';
import { IdentityGate } from './components/IdentityGate';
import { SakuraSplash } from './components/SakuraSplash';
import { LiquidSakuraBackground } from './components/LiquidSakuraBackground';
import { CoupleSloganTicker } from './components/CoupleSloganTicker';
import { UserAvatar } from './components/UserAvatar';
import { resetUserAvatar, uploadUserAvatar } from './lib/mediaUpload';
import { useMinuteClock } from './lib/useClock';

const JournalApp = lazy(() =>
  import('./components/apps/JournalApp').then((m) => ({ default: m.JournalApp }))
);
const TimelineApp = lazy(() =>
  import('./components/apps/TimelineApp').then((m) => ({ default: m.TimelineApp }))
);
const BucketApp = lazy(() =>
  import('./components/apps/BucketApp').then((m) => ({ default: m.BucketApp }))
);
const SettingsApp = lazy(() =>
  import('./components/apps/SettingsApp').then((m) => ({ default: m.SettingsApp }))
);

const DesktopHeaderClock = memo(function DesktopHeaderClock({ isDark }: { isDark: boolean }) {
  const nowMs = useMinuteClock(true);
  const nowTime = useMemo(() => {
    const d = new Date(nowMs);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }, [nowMs]);

  return (
    <div
      className={`hidden xl:flex items-center gap-1 px-2.5 py-1 rounded-xl border border-dashed tabular-nums font-bold ${
        isDark
          ? 'bg-[#22101B]/65 border-pink-200/18 text-pink-100'
          : 'bg-[#FFF9F2] border-[#EDD5C5] text-[#3D2430]'
      }`}
    >
      <Clock className="w-3.5 h-3.5 text-[#8C6070] dark:text-pink-200/70" />
      <span>{nowTime}</span>
    </div>
  );
});

const THEME_STORAGE_KEY = 'sakuraos_theme';
const LIQUID_BG_STORAGE_KEY = 'sakuraos_liquid_bg';
const SPLASH_SESSION_KEY = 'sakuraos_splash_shown';
const AVATARS_CACHE_KEY = 'sakuraos_avatars_cache';
const BACKGROUND_REFRESH_MS = 30_000;
const FOREGROUND_REFRESH_THROTTLE_MS = 15_000;
const NICKNAMES_CACHE_KEY = 'sakuraos_nicknames_cache';

function getMomentsSeenCacheKey(userId: UserId): string {
  return `sakuraos_moments_seen_${userId}`;
}

function saveCachedMomentsWatermark(userId: UserId, watermark: MomentsReadWatermark) {
  try {
    localStorage.setItem(getMomentsSeenCacheKey(userId), JSON.stringify(watermark));
  } catch {
    // ignore storage errors
  }
}

function loadCachedNicknames(): { A: string | null; B: string | null } {
  try {
    const raw = localStorage.getItem(NICKNAMES_CACHE_KEY);
    if (!raw) return { A: null, B: null };
    const parsed = JSON.parse(raw) as { A?: unknown; B?: unknown };
    return {
      A: typeof parsed.A === 'string' && parsed.A.trim() ? parsed.A.trim() : null,
      B: typeof parsed.B === 'string' && parsed.B.trim() ? parsed.B.trim() : null
    };
  } catch {
    return { A: null, B: null };
  }
}

function saveCachedNicknames(nicknames: { A: string | null; B: string | null }) {
  try {
    localStorage.setItem(NICKNAMES_CACHE_KEY, JSON.stringify(nicknames));
  } catch {
    // ignore storage errors
  }
}

function loadCachedAvatars(): { A: string | null; B: string | null } {
  try {
    const raw = localStorage.getItem(AVATARS_CACHE_KEY);
    if (!raw) return { A: null, B: null };
    const parsed = JSON.parse(raw) as { A?: unknown; B?: unknown };
    return {
      A: typeof parsed.A === 'string' ? parsed.A : null,
      B: typeof parsed.B === 'string' ? parsed.B : null
    };
  } catch {
    return { A: null, B: null };
  }
}

function saveCachedAvatars(avatars: { A: string | null; B: string | null }) {
  try {
    localStorage.setItem(AVATARS_CACHE_KEY, JSON.stringify(avatars));
  } catch {
    // ignore storage errors
  }
}

function shouldShowInitialSplash(): boolean {
  try {
    if (sessionStorage.getItem(SPLASH_SESSION_KEY) === '1') {
      return false;
    }
    sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    return true;
  } catch {
    return true;
  }
}

function loadInitialDark(): boolean {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // ignore storage errors
  }
  return false;
}

function loadInitialLiquidBg(): boolean {
  try {
    return localStorage.getItem(LIQUID_BG_STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

function SmsFilledIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM9 11H7V9h2v2zm4 0h-2V9h2v2zm4 0h-2V9h2v2z" />
    </svg>
  );
}

function PhotoLibraryFilledIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-8.5 7.5 2.03 2.71L16.5 8.5 20 13H8l3.5-3.5z" />
    </svg>
  );
}

function AutoGraphIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M14.06 9.94 12 9l2.06-.94L15 6l.94 2.06L18 9l-2.06.94L15 12l-.94-2.06zM4 14l.94-2.06L7 11l-2.06-.94L4 8l-.94 2.06L1 11l2.06.94L4 14zm4.5-5 1.09-2.41L12 5.5 9.59 4.41 8.5 2 7.41 4.41 5 5.5l2.41 1.09L8.5 9zm-4 11.5 6-6.01 4 4L23 8.93l-1.41-1.41-7.09 7.97-4-4L3 19l1.5 1.5z" />
    </svg>
  );
}

function TaskAltIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M22 5.18 10.59 16.6l-4.24-4.24 1.41-1.41 2.83 2.83 10-10L22 5.18zm-2.21 5.04c.13.57.21 1.17.21 1.78 0 4.42-3.58 8-8 8s-8-3.58-8-8 3.58-8 8-8c1.58 0 3.04.46 4.28 1.25l1.44-1.44C16.1 2.67 14.13 2 12 2 6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10c0-1.19-.22-2.33-.6-3.39l-1.61 1.61z" />
    </svg>
  );
}

function GearFilledIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z" />
    </svg>
  );
}

export default function App() {
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [needsAuth, setNeedsAuth] = useState<boolean>(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const [isDark, setIsDark] = useState<boolean>(loadInitialDark);
  const [liquidBgEnabled, setLiquidBgEnabled] = useState<boolean>(loadInitialLiquidBg);
  const [showSplash, setShowSplash] = useState<boolean>(shouldShowInitialSplash);
  const [cachedAvatars, setCachedAvatars] = useState<{ A: string | null; B: string | null }>(
    loadCachedAvatars
  );
  const [cachedNicknames, setCachedNicknames] = useState<{ A: string | null; B: string | null }>(
    loadCachedNicknames
  );
  const [activeApp, setActiveApp] = useState<AppId | null>(null);
  const [nestedLightboxOpen, setNestedLightboxOpen] = useState<boolean>(false);
  const [journalRefreshSignal, setJournalRefreshSignal] = useState<number>(0);
  const [selectedPolaroid, setSelectedPolaroid] = useState<GalleryItem | null>(null);
  const [deletingPolaroidId, setDeletingPolaroidId] = useState<string | null>(null);
  const [updatingPolaroidVisibilityId, setUpdatingPolaroidVisibilityId] = useState<string | null>(null);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : false
  );
  const [actionToast, setActionToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const modalScrollRef = useRef<HTMLDivElement | null>(null);
  const activeAppRef = useRef<AppId | null>(null);
  const currentUserIdRef = useRef<UserId | null>(null);
  const pendingMarkReadRef = useRef<Promise<void> | null>(null);
  const syncedMomentsWatermarkRef = useRef<MomentsReadWatermark | null>(null);
  const momentsUnreadRef = useRef<number>(0);
  const lastBgBootstrapAtRef = useRef<number>(0);
  const cachedAvatarsRef = useRef(cachedAvatars);
  const cachedNicknamesRef = useRef(cachedNicknames);

  useEffect(() => {
    activeAppRef.current = activeApp;
  }, [activeApp]);

  useEffect(() => {
    currentUserIdRef.current = data?.user.id ?? null;
  }, [data?.user.id]);

  useEffect(() => {
    momentsUnreadRef.current = data?.momentsUnreadCount ?? 0;
  }, [data?.momentsUnreadCount]);

  useEffect(() => {
    cachedAvatarsRef.current = cachedAvatars;
  }, [cachedAvatars]);

  useEffect(() => {
    cachedNicknamesRef.current = cachedNicknames;
  }, [cachedNicknames]);

  const showToast = useCallback((msg: string) => {
    setActionToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setActionToast(null), 2800);
  }, []);

  // 同步深色模式到 localStorage 与 html.dark
  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
    document.documentElement.classList.toggle('dark', isDark);
    const themeBg = isDark ? '#170B13' : '#F7D6DF';
    document.documentElement.style.backgroundColor = themeBg;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', themeBg);
    }
  }, [isDark]);

  const anyLightboxOpen = Boolean(selectedPolaroid || nestedLightboxOpen);

  useEffect(() => {
    syncStatusBarTheme(isDark || anyLightboxOpen);
  }, [isDark, anyLightboxOpen]);

  useEffect(() => {
    try {
      localStorage.setItem(LIQUID_BG_STORAGE_KEY, liquidBgEnabled ? 'on' : 'off');
    } catch {
      // ignore storage errors
    }
  }, [liquidBgEnabled]);

  // 注册 401 / 未验证身份回调：直接切换回邮箱/用户名识别界面
  useEffect(() => {
    registerAuthRequiredHandler((msg) => {
      pendingMarkReadRef.current = null;
      syncedMomentsWatermarkRef.current = null;
      momentsUnreadRef.current = 0;
      setData(null);
      setActiveApp(null);
      setNestedLightboxOpen(false);
      setSelectedPolaroid(null);
      setNeedsAuth(true);
      setBootError(null);
      if (msg) showToast(msg);
    });
  }, [showToast]);

  // 响应式断点监听（移除每秒根时钟，彻底消除整树 1Hz 重渲染）
  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 768);
    onResize();
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const fetchBootstrap = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = Boolean(opts?.silent);
    if (pendingMarkReadRef.current) {
      await pendingMarkReadRef.current.catch(() => undefined);
    }
    if (!silent) {
      setBootError(null);
    }
    try {
      const payload = await apiFetch<BootstrapPayload>('/api/bootstrap', {
        skipAuthHandler: true
      });
      const prevSyncedWatermark = syncedMomentsWatermarkRef.current;
      syncedMomentsWatermarkRef.current = payload.momentsReadWatermark;
      const viewingJournal = activeAppRef.current === 'journal';
      if (viewingJournal && payload.momentsUnreadCount > 0) {
        setJournalRefreshSignal((n) => n + 1);
      }
      const nextPayload: BootstrapPayload = viewingJournal
        ? { ...payload, momentsUnreadCount: 0 }
        : payload;
      momentsUnreadRef.current = nextPayload.momentsUnreadCount;
      lastBgBootstrapAtRef.current = Date.now();

      const serialized = JSON.stringify(nextPayload);
      setData((prev) => (silent && prev && JSON.stringify(prev) === serialized ? prev : nextPayload));

      if (
        payload.momentsReadWatermark &&
        JSON.stringify(prevSyncedWatermark) !== JSON.stringify(payload.momentsReadWatermark)
      ) {
        saveCachedMomentsWatermark(payload.user.id, payload.momentsReadWatermark);
      }
      const nextAvatars = {
        A: payload.users.A.avatarUrl ?? null,
        B: payload.users.B.avatarUrl ?? null
      };
      if (
        cachedAvatarsRef.current.A !== nextAvatars.A ||
        cachedAvatarsRef.current.B !== nextAvatars.B
      ) {
        cachedAvatarsRef.current = nextAvatars;
        setCachedAvatars(nextAvatars);
        saveCachedAvatars(nextAvatars);
      }
      const nextNicknames = {
        A: payload.users.A.name || null,
        B: payload.users.B.name || null
      };
      if (
        cachedNicknamesRef.current.A !== nextNicknames.A ||
        cachedNicknamesRef.current.B !== nextNicknames.B
      ) {
        cachedNicknamesRef.current = nextNicknames;
        setCachedNicknames(nextNicknames);
        saveCachedNicknames(nextNicknames);
      }
      setNeedsAuth(false);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.code === 'AUTH_REQUIRED')) {
        pendingMarkReadRef.current = null;
        syncedMomentsWatermarkRef.current = null;
        momentsUnreadRef.current = 0;
        setData(null);
        setNeedsAuth(true);
        return;
      }
      if (!silent) {
        setBootError(err instanceof Error ? err.message : '加载首屏数据失败');
      }
    }
  }, []);

  useEffect(() => {
    void fetchBootstrap();
  }, [fetchBootstrap]);

  // 停留在其他页面时，定时与切回前台静默刷新首屏数据，及时更新未读红点
  const currentUserId = data?.user.id ?? null;
  useEffect(() => {
    if (!currentUserId) return;
    const triggerSilentRefresh = () => {
      if (document.visibilityState !== 'visible') return;
      if (activeAppRef.current === 'journal') return;
      const now = Date.now();
      if (now - lastBgBootstrapAtRef.current < FOREGROUND_REFRESH_THROTTLE_MS) return;
      lastBgBootstrapAtRef.current = now;
      void fetchBootstrap({ silent: true });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerSilentRefresh();
      }
    };

    const timer = window.setInterval(triggerSilentRefresh, BACKGROUND_REFRESH_MS);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', triggerSilentRefresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', triggerSilentRefresh);
    };
  }, [currentUserId, fetchBootstrap]);

  // 原生 Android App 自动同步 FCM Token 与国内直连保活配置
  useEffect(() => {
    if (!data?.user.id) return;
    void syncNativePushBridge();
  }, [data?.user.id]);

  // 点击原生通知跳转至对应模块并刷新数据
  useEffect(() => {
    return registerNativeNotificationTapHandler((eventType) => {
      if (eventType === 'journal') {
        setActiveApp('journal');
        setJournalRefreshSignal((n) => n + 1);
      } else if (eventType === 'gallery') {
        setActiveApp('gallery');
      } else if (eventType === 'bucket') {
        setActiveApp('bucket');
      } else {
        setActiveApp(null);
      }
      void fetchBootstrap({ silent: true });
    });
  }, [fetchBootstrap]);

  const glassCard = isDark ? 'journal-card-dark' : 'journal-card-light';
  const mutedText = isDark ? 'text-pink-200/65' : 'text-[#7D5C6B]';
  const strongText = isDark ? 'text-[#FFF1F6]' : 'text-[#3D2430]';

  const dockApps = useMemo(
    () => [
      {
        id: 'journal' as AppId,
        label: '碎碎念',
        subtitle: '甜蜜便签气泡',
        pillText: `${data?.momentsCount ?? 0} 条随笔 ✎`,
        icon: SmsFilledIcon,
        grad: 'from-[#FFE4EC] to-[#FFD0DD]',
        iconColor: 'text-[#DE2B54] border-[#FBB2C5]',
        tapeCls: 'washi-sakura washi-dots !-rotate-2',
        pillCls: isDark
          ? 'bg-rose-500/18 border-pink-300/25 text-pink-200'
          : 'bg-[#FFF0F4] border-[#F9BDCE] text-[#DE2B54]',
        badge: data?.momentsUnreadCount ?? 0
      },
      {
        id: 'gallery' as AppId,
        label: '相册',
        subtitle: '拍立得胶卷馆',
        pillText: `${data?.galleryCount ?? 0} 张回忆 📷`,
        icon: PhotoLibraryFilledIcon,
        grad: 'from-[#FFEEDB] to-[#FED7AA]',
        iconColor: 'text-[#EA580C] border-[#FBCFA8]',
        tapeCls: 'washi-peach washi-gingham !rotate-1',
        pillCls: isDark
          ? 'bg-amber-500/18 border-amber-300/25 text-amber-200'
          : 'bg-[#FFF7ED] border-[#FED7AA] text-[#C2410C]',
        badge: 0
      },
      {
        id: 'timeline' as AppId,
        label: '时间轴',
        subtitle: '足迹与里程碑',
        pillText: `${data?.timelineCount ?? 0} 个里程碑 🚩`,
        icon: AutoGraphIcon,
        grad: 'from-[#FFE5EE] to-[#FCE7F3]',
        iconColor: 'text-[#DB2777] border-[#FBCFE8]',
        tapeCls: 'washi-sakura washi-dots !-rotate-1',
        pillCls: isDark
          ? 'bg-pink-500/18 border-pink-300/25 text-pink-200'
          : 'bg-[#FDF2F8] border-[#FBCFE8] text-[#BE185D]',
        badge: 0
      },
      {
        id: 'bucket' as AppId,
        label: '清单',
        subtitle: '情侣100件小事',
        pillText: `${data?.bucketDone ?? 0}/${data?.bucketTotal ?? 0} 达成 ✓`,
        icon: TaskAltIcon,
        grad: 'from-[#EAF8EE] to-[#DCF2E4]',
        iconColor: 'text-[#16A34A] border-[#BBF7D0]',
        tapeCls: 'washi-mint washi-gingham !rotate-2',
        pillCls: isDark
          ? 'bg-emerald-500/18 border-emerald-300/25 text-emerald-200'
          : 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]',
        badge: 0
      },
      {
        id: 'settings' as AppId,
        label: '设置',
        subtitle: '隐私与偏好',
        pillText: '私密加密本 🔒',
        icon: GearFilledIcon,
        grad: 'from-[#FAF3EC] to-[#F1E4D6]',
        iconColor: 'text-[#78543E] border-[#DECAA8]',
        tapeCls: 'washi-peach washi-dots !-rotate-1',
        pillCls: isDark
          ? 'bg-white/10 border-pink-200/20 text-pink-100'
          : 'bg-[#FAF4ED] border-[#E3CDBC] text-[#78543E]',
        badge: 0
      }
    ],
    [
      data?.momentsCount,
      data?.momentsUnreadCount,
      data?.galleryCount,
      data?.timelineCount,
      data?.bucketDone,
      data?.bucketTotal,
      isDark
    ]
  );

  // ---------------- 桌面小组件 & 设置页真实 API 联调回调 ----------------

  const handleSaveAnniversary = useCallback(
    async (next: AnniversaryConfig) => {
      try {
        const saved = await apiFetch<AnniversaryConfig>('/api/settings/anniversary', {
          method: 'PUT',
          body: JSON.stringify(next)
        });
        setData((prev) => (prev ? { ...prev, anniversary: saved } : prev));
        showToast('恋爱时钟设置已保存');
      } catch (err) {
        showToast(err instanceof Error ? err.message : '保存失败');
        throw err;
      }
    },
    [showToast]
  );

  const handleAddHeaderSlogan = useCallback(
    async (text: string) => {
      try {
        const res = await apiFetch<{ item: HeaderSloganItem; slogans: HeaderSloganItem[] }>(
          '/api/settings/slogans',
          {
            method: 'POST',
            body: JSON.stringify({ text })
          }
        );
        setData((prev) => (prev ? { ...prev, headerSlogans: res.slogans } : prev));
        showToast('已添加新句子到开头 ✨');
      } catch (err) {
        showToast(err instanceof Error ? err.message : '添加句子失败');
        throw err;
      }
    },
    [showToast]
  );

  const handleSaveHeaderSlogans = useCallback(
    async (slogans: HeaderSloganItem[]) => {
      try {
        const res = await apiFetch<{ slogans: HeaderSloganItem[] }>('/api/settings/slogans', {
          method: 'PUT',
          body: JSON.stringify({ slogans })
        });
        setData((prev) => (prev ? { ...prev, headerSlogans: res.slogans } : prev));
        showToast('开头句子列表已更新 ✨');
      } catch (err) {
        showToast(err instanceof Error ? err.message : '保存句子失败');
        throw err;
      }
    },
    [showToast]
  );

  const handleUpdateMood = useCallback(
    async (emoji: string, label: string) => {
      try {
        const updated = await apiFetch<{
          userId: UserId;
          emoji: string;
          label: string;
          updatedAt: number;
        }>('/api/mood', {
          method: 'PUT',
          body: JSON.stringify({ emoji, label })
        });
        setData((prev) =>
          prev
            ? {
                ...prev,
                moods: {
                  ...prev.moods,
                  [updated.userId]: {
                    emoji: updated.emoji,
                    label: updated.label,
                    updatedAt: updated.updatedAt
                  }
                }
              }
            : prev
        );
        showToast(`已更新心情：${label} ${emoji}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : '更新心情失败');
      }
    },
    [showToast]
  );

  const handleSaveMoodPresets = useCallback(
    async (presets: MoodPresetItem[]) => {
      try {
        const res = await apiFetch<{ presets: MoodPresetItem[] }>('/api/mood/presets', {
          method: 'PUT',
          body: JSON.stringify({ presets })
        });
        setData((prev) => (prev ? { ...prev, moodPresets: res.presets } : prev));
        showToast('已更新心情候选列表 ✨');
      } catch (err) {
        showToast(err instanceof Error ? err.message : '保存心情候选失败');
        throw err;
      }
    },
    [showToast]
  );

  const handleSendWhisper = useCallback(
    async (content: string, sealed: boolean) => {
      try {
        const created = await apiFetch<WhisperItem>('/api/whispers', {
          method: 'POST',
          body: JSON.stringify({ content, sealed })
        });
        setData((prev) =>
          prev
            ? {
                ...prev,
                whispers: [created, ...prev.whispers],
                whispersTotal: prev.whispersTotal + 1
              }
            : prev
        );
        showToast(sealed ? '已悄悄封存并置顶，等待 TA 拆封 💌' : '已置顶到「想对你说」');
      } catch (err) {
        showToast(err instanceof Error ? err.message : '发送失败');
        throw err;
      }
    },
    [showToast]
  );

  const handleUnsealWhisper = useCallback(
    async (id: string) => {
      try {
        const updated = await apiFetch<WhisperItem>(`/api/whispers/${id}/unseal`, {
          method: 'POST'
        });
        setData((prev) =>
          prev
            ? {
                ...prev,
                whispers: prev.whispers.map((w) => (w.id === id ? updated : w))
              }
            : prev
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : '拆封失败');
      }
    },
    [showToast]
  );

  const handleToggleReceiveWhisper = useCallback(
    async (whisper: WhisperItem) => {
      try {
        const updated = await apiFetch<WhisperItem>(`/api/whispers/${whisper.id}/receive`, {
          method: 'POST'
        });
        setData((prev) =>
          prev
            ? {
                ...prev,
                whispers: prev.whispers.map((w) => (w.id === whisper.id ? updated : w))
              }
            : prev
        );
        if (currentUserIdRef.current && updated.receivedBy.includes(currentUserIdRef.current)) {
          showToast('已点亮「收到啦 ♥」');
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : '操作失败');
      }
    },
    [showToast]
  );

  const handleLoadAllWhispers = useCallback(async () => {
    try {
      const res = await apiFetch<{ items: WhisperItem[]; total: number }>('/api/whispers?limit=50');
      setData((prev) =>
        prev ? { ...prev, whispers: res.items, whispersTotal: res.total } : prev
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '加载往期留言失败');
    }
  }, [showToast]);

  const handleUpdateWhisper = useCallback(
    async (id: string, content: string) => {
      try {
        const updated = await apiFetch<WhisperItem>(`/api/whispers/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ content })
        });
        setData((prev) =>
          prev
            ? {
                ...prev,
                whispers: prev.whispers.map((w) => (w.id === id ? updated : w))
              }
            : prev
        );
        showToast('已修改未拆封的悄悄话');
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          showToast(err.message);
          void fetchBootstrap({ silent: true });
        } else {
          showToast(err instanceof Error ? err.message : '修改失败');
        }
        throw err;
      }
    },
    [showToast, fetchBootstrap]
  );

  const handleRecallWhisper = useCallback(
    async (id: string) => {
      try {
        await apiFetch<{ ok: boolean; id: string }>(`/api/whispers/${id}`, {
          method: 'DELETE'
        });
        let shouldRefill = false;
        setData((prev) => {
          if (!prev) return prev;
          const remaining = prev.whispers.filter((w) => w.id !== id);
          const nextTotal = Math.max(0, prev.whispersTotal - 1);
          if (remaining.length === 0 && nextTotal > 0) {
            shouldRefill = true;
          }
          return {
            ...prev,
            whispers: remaining,
            whispersTotal: nextTotal
          };
        });
        if (shouldRefill) {
          const res = await apiFetch<{ items: WhisperItem[]; total: number }>('/api/whispers?limit=50');
          setData((prev) =>
            prev ? { ...prev, whispers: res.items, whispersTotal: res.total } : prev
          );
        }
        showToast('已撤回该条未拆封消息');
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          showToast(err.message);
          void fetchBootstrap({ silent: true });
        } else {
          showToast(err instanceof Error ? err.message : '撤回失败');
        }
        throw err;
      }
    },
    [showToast, fetchBootstrap]
  );

  const handleAddFood = useCallback(
    async (name: string) => {
      try {
        const created = await apiFetch<FoodItem>('/api/foods', {
          method: 'POST',
          body: JSON.stringify({ name })
        });
        setData((prev) => (prev ? { ...prev, foods: [...prev.foods, created] } : prev));
        showToast(`已加入候选菜单：${name}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : '添加菜单失败');
        throw err;
      }
    },
    [showToast]
  );

  const handleRemoveFood = useCallback(
    async (id: string) => {
      try {
        await apiFetch(`/api/foods/${id}`, { method: 'DELETE' });
        setData((prev) =>
          prev ? { ...prev, foods: prev.foods.filter((f) => f.id !== id) } : prev
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : '删除失败');
      }
    },
    [showToast]
  );

  const handleSavePushConfig = useCallback(
    async (next: PushConfig) => {
      try {
        const saved = await apiFetch<PushConfig>('/api/settings/push', {
          method: 'PUT',
          body: JSON.stringify(next)
        });
        setData((prev) => (prev ? { ...prev, pushConfig: saved } : prev));
        showToast('推送设置已保存');
      } catch (err) {
        showToast(err instanceof Error ? err.message : '保存推送设置失败');
      }
    },
    [showToast]
  );

  const handleTestPush = useCallback(async () => {
    try {
      const res = await apiFetch<{
        ok: boolean;
        channel: string;
        skippedReason: string | null;
        results?: Array<{
          channel: string;
          enabled: boolean;
          sent: boolean;
          skippedReason?: string;
        }>;
        targetUser: string;
      }>('/api/settings/test-push', { method: 'POST' });

      const details = (res.results || [])
        .filter((r) => r.enabled)
        .map((r) => {
          const name =
            r.channel === 'fcm'
              ? 'App原生FCM'
              : r.channel === 'ntfy'
                ? '直连保活'
                : r.channel === 'wecom'
                  ? '企业微信'
                  : 'PushPlus';
          if (r.sent) return `${name} ✅`;
          if (r.skippedReason === 'missing_device_token') return `${name} 待App登记`;
          if (r.skippedReason?.startsWith('missing_')) return `${name} 未配置`;
          return `${name} 失败(${r.skippedReason || '未知'})`;
        });

      if (details.length > 0) {
        showToast(`发送给「${res.targetUser}」：${details.join(' · ')}`);
      } else if (res.ok) {
        showToast(`已向「${res.targetUser}」发送测试推送 💌`);
      } else {
        showToast('请至少开启一个推送通道再测试');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '测试推送失败');
    }
  }, [showToast]);

  const handleLoginSuccess = useCallback(
    async (loggedInUser: UserProfile) => {
      setNeedsAuth(false);
      setBootError(null);
      await fetchBootstrap();
      showToast(`欢迎回来，${loggedInUser.name} ${loggedInUser.badge}`);
    },
    [fetchBootstrap, showToast]
  );

  const handleLogout = useCallback(async () => {
    try {
      await logoutSession();
    } catch {
      // 忽略网络异常，强制切回登录页
    }
    pendingMarkReadRef.current = null;
    syncedMomentsWatermarkRef.current = null;
    momentsUnreadRef.current = 0;
    setActiveApp(null);
    setNestedLightboxOpen(false);
    setSelectedPolaroid(null);
    setData(null);
    setBootError(null);
    setNeedsAuth(true);
    showToast('已退出当前身份');
  }, [showToast]);

  const handleOpenGallery = useCallback(() => setActiveApp('gallery'), []);
  const handleToggleLiquidBg = useCallback(() => setLiquidBgEnabled((v) => !v), []);
  const handleClosePolaroid = useCallback(() => setSelectedPolaroid(null), []);
  const handleSplashDone = useCallback(() => setShowSplash(false), []);

  const handleR2Update = useCallback((usage: R2UsageSummary) => {
    setData((prev) => (prev ? { ...prev, r2Usage: usage } : prev));
  }, []);

  const handleMomentsCountChange = useCallback((count: number) => {
    setData((prev) => (prev ? { ...prev, momentsCount: count } : prev));
  }, []);

  const handleMomentsViewed = useCallback(
    ({ totalCount, readCursor }: { totalCount: number; readCursor: MomentsReadWatermark }) => {
      const shouldPersist =
        syncedMomentsWatermarkRef.current === null ||
        !isWatermarkAtLeast(syncedMomentsWatermarkRef.current, readCursor) ||
        momentsUnreadRef.current > 0;

      momentsUnreadRef.current = 0;
      setData((prev) => {
        if (!prev) return prev;
        const merged = mergeMomentsWatermark(prev.momentsReadWatermark, readCursor);
        saveCachedMomentsWatermark(prev.user.id, merged);
        return {
          ...prev,
          momentsCount: totalCount,
          momentsUnreadCount: 0,
          momentsReadWatermark: merged
        };
      });

      if (!shouldPersist) return;

      const req = apiFetch<{
        ok: boolean;
        watermark: MomentsReadWatermark;
        unreadCount: number;
      }>('/api/moments/read', {
        method: 'POST',
        body: JSON.stringify(readCursor),
        keepalive: true
      })
        .then((res) => {
          syncedMomentsWatermarkRef.current = res.watermark;
          const nextUnread = activeAppRef.current === 'journal' ? 0 : res.unreadCount;
          momentsUnreadRef.current = nextUnread;
          setData((prev) => {
            if (!prev) return prev;
            saveCachedMomentsWatermark(prev.user.id, res.watermark);
            return {
              ...prev,
              momentsReadWatermark: res.watermark,
              momentsUnreadCount: nextUnread
            };
          });
        })
        .catch(() => {
          // 忽略瞬时网络异常，下次刷新/重进会以服务端状态为准重新同步
        })
        .finally(() => {
          if (pendingMarkReadRef.current === req) {
            pendingMarkReadRef.current = null;
          }
        });

      pendingMarkReadRef.current = req;
    },
    []
  );

  const applyAvatarUpdate = useCallback(
    (targetId: UserId, avatarUrl: string | null) => {
      setData((prev) => {
        if (!prev) return prev;
        const nextUsers = {
          ...prev.users,
          [targetId]: { ...prev.users[targetId], avatarUrl }
        };
        return {
          ...prev,
          users: nextUsers,
          user: prev.user.id === targetId ? { ...prev.user, avatarUrl } : prev.user,
          partner: prev.partner.id === targetId ? { ...prev.partner, avatarUrl } : prev.partner
        };
      });
      setCachedAvatars((prev) => {
        const next = { ...prev, [targetId]: avatarUrl };
        saveCachedAvatars(next);
        return next;
      });
    },
    []
  );

  const handleUploadAvatar = useCallback(
    async (targetId: UserId, file: File) => {
      try {
        const res = await uploadUserAvatar(targetId, file);
        applyAvatarUpdate(targetId, res.avatarUrl);
        showToast('头像已更新 ✨');
      } catch (err) {
        showToast(err instanceof Error ? err.message : '头像上传失败');
        throw err;
      }
    },
    [applyAvatarUpdate, showToast]
  );

  const handleResetAvatar = useCallback(
    async (targetId: UserId) => {
      try {
        await resetUserAvatar(targetId);
        applyAvatarUpdate(targetId, null);
        showToast('已恢复默认头像');
      } catch (err) {
        showToast(err instanceof Error ? err.message : '恢复默认头像失败');
        throw err;
      }
    },
    [applyAvatarUpdate, showToast]
  );

  const applyNicknameUpdate = useCallback(
    (
      targetId: UserId,
      next: { name: string; defaultName: string; hasCustomNickname: boolean }
    ) => {
      setData((prev) => {
        if (!prev) return prev;
        const patch = {
          name: next.name,
          defaultName: next.defaultName,
          hasCustomNickname: next.hasCustomNickname
        };
        const nextUsers = {
          ...prev.users,
          [targetId]: { ...prev.users[targetId], ...patch }
        };
        return {
          ...prev,
          users: nextUsers,
          user: prev.user.id === targetId ? { ...prev.user, ...patch } : prev.user,
          partner: prev.partner.id === targetId ? { ...prev.partner, ...patch } : prev.partner
        };
      });
      setCachedNicknames((prev) => {
        const updated = { ...prev, [targetId]: next.name };
        saveCachedNicknames(updated);
        return updated;
      });
    },
    []
  );

  const handleUpdateNickname = useCallback(
    async (nickname: string) => {
      try {
        const res = await apiFetch<{
          userId: UserId;
          name: string;
          defaultName: string;
          hasCustomNickname: boolean;
        }>('/api/settings/nickname', {
          method: 'PUT',
          body: JSON.stringify({ nickname })
        });
        applyNicknameUpdate(res.userId, res);
        void syncNativePushBridge();
        showToast(`昵称已更新为「${res.name}」✨`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : '更新昵称失败');
        throw err;
      }
    },
    [applyNicknameUpdate, showToast]
  );

  const handleResetNickname = useCallback(async () => {
    try {
      const res = await apiFetch<{
        userId: UserId;
        name: string;
        defaultName: string;
        hasCustomNickname: boolean;
      }>('/api/settings/nickname', {
        method: 'DELETE'
      });
      applyNicknameUpdate(res.userId, res);
      void syncNativePushBridge();
      showToast(`已恢复默认昵称「${res.name}」`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '恢复默认昵称失败');
      throw err;
    }
  }, [applyNicknameUpdate, showToast]);

  const modalOrLightboxOpen = Boolean(activeApp || anyLightboxOpen);

  const renderWidgets = (desktopLayout: boolean) => {
    if (!data) return null;
    return (
      <div className={desktopLayout ? 'grid grid-cols-12 gap-4 pt-1' : 'grid grid-cols-2 gap-4 pt-2'}>
        <LoveClockWidget
          anniversary={data.anniversary}
          isDark={isDark}
          isDesktopLayout={desktopLayout}
          paused={modalOrLightboxOpen}
          onSave={handleSaveAnniversary}
        />
        <MoodWidget
          currentUser={data.user.id}
          users={data.users}
          moods={data.moods}
          moodPresets={data.moodPresets}
          isDark={isDark}
          isDesktopLayout={desktopLayout}
          paused={modalOrLightboxOpen}
          onUpdateMood={handleUpdateMood}
          onSaveMoodPresets={handleSaveMoodPresets}
          onHint={showToast}
        />
        <WhisperWidget
          currentUser={data.user.id}
          users={data.users}
          whispers={data.whispers}
          whispersTotal={data.whispersTotal}
          isDark={isDark}
          isDesktopLayout={desktopLayout}
          paused={modalOrLightboxOpen}
          onSendWhisper={handleSendWhisper}
          onUnsealWhisper={handleUnsealWhisper}
          onToggleReceive={handleToggleReceiveWhisper}
          onLoadAllHistory={handleLoadAllWhispers}
          onUpdateWhisper={handleUpdateWhisper}
          onRecallWhisper={handleRecallWhisper}
        />
        <FoodWheelWidget
          foods={data.foods}
          isDark={isDark}
          isDesktopLayout={desktopLayout}
          onAddFood={handleAddFood}
          onRemoveFood={handleRemoveFood}
        />
        <R2StorageWidget
          r2Usage={data.r2Usage}
          isDark={isDark}
          isDesktopLayout={desktopLayout}
          onOpenGallery={handleOpenGallery}
        />
      </div>
    );
  };

  const closeAppModal = useCallback(() => {
    setActiveApp(null);
    setNestedLightboxOpen(false);
    void fetchBootstrap({ silent: true });
  }, [fetchBootstrap]);

  const handleDockAppClick = useCallback(
    (appId: AppId) => {
      if (activeApp === appId) {
        closeAppModal();
      } else {
        setActiveApp(appId);
      }
    },
    [activeApp, closeAppModal]
  );

  // 切换应用窗口时复位弹窗滚动条
  useEffect(() => {
    if (!activeApp) return;
    if (modalScrollRef.current) {
      modalScrollRef.current.scrollTop = 0;
    }
  }, [activeApp]);

  // 弹窗开启时：绑定 Esc / Android 系统返回键关闭、引用计数锁定底层页面滚动
  const hasActiveApp = Boolean(activeApp);
  useEffect(() => {
    if (!hasActiveApp) return;
    const releaseScroll = lockBodyScroll();
    const unregisterBack = registerOverlayBack(closeAppModal);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        closeAppModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      unregisterBack();
      releaseScroll();
    };
  }, [hasActiveApp, closeAppModal]);

  const handleTogglePolaroidFavorite = useCallback(
    async (id: string) => {
      try {
        const res = await apiFetch<{ id: string; favorite: boolean }>(
          `/api/gallery/${id}/favorite`,
          { method: 'PATCH' }
        );
        setData((prev) =>
          prev
            ? {
                ...prev,
                recentPolaroids: prev.recentPolaroids.map((item) =>
                  item.id === id ? { ...item, favorite: res.favorite } : item
                )
              }
            : prev
        );
        setSelectedPolaroid((prev) =>
          prev && prev.id === id ? { ...prev, favorite: res.favorite } : prev
        );
        showToast(res.favorite ? '已加入精选集 ♥' : '已移出精选集');
      } catch (err) {
        showToast(err instanceof Error ? err.message : '更新精选状态失败');
      }
    },
    [showToast]
  );

  const handleTogglePolaroidVisibility = useCallback(
    async (item: GalleryItem) => {
      if (updatingPolaroidVisibilityId) return;
      const nextVisibility: MediaVisibility = item.visibility === 'private' ? 'shared' : 'private';
      setUpdatingPolaroidVisibilityId(item.id);
      try {
        const res = await apiFetch<{ id: string; visibility: MediaVisibility }>(
          `/api/gallery/${item.id}/visibility`,
          {
            method: 'PATCH',
            body: JSON.stringify({ visibility: nextVisibility })
          }
        );
        setSelectedPolaroid((prev) =>
          prev && prev.id === item.id ? { ...prev, visibility: res.visibility } : prev
        );
        showToast(
          res.visibility === 'private'
            ? '已移至「仅自己可见」分区'
            : '已移至「双方都可见」分区'
        );
        void fetchBootstrap();
      } catch (err) {
        showToast(err instanceof Error ? err.message : '切换分区失败');
      } finally {
        setUpdatingPolaroidVisibilityId(null);
      }
    },
    [updatingPolaroidVisibilityId, showToast, fetchBootstrap]
  );

  const handleDeletePolaroid = useCallback(
    async (id: string) => {
      if (deletingPolaroidId) return;
      setDeletingPolaroidId(id);
      try {
        const res = await apiFetch<{ ok: boolean; id: string; r2Usage: R2UsageSummary }>(
          `/api/gallery/${id}`,
          { method: 'DELETE' }
        );
        setSelectedPolaroid((prev) => (prev?.id === id ? null : prev));
        handleR2Update(res.r2Usage);
        showToast('已从相册和 R2 存储中删除');
        void fetchBootstrap();
      } catch (err) {
        showToast(err instanceof Error ? err.message : '删除失败');
      } finally {
        setDeletingPolaroidId(null);
      }
    },
    [deletingPolaroidId, handleR2Update, showToast, fetchBootstrap]
  );

  const renderPolaroidSection = () => {
    if (!data) return null;
    const slots = [0, 1, 2];
    const tapeStyles = [
      'washi-sakura washi-dots',
      'washi-peach washi-gingham',
      'washi-mint washi-dots'
    ];

    return (
      <section
        className={`w-full ${glassCard} md:backdrop-blur-sm border rounded-2xl p-4 sm:p-5 md:p-6 flex flex-col gap-3.5 relative overflow-visible mt-6`}
      >
        <span className="washi-tape washi-sakura washi-dots !rotate-0">
          POLAROID MEMORY SCRAPBOOK
        </span>

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <BookMarked className="w-4 h-4 text-[#DE2B54] shrink-0" />
            <h2 className={`font-journal-display text-base sm:text-[17px] font-bold truncate ${strongText}`}>
              拍立得手账手帖 · 近期闪光碎片
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveApp('gallery')}
            className="text-[#DE2B54] dark:text-pink-200 hover:underline text-xs font-journal-display font-bold flex items-center gap-1 shrink-0"
          >
            <span>翻阅整本剪贴手账</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4 items-stretch pt-1">
          {slots.map((slotIdx) => {
            const photo = data.recentPolaroids?.[slotIdx];
            const caption = photo
              ? formatPhotoDisplayTitle(photo.title, {
                  location: photo.location,
                  takenDate: photo.takenDate,
                  fallback: '甜蜜纪念碎片 ✨'
                })
              : null;
            return (
              <button
                key={photo ? photo.id : `empty-${slotIdx}`}
                type="button"
                onClick={() => (photo ? setSelectedPolaroid(photo) : setActiveApp('gallery'))}
                aria-label={
                  photo
                    ? `查看照片：${caption?.text || '拍立得记忆'}（${photo.takenDate}）`
                    : `上传第 ${slotIdx + 1} 张照片到相册`
                }
                className={`p-1.5 rounded-[20px] border block w-full text-left hover:-translate-y-0.5 active:scale-[0.98] transition-transform relative group focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${
                  isDark ? 'journal-polaroid-dark' : 'journal-polaroid-light border-[#EFE2D6]'
                }`}
              >
                <span
                  className={`washi-tape ${tapeStyles[slotIdx]} !w-10 !h-2.5 !px-0 !-top-1.5`}
                  aria-hidden="true"
                />

                <div
                  className={`w-full aspect-[16/10] sm:aspect-[4/3] rounded-[14px] overflow-hidden border relative ${
                    isDark ? 'bg-[#22101B] border-pink-200/15' : 'bg-[#FAF2EB] border-[#F2E5D9]'
                  }`}
                >
                  {photo ? (
                    <img
                      src={photo.thumbUrl || photo.originalUrl}
                      alt={caption?.text || '拍立得回忆'}
                      loading="lazy"
                      decoding="async"
                      onLoad={(e) => {
                        const loadedSrc = e.currentTarget.currentSrc || e.currentTarget.src;
                        if (loadedSrc) {
                          mediaUrlMemory.markLoaded(photo.id, loadedSrc, window.location.origin);
                        }
                      }}
                      onError={(e) => {
                        const fallback = `/api/gallery/${encodeURIComponent(photo.id)}/media?variant=thumb`;
                        if (!e.currentTarget.dataset.fallbackApplied) {
                          e.currentTarget.dataset.fallbackApplied = '1';
                          mediaUrlMemory.markFailed(
                            photo.id,
                            e.currentTarget.src,
                            Date.now(),
                            window.location.origin
                          );
                          e.currentTarget.src = fallback;
                        }
                      }}
                      className="w-full h-full object-cover object-[50%_22%] group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  ) : (
                    <div
                      className={`w-full h-full flex flex-col items-center justify-center gap-1.5 ${
                        isDark
                          ? 'bg-gradient-to-br from-rose-950/50 via-[#2E1826] to-pink-950/40 text-pink-200/75'
                          : 'bg-gradient-to-br from-[#FFF2F6] via-[#FFF9F2] to-[#FCE7F3] text-[#A64B62]'
                      }`}
                    >
                      <Camera className="w-6 h-6 opacity-75" aria-hidden="true" />
                      <span className="font-journal-display text-xs font-semibold">
                        上传照片
                      </span>
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    );
  };

  const renderActiveAppContent = () => {
    if (!data) return null;
    switch (activeApp) {
      case 'journal':
        return (
          <Suspense fallback={<JournalSkeleton isDark={isDark} />}>
            <JournalApp
              currentUser={data.user.id}
              users={data.users}
              isDark={isDark}
              refreshSignal={journalRefreshSignal}
              onR2Update={handleR2Update}
              onMomentsCountChange={handleMomentsCountChange}
              onMomentsViewed={handleMomentsViewed}
              onLightboxChange={setNestedLightboxOpen}
              showToast={showToast}
            />
          </Suspense>
        );
      case 'settings':
        return (
          <Suspense fallback={<BucketSkeleton isDark={isDark} />}>
            <SettingsApp
              user={data.user}
              users={data.users}
              siteUrl={data.siteUrl}
              r2BucketName={data.r2BucketName}
              pushConfig={data.pushConfig}
              isDark={isDark}
              liquidBgEnabled={liquidBgEnabled}
              onToggleLiquidBg={handleToggleLiquidBg}
              onSavePushConfig={handleSavePushConfig}
              onTestPush={handleTestPush}
              onLogout={handleLogout}
              onUploadAvatar={handleUploadAvatar}
              onResetAvatar={handleResetAvatar}
              onUpdateNickname={handleUpdateNickname}
              onResetNickname={handleResetNickname}
            />
          </Suspense>
        );
      case 'gallery':
        return (
          <GalleryApp
            currentUser={data.user.id}
            users={data.users}
            isDark={isDark}
            onR2Update={handleR2Update}
            onLightboxChange={setNestedLightboxOpen}
            showToast={showToast}
          />
        );
      case 'timeline':
        return (
          <Suspense fallback={<TimelineSkeleton isDark={isDark} />}>
            <TimelineApp
              users={data.users}
              isDark={isDark}
              showToast={showToast}
            />
          </Suspense>
        );
      case 'bucket':
        return (
          <Suspense fallback={<BucketSkeleton isDark={isDark} />}>
            <BucketApp isDark={isDark} showToast={showToast} />
          </Suspense>
        );
      default:
        return null;
    }
  };

  const activeAppMeta = dockApps.find((a) => a.id === activeApp);

  return (
    <div
      data-modal-open={modalOrLightboxOpen ? 'true' : undefined}
      className={`min-h-screen w-full relative overflow-x-hidden transition-colors duration-500 selection:bg-rose-200 selection:text-rose-900 ${
        isDark ? 'bg-[#170B13] text-pink-50' : 'bg-[#F7D6DF] text-slate-800'
      }`}
    >
      {showSplash && (
        <SakuraSplash
          isDark={isDark}
          userAName={data?.users.A.name ?? cachedNicknames.A ?? '苇苇'}
          userBName={data?.users.B.name ?? cachedNicknames.B ?? 'LM'}
          avatarAUrl={data?.users.A.avatarUrl ?? cachedAvatars.A}
          avatarBUrl={data?.users.B.avatarUrl ?? cachedAvatars.B}
          bootSettled={Boolean(data || needsAuth || bootError)}
          onDone={handleSplashDone}
        />
      )}

      {/* 静默底衬（无 WebGL 或关闭动态背景时降级）+ 珠光液态流沙画 WebGL 背景 */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        {isDark ? (
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 22% 24%, rgba(111, 60, 62, 0.42) 0%, transparent 56%), radial-gradient(circle at 78% 74%, rgba(65, 29, 49, 0.65) 0%, transparent 60%), linear-gradient(135deg, #170B13 0%, #2B1221 52%, #3A1D27 100%)'
            }}
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 24% 26%, rgba(255, 249, 244, 0.72) 0%, transparent 55%), radial-gradient(circle at 76% 72%, rgba(241, 188, 166, 0.52) 0%, transparent 58%), linear-gradient(135deg, #FDF2F2 0%, #F7D6DF 52%, #F2CBBD 100%)'
            }}
          />
        )}
      </div>
      {liquidBgEnabled && !showSplash && (
        <LiquidSakuraBackground isDark={isDark} paused={modalOrLightboxOpen} />
      )}

      {/* 桌面端外围手绘手账小涂鸦 */}
      <div className="hidden xl:block fixed top-14 left-8 text-[#EAA1B8]/65 text-lg pointer-events-none select-none z-0">
        ✿
      </div>
      <div className="hidden xl:block fixed top-36 right-10 text-[#F5BE9E]/70 text-base pointer-events-none select-none z-0">
        ⋆ ˚｡⋆ ୨♡୧
      </div>
      <div className="hidden xl:block fixed bottom-28 right-10 text-[#F5BE9E]/65 text-base pointer-events-none select-none z-0">
        ✦ ₊˚
      </div>

      {/* 底部轻量 Toast 提示 */}
      {actionToast && (
        <div className="fixed bottom-[calc(6rem+var(--safe-bottom))] sm:bottom-20 left-1/2 -translate-x-1/2 z-[70] px-4 py-2 rounded-full bg-slate-900/90 text-white text-xs font-medium shadow-lg backdrop-blur-md animate-fade-in whitespace-nowrap max-w-[90vw] truncate">
          {actionToast}
        </div>
      )}

      {/* 首屏加载骨架屏 / 身份识别门禁 / 错误重试态 */}
      {!data ? (
        needsAuth ? (
          <IdentityGate
            isDark={isDark}
            onToggleTheme={() => setIsDark((v) => !v)}
            onSuccess={(loggedInUser) => void handleLoginSuccess(loggedInUser)}
          />
        ) : bootError ? (
          <main className="relative z-10 min-h-screen flex items-center justify-center p-6">
            <div
              className={`w-full max-w-sm rounded-[26px] border p-6 text-center backdrop-blur-xl ${glassCard}`}
            >
              <div className="space-y-3">
                <p className="text-sm font-bold text-rose-500">暂时无法连接到 SakuraOS</p>
                <p className={`text-xs ${mutedText}`}>{bootError}</p>
                <button
                  type="button"
                  onClick={() => void fetchBootstrap()}
                  className="px-4 py-2 rounded-full bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 active:scale-95 transition-transform"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  重新加载
                </button>
              </div>
            </div>
          </main>
        ) : (
          <DesktopSkeleton isDark={isDark} isDesktop={isDesktop} />
        )
      ) : !isDesktop ? (
        /* ================================================================== */
        /* 视口 A: 移动端 PWA 主屏幕 (< 768px)                                  */
        /* ================================================================== */
        <main
          className={`relative z-10 max-w-[520px] mx-auto min-h-screen flex flex-col px-4 pt-[calc(1rem+var(--safe-top))] pb-[calc(7rem+var(--safe-bottom))] ${
            anyLightboxOpen ? 'invisible pointer-events-none' : ''
          }`}
        >
          <div className={activeApp || anyLightboxOpen ? 'sakura-underlay-paused' : undefined}>
          <header className="mb-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 px-1">
              <button
                type="button"
                onClick={() => setActiveApp('settings')}
                title="修改我的头像与昵称"
                className="min-w-0 flex-1 text-left active:opacity-75 transition-opacity"
              >
                <h1 className={`font-journal-display text-xl font-bold tracking-tight truncate ${strongText}`}>
                  你好，{data.user.name}
                </h1>
              </button>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsDark((v) => !v)}
                  aria-label="切换浅色/暗夜手账主题"
                  title="切换浅色/暗夜手账主题"
                  className={`w-9 h-9 rounded-full flex items-center justify-center border active:scale-95 transition-transform ${
                    isDark
                      ? 'journal-card-dark text-pink-100'
                      : 'journal-card-light text-rose-500'
                  }`}
                >
                  {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveApp('settings')}
                  aria-label="打开头像、昵称与设置"
                  title="头像、昵称与系统设置"
                  className="rounded-full shadow-md active:scale-95 transition-transform"
                >
                  <UserAvatar
                    user={data.user}
                    className={`w-10 h-10 border-2 ${
                      isDark ? 'border-pink-200/35' : 'border-[#FFFDF9]'
                    }`}
                    textClassName="text-white font-bold text-sm"
                  />
                </button>
              </div>
            </div>

            <CoupleSloganTicker
              slogans={data.headerSlogans ?? []}
              users={data.users}
              currentUser={data.user.id}
              isDark={isDark}
              variant="mobile"
              paused={modalOrLightboxOpen}
              onAddSlogan={handleAddHeaderSlogan}
              onSaveSlogans={handleSaveHeaderSlogans}
              onHint={showToast}
            />
          </header>

          {renderWidgets(false)}

          {renderPolaroidSection()}

          {/* 移动端底部悬浮奶油手账 Dock */}
          <nav className="fixed bottom-[calc(1rem+var(--safe-bottom))] inset-x-4 max-w-[488px] mx-auto z-20">
            <div
              className={`px-2.5 py-2 rounded-[28px] backdrop-blur-md border flex items-center justify-around ${
                isDark
                  ? 'journal-card-dark shadow-2xl'
                  : 'journal-card-light shadow-[0_14px_34px_-8px_rgba(154,66,102,0.28)]'
              }`}
            >
              {dockApps.map((app) => {
                const Icon = app.icon;
                const isActive = activeApp === app.id;
                const badgeLabel = formatUnreadBadge(app.badge);
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => setActiveApp(app.id)}
                    className={`flex flex-col items-center gap-1 px-2.5 py-1 rounded-2xl group active:scale-90 transition-all ${
                      isActive
                        ? isDark
                          ? 'bg-rose-500/20'
                          : 'bg-[#FFE8F0]/90'
                        : ''
                    }`}
                  >
                    <div
                      className={`relative w-10 h-10 rounded-[14px] bg-gradient-to-br ${app.grad} border ${app.iconColor} flex items-center justify-center shadow-xs transition-transform group-hover:-translate-y-0.5 ${
                        isActive ? 'ring-2 ring-rose-400 ring-offset-2 ring-offset-transparent' : ''
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      {badgeLabel && (
                        <span
                          data-testid={`nav-badge-${app.id}`}
                          aria-label={`${app.badge} 条未读${app.label}`}
                          className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold tabular-nums flex items-center justify-center border border-white"
                        >
                          {badgeLabel}
                        </span>
                      )}
                    </div>
                    <span
                      className={`font-journal-display text-[10px] font-semibold ${
                        isActive ? 'text-rose-500 dark:text-pink-200' : mutedText
                      }`}
                    >
                      {app.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
          </div>

          {/* 移动端 iOS 底部滑出圆角 Sheet（纯不透明底 + 去除嵌套 backdrop-blur，防止 Android WebView GPU 瓦片显存耗尽与裁切） */}
          {activeApp && (
            <div
              onClick={closeAppModal}
              className="fixed inset-0 z-40 flex flex-col justify-end bg-[#1A0D16]/34 overscroll-none"
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label={activeAppMeta?.label ?? '应用窗口'}
                onClick={(e) => e.stopPropagation()}
                className={`h-[88vh] max-h-[calc(100dvh-var(--safe-top)-1rem)] w-full max-w-[520px] mx-auto rounded-t-[32px] flex flex-col overflow-hidden border-t shadow-2xl animate-sheet ${
                  isDark
                    ? 'bg-[#281421] border-pink-200/18'
                    : 'bg-[#FFFBF6] border-[#F4CEDB]'
                }`}
              >
                <div
                  className={`shrink-0 relative z-20 pt-1.5 pb-2.5 px-5 flex flex-col items-center border-b border-dashed ${
                    isDark ? 'border-pink-200/15' : 'border-[#EFC3D3]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={closeAppModal}
                    aria-label="收起窗口"
                    className="w-24 py-1.5 mb-1 flex items-center justify-center cursor-pointer touch-manipulation"
                  >
                    <span className="w-10 h-1 rounded-full bg-rose-300/65" aria-hidden="true" />
                  </button>
                  <div className="w-full flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {activeAppMeta && (
                        <div
                          className={`w-7 h-7 rounded-lg bg-gradient-to-br ${activeAppMeta.grad} border ${activeAppMeta.iconColor} flex items-center justify-center`}
                        >
                          <activeAppMeta.icon className="w-4 h-4" />
                        </div>
                      )}
                      <h2 className={`text-base font-bold ${strongText}`}>
                        {activeAppMeta?.label}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={closeAppModal}
                      aria-label="关闭窗口"
                      title="关闭窗口"
                      className={`w-8 h-8 rounded-full flex items-center justify-center active:scale-90 transition-transform touch-manipulation ${
                        isDark ? 'bg-white/12 text-pink-100' : 'bg-rose-100/85 text-rose-600'
                      }`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
                  <div
                    ref={modalScrollRef}
                    className="flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-[calc(2.5rem+var(--safe-bottom))] modal-scroll"
                  >
                    {renderActiveAppContent()}
                  </div>
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-0 bottom-0 h-8 z-10 bg-gradient-to-t ${
                      isDark
                        ? 'from-[#281421] via-[#281421]/78 to-transparent'
                        : 'from-[#FFFBF6] via-[#FFFBF6]/80 to-transparent'
                    }`}
                  />
                </div>
              </div>
            </div>
          )}
        </main>
      ) : (
        /* ================================================================== */
        /* 视口 B: macOS 桌面端 (>= 768px) — Variant 2 手作胶带手账布局           */
        /* ================================================================== */
        <main
          className={`relative z-10 max-w-6xl mx-auto px-5 pb-28 pt-3.5 ${
            anyLightboxOpen ? 'invisible pointer-events-none' : ''
          }`}
        >
          <div className={activeApp || anyLightboxOpen ? 'sakura-underlay-paused' : undefined}>
          <header
            className={`mb-5 min-h-[60px] py-2 px-4 rounded-2xl backdrop-blur-sm border flex items-center justify-between gap-3 text-xs relative ${
              isDark
                ? 'journal-card-dark text-pink-100'
                : 'journal-card-light border-[#EED9CC] text-[#3D2430]'
            }`}
          >
            <span className="washi-tape washi-sakura washi-dots">♥ DAILY SCRAPBOOK ♥</span>

            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div
                className={`flex items-center gap-1.5 shrink-0 px-3 py-1 rounded-xl border shadow-2xs ${
                  isDark
                    ? 'bg-rose-500/20 border-pink-300/25 text-pink-100'
                    : 'bg-[#FFE4EC] border-[#F9C3D2] text-[#DE2B54]'
                }`}
              >
                <Heart className="w-3.5 h-3.5 fill-current" />
                <span className="font-journal-display font-bold tracking-tight text-sm">
                  SakuraOS · 手账本
                </span>
              </div>

              {activeApp ? (
                <span className="font-journal-display font-bold shrink-0 px-2">
                  {activeAppMeta?.label}
                </span>
              ) : (
                <CoupleSloganTicker
                  slogans={data.headerSlogans ?? []}
                  users={data.users}
                  currentUser={data.user.id}
                  isDark={isDark}
                  variant="desktop"
                  paused={modalOrLightboxOpen}
                  className="hidden md:flex min-w-0 max-w-[460px]"
                  onAddSlogan={handleAddHeaderSlogan}
                  onSaveSlogans={handleSaveHeaderSlogans}
                  onHint={showToast}
                />
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`hidden lg:flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-semibold max-w-[260px] ${
                  isDark
                    ? 'bg-emerald-500/15 border-emerald-400/25 text-emerald-200'
                    : 'bg-[#EAF7EE] border-[#C6E8D0] text-[#1E7743]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {data.users.A.name} &amp; {data.users.B.name} 专属手作空间
                </span>
              </span>

              <button
                type="button"
                onClick={() => setIsDark((v) => !v)}
                title="切换浅色/暗夜手账主题"
                aria-label="切换浅色/暗夜手账主题"
                className={`px-2.5 py-1 rounded-full flex items-center gap-1.5 font-semibold transition-all active:scale-95 border text-[11px] ${
                  isDark
                    ? 'bg-white/10 hover:bg-white/15 border-pink-200/18 text-pink-100'
                    : 'bg-[#FFF5F8] hover:bg-[#FFE4EC] border-[#FCD2DE] text-[#DE2B54]'
                }`}
              >
                {isDark ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                <span>{isDark ? '暗夜莓果' : '浅色手账'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveApp('settings')}
                title="查看头像、昵称与系统设置"
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl border font-bold transition-colors ${
                  isDark
                    ? 'bg-white/8 border-pink-200/18 text-pink-50 hover:border-pink-300/40'
                    : 'bg-[#F6EDE4] border-[#E8D4C4] text-[#3D2430] hover:border-[#DE2B54]/40'
                }`}
              >
                <UserAvatar
                  user={data.user}
                  className="w-5 h-5"
                  textClassName="text-[11px] text-white"
                />
                <span className="max-w-[120px] truncate">{data.user.name}</span>
              </button>

              <DesktopHeaderClock isDark={isDark} />
            </div>
          </header>

          {renderWidgets(true)}

          {/* Section 3: 奶油手账百宝箱（5 张居中垂直手账卡 + 真实数据统计） */}
          <section className="mt-5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-1.5">
                <Package className="w-4 h-4 text-[#DE2B54]" />
                <h2 className={`font-journal-display text-[17px] font-bold ${strongText}`}>
                  奶油手账百宝箱
                </h2>
              </div>
              <span
                className={`text-xs px-2.5 py-0.5 rounded-full border border-dashed font-medium ${
                  isDark
                    ? 'bg-white/8 border-pink-200/20 text-pink-200'
                    : 'bg-[#FFF2F6] border-[#F7C6D5] text-[#7A4E5A]'
                }`}
              >
                ✿ 甜蜜日常五大篇章
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 pt-1">
              {dockApps.map((app) => {
                const Icon = app.icon;
                const badgeLabel = formatUnreadBadge(app.badge);
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => setActiveApp(app.id)}
                    className={`${glassCard} md:backdrop-blur-sm border rounded-2xl p-3.5 flex flex-col items-center text-center hover:-translate-y-1 active:scale-[0.98] transition-transform relative overflow-visible group`}
                  >
                    <span
                      className={`washi-tape ${app.tapeCls} !w-14 !h-3 !px-0 !-top-1.5`}
                      aria-hidden="true"
                    />
                    <div
                      className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${app.grad} border ${app.iconColor} flex items-center justify-center shadow-xs mt-1 mb-1.5 group-hover:scale-105 transition-transform relative`}
                    >
                      <Icon className="w-6 h-6" />
                      {badgeLabel && (
                        <span
                          data-testid={`card-badge-${app.id}`}
                          aria-label={`${app.badge} 条未读${app.label}`}
                          className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold tabular-nums flex items-center justify-center border-[1.5px] border-white shadow-xs"
                        >
                          {badgeLabel}
                        </span>
                      )}
                    </div>
                    <div className={`font-journal-display text-sm font-bold ${strongText}`}>
                      {app.label}
                    </div>
                    <div className={`text-[11px] mt-0.5 ${mutedText}`}>{app.subtitle}</div>
                    <span
                      className={`mt-2 px-2 py-0.5 rounded-md border border-dashed text-[11px] font-bold tabular-nums ${app.pillCls}`}
                    >
                      {app.pillText}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Section 4: 拍立得手账手帖 · 近期闪光碎片 */}
          {renderPolaroidSection()}
          </div>

          {activeApp && (
            <div
              onClick={closeAppModal}
              className="fixed inset-0 z-40 bg-[#1A0D16]/26 flex items-center justify-center p-5 pb-20"
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label={activeAppMeta?.label ?? '应用窗口'}
                onClick={(e) => e.stopPropagation()}
                className={`w-full max-w-3xl h-[min(78vh,680px)] max-h-[calc(100vh-112px)] rounded-[28px] border shadow-2xl flex flex-col overflow-hidden animate-sheet ${
                  isDark
                    ? 'bg-[#281421] border-pink-200/20'
                    : 'bg-[#FFFBF6] border-[#F4CEDB]'
                }`}
              >
                <div
                  className={`px-5 py-3 border-b border-dashed flex items-center justify-between gap-3 shrink-0 ${
                    isDark ? 'border-pink-200/15 bg-white/5' : 'border-[#EFC3D3] bg-[#FFF4EC]/75'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-[84px]">
                    <button
                      type="button"
                      onClick={closeAppModal}
                      aria-label="关闭窗口"
                      title="关闭窗口 (Esc)"
                      className="w-6 h-6 -ml-1 rounded-full flex items-center justify-center group/close focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                    >
                      <span className="w-3.5 h-3.5 rounded-full bg-[#FF5F56] group-hover/close:brightness-90 transition flex items-center justify-center">
                        <X className="w-2.5 h-2.5 text-[#580A06] opacity-0 group-hover/close:opacity-100 transition-opacity stroke-[3]" />
                      </span>
                    </button>
                    <span className="w-3.5 h-3.5 rounded-full bg-[#FFBD2E]" aria-hidden="true" />
                    <span className="w-3.5 h-3.5 rounded-full bg-[#27C93F]" aria-hidden="true" />
                  </div>
                  <div
                    className={`font-journal-display text-sm font-bold flex items-center gap-2 ${strongText}`}
                  >
                    {activeAppMeta && <activeAppMeta.icon className="w-4 h-4 text-rose-500" />}
                    <span>{activeAppMeta?.label}</span>
                  </div>
                  <div className="flex items-center justify-end gap-2 min-w-[84px]">
                    <span className={`text-xs font-medium truncate max-w-[110px] ${mutedText}`}>
                      {data.user.name}
                    </span>
                    <button
                      type="button"
                      onClick={closeAppModal}
                      aria-label="关闭窗口"
                      title="关闭窗口 (Esc)"
                      className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors active:scale-90 ${
                        isDark
                          ? 'bg-white/10 hover:bg-rose-500/25 text-pink-100'
                          : 'bg-rose-100/75 hover:bg-rose-200/80 text-rose-600'
                      }`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
                  <div
                    ref={modalScrollRef}
                    className="flex-1 overflow-y-auto overscroll-contain px-6 pt-5 pb-12 modal-scroll"
                  >
                    {renderActiveAppContent()}
                  </div>
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-0 bottom-0 h-10 z-10 bg-gradient-to-t ${
                      isDark
                        ? 'from-[#281421] via-[#281421]/80 to-transparent'
                        : 'from-[#FFFBF6] via-[#FFFBF6]/80 to-transparent'
                    }`}
                  />
                </div>
              </div>
            </div>
          )}

          {/* 底部悬浮紧凑手账胶囊 Dock（层级高于弹窗遮罩，支持直接切页或再点关闭） */}
          <nav className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50">
            <div
              className={`px-3 py-1.5 rounded-full backdrop-blur-md border flex items-center gap-1.5 relative overflow-visible ${
                isDark
                  ? 'journal-card-dark shadow-2xl'
                  : 'journal-card-light border-[#EDD9CC] shadow-[0_8px_30px_rgba(61,36,48,0.14)]'
              }`}
            >
              <span
                className="washi-tape washi-peach washi-dots !w-14 !h-2.5 !px-0 !-top-1.5 !rotate-0"
                aria-hidden="true"
              />
              {dockApps.map((app) => {
                const Icon = app.icon;
                const isActive = activeApp === app.id;
                const badgeLabel = formatUnreadBadge(app.badge);
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => handleDockAppClick(app.id)}
                    aria-pressed={isActive}
                    title={isActive ? '再次点击关闭窗口' : `打开${app.label}`}
                    className={`relative px-3.5 py-1.5 rounded-full flex items-center gap-1.5 font-journal-display text-xs font-bold transition-all active:scale-95 ${
                      isActive
                        ? 'bg-gradient-to-r from-[#F43F5E] to-[#EC4899] text-white shadow-xs'
                        : isDark
                          ? 'text-pink-200/80 hover:bg-white/10 hover:text-pink-100'
                          : 'text-[#7A4E5A] hover:bg-[#FFF2F6] hover:text-[#DE2B54]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="whitespace-nowrap">{app.label}</span>
                    {badgeLabel && (
                      <span
                        data-testid={`dock-badge-${app.id}`}
                        aria-label={`${app.badge} 条未读${app.label}`}
                        className="absolute -top-1.5 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold tabular-nums flex items-center justify-center border border-white shadow-2xs"
                      >
                        {badgeLabel}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>
        </main>
      )}
      {selectedPolaroid && data && (
        <GalleryLightbox
          item={selectedPolaroid}
          items={data.recentPolaroids}
          currentUser={data.user.id}
          users={data.users}
          updatingVisibilityId={updatingPolaroidVisibilityId}
          deletingId={deletingPolaroidId}
          onSelect={setSelectedPolaroid}
          onClose={handleClosePolaroid}
          onToggleFavorite={handleTogglePolaroidFavorite}
          onToggleVisibility={handleTogglePolaroidVisibility}
          onDelete={handleDeletePolaroid}
        />
      )}
    </div>
  );
}

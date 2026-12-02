import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Clock,
  Heart,
  Image as ImageIcon,
  ListChecks,
  Moon,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sun,
  X
} from 'lucide-react';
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
import type {
  AnniversaryConfig,
  AppId,
  BootstrapPayload,
  FoodItem,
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
import { JournalApp } from './components/apps/JournalApp';
import { GalleryApp } from './components/apps/GalleryApp';
import { TimelineApp } from './components/apps/TimelineApp';
import { BucketApp } from './components/apps/BucketApp';
import { SettingsApp } from './components/apps/SettingsApp';
import { DesktopSkeleton } from './components/Skeletons';
import { IdentityGate } from './components/IdentityGate';
import { SakuraSplash } from './components/SakuraSplash';
import { LiquidSakuraBackground } from './components/LiquidSakuraBackground';
import { CoupleSloganTicker } from './components/CoupleSloganTicker';
import { UserAvatar } from './components/UserAvatar';
import { resetUserAvatar, uploadUserAvatar } from './lib/mediaUpload';

const THEME_STORAGE_KEY = 'sakuraos_theme';
const LIQUID_BG_STORAGE_KEY = 'sakuraos_liquid_bg';
const SPLASH_SESSION_KEY = 'sakuraos_splash_shown';
const AVATARS_CACHE_KEY = 'sakuraos_avatars_cache';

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
  const [activeApp, setActiveApp] = useState<AppId | null>(null);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : false
  );
  const [nowDate, setNowDate] = useState<Date>(() => new Date());
  const [actionToast, setActionToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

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
    const themeBg = isDark ? '#120710' : '#D9A9BF';
    document.documentElement.style.backgroundColor = themeBg;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', themeBg);
    }
    syncStatusBarTheme(isDark);
  }, [isDark]);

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
      setData(null);
      setActiveApp(null);
      setNeedsAuth(true);
      setBootError(null);
      if (msg) showToast(msg);
    });
  }, [showToast]);

  // 响应式断点与每秒全局时钟
  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 768);
    onResize();
    window.addEventListener('resize', onResize);

    const timer = window.setInterval(() => setNowDate(new Date()), 1000);
    return () => {
      window.removeEventListener('resize', onResize);
      window.clearInterval(timer);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const fetchBootstrap = useCallback(async () => {
    setBootError(null);
    try {
      const payload = await apiFetch<BootstrapPayload>('/api/bootstrap', {
        skipAuthHandler: true
      });
      setData(payload);
      const nextAvatars = {
        A: payload.users.A.avatarUrl ?? null,
        B: payload.users.B.avatarUrl ?? null
      };
      setCachedAvatars(nextAvatars);
      saveCachedAvatars(nextAvatars);
      setNeedsAuth(false);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.code === 'AUTH_REQUIRED')) {
        setData(null);
        setNeedsAuth(true);
        return;
      }
      setBootError(err instanceof Error ? err.message : '加载首屏数据失败');
    }
  }, []);

  useEffect(() => {
    void fetchBootstrap();
  }, [fetchBootstrap]);

  // 原生 Android App 自动同步 FCM Token 与国内直连保活配置
  useEffect(() => {
    if (!data?.user.id) return;
    void syncNativePushBridge();
  }, [data?.user.id]);

  // 点击原生通知跳转至对应模块并刷新数据
  useEffect(() => {
    return registerNativeNotificationTapHandler((eventType) => {
      if (eventType === 'journal') setActiveApp('journal');
      else if (eventType === 'gallery') setActiveApp('gallery');
      else if (eventType === 'bucket') setActiveApp('bucket');
      else setActiveApp(null);
      void fetchBootstrap();
    });
  }, [fetchBootstrap]);

  const nowTime = useMemo(() => {
    const hh = String(nowDate.getHours()).padStart(2, '0');
    const mm = String(nowDate.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }, [nowDate]);

  const glassCard = isDark
    ? 'bg-[#2A1523]/72 border-pink-200/15 shadow-[0_12px_36px_-10px_rgba(0,0,0,0.55)] text-pink-50'
    : 'bg-white/72 border-white/85 shadow-[0_12px_34px_-10px_rgba(244,63,94,0.14)] text-slate-800';
  const mutedText = isDark ? 'text-pink-200/60' : 'text-slate-500';
  const strongText = isDark ? 'text-pink-50' : 'text-slate-900';

  const dockApps = useMemo(
    () => [
      {
        id: 'journal' as AppId,
        label: '碎碎念',
        icon: BookOpen,
        grad: 'from-rose-400 to-pink-500',
        badge: data?.momentsCount || 0
      },
      {
        id: 'gallery' as AppId,
        label: '相册',
        icon: ImageIcon,
        grad: 'from-pink-400 to-fuchsia-500',
        badge: 0
      },
      {
        id: 'timeline' as AppId,
        label: '时间轴',
        icon: Clock,
        grad: 'from-orange-300 to-rose-400',
        badge: 0
      },
      {
        id: 'bucket' as AppId,
        label: '清单',
        icon: ListChecks,
        grad: 'from-rose-500 to-pink-600',
        badge: 0
      },
      {
        id: 'settings' as AppId,
        label: '设置',
        icon: Settings,
        grad: 'from-slate-400 to-rose-400',
        badge: 0
      }
    ],
    [data?.momentsCount]
  );

  // ---------------- 桌面小组件 & 设置页真实 API 联调回调 ----------------

  const handleSaveAnniversary = async (next: AnniversaryConfig) => {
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
  };

  const handleUpdateMood = async (emoji: string, label: string) => {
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
  };

  const handleSaveMoodPresets = async (presets: MoodPresetItem[]) => {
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
  };

  const handleSendWhisper = async (content: string, sealed: boolean) => {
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
  };

  const handleUnsealWhisper = async (id: string) => {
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
  };

  const handleToggleReceiveWhisper = async (whisper: WhisperItem) => {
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
      if (data && updated.receivedBy.includes(data.user.id)) {
        showToast('已点亮「收到啦 ♥」');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '操作失败');
    }
  };

  const handleLoadAllWhispers = async () => {
    try {
      const res = await apiFetch<{ items: WhisperItem[]; total: number }>('/api/whispers?limit=50');
      setData((prev) =>
        prev ? { ...prev, whispers: res.items, whispersTotal: res.total } : prev
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '加载往期留言失败');
    }
  };

  const handleUpdateWhisper = async (id: string, content: string) => {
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
        void fetchBootstrap();
      } else {
        showToast(err instanceof Error ? err.message : '修改失败');
      }
      throw err;
    }
  };

  const handleRecallWhisper = async (id: string) => {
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
        void fetchBootstrap();
      } else {
        showToast(err instanceof Error ? err.message : '撤回失败');
      }
      throw err;
    }
  };

  const handleAddFood = async (name: string) => {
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
  };

  const handleRemoveFood = async (id: string) => {
    try {
      await apiFetch(`/api/foods/${id}`, { method: 'DELETE' });
      setData((prev) =>
        prev ? { ...prev, foods: prev.foods.filter((f) => f.id !== id) } : prev
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '删除失败');
    }
  };

  const handleSavePushConfig = async (next: PushConfig) => {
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
  };

  const handleTestPush = async () => {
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
  };

  const handleLoginSuccess = async (loggedInUser: UserProfile) => {
    setNeedsAuth(false);
    setBootError(null);
    await fetchBootstrap();
    showToast(`欢迎回来，${loggedInUser.name} ${loggedInUser.badge}`);
  };

  const handleLogout = async () => {
    try {
      await logoutSession();
    } catch {
      // 忽略网络异常，强制切回登录页
    }
    setActiveApp(null);
    setData(null);
    setBootError(null);
    setNeedsAuth(true);
    showToast('已退出当前身份');
  };

  const handleR2Update = useCallback((usage: R2UsageSummary) => {
    setData((prev) => (prev ? { ...prev, r2Usage: usage } : prev));
  }, []);

  const handleMomentsCountChange = useCallback((count: number) => {
    setData((prev) => (prev ? { ...prev, momentsCount: count } : prev));
  }, []);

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

  const renderWidgets = (desktopLayout: boolean) => {
    if (!data) return null;
    return (
      <div className={desktopLayout ? 'grid grid-cols-12 gap-5' : 'grid grid-cols-2 gap-3.5'}>
        <LoveClockWidget
          anniversary={data.anniversary}
          nowDate={nowDate}
          isDark={isDark}
          isDesktopLayout={desktopLayout}
          onSave={handleSaveAnniversary}
        />
        <MoodWidget
          currentUser={data.user.id}
          users={data.users}
          moods={data.moods}
          moodPresets={data.moodPresets}
          nowMs={nowDate.getTime()}
          isDark={isDark}
          isDesktopLayout={desktopLayout}
          onUpdateMood={handleUpdateMood}
          onSaveMoodPresets={handleSaveMoodPresets}
          onHint={showToast}
        />
        <WhisperWidget
          currentUser={data.user.id}
          users={data.users}
          whispers={data.whispers}
          whispersTotal={data.whispersTotal}
          nowMs={nowDate.getTime()}
          isDark={isDark}
          isDesktopLayout={desktopLayout}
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
        />
      </div>
    );
  };

  const renderActiveAppContent = () => {
    if (!data) return null;
    switch (activeApp) {
      case 'journal':
        return (
          <JournalApp
            currentUser={data.user.id}
            users={data.users}
            nowMs={nowDate.getTime()}
            isDark={isDark}
            onR2Update={handleR2Update}
            onMomentsCountChange={handleMomentsCountChange}
            showToast={showToast}
          />
        );
      case 'settings':
        return (
          <SettingsApp
            user={data.user}
            users={data.users}
            siteUrl={data.siteUrl}
            r2BucketName={data.r2BucketName}
            pushConfig={data.pushConfig}
            isDark={isDark}
            liquidBgEnabled={liquidBgEnabled}
            onToggleLiquidBg={() => setLiquidBgEnabled((v) => !v)}
            onSavePushConfig={handleSavePushConfig}
            onTestPush={handleTestPush}
            onLogout={handleLogout}
            onUploadAvatar={handleUploadAvatar}
            onResetAvatar={handleResetAvatar}
          />
        );
      case 'gallery':
        return (
          <GalleryApp
            currentUser={data.user.id}
            users={data.users}
            isDark={isDark}
            onR2Update={handleR2Update}
            showToast={showToast}
          />
        );
      case 'timeline':
        return (
          <TimelineApp
            users={data.users}
            isDark={isDark}
            showToast={showToast}
          />
        );
      case 'bucket':
        return <BucketApp isDark={isDark} showToast={showToast} />;
      default:
        return null;
    }
  };

  const activeAppMeta = dockApps.find((a) => a.id === activeApp);

  return (
    <div
      className={`min-h-screen w-full relative overflow-x-hidden transition-colors duration-500 selection:bg-rose-200 selection:text-rose-900 ${
        isDark ? 'bg-[#120710] text-pink-50' : 'bg-[#D9A9BF] text-slate-800'
      }`}
    >
      {showSplash && (
        <SakuraSplash
          isDark={isDark}
          userAName={data?.users.A.name ?? '苇苇'}
          userBName={data?.users.B.name ?? 'LM'}
          avatarAUrl={data?.users.A.avatarUrl ?? cachedAvatars.A}
          avatarBUrl={data?.users.B.avatarUrl ?? cachedAvatars.B}
          bootSettled={Boolean(data || needsAuth || bootError)}
          onDone={() => setShowSplash(false)}
        />
      )}

      {/* 静默底衬 + 粘稠液态流沙闪片背景（开屏期间延后挂载 WebGL，退出后平滑淡入） */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        {isDark ? (
          <div className="absolute inset-0 bg-gradient-to-br from-[#120710] via-[#1F0B1A] to-[#140811]" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#D9A9BF] via-[#E4B8CC] to-[#CFA0B7]" />
        )}
      </div>
      {liquidBgEnabled && !showSplash && <LiquidSakuraBackground isDark={isDark} />}

      {/* 底部轻量 Toast 提示 */}
      {actionToast && (
        <div className="fixed bottom-[calc(6rem+var(--safe-bottom))] sm:bottom-8 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-full bg-slate-900/90 text-white text-xs font-medium shadow-lg backdrop-blur-md animate-fade-in whitespace-nowrap max-w-[90vw] truncate">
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
        <main className="relative z-10 max-w-[520px] mx-auto min-h-screen flex flex-col px-4 pt-[calc(1rem+var(--safe-top))] pb-[calc(7rem+var(--safe-bottom))]">
          <header className="flex items-center justify-between mb-4 px-1">
            <div className="min-w-0 flex-1 mr-2">
              <h1 className={`text-xl font-bold tracking-tight ${strongText}`}>
                你好，{data.user.name}
              </h1>
              <CoupleSloganTicker isDark={isDark} className="mt-0.5 max-w-[235px]" />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsDark((v) => !v)}
                aria-label="切换浅色/深色主题"
                className={`w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-xl border active:scale-95 transition-transform ${
                  isDark
                    ? 'bg-white/10 border-pink-200/15 text-pink-100'
                    : 'bg-white/75 border-white text-rose-500 shadow-sm'
                }`}
              >
                {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setActiveApp('settings')}
                className="rounded-full shadow-md active:scale-95 transition-transform"
              >
                <UserAvatar
                  user={data.user}
                  className="w-10 h-10"
                  textClassName="text-white font-bold text-sm"
                />
              </button>
            </div>
          </header>

          {renderWidgets(false)}

          {/* 移动端底部悬浮毛玻璃 Dock */}
          <nav className="fixed bottom-[calc(1rem+var(--safe-bottom))] inset-x-4 max-w-[488px] mx-auto z-20">
            <div
              className={`px-3 py-2.5 rounded-[28px] backdrop-blur-2xl border flex items-center justify-around ${
                isDark
                  ? 'bg-[#2B1524]/82 border-pink-200/18 shadow-2xl'
                  : 'bg-white/78 border-white/90 shadow-[0_14px_34px_-8px_rgba(244,63,94,0.22)]'
              }`}
            >
              {dockApps.map((app) => {
                const Icon = app.icon;
                const isActive = activeApp === app.id;
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => setActiveApp(app.id)}
                    className="flex flex-col items-center gap-1 group active:scale-90 transition-transform"
                  >
                    <div
                      className={`relative w-11 h-11 rounded-[15px] bg-gradient-to-br ${app.grad} text-white flex items-center justify-center shadow-md transition-transform group-hover:-translate-y-0.5 ${
                        isActive ? 'ring-2 ring-rose-400 ring-offset-2 ring-offset-transparent' : ''
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      {app.badge > 0 && (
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
          </nav>

          {/* 移动端 iOS 底部滑出圆角 Sheet */}
          {activeApp && (
            <div
              onClick={() => setActiveApp(null)}
              className="fixed inset-0 z-40 flex flex-col justify-end bg-black/25 backdrop-blur-[2px]"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className={`h-[88vh] max-h-[calc(100dvh-var(--safe-top)-1rem)] w-full max-w-[520px] mx-auto rounded-t-[32px] flex flex-col overflow-hidden border-t shadow-2xl animate-sheet ${
                  isDark ? 'bg-[#1F101A]/95 border-pink-200/15' : 'bg-[#FFF9FB]/95 border-white'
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
                      type="button"
                      onClick={() => setActiveApp(null)}
                      className={`w-7 h-7 rounded-full flex items-center justify-center active:scale-90 transition-transform ${
                        isDark ? 'bg-white/10 text-pink-100' : 'bg-rose-100/80 text-rose-600'
                      }`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 pb-[calc(1rem+var(--safe-bottom))] custom-scroll">
                  {renderActiveAppContent()}
                </div>
              </div>
            </div>
          )}
        </main>
      ) : (
        /* ================================================================== */
        /* 视口 B: macOS 桌面端 (>= 768px)                                      */
        /* ================================================================== */
        <main className="relative z-10 max-w-6xl mx-auto px-5 pb-28 pt-4">
          <header
            className={`mb-6 px-5 py-2.5 rounded-2xl backdrop-blur-2xl border flex items-center justify-between text-xs ${
              isDark
                ? 'bg-[#2A1523]/65 border-pink-200/15 text-pink-100'
                : 'bg-white/65 border-white/85 text-slate-700 shadow-sm'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0 flex-1 mr-3">
              <span className="font-bold tracking-tight text-rose-500 flex items-center gap-1.5 shrink-0">
                <Heart className="w-3.5 h-3.5 fill-rose-500" />
                SakuraOS
              </span>
              {activeApp ? (
                <span className="font-medium shrink-0">{activeAppMeta?.label}</span>
              ) : (
                <CoupleSloganTicker isDark={isDark} className="max-w-[360px]" />
              )}
              <span className={`hidden xl:inline shrink-0 ${mutedText}`}>
                Cloudflare Workers · D1 · R2
              </span>
            </div>
            <div className="flex items-center gap-3.5 shrink-0">
              <span className="flex items-center gap-1 text-emerald-500 font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                双人白名单已验证
              </span>
              <button
                type="button"
                onClick={() => setIsDark((v) => !v)}
                className={`px-2.5 py-1 rounded-full flex items-center gap-1 font-medium transition-all active:scale-95 ${
                  isDark ? 'bg-white/10 text-pink-100' : 'bg-rose-50 text-rose-600'
                }`}
              >
                {isDark ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                <span>{isDark ? '暗夜莓果' : '樱花浅色'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveApp('settings')}
                title="查看身份与系统设置"
                className="flex items-center gap-1.5 font-medium hover:text-rose-500 transition-colors"
              >
                <UserAvatar
                  user={data.user}
                  className="w-5 h-5"
                  textClassName="text-[11px] text-white"
                />
                <span>{data.user.name}</span>
              </button>
              <span className="tabular-nums font-medium">{nowTime}</span>
            </div>
          </header>

          {renderWidgets(true)}

          <div className="mt-6 grid grid-cols-5 gap-4">
            {dockApps.map((app) => {
              const Icon = app.icon;
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => setActiveApp(app.id)}
                  className={`${glassCard} backdrop-blur-xl border rounded-[22px] p-4 flex items-center gap-3.5 text-left hover:-translate-y-0.5 active:scale-[0.98] transition-all`}
                >
                  <div
                    className={`w-12 h-12 rounded-[16px] bg-gradient-to-br ${app.grad} text-white flex items-center justify-center shadow-md shrink-0 relative`}
                  >
                    <Icon className="w-6 h-6" />
                    {app.badge > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center border-2 border-white">
                        {app.badge}
                      </span>
                    )}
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
                  isDark ? 'bg-[#21111C]/92 border-pink-200/20' : 'bg-[#FFF9FB]/92 border-white'
                }`}
              >
                <div
                  className={`px-5 py-3.5 border-b flex items-center justify-between ${
                    isDark ? 'border-pink-200/12 bg-white/5' : 'border-rose-100 bg-white/60'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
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
                  <div className={`text-[11px] ${mutedText}`}>{data.user.email}</div>
                </div>

                <div className="flex-1 overflow-y-auto p-6 custom-scroll">
                  {renderActiveAppContent()}
                </div>
              </div>
            </div>
          )}

          {/* 底部悬浮 macOS Dock */}
          <nav className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30">
            <div
              className={`px-4 py-2.5 rounded-[26px] backdrop-blur-2xl border flex items-center gap-3.5 ${
                isDark
                  ? 'bg-[#2A1523]/80 border-pink-200/18 shadow-2xl'
                  : 'bg-white/75 border-white/95 shadow-[0_18px_40px_-10px_rgba(244,63,94,0.24)]'
              }`}
            >
              {dockApps.map((app) => {
                const Icon = app.icon;
                const isActive = activeApp === app.id;
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => setActiveApp(app.id)}
                    className="relative group flex flex-col items-center transition-transform hover:-translate-y-2 hover:scale-110 active:scale-95"
                  >
                    <span className="absolute -top-8 px-2 py-0.5 rounded-md bg-slate-900/85 text-white text-[10px] opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
                      {app.label}
                    </span>
                    <div
                      className={`relative w-12 h-12 rounded-[15px] bg-gradient-to-br ${app.grad} text-white flex items-center justify-center shadow-md`}
                    >
                      <Icon className="w-6 h-6" />
                      {app.badge > 0 && (
                        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center border border-white">
                          {app.badge}
                        </span>
                      )}
                    </div>
                    {isActive && <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1" />}
                  </button>
                );
              })}
            </div>
          </nav>
        </main>
      )}
    </div>
  );
}

import { memo, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  BatteryCharging,
  Bell,
  Camera,
  Check,
  Globe,
  Loader2,
  LogOut,
  MessageCircle,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wifi
} from 'lucide-react';
import {
  NICKNAME_MAX_LENGTH,
  getNicknameLength,
  normalizeNicknameInput,
  validateNickname
} from '../../../shared/userNickname';
import { formatSessionRemaining } from '../../lib/calendar';
import {
  getNativeBridge,
  isNativeAndroidApp,
  syncNativePushBridge,
  type NativePushConfigResponse
} from '../../lib/nativeBridge';
import { UserAvatar } from '../UserAvatar';
import type { PushChannel, PushConfig, PushPrefs, UserId, UserProfile } from '../../types';

interface SettingsAppProps {
  user: UserProfile;
  users: Record<UserId, UserProfile>;
  siteUrl: string;
  r2BucketName: string;
  pushConfig: PushConfig;
  isDark: boolean;
  liquidBgEnabled: boolean;
  onToggleLiquidBg: () => void;
  onSavePushConfig: (next: PushConfig) => Promise<void>;
  onTestPush: () => Promise<void>;
  onLogout: () => Promise<void>;
  onUploadAvatar: (userId: UserId, file: File) => Promise<void>;
  onResetAvatar: (userId: UserId) => Promise<void>;
  onUpdateNickname: (nickname: string) => Promise<void>;
  onResetNickname: () => Promise<void>;
}

const PREF_ROWS: Array<{ key: keyof PushPrefs; label: string; desc: string }> = [
  { key: 'whisper', label: '「想对你说」新留言与拆封回应', desc: '写下悄悄话或点亮「收到啦 ♥」时推送' },
  { key: 'mood', label: '双人心情状态更新', desc: '切换桌面心情气泡时实时提醒对方' },
  { key: 'journal', label: '发布新碎碎念 / 评论回复', desc: '一方发动态或回复留言时立刻通知' },
  { key: 'gallery', label: '私密相册上传新照片 / 视频', desc: 'R2 预签名直传完成后触发提醒' },
  { key: 'bucket', label: '情侣清单打卡完成', desc: '勾选完成 100 件小事或探店时触发' }
];

export const SettingsApp = memo(function SettingsApp({
  user,
  users,
  siteUrl,
  r2BucketName,
  pushConfig,
  isDark,
  liquidBgEnabled,
  onToggleLiquidBg,
  onSavePushConfig,
  onTestPush,
  onLogout,
  onUploadAvatar,
  onResetAvatar,
  onUpdateNickname,
  onResetNickname
}: SettingsAppProps) {
  const [testing, setTesting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [busyAvatarId, setBusyAvatarId] = useState<UserId | null>(null);
  const [nicknameDraft, setNicknameDraft] = useState<string>(user.name);
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [savingNickname, setSavingNickname] = useState(false);
  const [resettingNickname, setResettingNickname] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const nicknameInputRef = useRef<HTMLInputElement | null>(null);
  const pendingTargetRef = useRef<UserId>('A');
  const isNativeApp = useMemo(() => isNativeAndroidApp(), []);
  const nativeAppVersion = useMemo(() => {
    if (!isNativeApp) return '1.0';
    try {
      return getNativeBridge()?.getAppVersion() || '1.0';
    } catch {
      return '1.0';
    }
  }, [isNativeApp]);
  const firebaseConfigured = useMemo(() => {
    if (!isNativeApp) return false;
    try {
      return Boolean(getNativeBridge()?.isFirebaseConfigured());
    } catch {
      return false;
    }
  }, [isNativeApp]);
  const [hasFcmToken, setHasFcmToken] = useState<boolean>(() => {
    if (!isNativeApp) return false;
    try {
      return Boolean(getNativeBridge()?.getFcmToken());
    } catch {
      return false;
    }
  });
  const [keepAliveEnabled, setKeepAliveEnabled] = useState<boolean>(() => {
    try {
      return Boolean(getNativeBridge()?.isKeepAliveEnabled());
    } catch {
      return false;
    }
  });
  const [keepAliveConnected, setKeepAliveConnected] = useState<boolean>(() => {
    try {
      return Boolean(getNativeBridge()?.isKeepAliveConnected());
    } catch {
      return false;
    }
  });
  const [ignoringBattery, setIgnoringBattery] = useState<boolean>(() => {
    try {
      return Boolean(getNativeBridge()?.isIgnoringBatteryOptimizations());
    } catch {
      return false;
    }
  });
  const [nativeMeta, setNativeMeta] = useState<NativePushConfigResponse | null>(null);

  useEffect(() => {
    if (!isNativeApp) return;
    let active = true;
    void syncNativePushBridge().then((cfg) => {
      if (active && cfg) setNativeMeta(cfg);
    });
    const pollNativeStatus = () => {
      if (document.visibilityState === 'hidden') return;
      const bridge = getNativeBridge();
      if (!bridge) return;
      try {
        setKeepAliveEnabled(bridge.isKeepAliveEnabled());
        setKeepAliveConnected(bridge.isKeepAliveConnected());
        setIgnoringBattery(bridge.isIgnoringBatteryOptimizations());
        setHasFcmToken(Boolean(bridge.getFcmToken()));
      } catch {
        // ignore
      }
    };
    const timer = window.setInterval(pollNativeStatus, 3500);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isNativeApp]);

  const cardStyle = isDark ? 'journal-card-dark' : 'journal-card-light';
  const muted = isDark ? 'text-pink-200/65' : 'text-[#7D5C6B]';

  useEffect(() => {
    setNicknameDraft(user.name);
    setNicknameError(null);
  }, [user.id, user.name]);

  const normalizedNicknameDraft = normalizeNicknameInput(nicknameDraft);
  const nicknameDraftLength = getNicknameLength(normalizedNicknameDraft);
  const isNicknameOverLimit = nicknameDraftLength > NICKNAME_MAX_LENGTH;
  const defaultNickname = user.defaultName || user.name;
  const hasCustomNickname = Boolean(
    user.hasCustomNickname ?? (user.defaultName ? user.name !== user.defaultName : false)
  );
  const isNicknameUnchanged = normalizedNicknameDraft === user.name;
  const busyNickname = savingNickname || resettingNickname;

  const focusNicknameEditor = () => {
    const input = nicknameInputRef.current;
    if (!input) return;
    input.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    input.focus();
    input.select();
  };

  const handleSaveNickname = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busyNickname) return;

    const check = validateNickname(nicknameDraft);
    if (!check.ok) {
      setNicknameError(check.error);
      return;
    }
    if (check.value === user.name) {
      setNicknameDraft(user.name);
      setNicknameError(null);
      return;
    }

    setSavingNickname(true);
    setNicknameError(null);
    try {
      await onUpdateNickname(check.value);
    } catch (err) {
      setNicknameError(err instanceof Error ? err.message : '保存昵称失败');
    } finally {
      setSavingNickname(false);
    }
  };

  const handleResetNicknameClick = async () => {
    if (busyNickname || !hasCustomNickname) return;
    setResettingNickname(true);
    setNicknameError(null);
    try {
      await onResetNickname();
    } catch (err) {
      setNicknameError(err instanceof Error ? err.message : '恢复默认昵称失败');
    } finally {
      setResettingNickname(false);
    }
  };

  const handleChannelChange = (channel: PushChannel) => {
    if (channel === pushConfig.channel) return;
    void onSavePushConfig({ ...pushConfig, channel });
  };

  const handleToggleWechat = () => {
    void onSavePushConfig({ ...pushConfig, wechatEnabled: !pushConfig.wechatEnabled });
  };

  const handleToggleFcm = () => {
    void onSavePushConfig({ ...pushConfig, fcmEnabled: !pushConfig.fcmEnabled });
  };

  const handleToggleNtfy = () => {
    void onSavePushConfig({ ...pushConfig, ntfyEnabled: !pushConfig.ntfyEnabled });
  };

  const handleToggleNativeKeepAlive = () => {
    const bridge = getNativeBridge();
    if (!bridge) return;
    const next = !keepAliveEnabled;
    bridge.setKeepAliveEnabled(next);
    setKeepAliveEnabled(next);
  };

  const handleTogglePref = (key: keyof PushPrefs) => {
    void onSavePushConfig({
      ...pushConfig,
      prefs: {
        ...pushConfig.prefs,
        [key]: !pushConfig.prefs[key]
      }
    });
  };

  const handleTest = async () => {
    if (testing) return;
    setTesting(true);
    try {
      await onTestPush();
    } finally {
      setTesting(false);
    }
  };

  const handleLogoutClick = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setLoggingOut(false);
    }
  };

  const triggerAvatarPicker = (targetId: UserId) => {
    if (busyAvatarId) return;
    pendingTargetRef.current = targetId;
    avatarInputRef.current?.click();
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = pendingTargetRef.current;
    if (!file) {
      if (avatarInputRef.current) avatarInputRef.current.value = '';
      return;
    }

    setBusyAvatarId(targetId);
    try {
      await onUploadAvatar(targetId, file);
    } finally {
      setBusyAvatarId(null);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  const handleResetAvatarClick = async (targetId: UserId) => {
    if (busyAvatarId) return;
    setBusyAvatarId(targetId);
    try {
      await onResetAvatar(targetId);
    } finally {
      setBusyAvatarId(null);
    }
  };

  const displayHost = (() => {
    try {
      return siteUrl ? new URL(siteUrl).host : window.location.host;
    } catch {
      return window.location.host;
    }
  })();

  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true);

  return (
    <div className="space-y-4">
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleAvatarFileChange(e)}
        className="hidden"
      />

      {/* 双人头像与昵称 */}
      <div className={`rounded-[22px] border p-4 space-y-3 ${cardStyle}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#F43F5E]/15 text-[#F43F5E] flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">双人头像与昵称</h3>
              <p className={`text-[11px] ${muted}`}>支持自由更换头像与自定义自己的昵称，全站实时同步</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {(['A', 'B'] as UserId[]).map((uid) => {
            const target = users[uid];
            const isBusy = busyAvatarId === uid;
            const isSelf = user.id === uid;
            return (
              <div
                key={uid}
                className={`rounded-2xl border p-3.5 flex flex-col items-center text-center gap-2.5 ${
                  isDark
                    ? 'bg-black/25 border-pink-200/12'
                    : 'bg-[#FFF5F8] border-[#F6D5E0]'
                }`}
              >
                <div className="relative">
                  <UserAvatar
                    user={target}
                    className="w-16 h-16 border-2 border-white/85 shadow-md"
                    textClassName="text-2xl"
                  />
                  <button
                    type="button"
                    disabled={busyAvatarId !== null}
                    onClick={() => triggerAvatarPicker(uid)}
                    className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#F43F5E] text-white shadow flex items-center justify-center border-2 border-white active:scale-90 transition-transform disabled:opacity-60"
                    title={`更换 ${target.name} 的头像`}
                  >
                    {isBusy ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Camera className="w-3 h-3" />
                    )}
                  </button>
                </div>

                <div className="min-w-0 max-w-full">
                  <div className="text-xs font-bold flex items-center justify-center gap-1 max-w-full">
                    <span className="truncate">{target.name}</span>
                    {isSelf && (
                      <>
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[#F43F5E]/15 text-[#E11D48] dark:text-pink-200 font-semibold shrink-0">
                          我
                        </span>
                        <button
                          type="button"
                          onClick={focusNicknameEditor}
                          title="修改我的昵称"
                          aria-label="修改我的昵称"
                          className={`p-1 rounded-full shrink-0 transition-colors ${
                            isDark
                              ? 'text-pink-200/75 hover:bg-white/10 hover:text-pink-100'
                              : 'text-[#E11D48]/80 hover:bg-[#FFE4EC] hover:text-[#BE123C]'
                          }`}
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-1.5 w-full">
                  <button
                    type="button"
                    disabled={busyAvatarId !== null}
                    onClick={() => triggerAvatarPicker(uid)}
                    className="px-3 py-1 rounded-full bg-[#F43F5E] hover:bg-[#E11D48] text-white text-[11px] font-semibold active:scale-95 transition-transform disabled:opacity-60"
                  >
                    {isBusy ? '上传中…' : '更换头像'}
                  </button>
                  {target.avatarUrl && (
                    <button
                      type="button"
                      disabled={busyAvatarId !== null}
                      onClick={() => void handleResetAvatarClick(uid)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] border transition-colors disabled:opacity-50 ${
                        isDark
                          ? 'border-pink-200/20 text-pink-200/80 hover:bg-white/10'
                          : 'border-[#F2C7D6] bg-white text-[#5C414E] hover:bg-[#FFF5F8]'
                      }`}
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>恢复默认</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* 我的自定义昵称（仅当前登录身份可修改） */}
        <form
          onSubmit={(e) => void handleSaveNickname(e)}
          className={`rounded-2xl border p-3.5 space-y-2.5 ${
            isDark ? 'bg-black/25 border-pink-200/12' : 'bg-[#FFF5F8] border-[#F6D5E0]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="sakura-my-nickname"
              className="text-xs font-bold flex items-center gap-1.5 min-w-0"
            >
              <Pencil className="w-3.5 h-3.5 text-[#F43F5E] shrink-0" />
              <span className="truncate">我的昵称</span>
              <span
                className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full shrink-0 border ${
                  isDark
                    ? 'bg-white/10 border-pink-200/20 text-pink-200/85'
                    : 'bg-white text-[#7D5C6B] border-[#F6D5E0]'
                }`}
              >
                {user.badge} 仅修改自己
              </span>
            </label>
            <span
              className={`text-[11px] tabular-nums shrink-0 ${
                isNicknameOverLimit ? 'text-[#E11D48] font-semibold' : muted
              }`}
            >
              {nicknameDraftLength}/{NICKNAME_MAX_LENGTH}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              ref={nicknameInputRef}
              id="sakura-my-nickname"
              type="text"
              value={nicknameDraft}
              maxLength={40}
              disabled={busyNickname}
              onChange={(e) => {
                setNicknameDraft(e.target.value);
                if (nicknameError) setNicknameError(null);
              }}
              placeholder={`输入你的专属昵称（默认：${defaultNickname}）`}
              className={`flex-1 min-w-0 px-3 py-2 rounded-xl border text-xs font-medium outline-none transition-colors disabled:opacity-60 ${
                isDark
                  ? 'bg-[#22101B]/80 border-pink-200/20 text-[#FFF1F6] placeholder:text-pink-200/35 focus:border-[#FB7185]'
                  : 'bg-white border-[#F2C7D6] text-[#3D2430] placeholder:text-[#9D7B8A] focus:border-[#F43F5E]'
              }`}
            />

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="submit"
                disabled={busyNickname || (isNicknameUnchanged && !isNicknameOverLimit)}
                className="flex-1 sm:flex-none px-3.5 py-2 rounded-full bg-[#F43F5E] hover:bg-[#E11D48] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 active:scale-95 transition-all disabled:opacity-55 disabled:active:scale-100"
              >
                {savingNickname ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>保存中…</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>保存昵称</span>
                  </>
                )}
              </button>

              {hasCustomNickname && (
                <button
                  type="button"
                  disabled={busyNickname}
                  onClick={() => void handleResetNicknameClick()}
                  title={`恢复为默认昵称「${defaultNickname}」`}
                  className={`inline-flex items-center justify-center gap-1 px-3 py-2 rounded-full text-xs font-medium border transition-colors active:scale-95 disabled:opacity-50 ${
                    isDark
                      ? 'border-pink-200/20 text-pink-200/85 hover:bg-white/10'
                      : 'border-[#F2C7D6] bg-white text-[#5C414E] hover:bg-[#FFF5F8]'
                  }`}
                >
                  {resettingNickname ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <RotateCcw className="w-3 h-3" />
                  )}
                  <span>恢复默认</span>
                </button>
              )}
            </div>
          </div>

          {nicknameError ? (
            <p role="alert" className="text-[11px] text-[#E11D48] font-medium">
              {nicknameError}
            </p>
          ) : (
            <p className={`text-[11px] leading-relaxed ${muted}`}>
              支持 1–{NICKNAME_MAX_LENGTH} 个字，保存后双端界面与推送提醒同步生效
              {hasCustomNickname ? `（默认昵称：${defaultNickname}）` : ''}
            </p>
          )}
        </form>
      </div>

      {/* 外观与动态背景 */}
      <div className={`rounded-[22px] border p-4 space-y-3 ${cardStyle}`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-pink-500/15 text-rose-500 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold">珠光液态流沙画背景</h3>
              <p className={`text-[11px] leading-snug mt-0.5 ${muted}`}>
                樱粉暖砂珠光液面流动、微米星砂细闪、指尖划过与轻点荡开自然水波纹（切后台自动暂停省电）
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={liquidBgEnabled}
            onClick={onToggleLiquidBg}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
              liquidBgEnabled ? 'bg-rose-500' : isDark ? 'bg-white/15' : 'bg-slate-200'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                liquidBgEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* 身份识别与空间配置 */}
      <div className={`rounded-[22px] border p-4 space-y-3 ${cardStyle}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">身份识别与空间配置</h3>
              <p className={`text-[11px] ${muted}`}>邮箱或用户名直接识别 · 双人白名单保护</p>
            </div>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 text-[10px] font-semibold">
            已验证
          </span>
        </div>

        <div
          className={`rounded-2xl p-3 text-xs space-y-2 ${
            isDark ? 'bg-black/25' : 'bg-rose-50/55'
          }`}
        >
          <div className="flex justify-between gap-2">
            <span className={`${muted} shrink-0`}>当前登录身份</span>
            <span className="font-semibold truncate text-right min-w-0">
              {user.badge} {user.name} ({user.email})
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className={muted}>登录状态有效期</span>
            <span
              className={`font-semibold tabular-nums ${
                user.sessionExp && user.sessionExp <= Math.floor(Date.now() / 1000)
                  ? 'text-rose-500'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {formatSessionRemaining(user.sessionExp)}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className={muted}>主站域名与私有存储桶</span>
            <span className="font-medium flex items-center gap-1 truncate">
              <Globe className="w-3 h-3 text-rose-400 shrink-0" />
              {displayHost} · {r2BucketName}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className={muted}>运行模式</span>
            <span className="font-medium text-emerald-500">
              {isNativeApp
                ? `原生 App v${nativeAppVersion}`
                : isStandalone
                  ? '已安装 PWA'
                  : '浏览器模式'}
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={loggingOut}
          onClick={() => void handleLogoutClick()}
          className={`w-full py-2.5 rounded-full border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all active:scale-95 disabled:opacity-60 ${
            isDark
              ? 'border-pink-200/20 bg-white/5 hover:bg-white/10 text-pink-100'
              : 'border-rose-200 bg-rose-50/80 hover:bg-rose-100/80 text-rose-600'
          }`}
        >
          <LogOut className="w-3.5 h-3.5" />
          {loggingOut ? '正在退出当前身份…' : '切换身份 / 退出登录'}
        </button>
      </div>

      {/* 原生 Android App 保活与离线推送控制（仅在 SakuraOS.apk 内显示） */}
      {isNativeApp && (
        <div className={`rounded-[22px] border p-4 space-y-3 ${cardStyle}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
                <Wifi className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold">SakuraOS 原生 App 推送与保活</h3>
                <p className={`text-[11px] ${muted}`}>FCM 离线秒收 + 国内直连保活自动去重</p>
              </div>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                keepAliveConnected
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : 'bg-amber-500/15 text-amber-500'
              }`}
            >
              {keepAliveEnabled ? (keepAliveConnected ? '直连在线' : '重连中') : '仅走FCM/微信'}
            </span>
          </div>

          <div
            className={`rounded-2xl p-3 text-xs space-y-2 ${
              isDark ? 'bg-black/25' : 'bg-rose-50/55'
            }`}
          >
            <div className="flex justify-between gap-2">
              <span className={muted}>Firebase FCM 离线推送</span>
              <span className="font-semibold text-rose-500">
                {firebaseConfigured
                  ? hasFcmToken
                    ? `已登记 (${nativeMeta?.registeredDeviceCount ?? 1} 台设备)`
                    : '等待获取 Token（需谷歌服务+代理）'
                  : '待写入 Firebase 配置'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <div>
                <div className="font-semibold">国内直连后台保活监听</div>
                <div className={`text-[10px] ${muted}`}>
                  不挂梯子也能由本 App 原生弹通知（挂梯子仅用 FCM 可关闭更省电）
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={keepAliveEnabled}
                onClick={handleToggleNativeKeepAlive}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                  keepAliveEnabled
                    ? 'bg-rose-500'
                    : isDark
                      ? 'bg-white/15'
                      : 'bg-slate-200'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                    keepAliveEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => getNativeBridge()?.requestIgnoreBatteryOptimizations()}
              className={`py-2 px-3 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1.5 border transition-all active:scale-95 ${
                ignoringBattery
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500'
                  : isDark
                    ? 'border-pink-200/15 bg-white/5 text-pink-100'
                    : 'border-rose-200 bg-rose-50 text-rose-600'
              }`}
            >
              <BatteryCharging className="w-3.5 h-3.5" />
              {ignoringBattery ? '已忽略电池优化' : '允许无限制省电'}
            </button>
            <button
              type="button"
              onClick={() => getNativeBridge()?.openAppSettings()}
              className={`py-2 px-3 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1.5 border transition-all active:scale-95 ${
                isDark
                  ? 'border-pink-200/15 bg-white/5 text-pink-100'
                  : 'border-rose-200 bg-rose-50 text-rose-600'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              开启自启动 / 权限
            </button>
          </div>
        </div>
      )}

      {/* 消息推送通道配置（支持微信 PushPlus/企业微信 + ntfy 双通道并行） */}
      <div className={`rounded-[22px] border p-4 space-y-3 ${cardStyle}`}>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#07C160]/15 text-[#07C160] flex items-center justify-center">
            <MessageCircle className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold">消息推送通道（三通道并行）</h3>
            <p className={`text-[11px] ${muted}`}>FCM 离线 + 国内直连保活 + 微信兜底，App 内自动去重</p>
          </div>
        </div>

        {/* 通道一：微信推送（PushPlus / 企业微信） */}
        <div
          className={`rounded-2xl p-3 space-y-2.5 ${
            isDark ? 'bg-black/25' : 'bg-rose-50/55'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#07C160]" />
                微信推送（免代理直达）
              </div>
              <div className={`text-[10px] mt-0.5 ${muted}`}>支持 PushPlus 服务号或企业微信机器人</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={pushConfig.wechatEnabled}
              aria-label="切换微信推送"
              onClick={handleToggleWechat}
              className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                pushConfig.wechatEnabled
                  ? 'bg-rose-500'
                  : isDark
                    ? 'bg-white/15'
                    : 'bg-slate-200'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  pushConfig.wechatEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {pushConfig.wechatEnabled && (
            <div
              className={`inline-flex p-0.5 rounded-full text-[11px] font-medium ${
                isDark ? 'bg-black/30' : 'bg-rose-100/70'
              }`}
            >
              <button
                type="button"
                onClick={() => handleChannelChange('pushplus')}
                className={`px-2.5 py-1 rounded-full transition-all ${
                  pushConfig.channel === 'pushplus' ? 'bg-rose-500 text-white shadow-sm' : muted
                }`}
              >
                PushPlus
              </button>
              <button
                type="button"
                onClick={() => handleChannelChange('wecom')}
                className={`px-2.5 py-1 rounded-full transition-all ${
                  pushConfig.channel === 'wecom' ? 'bg-rose-500 text-white shadow-sm' : muted
                }`}
              >
                企业微信
              </button>
            </div>
          )}
        </div>

        {/* 通道二：App 原生 Firebase FCM 离线推送 */}
        <div
          className={`rounded-2xl p-3 flex items-center justify-between gap-2 ${
            isDark ? 'bg-black/25' : 'bg-rose-50/55'
          }`}
        >
          <div className="flex items-start gap-2 min-w-0">
            <Bell className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
            <div>
              <div className="text-xs font-semibold">App 原生 FCM 离线推送</div>
              <div className={`text-[10px] mt-0.5 ${muted}`}>
                挂梯子时彻底杀后台也能秒醒 SakuraOS 弹原生通知
              </div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={pushConfig.fcmEnabled}
            onClick={handleToggleFcm}
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
              pushConfig.fcmEnabled
                ? 'bg-rose-500'
                : isDark
                  ? 'bg-white/15'
                  : 'bg-slate-200'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                pushConfig.fcmEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* 通道三：国内直连保活（ntfy 通道） */}
        <div
          className={`rounded-2xl p-3 flex items-center justify-between gap-2 ${
            isDark ? 'bg-black/25' : 'bg-rose-50/55'
          }`}
        >
          <div className="flex items-start gap-2 min-w-0">
            <Smartphone className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
            <div>
              <div className="text-xs font-semibold">国内直连保活推送（ntfy 通道）</div>
              <div className={`text-[10px] mt-0.5 ${muted}`}>
                免梯子直连，供 SakuraOS App 内置保活服务实时弹原生通知
              </div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={pushConfig.ntfyEnabled}
            onClick={handleToggleNtfy}
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
              pushConfig.ntfyEnabled
                ? 'bg-rose-500'
                : isDark
                  ? 'bg-white/15'
                  : 'bg-slate-200'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                pushConfig.ntfyEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="divide-y divide-rose-200/20">
          {PREF_ROWS.map((row) => (
            <div key={row.key} className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium">{row.label}</div>
                <div className={`text-[10px] ${muted}`}>{row.desc}</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={pushConfig.prefs[row.key]}
                onClick={() => handleTogglePref(row.key)}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                  pushConfig.prefs[row.key]
                    ? 'bg-rose-500'
                    : isDark
                      ? 'bg-white/15'
                      : 'bg-slate-200'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                    pushConfig.prefs[row.key] ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          disabled={testing}
          onClick={() => void handleTest()}
          className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#07C160] to-emerald-500 hover:brightness-95 text-white text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-all shadow-sm disabled:opacity-60"
        >
          <Bell className="w-3.5 h-3.5" />
          {testing ? '正在发送测试推送…' : '发送一条测试推送（三通道联测）'}
        </button>
      </div>
    </div>
  );
});

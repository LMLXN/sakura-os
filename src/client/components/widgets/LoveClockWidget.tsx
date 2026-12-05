import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Clock, Edit3, Heart, X } from 'lucide-react';
import { RollingTwoDigit } from '../RollingClock';
import {
  computeCalendarDuration,
  computeElapsedDuration,
  computeMilestoneProgress
} from '../../lib/calendar';
import { lockBodyScroll, registerOverlayBack } from '../../lib/overlayBack';
import type { AnniversaryConfig } from '../../types';

export type LoveClockDisplayMode = 'days' | 'calendar';

const CLOCK_MODE_STORAGE_KEY = 'sakuraos_love_clock_mode';

function loadInitialClockMode(): LoveClockDisplayMode {
  try {
    const saved = localStorage.getItem(CLOCK_MODE_STORAGE_KEY);
    if (saved === 'calendar' || saved === 'days') return saved;
  } catch {
    // ignore storage errors
  }
  return 'days';
}

interface LoveClockWidgetProps {
  anniversary: AnniversaryConfig;
  nowDate: Date;
  isDark: boolean;
  isDesktopLayout: boolean;
  onSave: (next: AnniversaryConfig) => Promise<void>;
}

function parseDateOnly(value: string): Date | null {
  if (!value) return null;
  const [y, m, d] = value.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

export function LoveClockWidget({
  anniversary,
  nowDate,
  isDark,
  isDesktopLayout,
  onSave
}: LoveClockWidgetProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<AnniversaryConfig>(anniversary);
  const [saving, setSaving] = useState(false);
  const [displayMode, setDisplayMode] = useState<LoveClockDisplayMode>(loadInitialClockMode);

  useEffect(() => {
    if (!editing) return;
    const releaseScroll = lockBodyScroll();
    const unregisterBack = registerOverlayBack(() => setEditing(false));
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setEditing(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      unregisterBack();
      releaseScroll();
    };
  }, [editing]);

  const glassCard = isDark ? 'journal-card-dark' : 'journal-card-light';
  const mutedText = isDark ? 'text-pink-200/65' : 'text-[#7D5C6B]';
  const strongText = isDark ? 'text-[#FFF1F6]' : 'text-[#3D2430]';

  const activeConfig = editing ? draft : anniversary;

  const updateDisplayMode = (nextMode: LoveClockDisplayMode) => {
    setDisplayMode(nextMode);
    try {
      localStorage.setItem(CLOCK_MODE_STORAGE_KEY, nextMode);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    if (!editing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setEditing(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editing]);

  const stats = useMemo(() => {
    const calendar = computeCalendarDuration(activeConfig.startDateTime, nowDate);
    const elapsed = computeElapsedDuration(activeConfig.startDateTime, nowDate);
    const today = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());

    // 与累计满天数严谨衔接：已满 N 天零若干小时，即正在共同走过第 N+1 天
    const totalDays = Math.max(1, elapsed.days + 1);

    const next = parseDateOnly(activeConfig.nextDate);
    const daysLeft =
      !next || Number.isNaN(next.getTime())
        ? 0
        : Math.max(0, Math.round((next.getTime() - today.getTime()) / 86400000));
    const progress = computeMilestoneProgress(totalDays, daysLeft);

    return {
      calendar,
      elapsed,
      totalDays,
      daysLeft,
      progress
    };
  }, [activeConfig, nowDate]);

  const activeHours = displayMode === 'days' ? stats.elapsed.hours : stats.calendar.hours;
  const activeMinutes = displayMode === 'days' ? stats.elapsed.minutes : stats.calendar.minutes;
  const activeSeconds = displayMode === 'days' ? stats.elapsed.seconds : stats.calendar.seconds;

  const circleRadius = 20;
  const circleCircumference = 2 * Math.PI * circleRadius;
  const strokeDashoffset = circleCircumference * (1 - stats.progress);

  const openEditor = () => {
    setDraft(anniversary);
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await onSave(draft);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div
        onClick={openEditor}
        className={`${isDesktopLayout ? 'col-span-4' : 'col-span-1'} ${glassCard} backdrop-blur-xl border rounded-2xl p-4 flex flex-col justify-between cursor-pointer active:scale-[0.98] transition-all relative overflow-visible group`}
      >
        <span className="washi-tape washi-sakura washi-dots !left-6 !translate-x-0 !-rotate-2">
          MEMORIAL CLOCK
        </span>

        <div className="flex items-center justify-between gap-2 pt-1">
          <span
            className={`font-journal-display ${
              isDesktopLayout ? 'text-[15px]' : 'text-xs'
            } font-bold tracking-tight flex items-center gap-1.5 ${strongText}`}
          >
            <Heart className="w-4 h-4 fill-[#DE2B54] text-[#DE2B54]" />
            恋爱时钟
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`stamp-badge px-2 py-0.5 rounded-md font-bold -rotate-1 tabular-nums ${
                isDesktopLayout ? 'text-[11px]' : 'text-[10px]'
              } ${
                isDark
                  ? 'bg-rose-500/18 text-pink-200 border-rose-400/60'
                  : 'bg-[#FFF0F4] text-[#DE2B54]'
              }`}
            >
              ♥ 第 {stats.totalDays} 天
            </span>
            <Edit3
              className={`w-3.5 h-3.5 opacity-55 group-hover:opacity-100 transition-opacity ${mutedText} hidden sm:block`}
            />
          </div>
        </div>

        {/* 中央暖奶杏手账内框：默认累计天数 + 时分秒，可选年月日模式 */}
        <div
          className={`my-2 p-2.5 sm:p-3 rounded-xl dashed-border-inner flex flex-col items-center justify-center relative ${
            isDark ? 'bg-[#22101B]/70' : 'bg-[#FFF9F2]'
          }`}
        >
          <span
            className={`text-[10px] font-journal-display font-semibold tracking-wider mb-1 ${mutedText}`}
          >
            ♡ 我们相爱了 ♡
          </span>

          {displayMode === 'days' ? (
            <div
              className={`font-journal-display font-bold tracking-normal tabular-nums leading-none flex items-center justify-center whitespace-nowrap ${
                isDesktopLayout
                  ? stats.elapsed.days >= 1000
                    ? 'text-[24px]'
                    : 'text-[28px]'
                  : stats.elapsed.days >= 1000
                    ? 'text-[18px]'
                    : 'text-[22px]'
              } ${strongText}`}
            >
              <RollingTwoDigit
                value={stats.elapsed.days}
                padZero={false}
                className="text-[#DE2B54] dark:text-pink-200"
              />
              <span className="font-bold text-[#7A4E5A] dark:text-pink-200/80 leading-none ml-1">
                天
              </span>
            </div>
          ) : (
            <div
              className={`font-journal-display font-bold tracking-normal tabular-nums leading-none flex flex-wrap items-center justify-center ${
                isDesktopLayout
                  ? `${stats.calendar.years >= 1 ? 'text-[19px]' : 'text-[22px]'} gap-x-1.5`
                  : `${stats.calendar.years >= 1 ? 'text-[13px]' : 'text-[15px]'} gap-x-1`
              } ${strongText}`}
            >
              {stats.calendar.years >= 1 && (
                <span className="inline-flex items-center whitespace-nowrap">
                  <RollingTwoDigit
                    value={stats.calendar.years}
                    padZero={false}
                    className="text-[#DE2B54] dark:text-pink-200"
                  />
                  <span className="font-bold text-[#7A4E5A] dark:text-pink-200/80 leading-none ml-0.5">
                    年
                  </span>
                </span>
              )}
              <span className="inline-flex items-center whitespace-nowrap">
                <RollingTwoDigit
                  value={stats.calendar.months}
                  padZero={false}
                  className="text-[#DE2B54] dark:text-pink-200"
                />
                <span className="font-bold text-[#7A4E5A] dark:text-pink-200/80 leading-none ml-0.5">
                  个月
                </span>
              </span>
              <span className="inline-flex items-center whitespace-nowrap">
                <RollingTwoDigit
                  value={stats.calendar.days}
                  padZero={false}
                  className="text-[#DE2B54] dark:text-pink-200"
                />
                <span className="font-bold text-[#7A4E5A] dark:text-pink-200/80 leading-none ml-0.5">
                  天
                </span>
              </span>
            </div>
          )}

          <div
            className={`font-journal-display mt-2 w-full flex items-center justify-center whitespace-nowrap tabular-nums font-bold leading-none rounded-full border shadow-inner ${
              isDark
                ? 'bg-[#3A1B2C] border-pink-300/25 text-pink-100'
                : 'bg-[#FFE6EE] border-[#F8BDCE] text-[#DE2B54]'
            } ${
              isDesktopLayout
                ? 'py-1.5 px-3 text-[15px] gap-x-1'
                : 'py-1 px-1.5 text-[11px] gap-x-0.5'
            }`}
          >
            <Clock
              className={`${isDesktopLayout ? 'w-3.5 h-3.5 mr-0.5' : 'w-3 h-3'} shrink-0 opacity-80`}
            />
            <span className="inline-flex items-center">
              <RollingTwoDigit value={activeHours} />
              <span className="font-semibold opacity-85 leading-none ml-0.5">
                {isDesktopLayout ? '小时' : '时'}
              </span>
            </span>
            <span className="inline-flex items-center">
              <RollingTwoDigit value={activeMinutes} />
              <span className="font-semibold opacity-85 leading-none ml-0.5">分</span>
            </span>
            <span className="inline-flex items-center">
              <RollingTwoDigit value={activeSeconds} />
              <span className="font-semibold opacity-85 leading-none ml-0.5">秒</span>
            </span>
          </div>

          <span
            className={`hidden sm:block absolute -bottom-2.5 right-2 text-[10px] font-journal-display rotate-2 pointer-events-none select-none ${
              isDark ? 'text-pink-200/45' : 'text-[#C49B76]'
            }`}
          >
            Handmade with love ✎
          </span>
        </div>

        {/* 底部暖杏倒计时胶囊 + 玫瑰粉环形进度 */}
        <div
          className={`flex items-center justify-between gap-2 rounded-xl p-2.5 border ${
            isDark
              ? 'bg-[#361C2C]/75 border-pink-200/15'
              : 'bg-[#FAF3EC] border-[#EAD3C4]'
          }`}
        >
          <div className="min-w-0">
            <p
              className={`${
                isDesktopLayout ? 'text-xs' : 'text-[10px]'
              } flex items-center gap-1.5 truncate ${mutedText}`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#DE2B54] shrink-0" />
              <span className="truncate">距{anniversary.nextTitle}</span>
            </p>
            <p
              className={`font-journal-display ${
                isDesktopLayout ? 'text-sm' : 'text-xs'
              } font-bold tabular-nums whitespace-nowrap mt-0.5 ${strongText}`}
            >
              还有{' '}
              <span
                className={`${
                  isDesktopLayout ? 'text-lg' : 'text-sm'
                } font-black text-[#DE2B54] dark:text-pink-300`}
              >
                {stats.daysLeft}
              </span>{' '}
              天 ♡
            </p>
          </div>

          <div
            className="relative w-11 h-11 shrink-0 flex items-center justify-center"
            title={`当前纪念周期进度：已走过 ${stats.totalDays} 天，共 ${stats.totalDays + stats.daysLeft} 天`}
          >
            <svg className="w-11 h-11 -rotate-90" viewBox="0 0 48 48">
              <circle
                cx="24"
                cy="24"
                r={circleRadius}
                fill="none"
                stroke={isDark ? 'rgba(255,255,255,0.1)' : '#FFE0E9'}
                strokeWidth="4.5"
              />
              <circle
                cx="24"
                cy="24"
                r={circleRadius}
                fill="none"
                stroke="#DE2B54"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={circleCircumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-700"
              />
            </svg>
            <span className="absolute text-[9px] font-bold tabular-nums text-[#DE2B54] dark:text-pink-200">
              {Math.round(stats.progress * 100)}%
            </span>
          </div>
        </div>
      </div>

      {/* 恋爱时钟编辑弹窗（Portal 至 body，脱离卡片 backdrop-blur 包含块） */}
      {editing &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setEditing(false)}
            className="fixed inset-0 z-[60] bg-black/42 flex items-center justify-center p-4 overscroll-none"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="自定义恋爱时钟与纪念日"
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-sm rounded-[28px] border p-5 shadow-2xl ${glassCard}`}
            >
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="font-journal-display text-sm font-bold flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-rose-500" />
                自定义恋爱时钟与纪念日
              </h3>
              <button
                type="button"
                onClick={() => setEditing(false)}
                aria-label="关闭窗口"
                className={`p-1 rounded-full ${mutedText} hover:text-rose-500`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 显示模式切换（默认按天记录，可选按年月记录，持久化保存在本机） */}
            <div className="mb-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className={`text-xs font-medium ${mutedText}`}>时光显示方式</span>
                <span className={`text-[10px] ${mutedText}`}>本机自动记住偏好</span>
              </div>
              <div
                role="radiogroup"
                aria-label="恋爱时钟显示方式"
                className={`grid grid-cols-2 gap-1 p-1 rounded-full border ${
                  isDark
                    ? 'bg-[#22101B]/80 border-pink-200/18'
                    : 'bg-[#FFF3EE] border-[#EAD3C4]'
                }`}
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={displayMode === 'days'}
                  onClick={() => updateDisplayMode('days')}
                  className={`py-1.5 px-2.5 rounded-full text-xs font-semibold transition-all ${
                    displayMode === 'days'
                      ? 'bg-gradient-to-r from-[#F43F5E] to-[#EC4899] text-white shadow-xs'
                      : `${mutedText} hover:text-[#DE2B54]`
                  }`}
                >
                  按天记录（默认）
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={displayMode === 'calendar'}
                  onClick={() => updateDisplayMode('calendar')}
                  className={`py-1.5 px-2.5 rounded-full text-xs font-semibold transition-all ${
                    displayMode === 'calendar'
                      ? 'bg-gradient-to-r from-[#F43F5E] to-[#EC4899] text-white shadow-xs'
                      : `${mutedText} hover:text-[#DE2B54]`
                  }`}
                >
                  按年月记录
                </button>
              </div>
            </div>

            {/* 实时滚动效果预览条（统一数字与中文字号） */}
            <div
              className={`mb-4 p-3 rounded-2xl dashed-border-inner text-center ${
                isDark ? 'bg-[#22101B]/75' : 'bg-[#FFF9F2]'
              }`}
            >
              <div className={`text-[10px] mb-1 ${mutedText}`}>
                {displayMode === 'days'
                  ? '我们相爱了 · 按天记录预览'
                  : `我们相爱了 · 按年月记录预览（${stats.calendar.years >= 1 ? '已满1年' : '不满1年自动隐藏年'}）`}
              </div>
              <div className="font-journal-display text-[15px] font-bold text-[#DE2B54] dark:text-pink-200 tabular-nums tracking-tight leading-none inline-flex items-center justify-center flex-wrap gap-y-1">
                {displayMode === 'days' ? (
                  <span className="inline-flex items-center">
                    <RollingTwoDigit value={stats.elapsed.days} padZero={false} />
                    <span className="font-semibold ml-0.5 leading-none">天</span>
                  </span>
                ) : (
                  <>
                    {stats.calendar.years >= 1 && (
                      <span className="inline-flex items-center">
                        <RollingTwoDigit value={stats.calendar.years} padZero={false} />
                        <span className="font-semibold ml-0.5 leading-none">年</span>
                      </span>
                    )}
                    <span className="inline-flex items-center ml-0.5">
                      <RollingTwoDigit value={stats.calendar.months} padZero={false} />
                      <span className="font-semibold ml-0.5 leading-none">个月</span>
                    </span>
                    <span className="inline-flex items-center ml-0.5">
                      <RollingTwoDigit value={stats.calendar.days} padZero={false} />
                      <span className="font-semibold ml-0.5 leading-none">天</span>
                    </span>
                  </>
                )}
                <span className="w-1.5" />
                <span className="inline-flex items-center">
                  <RollingTwoDigit value={activeHours} />
                  <span className="font-semibold ml-0.5 leading-none">小时</span>
                </span>
                <span className="inline-flex items-center ml-0.5">
                  <RollingTwoDigit value={activeMinutes} />
                  <span className="font-semibold ml-0.5 leading-none">分</span>
                </span>
                <span className="inline-flex items-center ml-0.5">
                  <RollingTwoDigit value={activeSeconds} />
                  <span className="font-semibold ml-0.5 leading-none">秒</span>
                </span>
              </div>
            </div>

            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div>
                <label className={`block mb-1 ${mutedText}`}>在一起的日期与时间</label>
                <input
                  type="datetime-local"
                  step="1"
                  required
                  value={draft.startDateTime}
                  onChange={(e) => setDraft((prev) => ({ ...prev, startDateTime: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl border outline-none tabular-nums ${
                    isDark
                      ? 'bg-[#22101B]/75 border-pink-200/18 text-pink-50'
                      : 'bg-[#FFF5F0] border-[#E9D5C4] text-[#3D2430]'
                  }`}
                />
              </div>
              <div>
                <label className={`block mb-1 ${mutedText}`}>下一个重要纪念日</label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={draft.nextTitle}
                  onChange={(e) => setDraft((prev) => ({ ...prev, nextTitle: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl border outline-none ${
                    isDark
                      ? 'bg-[#22101B]/75 border-pink-200/18 text-pink-50'
                      : 'bg-[#FFF5F0] border-[#E9D5C4] text-[#3D2430]'
                  }`}
                />
              </div>
              <div>
                <label className={`block mb-1 ${mutedText}`}>纪念日日期</label>
                <input
                  type="date"
                  required
                  value={draft.nextDate}
                  onChange={(e) => setDraft((prev) => ({ ...prev, nextDate: e.target.value }))}
                  className={`w-full px-3 py-2 rounded-xl border outline-none tabular-nums ${
                    isDark
                      ? 'bg-[#22101B]/75 border-pink-200/18 text-pink-50'
                      : 'bg-[#FFF5F0] border-[#E9D5C4] text-[#3D2430]'
                  }`}
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full mt-2 py-2.5 rounded-full bg-gradient-to-r from-[#F43F5E] to-[#EC4899] text-white font-semibold active:scale-95 transition-transform disabled:opacity-60 shadow-sm"
              >
                {saving ? '保存中…' : '保存修改'}
              </button>
            </form>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

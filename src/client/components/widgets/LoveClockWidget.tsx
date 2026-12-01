import { useMemo, useState } from 'react';
import { Calendar, Edit3, Heart, X } from 'lucide-react';
import { RollingTwoDigit } from '../RollingClock';
import { computeCalendarDuration } from '../../lib/calendar';
import type { AnniversaryConfig } from '../../types';

interface LoveClockWidgetProps {
  anniversary: AnniversaryConfig;
  nowDate: Date;
  isDark: boolean;
  isDesktopLayout: boolean;
  onSave: (next: AnniversaryConfig) => Promise<void>;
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

  const glassCard = isDark
    ? 'bg-[#2A1523]/72 border-pink-200/15 shadow-[0_12px_36px_-10px_rgba(0,0,0,0.55)] text-pink-50'
    : 'bg-white/72 border-white/85 shadow-[0_12px_34px_-10px_rgba(244,63,94,0.14)] text-slate-800';
  const mutedText = isDark ? 'text-pink-200/60' : 'text-slate-500';
  const strongText = isDark ? 'text-pink-50' : 'text-slate-900';

  const activeConfig = editing ? draft : anniversary;

  const stats = useMemo(() => {
    const duration = computeCalendarDuration(activeConfig.startDateTime, nowDate);
    const today = new Date(nowDate);
    today.setHours(0, 0, 0, 0);
    const next = new Date(activeConfig.nextDate);
    next.setHours(0, 0, 0, 0);

    const daysLeft = Number.isNaN(next.getTime())
      ? 0
      : Math.max(0, Math.ceil((next.getTime() - today.getTime()) / 86400000));
    const yearCycle = 365;
    const progress = Math.min(1, Math.max(0.06, 1 - (daysLeft % yearCycle) / yearCycle));

    return {
      ...duration,
      daysLeft,
      progress
    };
  }, [activeConfig, nowDate]);

  const circleRadius = 26;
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
        className={`${isDesktopLayout ? 'col-span-4' : 'col-span-1'} ${glassCard} backdrop-blur-xl border rounded-[22px] p-4 flex flex-col justify-between cursor-pointer active:scale-[0.98] transition-all relative overflow-hidden group`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-wide text-rose-500 flex items-center gap-1">
            <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
            恋爱时钟
          </span>
          <Edit3
            className={`w-3.5 h-3.5 opacity-60 group-hover:opacity-100 transition-opacity ${mutedText}`}
          />
        </div>

        {/* 核心实时计时区：统一两位数补零 + 垂直滚动里程表（不满一年自动隐藏 XX年） */}
        <div className="my-2 space-y-1.5">
          <div
            className={`font-bold tracking-tight tabular-nums leading-none flex flex-wrap items-center gap-y-0.5 ${
              isDesktopLayout ? 'text-[17px]' : 'text-[14px]'
            } ${strongText}`}
          >
            {stats.years >= 1 && (
              <span className="inline-flex items-center">
                <RollingTwoDigit value={stats.years} />
                <span className="text-[11px] font-medium text-rose-500 mx-[1px] leading-none">
                  年
                </span>
              </span>
            )}
            <span className="inline-flex items-center">
              <RollingTwoDigit value={stats.months} />
              <span className="text-[11px] font-medium text-rose-500 mx-[1px] leading-none">
                月
              </span>
            </span>
            <span className="inline-flex items-center">
              <RollingTwoDigit value={stats.days} />
              <span className="text-[11px] font-medium text-rose-500 ml-[1px] leading-none">
                日
              </span>
            </span>
          </div>

          <div
            className={`inline-flex items-center tabular-nums font-semibold leading-none rounded-xl px-2 py-1 border ${
              isDark
                ? 'bg-rose-500/15 border-rose-400/20 text-pink-100'
                : 'bg-rose-50/90 border-rose-200/70 text-rose-600'
            } ${isDesktopLayout ? 'text-[13px]' : 'text-[11px]'}`}
          >
            <RollingTwoDigit value={stats.hours} />
            <span className="text-[10px] opacity-75 mx-[1px] leading-none">时</span>
            <RollingTwoDigit value={stats.minutes} />
            <span className="text-[10px] opacity-75 mx-[1px] leading-none">分</span>
            <RollingTwoDigit value={stats.seconds} className="text-rose-500 dark:text-rose-300" />
            <span className="text-[10px] opacity-75 ml-[1px] leading-none">秒</span>
          </div>
        </div>

        {/* 底部纪念日倒计时 + 玫瑰粉环形进度条 */}
        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-rose-200/25">
          <div className="min-w-0">
            <p className={`text-[10px] truncate ${mutedText}`}>距{anniversary.nextTitle}</p>
            <p className={`text-[11px] font-semibold tabular-nums ${strongText}`}>
              还有 <span className="text-rose-500">{stats.daysLeft}</span> 天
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
              {Math.round(stats.progress * 100)}%
            </span>
          </div>
        </div>
      </div>

      {/* 恋爱时钟编辑弹窗 */}
      {editing && (
        <div
          onClick={() => setEditing(false)}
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
                type="button"
                onClick={() => setEditing(false)}
                className={`p-1 rounded-full ${mutedText} hover:text-rose-500`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 实时滚动效果预览条 */}
            <div
              className={`mb-4 p-3 rounded-2xl border text-center ${
                isDark
                  ? 'bg-rose-500/12 border-rose-400/20'
                  : 'bg-gradient-to-r from-rose-50 via-pink-50 to-rose-50 border-rose-200/70'
              }`}
            >
              <div className={`text-[10px] mb-1 ${mutedText}`}>
                当前实时滚动效果（{stats.years >= 1 ? '已满1年 · 显示年' : '不满1年 · 自动隐藏年'}）
              </div>
              <div className="text-sm font-bold text-rose-500 tabular-nums tracking-tight leading-none inline-flex items-center justify-center flex-wrap gap-y-1">
                {stats.years >= 1 && (
                  <span className="inline-flex items-center">
                    <RollingTwoDigit value={stats.years} />
                    <span className="text-[11px] font-medium mx-[1px] leading-none">年</span>
                  </span>
                )}
                <span className="inline-flex items-center">
                  <RollingTwoDigit value={stats.months} />
                  <span className="text-[11px] font-medium mx-[1px] leading-none">月</span>
                </span>
                <span className="inline-flex items-center">
                  <RollingTwoDigit value={stats.days} />
                  <span className="text-[11px] font-medium mx-[1px] leading-none">日</span>
                </span>
                <span className="w-1" />
                <span className="inline-flex items-center">
                  <RollingTwoDigit value={stats.hours} />
                  <span className="text-[11px] font-medium mx-[1px] leading-none">时</span>
                </span>
                <span className="inline-flex items-center">
                  <RollingTwoDigit value={stats.minutes} />
                  <span className="text-[11px] font-medium mx-[1px] leading-none">分</span>
                </span>
                <span className="inline-flex items-center">
                  <RollingTwoDigit value={stats.seconds} />
                  <span className="text-[11px] font-medium ml-[1px] leading-none">秒</span>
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
                    isDark ? 'bg-black/25 border-pink-200/15' : 'bg-rose-50/50 border-rose-200'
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
                    isDark ? 'bg-black/25 border-pink-200/15' : 'bg-rose-50/50 border-rose-200'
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
                    isDark ? 'bg-black/25 border-pink-200/15' : 'bg-rose-50/50 border-rose-200'
                  }`}
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full mt-2 py-2.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-white font-semibold active:scale-95 transition-transform disabled:opacity-60"
              >
                {saving ? '保存中…' : '保存修改'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

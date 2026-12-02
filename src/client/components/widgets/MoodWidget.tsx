import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, X } from 'lucide-react';
import { formatRelativeTime } from '../../lib/calendar';
import { UserAvatar } from '../UserAvatar';
import type { MoodEntry, UserId, UserProfile } from '../../types';

const MOOD_PRESETS = [
  { emoji: '🐟', label: '摸鱼中' },
  { emoji: '🍲', label: '想吃火锅' },
  { emoji: '🧸', label: '求贴贴' },
  { emoji: '✨', label: '元气满满' },
  { emoji: '💭', label: '想你啦' },
  { emoji: '🎧', label: '在听歌' },
  { emoji: '🌙', label: '准备睡了' }
];

interface MoodWidgetProps {
  currentUser: UserId;
  users: Record<UserId, UserProfile>;
  moods: Record<UserId, MoodEntry>;
  nowMs: number;
  isDark: boolean;
  isDesktopLayout: boolean;
  onUpdateMood: (emoji: string, label: string) => Promise<void>;
  onHint: (msg: string) => void;
}

export function MoodWidget({
  currentUser,
  users,
  moods,
  nowMs,
  isDark,
  isDesktopLayout,
  onUpdateMood,
  onHint
}: MoodWidgetProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [customMoodInput, setCustomMoodInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [popoverStyle, setPopoverStyle] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);

  const updatePopoverPosition = useCallback(() => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const width = Math.min(Math.max(rect.width, 288), viewportW - 24);
    const left = Math.max(12, Math.min(rect.left, viewportW - width - 12));
    const estimatedH = 220;
    const top =
      rect.bottom + 8 + estimatedH > viewportH - 12 && rect.top - estimatedH - 8 > 12
        ? rect.top - estimatedH - 8
        : rect.bottom + 8;
    setPopoverStyle({ top, left, width });
  }, []);

  useEffect(() => {
    if (!pickerOpen) return;
    updatePopoverPosition();
    const onRelayout = () => updatePopoverPosition();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPickerOpen(false);
    };
    window.addEventListener('resize', onRelayout);
    window.addEventListener('scroll', onRelayout, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', onRelayout);
      window.removeEventListener('scroll', onRelayout, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [pickerOpen, updatePopoverPosition]);

  const glassCard = isDark
    ? 'bg-[#2A1523]/72 border-pink-200/15 shadow-[0_12px_36px_-10px_rgba(0,0,0,0.55)] text-pink-50'
    : 'bg-white/72 border-white/85 shadow-[0_12px_34px_-10px_rgba(244,63,94,0.14)] text-slate-800';
  const mutedText = isDark ? 'text-pink-200/60' : 'text-slate-500';
  const strongText = isDark ? 'text-pink-50' : 'text-slate-900';

  const handleSelect = async (emoji: string, label: string) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onUpdateMood(emoji, label);
      setPickerOpen(false);
      setCustomMoodInput('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      ref={cardRef}
      className={`${isDesktopLayout ? 'col-span-4' : 'col-span-1'} ${glassCard} backdrop-blur-xl border rounded-[22px] p-4 flex flex-col justify-between relative`}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold tracking-wide text-pink-500 flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5" />
          双人心情
        </span>
        <span className={`text-[10px] ${mutedText}`}>点自己切换</span>
      </div>

      <div className={`grid grid-cols-2 my-auto ${isDesktopLayout ? 'gap-3 pt-2' : 'gap-1.5 pt-2'}`}>
        {(['A', 'B'] as UserId[]).map((uid) => {
          const user = users[uid];
          const mood = moods[uid];
          const isMe = currentUser === uid;
          return (
            <button
              key={uid}
              type="button"
              onClick={() => {
                if (isMe) {
                  setPickerOpen((v) => !v);
                } else {
                  onHint(`${user.name}的心情由 TA 自己更新哦`);
                }
              }}
              className={`flex flex-col items-center rounded-2xl transition-all ${
                isDesktopLayout ? 'px-2.5 py-3' : 'px-1.5 py-2'
              } ${
                isMe
                  ? isDark
                    ? 'bg-pink-500/15 ring-1 ring-pink-400/40 active:scale-95 cursor-pointer'
                    : 'bg-rose-50/90 ring-1 ring-rose-300/60 active:scale-95 cursor-pointer'
                  : 'opacity-90 cursor-default'
              }`}
            >
              <span
                className={`${
                  isDesktopLayout ? 'text-sm' : 'text-xs'
                } font-bold tracking-wide mb-2 truncate max-w-full ${strongText}`}
              >
                {user.name}
              </span>
              <div className="relative">
                {isMe && (
                  <span className="absolute -inset-1 rounded-full bg-rose-400/35 animate-ping-slow" />
                )}
                <UserAvatar
                  user={user}
                  className={`relative shadow-md border-2 ${
                    isDark ? 'border-pink-200/30' : 'border-white/90'
                  } ${isDesktopLayout ? 'w-16 h-16' : 'w-12 h-12'}`}
                  textClassName={`text-white font-semibold ${
                    isDesktopLayout ? 'text-xl' : 'text-base'
                  }`}
                />
                <span
                  className={`absolute -bottom-0.5 -right-0.5 rounded-full flex items-center justify-center shadow ${
                    isDesktopLayout ? 'w-6 h-6 text-xs' : 'w-5 h-5 text-[11px]'
                  } ${isDark ? 'bg-[#2A1523]' : 'bg-white'}`}
                >
                  {mood.emoji}
                </span>
              </div>
              <span
                className={`${
                  isDesktopLayout ? 'text-xs' : 'text-[11px]'
                } font-semibold mt-2 truncate max-w-full ${strongText}`}
              >
                {mood.label}
              </span>
              <span className={`text-[10px] mt-0.5 tabular-nums truncate max-w-full ${mutedText}`}>
                {formatRelativeTime(mood.updatedAt, nowMs)}
              </span>
            </button>
          );
        })}
      </div>

      {/* 胶囊心情选择器浮层（通过 Portal 挂载到 body，彻底规避同级毛玻璃卡片的 stacking context 遮挡） */}
      {pickerOpen &&
        popoverStyle &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              onClick={() => setPickerOpen(false)}
              className="fixed inset-0 z-[69]"
              aria-hidden="true"
            />
            <div
              style={{
                top: `${popoverStyle.top}px`,
                left: `${popoverStyle.left}px`,
                width: `${popoverStyle.width}px`
              }}
              className={`fixed z-[70] p-3.5 rounded-[22px] border backdrop-blur-2xl shadow-2xl animate-fade-in ${
                isDark
                  ? 'bg-[#2C1625]/96 border-pink-200/20 text-pink-50'
                  : 'bg-white/96 border-rose-100 text-slate-800'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className={`text-xs font-semibold ${strongText}`}>
                  更新「{users[currentUser].name}」的心情
                </span>
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  className={`p-1 rounded-full ${mutedText} hover:text-rose-500`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {MOOD_PRESETS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSelect(item.emoji, item.label)}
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
                  void handleSelect('🌸', customMoodInput.trim().slice(0, 12));
                }}
                className="flex gap-1.5"
              >
                <input
                  value={customMoodInput}
                  onChange={(e) => setCustomMoodInput(e.target.value)}
                  placeholder="自定义状态…"
                  maxLength={12}
                  className={`flex-1 min-w-0 text-xs px-3 py-1.5 rounded-full border outline-none ${
                    isDark
                      ? 'bg-black/25 border-pink-200/15 text-pink-50 placeholder:text-pink-200/40'
                      : 'bg-rose-50/50 border-rose-200/70 text-slate-800'
                  }`}
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-rose-500 text-white active:scale-95 transition-transform disabled:opacity-60"
                >
                  同步
                </button>
              </form>
            </div>
          </>,
          document.body
        )}
    </div>
  );
}

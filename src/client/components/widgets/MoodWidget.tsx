import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Edit3, Pencil, Plus, RotateCcw, Smile, Trash2, X } from 'lucide-react';
import { formatRelativeTime } from '../../lib/calendar';
import { useMinuteClock } from '../../lib/useClock';
import { registerOverlayBack } from '../../lib/overlayBack';
import { UserAvatar } from '../UserAvatar';
import type { MoodEntry, MoodPresetItem, UserId, UserProfile } from '../../types';

const DEFAULT_MOOD_PRESETS: MoodPresetItem[] = [
  { id: 'mood-moyu', emoji: '🐟', label: '摸鱼中' },
  { id: 'mood-hotpot', emoji: '🍲', label: '想吃火锅' },
  { id: 'mood-cuddle', emoji: '🧸', label: '求贴贴' },
  { id: 'mood-energy', emoji: '✨', label: '元气满满' },
  { id: 'mood-miss', emoji: '💭', label: '想你啦' },
  { id: 'mood-music', emoji: '🎧', label: '在听歌' },
  { id: 'mood-sleep', emoji: '🌙', label: '准备睡了' }
];

interface MoodWidgetProps {
  currentUser: UserId;
  users: Record<UserId, UserProfile>;
  moods: Record<UserId, MoodEntry>;
  moodPresets: MoodPresetItem[];
  isDark: boolean;
  isDesktopLayout: boolean;
  paused?: boolean;
  onUpdateMood: (emoji: string, label: string) => Promise<void>;
  onSaveMoodPresets: (presets: MoodPresetItem[]) => Promise<void>;
  onHint: (msg: string) => void;
}

export const MoodWidget = memo(function MoodWidget({
  currentUser,
  users,
  moods,
  moodPresets,
  isDark,
  isDesktopLayout,
  paused = false,
  onUpdateMood,
  onSaveMoodPresets,
  onHint
}: MoodWidgetProps) {
  const nowMs = useMinuteClock(!paused);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [customMoodInput, setCustomMoodInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [editingPresets, setEditingPresets] = useState(false);
  const [draftPresets, setDraftPresets] = useState<MoodPresetItem[]>([]);
  const [newEmoji, setNewEmoji] = useState('🌸');
  const [newLabel, setNewLabel] = useState('');
  const [savingPresets, setSavingPresets] = useState(false);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const [popoverStyle, setPopoverStyle] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);

  const activePresets = moodPresets.length > 0 ? moodPresets : DEFAULT_MOOD_PRESETS;

  const updatePopoverPosition = useCallback(() => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const width = Math.min(Math.max(rect.width, 304), viewportW - 24);
    const left = Math.max(12, Math.min(rect.left, viewportW - width - 12));
    const estimatedH = editingPresets ? 340 : 230;
    const top =
      rect.bottom + 8 + estimatedH > viewportH - 12 && rect.top - estimatedH - 8 > 12
        ? Math.max(12, rect.top - estimatedH - 8)
        : Math.min(rect.bottom + 8, Math.max(12, viewportH - estimatedH - 12));
    setPopoverStyle({ top, left, width });
  }, [editingPresets]);

  const closePicker = useCallback(() => {
    setPickerOpen(false);
    setEditingPresets(false);
  }, []);

  useEffect(() => {
    if (!pickerOpen) return;
    updatePopoverPosition();
    const unregisterBack = registerOverlayBack(closePicker);
    const onRelayout = () => updatePopoverPosition();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePicker();
    };
    window.addEventListener('resize', onRelayout, { passive: true });
    window.addEventListener('scroll', onRelayout, { capture: true, passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      unregisterBack();
      window.removeEventListener('resize', onRelayout);
      window.removeEventListener('scroll', onRelayout, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [pickerOpen, editingPresets, updatePopoverPosition, closePicker]);

  const glassCard = isDark ? 'journal-card-dark' : 'journal-card-light';
  const mutedText = isDark ? 'text-pink-200/65' : 'text-[#7D5C6B]';
  const strongText = isDark ? 'text-[#FFF1F6]' : 'text-[#3D2430]';

  const handleSelect = async (emoji: string, label: string) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onUpdateMood(emoji, label);
      closePicker();
      setCustomMoodInput('');
    } finally {
      setSubmitting(false);
    }
  };

  const enterEditMode = () => {
    setDraftPresets(activePresets.map((item) => ({ ...item })));
    setNewEmoji('🌸');
    setNewLabel('');
    setEditingPresets(true);
  };

  const handleDraftChange = (id: string, field: 'emoji' | 'label', value: string) => {
    setDraftPresets((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleDeleteDraft = (id: string) => {
    setDraftPresets((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleAddDraft = () => {
    const trimmedLabel = newLabel.trim().slice(0, 12);
    if (!trimmedLabel) {
      onHint('请先输入候选心情名称');
      return;
    }
    if (draftPresets.length >= 16) {
      onHint('最多保留 16 个候选心情哦');
      return;
    }
    const trimmedEmoji = newEmoji.trim().slice(0, 16) || '🌸';
    const nextId = `mood-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    setDraftPresets((prev) => [...prev, { id: nextId, emoji: trimmedEmoji, label: trimmedLabel }]);
    setNewEmoji('🌸');
    setNewLabel('');
  };

  const handleSavePresets = async () => {
    if (savingPresets) return;
    const cleaned = draftPresets.map((item) => ({
      id: item.id,
      emoji: item.emoji.trim().slice(0, 16) || '🌸',
      label: item.label.trim().slice(0, 12)
    }));

    if (cleaned.some((item) => !item.label)) {
      onHint('候选项的文字不能为空哦');
      return;
    }
    if (cleaned.length === 0) {
      onHint('至少保留 1 个候选心情');
      return;
    }

    setSavingPresets(true);
    try {
      await onSaveMoodPresets(cleaned);
      setEditingPresets(false);
    } catch {
      // 错误提示由上层负责展示
    } finally {
      setSavingPresets(false);
    }
  };

  const inputCls = isDark
    ? 'bg-[#22101B]/75 border-pink-200/18 text-[#FFF1F6] placeholder:text-pink-200/40'
    : 'bg-[#FFF5F0]/90 border-[#E9D5C4] text-[#3D2430] placeholder:text-[#9D7B8A]';

  return (
    <div
      ref={cardRef}
      className={`${isDesktopLayout ? 'col-span-4' : 'col-span-1'} ${glassCard} md:backdrop-blur-sm border rounded-2xl ${
        isDesktopLayout ? 'p-4' : 'px-3 py-4'
      } flex flex-col gap-3 relative overflow-visible`}
    >
      <span className="washi-tape washi-peach washi-gingham !left-auto !right-6 !translate-x-0 !rotate-2">
        DAILY MOOD TAPE
      </span>

      <div className="flex items-center justify-between gap-2 pt-1 shrink-0">
        <span
          className={`font-journal-display ${
            isDesktopLayout ? 'text-[15px]' : 'text-xs'
          } font-bold tracking-tight flex items-center gap-1.5 ${strongText}`}
        >
          <Smile className="w-4 h-4 text-[#DE2B54] shrink-0" />
          双人心情
        </span>
        <span
          className={`text-[10px] font-medium px-2 py-0.5 rounded-md border border-dashed ${
            isDark
              ? 'bg-pink-500/12 border-pink-300/25 text-pink-200'
              : 'bg-[#FFF2F6] border-[#F7C6D5] text-[#8C6070]'
          }`}
        >
          ✿ 同步心动时刻
        </span>
      </div>

      <div className={`grid grid-cols-2 flex-1 ${isDesktopLayout ? 'gap-2.5' : 'gap-1.5'}`}>
        {(['A', 'B'] as UserId[]).map((uid) => {
          const user = users[uid];
          const mood = moods[uid];
          const isMe = currentUser === uid;
          const isA = uid === 'A';
          return (
            <button
              key={uid}
              type="button"
              aria-label={
                isMe
                  ? `更新我的心情（当前：${mood.emoji} ${mood.label}）`
                  : `${user.name}当前心情：${mood.emoji} ${mood.label}`
              }
              aria-haspopup={isMe ? 'dialog' : undefined}
              aria-expanded={isMe ? pickerOpen : undefined}
              title={isMe ? '轻点更新我的今日心情' : `${user.name}的心情由 TA 自己更新哦`}
              onClick={() => {
                if (isMe) {
                  setPickerOpen((v) => {
                    if (v) setEditingPresets(false);
                    return !v;
                  });
                } else {
                  onHint(`${user.name}的心情由 TA 自己更新哦`);
                }
              }}
              className={`group h-full min-w-0 flex flex-col items-center rounded-xl border text-center relative overflow-hidden transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DE2B54]/60 ${
                isDesktopLayout ? 'px-3 py-3.5' : 'px-1 py-3'
              } ${
                isA
                  ? isDark
                    ? 'bg-pink-500/10 border-pink-300/25'
                    : 'bg-[#FFF6F9] border-[#F7CDD9]'
                  : isDark
                    ? 'bg-amber-950/20 border-pink-200/18'
                    : 'bg-[#FAF5EE] border-[#E9D5C4]'
              } ${
                isMe
                  ? isDark
                    ? 'cursor-pointer hover:-translate-y-0.5 hover:border-pink-300/50 active:scale-[0.98]'
                    : 'cursor-pointer hover:-translate-y-0.5 hover:border-[#DE2B54]/45 hover:shadow-xs active:scale-[0.98]'
                  : 'cursor-default'
              }`}
            >
              {/* 变体二照片角贴纸装饰 */}
              {isA ? (
                <span
                  className="corner-photo-tab top-0 left-0 border-t-[13px] border-l-[13px] border-t-[#F9A8BD] border-l-[#F9A8BD] border-b-[13px] border-b-transparent border-r-[13px] border-r-transparent"
                  aria-hidden="true"
                />
              ) : (
                <span
                  className="corner-photo-tab top-0 right-0 border-t-[13px] border-r-[13px] border-t-[#E6C6B0] border-r-[#E6C6B0] border-b-[13px] border-b-transparent border-l-[13px] border-l-transparent"
                  aria-hidden="true"
                />
              )}

              {/* 本人子卡片轻提示图标，标明可直接轻点编辑 */}
              {isMe && (
                <span
                  aria-hidden="true"
                  className={`absolute top-1.5 ${isA ? 'right-1.5' : 'left-1.5'} inline-flex items-center justify-center rounded-full p-0.5 transition-opacity opacity-55 group-hover:opacity-100 ${
                    isDark ? 'text-pink-200' : 'text-[#DE2B54]'
                  }`}
                >
                  <Edit3 className={isDesktopLayout ? 'w-3 h-3' : 'w-2.5 h-2.5'} />
                </span>
              )}

              <span
                className={`font-journal-display ${
                  isDesktopLayout ? 'text-sm mb-2.5' : 'text-xs mb-2'
                } font-bold tracking-wide px-3 truncate max-w-full shrink-0 ${strongText}`}
              >
                {user.name}
              </span>

              <div className="relative shrink-0">
                {isMe && (
                  <span className="absolute -inset-1 rounded-full bg-rose-400/25 animate-ping-slow bg-anim-pausable" />
                )}
                <UserAvatar
                  user={user}
                  className={`relative shadow-xs border-2 ${
                    isA
                      ? isDark
                        ? 'border-pink-300/40'
                        : 'border-[#FBB2C5]'
                      : isDark
                        ? 'border-amber-200/30'
                        : 'border-[#ECC8AF]'
                  } ${isDesktopLayout ? 'w-[60px] h-[60px]' : 'w-12 h-12'}`}
                  textClassName={`text-white font-semibold ${
                    isDesktopLayout ? 'text-lg' : 'text-sm'
                  }`}
                />
                <span
                  className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#10B981] border-2 border-white"
                  aria-hidden="true"
                />
              </div>

              {/* 两行贴纸胶囊：Emoji 居中，状态文字完整自然换行居中展示并承接释放的垂直空间 */}
              <div
                className={`w-full flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed shadow-2xs ${
                  isDesktopLayout
                    ? 'mt-3 px-2 py-2.5 min-h-[64px] gap-1'
                    : 'mt-2.5 px-1 py-2 min-h-[58px] gap-1'
                } ${
                  isDark
                    ? 'bg-[#22101B]/85 border-pink-300/35 text-[#FFF1F6]'
                    : isA
                      ? 'bg-[#FFEAF1] border-[#F43F5E]/55 text-[#C81E4A]'
                      : 'bg-[#F4E6DC] border-[#BA8674]/75 text-[#6D3F52]'
                }`}
              >
                <span
                  className={`${isDesktopLayout ? 'text-lg' : 'text-base'} leading-none shrink-0 drop-shadow-[0_1px_1.5px_rgba(61,36,48,0.34)]`}
                  aria-hidden="true"
                >
                  {mood.emoji}
                </span>
                <span
                  className={`font-journal-display ${
                    isDesktopLayout ? 'text-xs' : 'text-[11px]'
                  } font-bold w-full text-center whitespace-normal break-words [overflow-wrap:anywhere] text-balance leading-[1.3]`}
                >
                  {mood.label}
                </span>
              </div>

              <span className={`text-[10px] mt-2 shrink-0 tabular-nums truncate max-w-full ${mutedText}`}>
                {formatRelativeTime(mood.updatedAt, nowMs)}
              </span>
            </button>
          );
        })}
      </div>

      {/* 胶囊心情选择器浮层（通过 Portal 挂载到 body，支持直接编辑候选内容） */}
      {pickerOpen &&
        popoverStyle &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              onClick={closePicker}
              className="fixed inset-0 z-[69]"
              aria-hidden="true"
            />
            <div
              role="dialog"
              aria-label={
                editingPresets
                  ? '编辑心情候选'
                  : `更新「${users[currentUser].name}」的心情`
              }
              style={{
                top: `${popoverStyle.top}px`,
                left: `${popoverStyle.left}px`,
                width: `${popoverStyle.width}px`
              }}
              className={`fixed z-[70] p-3.5 rounded-[24px] border shadow-2xl animate-fade-in ${
                isDark ? 'journal-card-dark' : 'journal-card-light'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className={`font-journal-display text-xs font-bold truncate ${strongText}`}>
                  {editingPresets
                    ? '编辑心情候选'
                    : `更新「${users[currentUser].name}」的心情`}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {editingPresets ? (
                    <button
                      type="button"
                      disabled={savingPresets}
                      onClick={() => setEditingPresets(false)}
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium transition-colors ${
                        isDark
                          ? 'bg-white/10 text-pink-200 hover:bg-white/15'
                          : 'bg-[#FFF0F4] text-[#DE2B54] hover:bg-[#FFE3EC]'
                      }`}
                    >
                      取消
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={enterEditMode}
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                        isDark
                          ? 'bg-white/10 text-pink-200 hover:bg-white/15'
                          : 'bg-[#FFF0F4] text-[#DE2B54] hover:bg-[#FFE3EC]'
                      }`}
                    >
                      <Pencil className="w-3 h-3" />
                      编辑候选
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={closePicker}
                    aria-label="关闭心情选择器"
                    className={`p-1 rounded-full ${mutedText} hover:text-rose-500`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {editingPresets ? (
                <div className="space-y-2">
                  <div className="max-h-[240px] overflow-y-auto space-y-1.5 pr-0.5 custom-scroll">
                    {draftPresets.map((item) => (
                      <div key={item.id} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={item.emoji}
                          onChange={(e) => handleDraftChange(item.id, 'emoji', e.target.value)}
                          maxLength={8}
                          aria-label="心情表情"
                          className={`w-10 shrink-0 text-center text-sm py-1 rounded-xl border outline-none ${inputCls}`}
                        />
                        <input
                          type="text"
                          value={item.label}
                          onChange={(e) => handleDraftChange(item.id, 'label', e.target.value)}
                          maxLength={12}
                          placeholder="输入心情名称"
                          aria-label="心情名称"
                          className={`flex-1 min-w-0 text-xs px-2.5 py-1 rounded-xl border outline-none ${inputCls}`}
                        />
                        <button
                          type="button"
                          disabled={draftPresets.length <= 1 || savingPresets}
                          onClick={() => handleDeleteDraft(item.id)}
                          aria-label="删除该候选项"
                          className={`p-1.5 rounded-xl transition-colors disabled:opacity-30 ${
                            isDark
                              ? 'text-pink-200/70 hover:bg-rose-500/20 hover:text-rose-300'
                              : 'text-slate-400 hover:bg-rose-50 hover:text-rose-500'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {draftPresets.length < 16 && (
                    <div className="flex items-center gap-1.5 pt-1.5 border-t border-dashed border-rose-200/40">
                      <input
                        type="text"
                        value={newEmoji}
                        onChange={(e) => setNewEmoji(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddDraft();
                          }
                        }}
                        maxLength={8}
                        aria-label="新候选项表情"
                        className={`w-10 shrink-0 text-center text-sm py-1 rounded-xl border outline-none ${inputCls}`}
                      />
                      <input
                        type="text"
                        value={newLabel}
                        onChange={(e) => setNewLabel(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddDraft();
                          }
                        }}
                        maxLength={12}
                        placeholder="新增候选心情…"
                        aria-label="新候选项名称"
                        className={`flex-1 min-w-0 text-xs px-2.5 py-1 rounded-xl border outline-none ${inputCls}`}
                      />
                      <button
                        type="button"
                        disabled={savingPresets}
                        onClick={handleAddDraft}
                        className={`px-2.5 py-1 rounded-xl text-xs font-medium inline-flex items-center gap-0.5 shrink-0 active:scale-95 transition-transform ${
                          isDark
                            ? 'bg-pink-500/25 text-pink-100 hover:bg-pink-500/35'
                            : 'bg-[#FFE4EC] text-[#DE2B54] hover:bg-[#FFD3E0]'
                        }`}
                      >
                        <Plus className="w-3 h-3" />
                        添加
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      disabled={savingPresets}
                      onClick={() =>
                        setDraftPresets(DEFAULT_MOOD_PRESETS.map((item) => ({ ...item })))
                      }
                      className={`text-[11px] inline-flex items-center gap-1 transition-colors ${mutedText} hover:text-rose-500`}
                    >
                      <RotateCcw className="w-3 h-3" />
                      恢复默认
                    </button>
                    <button
                      type="button"
                      disabled={savingPresets}
                      onClick={() => void handleSavePresets()}
                      className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#DE2B54] text-white active:scale-95 transition-transform disabled:opacity-60"
                    >
                      {savingPresets ? '保存中…' : '保存候选'}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap gap-1.5 mb-2.5">
                    {activePresets.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        disabled={submitting}
                        onClick={() => handleSelect(item.emoji, item.label)}
                        className={`px-2.5 py-1 rounded-full text-xs flex items-center gap-1 border border-dashed transition-all active:scale-95 ${
                          isDark
                            ? 'bg-white/10 border-pink-200/20 hover:bg-rose-500/30 text-pink-50'
                            : 'bg-[#FFF5F8] border-[#F7C6D5] hover:bg-[#FFE4EC] text-[#3D2430]'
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
                      className={`flex-1 min-w-0 text-xs px-3 py-1.5 rounded-full border outline-none ${inputCls}`}
                    />
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#DE2B54] text-white active:scale-95 transition-transform disabled:opacity-60"
                    >
                      同步
                    </button>
                  </form>
                </>
              )}
            </div>
          </>,
          document.body
        )}
    </div>
  );
});

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Pencil, Plus, RotateCcw, Sparkles, Trash2, X } from 'lucide-react';
import { lockBodyScroll, registerOverlayBack } from '../lib/overlayBack';
import type { HeaderSloganItem, UserId, UserProfile } from '../types';

export const DEFAULT_HEADER_SLOGANS: HeaderSloganItem[] = [
  { id: 'slogan-1', text: '有事好好说，情绪来了先抱抱再讲道理' },
  { id: 'slogan-2', text: '多看彼此的好，少计较一时的对错' },
  { id: 'slogan-3', text: '遇事站在一边，共同面对问题而不是彼此' },
  { id: 'slogan-4', text: '好好说话，就是给彼此最温柔的偏爱' },
  { id: 'slogan-5', text: '倾听比急着反驳更接近一颗心' },
  { id: 'slogan-6', text: '小事不较真，大事共商量，日子才长久' },
  { id: 'slogan-7', text: '别让一时的气话，伤了最爱你的人' },
  { id: 'slogan-8', text: '相爱是并肩同行，也是给彼此留一点温柔' },
  { id: 'slogan-9', text: '多一句谢谢和夸奖，爱意就会悄悄发芽' },
  { id: 'slogan-10', text: '吵架不过夜，委屈当面说，拥抱最解气' },
  { id: 'slogan-11', text: '懂比爱更难得，愿我们始终愿意了解彼此' },
  { id: 'slogan-12', text: '慢一点发脾气，快一点牵起对方的手' },
  { id: 'slogan-13', text: '凡事有交代，件件有着落，事事有回应' },
  { id: 'slogan-14', text: '最好的相处，是久处不厌，闲谈不烦' }
];

const HOLD_MS = 6000;
const TRANSITION_MS = 520;
const MAX_SLOGAN_LENGTH = 60;
const MAX_SLOGANS = 40;

function cleanSloganText(raw: string): string {
  const lines = raw
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean);
  if (lines.length === 0) return '';
  const joined = lines.length > 1 ? `${lines[0]}\n${lines.slice(1).join(' ')}` : lines[0];
  return joined.slice(0, MAX_SLOGAN_LENGTH).trim();
}

interface CoupleSloganTickerProps {
  slogans: HeaderSloganItem[];
  users: Record<UserId, UserProfile>;
  currentUser: UserId;
  isDark: boolean;
  variant?: 'mobile' | 'desktop';
  paused?: boolean;
  className?: string;
  onAddSlogan: (text: string) => Promise<void>;
  onSaveSlogans: (slogans: HeaderSloganItem[]) => Promise<void>;
  onHint: (msg: string) => void;
}

export const CoupleSloganTicker = memo(function CoupleSloganTicker({
  slogans,
  users,
  currentUser,
  isDark,
  variant = 'mobile',
  paused = false,
  className = '',
  onAddSlogan,
  onSaveSlogans,
  onHint
}: CoupleSloganTickerProps) {
  const activeSlogans = useMemo(
    () => (slogans.length > 0 ? slogans : DEFAULT_HEADER_SLOGANS),
    [slogans]
  );

  const [currIndex, setCurrIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState<number | null>(null);
  const [tickKey, setTickKey] = useState(0);
  const clearPrevTimerRef = useRef<number | null>(null);
  const prevFirstIdRef = useRef<string>(activeSlogans[0]?.id ?? '');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingList, setEditingList] = useState(false);
  const [newText, setNewText] = useState('');
  const [submittingNew, setSubmittingNew] = useState(false);
  const [draftList, setDraftList] = useState<HeaderSloganItem[]>([]);
  const [savingList, setSavingList] = useState(false);

  const safeCurrIndex = activeSlogans.length > 0 ? currIndex % activeSlogans.length : 0;
  const currentSlogan = activeSlogans[safeCurrIndex] ?? DEFAULT_HEADER_SLOGANS[0];

  // 新增置顶自定义句子时自动切换至首条即时展示，并保证索引不越界
  useEffect(() => {
    const firstId = activeSlogans[0]?.id ?? '';
    if (firstId && firstId !== prevFirstIdRef.current) {
      prevFirstIdRef.current = firstId;
      setCurrIndex(0);
      setPrevIndex(null);
      setTickKey((k) => k + 1);
      return;
    }
    if (currIndex >= activeSlogans.length) {
      setCurrIndex(0);
      setPrevIndex(null);
    }
  }, [activeSlogans, currIndex]);

  const switchToIndex = useCallback(
    (nextIndex: number) => {
      if (activeSlogans.length <= 1) return;
      const target = ((nextIndex % activeSlogans.length) + activeSlogans.length) % activeSlogans.length;
      setCurrIndex((curr) => {
        const normalizedCurr = curr % activeSlogans.length;
        if (normalizedCurr === target) return target;
        setPrevIndex(normalizedCurr);
        return target;
      });
      setTickKey((k) => k + 1);
      if (clearPrevTimerRef.current !== null) {
        window.clearTimeout(clearPrevTimerRef.current);
      }
      clearPrevTimerRef.current = window.setTimeout(() => {
        setPrevIndex(null);
        clearPrevTimerRef.current = null;
      }, TRANSITION_MS);
    },
    [activeSlogans.length]
  );

  const advance = useCallback(() => {
    if (activeSlogans.length <= 1) return;
    setCurrIndex((curr) => {
      const normalizedCurr = curr % activeSlogans.length;
      setPrevIndex(normalizedCurr);
      return (normalizedCurr + 1) % activeSlogans.length;
    });
    setTickKey((k) => k + 1);
    if (clearPrevTimerRef.current !== null) {
      window.clearTimeout(clearPrevTimerRef.current);
    }
    clearPrevTimerRef.current = window.setTimeout(() => {
      setPrevIndex(null);
      clearPrevTimerRef.current = null;
    }, TRANSITION_MS);
  }, [activeSlogans.length]);

  useEffect(() => {
    if (activeSlogans.length <= 1 || modalOpen || paused) return;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let holdTimer: number | null = null;
    const startInterval = () => {
      if (holdTimer !== null) window.clearInterval(holdTimer);
      if (document.visibilityState === 'hidden') return;
      holdTimer = window.setInterval(advance, HOLD_MS);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (holdTimer !== null) {
          window.clearInterval(holdTimer);
          holdTimer = null;
        }
      } else {
        startInterval();
      }
    };

    startInterval();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (holdTimer !== null) window.clearInterval(holdTimer);
      if (clearPrevTimerRef.current !== null) {
        window.clearTimeout(clearPrevTimerRef.current);
      }
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [advance, activeSlogans.length, modalOpen, paused]);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setEditingList(false);
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const releaseScroll = lockBodyScroll();
    const unregisterBack = registerOverlayBack(closeModal);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeModal();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      unregisterBack();
      releaseScroll();
    };
  }, [modalOpen, closeModal]);

  const enterEditMode = () => {
    setDraftList(activeSlogans.map((item) => ({ ...item })));
    setEditingList(true);
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingNew) return;
    const cleaned = cleanSloganText(newText);
    if (!cleaned) {
      onHint('先写一句想挂在开头的话吧 ✨');
      return;
    }
    setSubmittingNew(true);
    try {
      await onAddSlogan(cleaned);
      setNewText('');
      setCurrIndex(0);
      setPrevIndex(null);
      closeModal();
    } catch {
      // 错误提示由上层统一处理
    } finally {
      setSubmittingNew(false);
    }
  };

  const handleDraftChange = (id: string, value: string) => {
    setDraftList((prev) =>
      prev.map((item) => (item.id === id ? { ...item, text: value } : item))
    );
  };

  const handleDeleteDraft = (id: string) => {
    setDraftList((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleAddDraftRow = () => {
    if (draftList.length >= MAX_SLOGANS) {
      onHint(`最多保留 ${MAX_SLOGANS} 条句子哦`);
      return;
    }
    const nextId = `slogan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    setDraftList((prev) => [{ id: nextId, text: '', author: currentUser }, ...prev]);
  };

  const handleSaveList = async () => {
    if (savingList) return;
    const cleaned = draftList.map((item) => ({
      ...item,
      text: cleanSloganText(item.text)
    }));
    if (cleaned.some((item) => !item.text)) {
      onHint('句子内容不能为空哦');
      return;
    }
    if (cleaned.length === 0) {
      onHint('至少保留 1 条句子');
      return;
    }
    setSavingList(true);
    try {
      await onSaveSlogans(cleaned);
      setEditingList(false);
    } catch {
      // 错误提示由上层统一处理
    } finally {
      setSavingList(false);
    }
  };

  const isMobile = variant === 'mobile';
  const strongText = isDark ? 'text-[#FFF1F6]' : 'text-[#3D2430]';
  const mutedText = isDark ? 'text-pink-200/65' : 'text-[#7D5C6B]';
  const inputCls = isDark
    ? 'bg-[#22101B]/80 border-pink-200/20 text-[#FFF1F6] placeholder:text-pink-200/40'
    : 'bg-[#FFF5F0]/90 border-[#E9D5C4] text-[#3D2430] placeholder:text-[#9D7B8A]';

  const prevSlogan =
    prevIndex !== null && prevIndex >= 0 && prevIndex < activeSlogans.length
      ? activeSlogans[prevIndex]
      : null;

  return (
    <>
      <div
        className={`flex items-center gap-2.5 min-w-0 ${
          isMobile
            ? `w-full rounded-2xl border border-dashed px-3.5 py-2.5 transition-colors ${
                isDark
                  ? 'bg-[#2E1826]/90 border-pink-200/22 shadow-[0_8px_22px_-12px_rgba(0,0,0,0.55)]'
                  : 'bg-[#FFFDF9]/92 border-[#EFC3D3] shadow-[0_8px_20px_-12px_rgba(154,66,102,0.22)]'
              }`
            : `flex-1 px-3 py-1.5 rounded-xl border border-dashed ${
                isDark
                  ? 'bg-[#22101B]/65 border-pink-200/20'
                  : 'bg-[#FFF6F0] border-[#F3CDB8]'
              }`
        } ${className}`}
      >
        <button
          type="button"
          onClick={advance}
          title="轻点切换下一句"
          className={`group flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer select-none transition-colors ${
            isDark
              ? 'text-pink-100/92 hover:text-white'
              : 'text-[#B4325E] hover:text-rose-600'
          }`}
        >
          <Sparkles
            className={`${
              isMobile ? 'w-4 h-4' : 'w-3.5 h-3.5'
            } shrink-0 text-[#F43F5E] dark:text-pink-300 opacity-90 group-hover:scale-110 transition-transform`}
          />
          <span
            className={`relative flex-1 min-w-0 overflow-hidden block ${
              isMobile ? 'h-[44px]' : 'h-[36px]'
            }`}
          >
            {prevSlogan && (
              <span
                key={`prev-${tickKey}`}
                aria-hidden="true"
                className={`absolute inset-0 flex items-center pointer-events-none animate-slogan-out ${
                  isMobile
                    ? 'text-[14px] leading-[1.48] font-medium'
                    : 'text-[12.5px] leading-[1.42] font-medium'
                }`}
              >
                <span className="line-clamp-2 whitespace-pre-line break-words w-full">
                  {prevSlogan.text}
                </span>
              </span>
            )}
            <span
              key={`curr-${tickKey}`}
              className={`absolute inset-0 flex items-center ${
                isMobile
                  ? 'text-[14px] leading-[1.48] font-medium'
                  : 'text-[12.5px] leading-[1.42] font-medium'
              } ${tickKey > 0 ? 'animate-slogan-in' : ''}`}
            >
              <span className="line-clamp-2 whitespace-pre-line break-words w-full">
                {currentSlogan.text}
              </span>
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          aria-label="自定义开头句子"
          title="自定义开头句子"
          className={`shrink-0 inline-flex items-center gap-1 rounded-full border border-dashed font-journal-display font-semibold active:scale-95 transition-all ${
            isMobile ? 'px-2.5 py-1.5 text-[11px]' : 'px-2.5 py-1 text-[11px]'
          } ${
            isDark
              ? 'bg-pink-500/18 border-pink-300/30 text-pink-100 hover:bg-pink-500/28'
              : 'bg-[#FFF0F5] border-[#F5B8CC] text-[#DE2B54] hover:bg-[#FFE3EC]'
          }`}
        >
          <Pencil className="w-3 h-3" />
          <span>自定义</span>
        </button>
      </div>

      {/* 开头自定义句子管理弹层（样式对齐「更新心情」奶油手账弹层） */}
      {modalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="自定义开头句子"
            onClick={closeModal}
            className="fixed inset-0 z-[70] bg-black/42 flex items-center justify-center p-4 overscroll-none"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-[380px] max-h-[82vh] rounded-[26px] border p-4 shadow-2xl flex flex-col ${
                isDark ? 'journal-card-dark' : 'journal-card-light'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Sparkles className="w-4 h-4 text-[#DE2B54] shrink-0" />
                  <span className={`font-journal-display text-sm font-bold truncate ${strongText}`}>
                    {editingList ? '编辑开头句子' : '我们的开头小语'}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {editingList ? (
                    <button
                      type="button"
                      disabled={savingList}
                      onClick={() => setEditingList(false)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors ${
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
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                        isDark
                          ? 'bg-white/10 text-pink-200 hover:bg-white/15'
                          : 'bg-[#FFF0F4] text-[#DE2B54] hover:bg-[#FFE3EC]'
                      }`}
                    >
                      <Pencil className="w-3 h-3" />
                      <span>编辑句子</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={closeModal}
                    aria-label="关闭开头句子窗口"
                    className={`p-1.5 rounded-full transition-colors ${mutedText} hover:text-rose-500`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {editingList ? (
                <div className="flex-1 min-h-0 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[11px] ${mutedText}`}>
                      共 {draftList.length}/{MAX_SLOGANS} 句，支持修改或删除
                    </span>
                    {draftList.length < MAX_SLOGANS && (
                      <button
                        type="button"
                        disabled={savingList}
                        onClick={handleAddDraftRow}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 active:scale-95 transition-transform ${
                          isDark
                            ? 'bg-pink-500/25 text-pink-100 hover:bg-pink-500/35'
                            : 'bg-[#FFE4EC] text-[#DE2B54] hover:bg-[#FFD3E0]'
                        }`}
                      >
                        <Plus className="w-3 h-3" />
                        <span>加一句</span>
                      </button>
                    )}
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5 custom-scroll">
                    {draftList.map((item) => (
                      <div key={item.id} className="flex items-start gap-1.5">
                        <textarea
                          rows={2}
                          value={item.text}
                          onChange={(e) => handleDraftChange(item.id, e.target.value)}
                          maxLength={MAX_SLOGAN_LENGTH}
                          placeholder="写一句想挂在开头的话…"
                          aria-label="句子内容"
                          className={`flex-1 min-w-0 text-xs px-3 py-2 rounded-2xl border outline-none resize-none leading-relaxed ${inputCls}`}
                        />
                        <button
                          type="button"
                          disabled={draftList.length <= 1 || savingList}
                          onClick={() => handleDeleteDraft(item.id)}
                          aria-label="删除该句子"
                          className={`mt-1 p-2 rounded-xl transition-colors disabled:opacity-30 shrink-0 ${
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

                  <div className="flex items-center justify-between pt-2 border-t border-dashed border-rose-200/40 shrink-0">
                    <button
                      type="button"
                      disabled={savingList}
                      onClick={() =>
                        setDraftList(DEFAULT_HEADER_SLOGANS.map((item) => ({ ...item })))
                      }
                      className={`text-[11px] inline-flex items-center gap-1 transition-colors ${mutedText} hover:text-rose-500`}
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>恢复默认</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingList}
                      onClick={() => void handleSaveList()}
                      className="px-4 py-1.5 rounded-full text-xs font-semibold bg-[#DE2B54] text-white active:scale-95 transition-transform disabled:opacity-60"
                    >
                      {savingList ? '保存中…' : '保存修改'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex-1 min-h-0 flex flex-col gap-3">
                  <p className={`text-[11px] leading-relaxed shrink-0 ${mutedText}`}>
                    轻点下方任意一句可立刻展示在开头，也可以随时在底部加上你们想写的新句子 ✨
                  </p>

                  <div className="flex-1 min-h-0 max-h-[42vh] overflow-y-auto space-y-2 pr-0.5 custom-scroll">
                    {activeSlogans.map((item, idx) => {
                      const isCurrent = idx === safeCurrIndex;
                      const authorName = item.author ? users[item.author]?.name : null;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            switchToIndex(idx);
                            closeModal();
                          }}
                          className={`w-full text-left px-3 py-2 rounded-2xl border border-dashed transition-all active:scale-[0.98] flex items-start justify-between gap-2 ${
                            isCurrent
                              ? isDark
                                ? 'bg-rose-500/20 border-rose-400/60 text-pink-50'
                                : 'bg-[#FFEAF1] border-[#F43F5E]/60 text-[#3D2430]'
                              : isDark
                                ? 'bg-white/6 border-pink-200/18 hover:bg-white/12 text-pink-100/90'
                                : 'bg-[#FFF7FA] border-[#F6C8D8] hover:bg-[#FFEAF1]/70 text-[#3D2430]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs leading-[1.5] font-medium whitespace-pre-line break-words">
                              {item.text}
                            </div>
                            {authorName && (
                              <div className={`text-[10px] mt-1 ${mutedText}`}>
                                ✎ {authorName} 写下
                              </div>
                            )}
                          </div>
                          {isCurrent && (
                            <span className="shrink-0 mt-0.5 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#DE2B54] text-white text-[10px] font-semibold">
                              <Check className="w-2.5 h-2.5" />
                              <span>展示中</span>
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={(e) => void handleQuickAdd(e)}
                    className="pt-2 border-t border-dashed border-rose-200/40 shrink-0 space-y-1.5"
                  >
                    <div className="flex items-end gap-2">
                      <textarea
                        rows={2}
                        value={newText}
                        onChange={(e) => setNewText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                            e.preventDefault();
                            e.currentTarget.form?.requestSubmit();
                          }
                        }}
                        placeholder="写一句自己想说的话（支持两行展示）…"
                        maxLength={MAX_SLOGAN_LENGTH}
                        aria-label="自定义新句子"
                        className={`flex-1 min-w-0 text-xs px-3.5 py-2 rounded-2xl border outline-none resize-none leading-relaxed ${inputCls}`}
                      />
                      <button
                        type="submit"
                        disabled={submittingNew || !newText.trim()}
                        className="px-4 py-2 rounded-full text-xs font-semibold bg-[#DE2B54] text-white active:scale-95 transition-transform disabled:opacity-55 shrink-0"
                      >
                        {submittingNew ? '添加中…' : '添加'}
                      </button>
                    </div>
                    <div className={`flex items-center justify-between px-1 text-[10px] ${mutedText}`}>
                      <span>添加后立即置顶显示在开头，最多支持两行</span>
                      <span className="tabular-nums">
                        {cleanSloganText(newText).length}/{MAX_SLOGAN_LENGTH}
                      </span>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
});

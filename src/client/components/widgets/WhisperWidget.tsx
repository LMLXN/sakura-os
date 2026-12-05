import { memo, useState } from 'react';
import { Heart, History, Lock, Mail, MailOpen, Pencil, Unlock, Undo2 } from 'lucide-react';
import { formatRelativeTime } from '../../lib/calendar';
import { useMinuteClock } from '../../lib/useClock';
import { UserAvatar } from '../UserAvatar';
import type { UserId, UserProfile, WhisperItem } from '../../types';

interface WhisperWidgetProps {
  currentUser: UserId;
  users: Record<UserId, UserProfile>;
  whispers: WhisperItem[];
  whispersTotal: number;
  isDark: boolean;
  isDesktopLayout: boolean;
  paused?: boolean;
  onSendWhisper: (content: string, sealed: boolean) => Promise<void>;
  onUnsealWhisper: (id: string) => Promise<void>;
  onToggleReceive: (whisper: WhisperItem) => Promise<void>;
  onLoadAllHistory: () => Promise<void>;
  onUpdateWhisper: (id: string, content: string) => Promise<void>;
  onRecallWhisper: (id: string) => Promise<void>;
}

export const WhisperWidget = memo(function WhisperWidget({
  currentUser,
  users,
  whispers,
  whispersTotal,
  isDark,
  isDesktopLayout,
  paused = false,
  onSendWhisper,
  onUnsealWhisper,
  onToggleReceive,
  onLoadAllHistory,
  onUpdateWhisper,
  onRecallWhisper
}: WhisperWidgetProps) {
  const nowMs = useMinuteClock(!paused);
  const [draft, setDraft] = useState('');
  const [sealOnSend, setSealOnSend] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [heartBurstId, setHeartBurstId] = useState<string | null>(null);
  const [justUnsealedId, setJustUnsealedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [editingWhisperId, setEditingWhisperId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmRecallId, setConfirmRecallId] = useState<string | null>(null);
  const [recallingId, setRecallingId] = useState<string | null>(null);

  const glassCard = isDark ? 'journal-card-dark' : 'journal-card-light';
  const glassSubtle = isDark
    ? 'bg-[#22101B]/72 border-pink-200/15 text-pink-100'
    : 'bg-[#FFF4EE]/88 border-[#F4CEDB] text-[#3D2430]';
  const mutedText = isDark ? 'text-pink-200/65' : 'text-[#7D5C6B]';
  const strongText = isDark ? 'text-[#FFF1F6]' : 'text-[#3D2430]';

  const latestWhisper = whispers[0];
  const latestAuthor = latestWhisper ? users[latestWhisper.author] : users.A;
  const isLatestAuthor = Boolean(latestWhisper && latestWhisper.author === currentUser);
  const isLatestSealed = Boolean(latestWhisper && latestWhisper.sealed && !latestWhisper.opened);
  const hasReceivedLatest = Boolean(latestWhisper?.receivedBy.includes(currentUser));
  const otherReceivedLatest = Boolean(
    latestWhisper?.receivedBy.some((u) => u !== latestWhisper.author)
  );
  const partnerId: UserId = currentUser === 'A' ? 'B' : 'A';

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || submitting) return;
    setSubmitting(true);
    try {
      await onSendWhisper(text, sealOnSend);
      setDraft('');
      setShowHistory(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnseal = async (id: string) => {
    await onUnsealWhisper(id);
    setJustUnsealedId(id);
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(15);
      } catch {
        // ignore vibration errors
      }
    }
    setTimeout(() => setJustUnsealedId(null), 900);
  };

  const handleReceive = async (whisper: WhisperItem) => {
    const willActivate = !whisper.receivedBy.includes(currentUser);
    await onToggleReceive(whisper);
    if (willActivate) {
      setHeartBurstId(whisper.id);
      setTimeout(() => setHeartBurstId(null), 850);
    }
  };

  const toggleHistory = () => {
    const next = !showHistory;
    setShowHistory(next);
    setEditingWhisperId(null);
    setConfirmRecallId(null);
    if (next && whispersTotal > whispers.length) {
      void onLoadAllHistory();
    }
  };

  const startEditWhisper = (whisper: WhisperItem) => {
    setEditingWhisperId(whisper.id);
    setEditDraft(whisper.content);
    setConfirmRecallId(null);
  };

  const cancelEditWhisper = () => {
    setEditingWhisperId(null);
    setEditDraft('');
  };

  const handleSaveEdit = async (e: React.FormEvent, whisper: WhisperItem) => {
    e.preventDefault();
    const text = editDraft.trim();
    if (!text || text === whisper.content.trim() || savingEdit) return;
    setSavingEdit(true);
    try {
      await onUpdateWhisper(whisper.id, text);
      setEditingWhisperId(null);
      setEditDraft('');
    } catch {
      // handled by parent toast
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmRecall = async (id: string) => {
    if (recallingId) return;
    setRecallingId(id);
    try {
      await onRecallWhisper(id);
      setConfirmRecallId(null);
      if (editingWhisperId === id) {
        setEditingWhisperId(null);
        setEditDraft('');
      }
    } catch {
      // handled by parent toast
    } finally {
      setRecallingId(null);
    }
  };

  return (
    <div
      className={`${isDesktopLayout ? 'col-span-4' : 'col-span-2'} ${glassCard} md:backdrop-blur-sm border rounded-2xl p-4 flex flex-col justify-between relative overflow-visible`}
    >
      <span className="washi-tape washi-sakura washi-dots">❀ SECRET LETTER ❀</span>

      {/* 头部标题 + 往期条数 + 呼吸提示点 */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-1.5 min-w-0">
          {isLatestSealed ? (
            <Mail className="w-4 h-4 text-[#DE2B54] shrink-0" />
          ) : (
            <MailOpen className="w-4 h-4 text-[#DE2B54] shrink-0" />
          )}
          <span
            className={`font-journal-display ${
              isDesktopLayout ? 'text-[15px]' : 'text-xs'
            } font-bold tracking-tight ${strongText}`}
          >
            想对你说
          </span>
          <button
            type="button"
            onClick={toggleHistory}
            className={`ml-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums flex items-center gap-1 transition-all active:scale-95 ${
              showHistory
                ? 'bg-[#DE2B54] text-white shadow-sm'
                : isDark
                  ? 'bg-white/10 text-pink-200 hover:bg-white/15'
                  : 'bg-[#FFF0F4] text-[#DE2B54] border border-[#F8C1D1] hover:bg-[#FFE3EC]'
            }`}
            title="查看往期留言"
          >
            <History className="w-2.5 h-2.5" />
            {whispersTotal} 条
          </button>
        </div>

        <span className="flex h-2.5 w-2.5 relative shrink-0" title={isLatestSealed ? '有未拆封信件' : '手账同步中'}>
          {isLatestSealed && (
            <span className="animate-ping bg-anim-pausable absolute inline-flex h-full w-full rounded-full bg-[#DE2B54] opacity-75" />
          )}
          <span
            className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
              isLatestSealed ? 'bg-[#DE2B54]' : 'bg-[#F9A8BD]'
            }`}
          />
        </span>
      </div>

      {/* 中部手作信封盒 / 历史列表 / 拆封正文 */}
      <div className="my-2 flex-1 flex flex-col justify-center">
        {showHistory ? (
          <div className="space-y-2 max-h-40 overflow-y-auto pr-1 custom-scroll animate-fade-in">
            {whispers.length === 0 ? (
              <div className={`text-xs text-center py-6 ${mutedText}`}>
                还没有往期留言，在下方留第一句悄悄话吧 💌
              </div>
            ) : (
              whispers.map((w) => {
                const u = users[w.author];
                const locked = w.sealed && !w.opened;
                return (
                  <div
                    key={w.id}
                    className={`text-xs p-2.5 rounded-xl border transition-all ${glassSubtle}`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <UserAvatar
                          user={u}
                          className="w-4 h-4"
                          textClassName="text-[9px] text-white"
                        />
                        {u.name}
                      </span>
                      <span className={`text-[10px] tabular-nums ${mutedText}`}>
                        {formatRelativeTime(w.createdAt, nowMs)}
                      </span>
                    </div>
                    {locked ? (
                      w.author === currentUser ? (
                        editingWhisperId === w.id ? (
                          <form onSubmit={(e) => void handleSaveEdit(e, w)} className="space-y-2 mt-1">
                            <textarea
                              rows={2}
                              value={editDraft}
                              onChange={(e) => setEditDraft(e.target.value)}
                              className={`w-full text-xs p-2 rounded-xl border outline-none resize-none leading-relaxed ${
                                isDark
                                  ? 'bg-black/30 border-pink-200/20 text-pink-50'
                                  : 'bg-white border-rose-200 text-slate-800'
                              }`}
                            />
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={cancelEditWhisper}
                                disabled={savingEdit}
                                className={`px-2.5 py-1 rounded-full text-[10px] font-medium ${
                                  isDark ? 'bg-white/10 text-pink-100' : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                取消
                              </button>
                              <button
                                type="submit"
                                disabled={
                                  savingEdit || !editDraft.trim() || editDraft.trim() === w.content.trim()
                                }
                                className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-[#DE2B54] text-white disabled:opacity-50"
                              >
                                {savingEdit ? '保存中…' : '保存修改'}
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="space-y-1.5">
                            <div className={`text-[11px] flex items-center gap-1 ${mutedText}`}>
                              <Lock className="w-3 h-3 text-rose-400 shrink-0" />
                              <span>已封存进信封，等待 {users[partnerId].name} 拆封</span>
                            </div>
                            <div className="flex items-center justify-end gap-1.5">
                              {confirmRecallId === w.id ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRecallId(null)}
                                    disabled={recallingId === w.id}
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                                      isDark ? 'bg-white/10 text-pink-100' : 'bg-slate-100 text-slate-600'
                                    }`}
                                  >
                                    取消
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleConfirmRecall(w.id)}
                                    disabled={recallingId === w.id}
                                    className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#DE2B54] text-white disabled:opacity-50"
                                  >
                                    {recallingId === w.id ? '撤回中…' : '确认撤回'}
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => startEditWhisper(w)}
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium inline-flex items-center gap-1 ${
                                      isDark
                                        ? 'bg-white/10 text-pink-100'
                                        : 'bg-[#FFF0F4] text-[#DE2B54]'
                                    }`}
                                  >
                                    <Pencil className="w-2.5 h-2.5" />
                                    修改
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRecallId(w.id)}
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium inline-flex items-center gap-1 ${
                                      isDark
                                        ? 'bg-white/10 text-rose-200'
                                        : 'bg-white text-slate-600 border border-rose-200/70'
                                    }`}
                                  >
                                    <Undo2 className="w-2.5 h-2.5" />
                                    撤回
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleUnseal(w.id)}
                          className="text-[11px] text-[#DE2B54] font-semibold flex items-center gap-1 hover:underline"
                        >
                          <Mail className="w-3 h-3" />
                          这是一封悄悄封存的留言，轻触拆封
                        </button>
                      )
                    ) : (
                      <p className="leading-relaxed opacity-90">{w.content}</p>
                    )}
                    {w.receivedBy.length > 0 && (
                      <div className="mt-1.5 text-[10px] text-[#DE2B54] flex items-center gap-1">
                        <Heart className="w-2.5 h-2.5 fill-[#DE2B54]" />
                        <span>{w.receivedBy.map((id) => users[id].name).join('、')} 已收到</span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        ) : !latestWhisper ? (
          <div
            className={`p-3.5 rounded-xl dashed-border-inner flex flex-col items-center text-center ${
              isDark ? 'bg-[#22101B]/65' : 'bg-[#FFF8FA]'
            }`}
          >
            <div
              className={`w-16 h-11 rounded-lg border flex items-center justify-center relative shadow-xs mb-2.5 ${
                isDark
                  ? 'bg-pink-500/18 border-pink-300/30 text-pink-200'
                  : 'bg-[#FFE6EE] border-[#F8C1D1] text-[#DE2B54]'
              }`}
            >
              <Mail className="w-6 h-6" />
              <span className="absolute -bottom-1.5 w-6 h-6 rounded-full bg-gradient-to-br from-[#E11D48] to-[#9F1239] text-white flex items-center justify-center shadow-md border-2 border-[#FFF0F4]">
                <Heart className="w-3 h-3 fill-white" />
              </span>
            </div>
            <p className={`font-journal-display text-xs font-bold ${strongText}`}>
              给 {users[partnerId].name} 寄出第一张和纸小纸条吧
            </p>
            <p className={`text-[11px] mt-0.5 ${mutedText}`}>
              在下方输入内容并轻点爱心即可悄悄投递 💌
            </p>
          </div>
        ) : isLatestSealed ? (
          isLatestAuthor ? (
            editingWhisperId === latestWhisper.id ? (
              <form
                onSubmit={(e) => void handleSaveEdit(e, latestWhisper)}
                className={`p-3 rounded-xl dashed-border-inner space-y-2 animate-fade-in ${
                  isDark ? 'bg-[#22101B]/65' : 'bg-[#FFF8FA]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className={`font-semibold flex items-center gap-1 ${strongText}`}>
                    <Lock className="w-3 h-3 text-[#DE2B54]" />
                    修改未拆封小纸条
                  </span>
                  <span className={mutedText}>修改后保持封存</span>
                </div>
                <textarea
                  rows={2}
                  value={editDraft}
                  onChange={(e) => setEditDraft(e.target.value)}
                  className={`w-full text-xs p-2 rounded-xl border outline-none resize-none leading-relaxed ${
                    isDark
                      ? 'bg-black/25 border-pink-200/18 text-pink-50'
                      : 'bg-white border-[#F2C7D6] text-[#3D2430]'
                  }`}
                />
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={cancelEditWhisper}
                    disabled={savingEdit}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium ${
                      isDark ? 'bg-white/10 text-pink-100' : 'bg-white border border-rose-200 text-slate-600'
                    }`}
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={
                      savingEdit ||
                      !editDraft.trim() ||
                      editDraft.trim() === latestWhisper.content.trim()
                    }
                    className="px-3 py-1 rounded-full text-[11px] font-semibold bg-[#DE2B54] text-white disabled:opacity-50"
                  >
                    {savingEdit ? '保存中…' : '保存修改'}
                  </button>
                </div>
              </form>
            ) : (
              <div
                className={`p-3.5 rounded-xl dashed-border-inner flex flex-col items-center text-center ${
                  isDark ? 'bg-[#22101B]/65' : 'bg-[#FFF8FA]'
                }`}
              >
                <div
                  className={`w-16 h-11 rounded-lg border flex items-center justify-center relative shadow-xs mb-2.5 ${
                    isDark
                      ? 'bg-pink-500/18 border-pink-300/30 text-pink-200'
                      : 'bg-[#FFE6EE] border-[#F8C1D1] text-[#DE2B54]'
                  }`}
                >
                  <Mail className="w-6 h-6" />
                  <span className="absolute -bottom-1.5 w-6 h-6 rounded-full bg-gradient-to-br from-[#E11D48] to-[#9F1239] text-white flex items-center justify-center shadow-md border-2 border-[#FFF0F4]">
                    <Lock className="w-3 h-3" />
                  </span>
                </div>
                <p className={`font-journal-display text-xs font-bold ${strongText}`}>
                  已为 {users[partnerId].name} 封好和纸小纸条
                </p>
                <p className={`text-[11px] mt-0.5 mb-2.5 ${mutedText}`}>
                  {formatRelativeTime(latestWhisper.createdAt, nowMs)}投入信封 · 等待 TA 拆封
                </p>
                <div className="flex items-center justify-center gap-2">
                  {confirmRecallId === latestWhisper.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setConfirmRecallId(null)}
                        disabled={recallingId === latestWhisper.id}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium ${
                          isDark ? 'bg-white/10 text-pink-100' : 'bg-white text-slate-600 border border-rose-200'
                        }`}
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleConfirmRecall(latestWhisper.id)}
                        disabled={recallingId === latestWhisper.id}
                        className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#DE2B54] text-white disabled:opacity-60"
                      >
                        {recallingId === latestWhisper.id ? '撤回中…' : '确认撤回'}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => startEditWhisper(latestWhisper)}
                        className={`px-3 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 border transition-all active:scale-95 ${
                          isDark
                            ? 'bg-white/10 border-pink-200/20 text-pink-100'
                            : 'bg-white border-[#F8C1D1] text-[#DE2B54] hover:bg-[#FFF0F4]'
                        }`}
                      >
                        <Pencil className="w-3 h-3" />
                        修改
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRecallId(latestWhisper.id)}
                        className={`px-3 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 border transition-all active:scale-95 ${
                          isDark
                            ? 'bg-white/10 border-pink-200/20 text-rose-200'
                            : 'bg-white border-[#E9D6C6] text-[#7D5C6B] hover:text-[#DE2B54]'
                        }`}
                      >
                        <Undo2 className="w-3 h-3" />
                        撤回
                      </button>
                    </>
                  )}
                </div>
              </div>
            )
          ) : (
            <div
              className={`p-3.5 rounded-xl dashed-border-inner flex flex-col items-center text-center ${
                isDark ? 'bg-[#22101B]/65' : 'bg-[#FFF8FA]'
              }`}
            >
              <div
                className={`w-16 h-11 rounded-lg border flex items-center justify-center relative shadow-xs mb-2.5 ${
                  isDark
                    ? 'bg-pink-500/18 border-pink-300/30 text-pink-200'
                    : 'bg-[#FFE6EE] border-[#F8C1D1] text-[#DE2B54]'
                }`}
              >
                <Mail className="w-6 h-6" />
                <span className="absolute -bottom-1.5 w-6 h-6 rounded-full bg-gradient-to-br from-[#E11D48] to-[#9F1239] text-white flex items-center justify-center shadow-md border-2 border-[#FFF0F4]">
                  <Heart className="w-3 h-3 fill-white" />
                </span>
              </div>
              <p className={`font-journal-display text-xs font-bold ${strongText}`}>
                {latestAuthor.name} 给你寄来了一张和纸小纸条
              </p>
              <p className={`text-[11px] mt-0.5 mb-2.5 ${mutedText}`}>
                {formatRelativeTime(latestWhisper.createdAt, nowMs)} 悄悄投入手账信封
              </p>
              <button
                type="button"
                onClick={() => void handleUnseal(latestWhisper.id)}
                className="w-full py-1.5 px-3 rounded-full bg-gradient-to-r from-[#DE2B54] to-[#E11D48] text-white text-xs font-journal-display font-bold shadow-[0_4px_12px_rgba(222,43,84,0.28)] hover:brightness-105 active:scale-95 transition-all flex items-center justify-center gap-1.5"
              >
                <MailOpen className="w-3.5 h-3.5" />
                <span>拆开 TA 的手写悄悄话</span>
              </button>
            </div>
          )
        ) : (
          <div
            className={`flex-1 min-h-[126px] p-3.5 rounded-xl dashed-border-inner flex flex-col justify-between ${
              isDark ? 'bg-[#22101B]/65' : 'bg-[#FFF8FA]'
            } ${justUnsealedId === latestWhisper.id ? 'animate-unseal' : ''}`}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className={`text-[10px] font-journal-display font-semibold tracking-wide ${mutedText}`}>
                ✿ 置顶手账信笺
              </span>
              <span
                className={`text-[9px] px-1.5 py-0.5 rounded-full border border-dashed font-medium ${
                  isDark
                    ? 'bg-pink-500/12 border-pink-300/25 text-pink-200'
                    : 'bg-[#FFF0F4] border-[#F8C1D1] text-[#DE2B54]'
                }`}
              >
                {latestWhisper.sealed ? '已拆封' : '悄悄话'}
              </span>
            </div>

            <p className={`font-journal-display text-[13.5px] leading-relaxed font-medium my-auto py-1 ${strongText}`}>
              “{latestWhisper.content}”
            </p>

            <div
              className={`flex items-center justify-between gap-2 mt-2 pt-2 border-t border-dashed ${
                isDark ? 'border-pink-200/15' : 'border-[#EFC3D3]'
              }`}
            >
              <div className={`flex items-center gap-1.5 text-[11px] min-w-0 ${mutedText}`}>
                <UserAvatar
                  user={latestAuthor}
                  className="w-5 h-5"
                  textClassName="text-[10px] text-white font-semibold"
                />
                <span className="font-medium truncate">{latestAuthor.name}</span>
                <span>·</span>
                <span className="tabular-nums shrink-0">
                  {formatRelativeTime(latestWhisper.createdAt, nowMs)}
                </span>
              </div>

              <div className="relative shrink-0">
                {isLatestAuthor ? (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 ${
                      otherReceivedLatest
                        ? 'bg-[#DE2B54] text-white shadow-xs'
                        : isDark
                          ? 'bg-white/8 text-pink-200/70 border border-pink-200/15'
                          : 'bg-white text-[#7D5C6B] border border-[#F2C7D6]'
                    }`}
                  >
                    <Heart
                      className={`w-3 h-3 ${
                        otherReceivedLatest ? 'fill-white text-white' : 'text-rose-400'
                      }`}
                    />
                    <span>
                      {otherReceivedLatest
                        ? `${users[partnerId].name} 收到啦`
                        : `待回应…`}
                    </span>
                  </span>
                ) : (
                  <>
                    {heartBurstId === latestWhisper.id && (
                      <div className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 flex gap-1 animate-heart-float">
                        <Heart className="w-3 h-3 fill-[#DE2B54] text-[#DE2B54]" />
                        <Heart className="w-2.5 h-2.5 fill-pink-400 text-pink-400 -mt-1" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleReceive(latestWhisper)}
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold flex items-center gap-1 transition-all active:scale-90 ${
                        hasReceivedLatest
                          ? 'bg-[#DE2B54] text-white shadow-xs'
                          : isDark
                            ? 'bg-rose-500/20 text-pink-200 border border-rose-400/25'
                            : 'bg-[#FFF0F4] text-[#DE2B54] border border-[#F7C6D5] hover:bg-[#FFE3EC]'
                      }`}
                    >
                      <Heart
                        className={`w-3 h-3 transition-transform ${
                          hasReceivedLatest ? 'fill-white text-white scale-110' : 'text-[#DE2B54]'
                        }`}
                      />
                      <span>{hasReceivedLatest ? '已收到 ♥' : '收到啦 ♥'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 底部钢笔快捷回信框（常驻可见，支持一键切换是否贴封口） */}
      <form onSubmit={(e) => void handleQuickSubmit(e)} className="relative flex items-center">
        <button
          type="button"
          onClick={() => setSealOnSend((v) => !v)}
          title={sealOnSend ? '当前：发送后贴上樱花封口等 TA 拆封' : '当前：发送后直接展示'}
          className={`absolute left-1.5 w-6 h-6 rounded-lg flex items-center justify-center transition-colors ${
            sealOnSend
              ? isDark
                ? 'text-pink-200 bg-rose-500/25'
                : 'text-[#DE2B54] bg-[#FFE4EC]'
              : `${mutedText} hover:text-rose-500`
          }`}
        >
          {sealOnSend ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
        </button>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={400}
          placeholder={`给 ${users[partnerId].name} 留句悄悄话…`}
          className={`w-full py-2 pl-9 pr-10 rounded-xl text-xs border outline-none transition-all ${
            isDark
              ? 'bg-[#22101B]/75 border-pink-200/18 text-[#FFF1F6] placeholder:text-pink-200/40 focus:border-rose-400'
              : 'bg-[#FAF4ED] border-[#E9D6C6] text-[#3D2430] placeholder:text-[#A88591] focus:border-[#DE2B54] focus:bg-white'
          }`}
        />
        <button
          type="submit"
          disabled={submitting || !draft.trim()}
          aria-label="发送悄悄话"
          className="absolute right-1 w-7 h-7 rounded-lg bg-[#FFE4EC] hover:bg-[#DE2B54] text-[#DE2B54] hover:text-white dark:bg-rose-500/25 dark:text-pink-100 flex items-center justify-center transition-all active:scale-90 disabled:opacity-45"
        >
          <Heart className="w-3.5 h-3.5 fill-current" />
        </button>
      </form>
    </div>
  );
});

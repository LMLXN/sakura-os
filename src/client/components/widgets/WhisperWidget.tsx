import { useState } from 'react';
import { Check, Heart, History, Lock, Mail, MailOpen, Pencil, Send, Undo2 } from 'lucide-react';
import { formatRelativeTime } from '../../lib/calendar';
import type { UserId, UserProfile, WhisperItem } from '../../types';

interface WhisperWidgetProps {
  currentUser: UserId;
  users: Record<UserId, UserProfile>;
  whispers: WhisperItem[];
  whispersTotal: number;
  nowMs: number;
  isDark: boolean;
  isDesktopLayout: boolean;
  onSendWhisper: (content: string, sealed: boolean) => Promise<void>;
  onUnsealWhisper: (id: string) => Promise<void>;
  onToggleReceive: (whisper: WhisperItem) => Promise<void>;
  onLoadAllHistory: () => Promise<void>;
  onUpdateWhisper: (id: string, content: string) => Promise<void>;
  onRecallWhisper: (id: string) => Promise<void>;
}

export function WhisperWidget({
  currentUser,
  users,
  whispers,
  whispersTotal,
  nowMs,
  isDark,
  isDesktopLayout,
  onSendWhisper,
  onUnsealWhisper,
  onToggleReceive,
  onLoadAllHistory,
  onUpdateWhisper,
  onRecallWhisper
}: WhisperWidgetProps) {
  const [writing, setWriting] = useState(false);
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

  const glassCard = isDark
    ? 'bg-[#2A1523]/72 border-pink-200/15 shadow-[0_12px_36px_-10px_rgba(0,0,0,0.55)] text-pink-50'
    : 'bg-white/72 border-white/85 shadow-[0_12px_34px_-10px_rgba(244,63,94,0.14)] text-slate-800';
  const glassSubtle = isDark
    ? 'bg-white/6 border-pink-200/10 text-pink-100'
    : 'bg-white/60 border-pink-100/85 text-slate-700';
  const mutedText = isDark ? 'text-pink-200/60' : 'text-slate-500';
  const strongText = isDark ? 'text-pink-50' : 'text-slate-900';

  const latestWhisper = whispers[0];
  const latestAuthor = latestWhisper ? users[latestWhisper.author] : users.A;
  const isLatestAuthor = Boolean(latestWhisper && latestWhisper.author === currentUser);
  const isLatestSealed = Boolean(latestWhisper && latestWhisper.sealed && !latestWhisper.opened);
  const hasReceivedLatest = Boolean(latestWhisper?.receivedBy.includes(currentUser));
  const otherReceivedLatest = Boolean(
    latestWhisper?.receivedBy.some((u) => u !== latestWhisper.author)
  );
  const partnerId: UserId = currentUser === 'A' ? 'B' : 'A';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || submitting) return;
    setSubmitting(true);
    try {
      await onSendWhisper(text, sealOnSend);
      setDraft('');
      setWriting(false);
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
    setWriting(false);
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
      className={`${isDesktopLayout ? 'col-span-4' : 'col-span-2'} ${glassCard} backdrop-blur-xl border rounded-[22px] overflow-hidden flex flex-col relative`}
    >
      {/* 樱花粉渐变顶栏 */}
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
            type="button"
            onClick={toggleHistory}
            className={`ml-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums flex items-center gap-1 transition-all active:scale-95 ${
              showHistory
                ? 'bg-rose-500 text-white shadow-sm'
                : isDark
                  ? 'bg-white/10 text-pink-200 hover:bg-white/15'
                  : 'bg-white/80 text-rose-600 border border-rose-200/60 hover:bg-white'
            }`}
            title="查看往期留言"
          >
            <History className="w-2.5 h-2.5" />
            {whispersTotal} 条
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setWriting((v) => !v);
            setShowHistory(false);
            setDraft('');
            setEditingWhisperId(null);
            setConfirmRecallId(null);
          }}
          className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-sm active:scale-95 transition-transform shrink-0"
        >
          {writing ? '收起' : '写一句想对你说'}
        </button>
      </div>

      {/* 卡片主内容区 */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        {writing ? (
          <form onSubmit={handleSubmit} className="space-y-2.5 animate-fade-in">
            <textarea
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`以「${users[currentUser].name}」的身份，写一句想对 ${users[partnerId].name} 说的话…`}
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
                disabled={submitting || !draft.trim()}
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-sm active:scale-95 transition-transform flex items-center gap-1 disabled:opacity-60"
              >
                <Send className="w-3 h-3" />
                {submitting ? '发送中…' : '发送并推送'}
              </button>
            </div>
          </form>
        ) : showHistory ? (
          <div className="space-y-2 max-h-36 overflow-y-auto pr-1 custom-scroll animate-fade-in">
            {whispers.length === 0 ? (
              <div className={`text-xs text-center py-6 ${mutedText}`}>
                还没有往期留言，写下第一句悄悄话吧 💌
              </div>
            ) : (
              whispers.map((w) => {
                const u = users[w.author];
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
                                disabled={savingEdit || !editDraft.trim() || editDraft.trim() === w.content.trim()}
                                className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-rose-500 text-white disabled:opacity-50"
                              >
                                {savingEdit ? '保存中…' : '保存修改'}
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="space-y-1.5">
                            <div className={`text-[11px] flex items-center gap-1 ${mutedText}`}>
                              <Lock className="w-3 h-3 text-rose-400 shrink-0" />
                              <span>已悄悄封存，等待 {users[partnerId].name} 拆封</span>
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
                                    className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500 text-white disabled:opacity-50"
                                  >
                                    {recallingId === w.id ? '撤回中…' : '确认撤回'}
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => startEditWhisper(w)}
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium inline-flex items-center gap-1 transition-colors ${
                                      isDark
                                        ? 'bg-white/10 text-pink-100 hover:bg-white/15'
                                        : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                                    }`}
                                  >
                                    <Pencil className="w-2.5 h-2.5" />
                                    修改
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRecallId(w.id)}
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium inline-flex items-center gap-1 transition-colors ${
                                      isDark
                                        ? 'bg-white/10 text-rose-200 hover:bg-rose-500/20'
                                        : 'bg-white text-slate-600 border border-rose-200/70 hover:text-rose-600'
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
                          className="text-[11px] text-rose-500 font-medium flex items-center gap-1 hover:underline"
                        >
                          <Mail className="w-3 h-3" />
                          这是一封悄悄封存的留言，轻触拆封
                        </button>
                      )
                    ) : (
                      <p className="leading-relaxed opacity-90">{w.content}</p>
                    )}
                    {w.receivedBy.length > 0 && (
                      <div className="mt-1.5 text-[10px] text-rose-500 flex items-center gap-1">
                        <Heart className="w-2.5 h-2.5 fill-rose-500" />
                        <span>{w.receivedBy.map((id) => users[id].name).join('、')} 已收到</span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        ) : !latestWhisper ? (
          <div className="flex items-center justify-between gap-3 py-2">
            <div className={`text-xs leading-relaxed ${mutedText}`}>
              给 {users[partnerId].name} 留一句悄悄话吧，支持贴上樱花封口等 TA 轻触拆封 💌
            </div>
            <button
              type="button"
              onClick={() => setWriting(true)}
              className="shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold bg-rose-500/12 text-rose-500 hover:bg-rose-500/20 transition-colors"
            >
              立即写一句
            </button>
          </div>
        ) : isLatestSealed ? (
          isLatestAuthor ? (
            editingWhisperId === latestWhisper.id ? (
              <form
                onSubmit={(e) => void handleSaveEdit(e, latestWhisper)}
                className="space-y-2.5 animate-fade-in"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className={`font-semibold flex items-center gap-1 ${strongText}`}>
                    <Lock className="w-3 h-3 text-rose-500" />
                    修改未拆封的悄悄话
                  </span>
                  <span className={mutedText}>修改后仍保持封存</span>
                </div>
                <textarea
                  rows={2}
                  value={editDraft}
                  onChange={(e) => setEditDraft(e.target.value)}
                  className={`w-full text-xs p-2.5 rounded-2xl border outline-none resize-none leading-relaxed ${
                    isDark
                      ? 'bg-black/25 border-pink-200/15 text-pink-50 placeholder:text-pink-200/40'
                      : 'bg-white/85 border-rose-200/80 text-slate-800'
                  }`}
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={cancelEditWhisper}
                    disabled={savingEdit}
                    className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors ${
                      isDark
                        ? 'bg-white/10 text-pink-100 hover:bg-white/15'
                        : 'bg-white border border-rose-200/80 text-slate-600 hover:bg-rose-50'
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
                    className="px-3.5 py-1 rounded-full text-[11px] font-semibold bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-sm active:scale-95 transition-transform disabled:opacity-50"
                  >
                    {savingEdit ? '保存中…' : '保存修改'}
                  </button>
                </div>
              </form>
            ) : (
              <div
                className={`w-full rounded-2xl p-3.5 border text-left relative overflow-hidden space-y-3 ${
                  isDark
                    ? 'bg-gradient-to-br from-rose-950/50 via-[#35172A]/70 to-pink-950/50 border-rose-400/20'
                    : 'bg-gradient-to-br from-[#FFF1F5] via-[#FFE4EC] to-[#FCE7F3] border-rose-200/75 shadow-inner'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-400 to-pink-500 text-white flex items-center justify-center shadow-md">
                        <Mail className="w-5 h-5" />
                      </div>
                      <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-white text-rose-500 flex items-center justify-center shadow-sm">
                        <Lock className="w-2.5 h-2.5" />
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className={`text-xs font-bold flex items-center gap-1.5 ${strongText}`}>
                        <span>写给 {users[partnerId].name} 的悄悄话</span>
                      </div>
                      <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                        已贴上樱花封口 · 等待 {users[partnerId].name} 点开拆封
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 ${
                      isDark
                        ? 'bg-white/10 text-pink-200/80'
                        : 'bg-white/75 text-rose-500/80 border border-rose-200/60'
                    }`}
                  >
                    <Lock className="w-3 h-3" />
                    等待拆封
                  </span>
                </div>

                <div
                  className={`pt-2.5 border-t flex items-center justify-between gap-2 ${
                    isDark ? 'border-pink-200/12' : 'border-rose-200/60'
                  }`}
                >
                  <span className={`text-[10px] ${mutedText}`}>TA 拆封前可修改或撤回</span>
                  <div className="flex items-center gap-1.5">
                    {confirmRecallId === latestWhisper.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setConfirmRecallId(null)}
                          disabled={recallingId === latestWhisper.id}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors ${
                            isDark
                              ? 'bg-white/10 text-pink-100'
                              : 'bg-white/85 text-slate-600 border border-rose-200/60'
                          }`}
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleConfirmRecall(latestWhisper.id)}
                          disabled={recallingId === latestWhisper.id}
                          className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-500 text-white shadow-sm active:scale-95 transition-transform disabled:opacity-60"
                        >
                          {recallingId === latestWhisper.id ? '撤回中…' : '确认撤回'}
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => startEditWhisper(latestWhisper)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 transition-all active:scale-95 ${
                            isDark
                              ? 'bg-white/10 text-pink-100 hover:bg-white/15'
                              : 'bg-white/85 text-rose-600 border border-rose-200/70 hover:bg-white'
                          }`}
                        >
                          <Pencil className="w-3 h-3" />
                          修改消息
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRecallId(latestWhisper.id)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 transition-all active:scale-95 ${
                            isDark
                              ? 'bg-white/10 text-rose-200 hover:bg-rose-500/20'
                              : 'bg-white/85 text-slate-600 border border-rose-200/70 hover:text-rose-600'
                          }`}
                        >
                          <Undo2 className="w-3 h-3" />
                          撤回消息
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )
          ) : (
            <button
              type="button"
              onClick={() => void handleUnseal(latestWhisper.id)}
              className={`w-full rounded-2xl p-3.5 border text-left transition-all group relative overflow-hidden active:scale-[0.98] ${
                isDark
                  ? 'bg-gradient-to-br from-rose-950/60 via-[#35172A]/80 to-pink-950/60 border-rose-400/25 hover:border-rose-400/50'
                  : 'bg-gradient-to-br from-[#FFF1F5] via-[#FFE4EC] to-[#FCE7F3] border-rose-200/80 hover:border-rose-300 shadow-inner'
              }`}
            >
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
                      已贴上樱花封口 · 轻触拆封阅读
                    </p>
                  </div>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-full bg-white/85 dark:bg-rose-500/30 text-rose-500 dark:text-pink-100 text-[11px] font-semibold shadow-sm group-hover:bg-rose-500 group-hover:text-white transition-colors">
                  轻触拆封
                </span>
              </div>
            </button>
          )
        ) : (
          <div
            className={`flex flex-col justify-between h-full ${
              justUnsealedId === latestWhisper.id ? 'animate-unseal' : ''
            }`}
          >
            <p className={`text-[13px] leading-relaxed font-medium ${strongText}`}>
              “{latestWhisper.content}”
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
                <span className="tabular-nums shrink-0">
                  {formatRelativeTime(latestWhisper.createdAt, nowMs)}
                </span>
              </div>

              <div className="relative shrink-0">
                {isLatestAuthor ? (
                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 ${
                      otherReceivedLatest
                        ? 'bg-rose-500 text-white shadow-sm shadow-rose-500/25'
                        : isDark
                          ? 'bg-white/8 text-pink-200/70 border border-pink-200/12'
                          : 'bg-rose-50/80 text-slate-500 border border-rose-200/60'
                    }`}
                  >
                    <Heart
                      className={`w-3 h-3 ${
                        otherReceivedLatest ? 'fill-white text-white' : 'text-rose-400'
                      }`}
                    />
                    <span>
                      {otherReceivedLatest
                        ? `${users[partnerId].name} 收到啦 ♥`
                        : `等待 ${users[partnerId].name} 回应…`}
                    </span>
                  </span>
                ) : (
                  <>
                    {heartBurstId === latestWhisper.id && (
                      <div className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 flex gap-1 animate-heart-float">
                        <Heart className="w-3 h-3 fill-rose-500 text-rose-500" />
                        <Heart className="w-2.5 h-2.5 fill-pink-400 text-pink-400 -mt-1" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleReceive(latestWhisper)}
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition-all active:scale-90 ${
                        hasReceivedLatest
                          ? 'bg-rose-500 text-white shadow-sm shadow-rose-500/25'
                          : isDark
                            ? 'bg-rose-500/18 text-pink-200 hover:bg-rose-500/30 border border-rose-400/25'
                            : 'bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200/70'
                      }`}
                    >
                      <Heart
                        className={`w-3 h-3 transition-transform ${
                          hasReceivedLatest ? 'fill-white text-white scale-110' : 'text-rose-500'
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
    </div>
  );
}

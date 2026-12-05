import { useState, type FormEvent } from 'react';
import { ArrowRight, Heart, Loader2, Moon, ShieldCheck, Sparkles, Sun, UserCheck } from 'lucide-react';
import { loginWithIdentifier } from '../lib/api';
import type { UserProfile } from '../types';

interface IdentityGateProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onSuccess: (user: UserProfile) => void;
}

export function IdentityGate({ isDark, onToggleTheme, onSuccess }: IdentityGateProps) {
  const [identifier, setIdentifier] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cardSurface = isDark ? 'journal-card-dark' : 'journal-card-light';
  const mutedText = isDark ? 'text-pink-200/65' : 'text-[#7D5C6B]';
  const strongText = isDark ? 'text-[#FFF1F6]' : 'text-[#3D2430]';
  const inputStyle = isDark
    ? 'bg-[#22101B]/75 border-pink-200/20 text-[#FFF1F6] placeholder:text-pink-200/35 focus:border-rose-400 focus:ring-rose-400/25'
    : 'bg-[#FFF5F0]/90 border-[#F2C7D6] text-[#3D2430] placeholder:text-[#9D7B8A] focus:border-rose-400 focus:ring-rose-400/20';

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleaned = identifier.trim();
    if (!cleaned) {
      setError('请输入邮箱或用户名');
      return;
    }
    if (submitting) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await loginWithIdentifier(cleaned);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : '身份验证失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative z-10 min-h-screen flex items-center justify-center p-5">
      {/* 右上角主题切换按钮 */}
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label="切换浅色/深色主题"
        className={`fixed top-[calc(1.25rem+var(--safe-top))] right-5 px-3.5 py-1.5 rounded-full flex items-center gap-1.5 text-xs font-semibold md:backdrop-blur-sm border active:scale-95 transition-transform ${
          isDark
            ? 'journal-card-dark text-pink-100'
            : 'journal-card-light text-rose-500'
        }`}
      >
        {isDark ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
        <span>{isDark ? '暗夜莓果' : '樱花手账'}</span>
      </button>

      <div
        className={`w-full max-w-[404px] rounded-[30px] border md:backdrop-blur-md p-7 sm:p-8 space-y-6 relative ${cardSurface}`}
      >
        <span className="washi-tape washi-sakura">♥ SAKURA JOURNAL ♥</span>

        <div className="flex flex-col items-center text-center space-y-3 pt-1">
          <div className="relative w-16 h-16 rounded-[22px] bg-gradient-to-br from-rose-400 via-pink-500 to-fuchsia-500 text-white flex items-center justify-center shadow-[0_12px_28px_-8px_rgba(244,63,94,0.55)]">
            <Heart className="w-8 h-8 fill-white" />
            <span
              className={`absolute -bottom-1 -right-1 w-6 h-6 rounded-full flex items-center justify-center shadow-md border ${
                isDark
                  ? 'bg-[#2E1826] border-pink-200/30 text-pink-200'
                  : 'bg-[#FFFDF9] border-[#F5D0DE] text-rose-500'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
            </span>
          </div>

          <div className="space-y-1">
            <h1 className={`font-journal-display text-2xl font-bold tracking-tight ${strongText}`}>
              SakuraOS · 手账本
            </h1>
            <p className={`text-xs leading-relaxed ${mutedText}`}>
              双人专属私密手账空间 · 输入邮箱或用户名识别身份
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="sakura-identifier"
              className={`text-xs font-semibold flex items-center gap-1.5 ${mutedText}`}
            >
              <UserCheck className="w-3.5 h-3.5 text-rose-400" />
              身份标识
            </label>
            <input
              id="sakura-identifier"
              type="text"
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                if (error) setError(null);
              }}
              placeholder="输入你的邮箱或用户名"
              autoComplete="username"
              autoFocus
              disabled={submitting}
              className={`w-full px-4 py-3 rounded-2xl border text-sm outline-none ring-4 ring-transparent transition-all ${inputStyle}`}
            />
          </div>

          {error && (
            <div
              role="alert"
              className={`px-3.5 py-2.5 rounded-2xl text-xs font-medium border ${
                isDark
                  ? 'bg-rose-500/15 border-rose-400/30 text-rose-200'
                  : 'bg-rose-50 border-rose-200 text-rose-600'
              }`}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-full bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-500 hover:brightness-105 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-[0_10px_24px_-8px_rgba(244,63,94,0.55)] active:scale-[0.98] transition-all disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>正在识别身份…</span>
              </>
            ) : (
              <>
                <span>翻开我们的小世界</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div
          className={`pt-3 border-t border-dashed flex items-center justify-center gap-1.5 text-[11px] ${
            isDark ? 'border-pink-200/15 text-pink-200/55' : 'border-[#EFC3D3] text-[#7D5C6B]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <span>仅限双人白名单成员验证进入</span>
        </div>
      </div>
    </main>
  );
}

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

  const glassCard = isDark
    ? 'bg-[#2A1523]/78 border-pink-200/15 shadow-[0_20px_50px_-14px_rgba(0,0,0,0.65)] text-pink-50'
    : 'bg-white/80 border-white/90 shadow-[0_20px_50px_-14px_rgba(244,63,94,0.2)] text-slate-800';
  const mutedText = isDark ? 'text-pink-200/65' : 'text-slate-500';
  const strongText = isDark ? 'text-pink-50' : 'text-slate-900';
  const inputStyle = isDark
    ? 'bg-black/30 border-pink-200/20 text-pink-50 placeholder:text-pink-200/35 focus:border-rose-400 focus:ring-rose-400/25'
    : 'bg-white/90 border-rose-200/80 text-slate-800 placeholder:text-slate-400 focus:border-rose-400 focus:ring-rose-400/20';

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
        className={`fixed top-[calc(1.25rem+var(--safe-top))] right-5 px-3 py-1.5 rounded-full flex items-center gap-1.5 text-xs font-medium backdrop-blur-xl border active:scale-95 transition-all ${
          isDark
            ? 'bg-[#2A1523]/75 border-pink-200/15 text-pink-100'
            : 'bg-white/75 border-white text-rose-500 shadow-sm'
        }`}
      >
        {isDark ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
        <span>{isDark ? '暗夜莓果' : '樱花浅色'}</span>
      </button>

      <div
        className={`w-full max-w-[400px] rounded-[30px] border backdrop-blur-2xl p-7 sm:p-8 space-y-6 ${glassCard}`}
      >
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="relative w-16 h-16 rounded-[22px] bg-gradient-to-br from-rose-400 via-pink-500 to-fuchsia-500 text-white flex items-center justify-center shadow-[0_12px_28px_-8px_rgba(244,63,94,0.55)]">
            <Heart className="w-8 h-8 fill-white" />
            <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-white text-rose-500 flex items-center justify-center shadow-md">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
          </div>

          <div className="space-y-1">
            <h1 className={`text-2xl font-bold tracking-tight ${strongText}`}>SakuraOS</h1>
            <p className={`text-xs leading-relaxed ${mutedText}`}>
              双人专属私密空间 · 输入邮箱或用户名识别身份
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="sakura-identifier" className={`text-xs font-semibold flex items-center gap-1.5 ${mutedText}`}>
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
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-500 hover:brightness-105 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-[0_10px_24px_-8px_rgba(244,63,94,0.55)] active:scale-[0.98] transition-all disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>正在识别身份…</span>
              </>
            ) : (
              <>
                <span>进入空间</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div
          className={`pt-2 border-t flex items-center justify-center gap-1.5 text-[11px] ${
            isDark ? 'border-pink-200/10 text-pink-200/50' : 'border-rose-100 text-slate-400'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <span>仅限双人白名单成员验证进入</span>
        </div>
      </div>
    </main>
  );
}

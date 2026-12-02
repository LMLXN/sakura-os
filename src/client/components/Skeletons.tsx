import { AlertCircle, RefreshCw } from 'lucide-react';

interface SkeletonProps {
  isDark: boolean;
}

function pulseBg(isDark: boolean) {
  return isDark ? 'bg-pink-200/10' : 'bg-rose-200/45';
}

function cardBg(isDark: boolean) {
  return isDark
    ? 'bg-[#2A1523]/72 border-pink-200/15'
    : 'bg-white/72 border-white/85 shadow-[0_12px_34px_-10px_rgba(244,63,94,0.1)]';
}

export function DesktopSkeleton({
  isDark,
  isDesktop
}: {
  isDark: boolean;
  isDesktop: boolean;
}) {
  const pulse = pulseBg(isDark);
  const card = cardBg(isDark);

  return (
    <main
      className={`relative z-10 mx-auto ${
        isDesktop
          ? 'max-w-6xl px-5 pt-4 pb-28'
          : 'max-w-[520px] px-4 pt-[calc(1rem+var(--safe-top))] pb-[calc(7rem+var(--safe-bottom))]'
      } animate-pulse`}
    >
      {/* 顶栏骨架 */}
      <div className={`mb-5 h-11 rounded-2xl border backdrop-blur-xl ${card}`} />

      {/* 五大小组件骨架 */}
      <div className={isDesktop ? 'grid grid-cols-12 gap-5' : 'grid grid-cols-2 gap-3.5'}>
        <div className={`${isDesktop ? 'col-span-4' : 'col-span-1'} h-44 rounded-[22px] border p-4 space-y-3 ${card}`}>
          <div className={`h-3 w-16 rounded-full ${pulse}`} />
          <div className={`h-6 w-28 rounded-xl ${pulse}`} />
          <div className={`h-5 w-24 rounded-xl ${pulse}`} />
          <div className={`h-3 w-20 rounded-full mt-auto ${pulse}`} />
        </div>
        <div className={`${isDesktop ? 'col-span-4' : 'col-span-1'} h-44 rounded-[22px] border p-4 space-y-3 ${card}`}>
          <div className={`h-3 w-16 rounded-full ${pulse}`} />
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="flex flex-col items-center gap-2">
              <div className={`w-10 h-10 rounded-full ${pulse}`} />
              <div className={`h-3 w-12 rounded-full ${pulse}`} />
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className={`w-10 h-10 rounded-full ${pulse}`} />
              <div className={`h-3 w-12 rounded-full ${pulse}`} />
            </div>
          </div>
        </div>
        <div className={`${isDesktop ? 'col-span-4' : 'col-span-2'} h-44 rounded-[22px] border p-4 space-y-3 ${card}`}>
          <div className={`h-4 w-24 rounded-full ${pulse}`} />
          <div className={`h-16 w-full rounded-2xl ${pulse}`} />
          <div className={`h-3 w-32 rounded-full ${pulse}`} />
        </div>
        <div className={`${isDesktop ? 'col-span-7' : 'col-span-2'} h-36 rounded-[22px] border p-4 space-y-3 ${card}`}>
          <div className={`h-3 w-20 rounded-full ${pulse}`} />
          <div className={`h-20 w-full rounded-2xl ${pulse}`} />
        </div>
        <div className={`${isDesktop ? 'col-span-5' : 'col-span-2'} h-36 rounded-[22px] border p-4 space-y-3 ${card}`}>
          <div className={`h-3 w-28 rounded-full ${pulse}`} />
          <div className={`h-4 w-full rounded-full ${pulse}`} />
          <div className="flex justify-between pt-2">
            <div className={`h-3 w-16 rounded-full ${pulse}`} />
            <div className={`h-3 w-16 rounded-full ${pulse}`} />
            <div className={`h-3 w-16 rounded-full ${pulse}`} />
          </div>
        </div>
      </div>
    </main>
  );
}

export function JournalSkeleton({ isDark }: SkeletonProps) {
  const pulse = pulseBg(isDark);
  const card = isDark ? 'bg-white/6 border-pink-200/12' : 'bg-white/85 border-rose-100';

  return (
    <div className="space-y-4 animate-pulse">
      {[0, 1].map((idx) => (
        <div key={idx} className={`rounded-[22px] border p-4 space-y-3 ${card}`}>
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 rounded-full ${pulse}`} />
            <div className="space-y-1.5">
              <div className={`h-3.5 w-16 rounded-full ${pulse}`} />
              <div className={`h-2.5 w-28 rounded-full ${pulse}`} />
            </div>
          </div>
          <div className="space-y-2">
            <div className={`h-3.5 w-full rounded-full ${pulse}`} />
            <div className={`h-3.5 w-4/5 rounded-full ${pulse}`} />
          </div>
          <div className={`aspect-[16/9] w-full rounded-2xl ${pulse}`} />
        </div>
      ))}
    </div>
  );
}

export function GallerySkeleton({ isDark }: SkeletonProps) {
  const pulse = pulseBg(isDark);
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 animate-pulse">
      {Array.from({ length: 6 }).map((_, idx) => (
        <div
          key={idx}
          className={`aspect-[4/3] rounded-[20px] border ${
            isDark ? 'border-pink-200/10' : 'border-white'
          } ${pulse}`}
        />
      ))}
    </div>
  );
}

export function TimelineSkeleton({ isDark }: SkeletonProps) {
  const pulse = pulseBg(isDark);
  const card = isDark ? 'bg-white/6 border-pink-200/12' : 'bg-white/85 border-rose-100';

  return (
    <div className="relative pl-5 space-y-5 animate-pulse before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-[2px] before:bg-rose-300/40">
      {[0, 1, 2].map((idx) => (
        <div key={idx} className="relative space-y-2">
          <span className="absolute -left-[20px] top-1.5 w-3.5 h-3.5 rounded-full bg-rose-300/60" />
          <div className={`h-4 w-20 rounded-full ${pulse}`} />
          <div className={`rounded-[22px] border p-4 space-y-2.5 ${card}`}>
            <div className={`h-4 w-40 rounded-full ${pulse}`} />
            <div className={`h-3 w-full rounded-full ${pulse}`} />
            <div className={`h-3 w-2/3 rounded-full ${pulse}`} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function BucketSkeleton({ isDark }: SkeletonProps) {
  const pulse = pulseBg(isDark);
  const card = isDark ? 'bg-white/6 border-pink-200/12' : 'bg-white/85 border-rose-100';

  return (
    <div className="space-y-2 animate-pulse">
      {[0, 1, 2, 3].map((idx) => (
        <div
          key={idx}
          className={`rounded-[18px] border px-3.5 py-3 flex items-center gap-3 ${card}`}
        >
          <div className={`w-5 h-5 rounded-full shrink-0 ${pulse}`} />
          <div className="flex-1 space-y-1.5">
            <div className={`h-3.5 w-3/4 rounded-full ${pulse}`} />
            <div className={`h-2.5 w-24 rounded-full ${pulse}`} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ErrorRetryCard({
  message,
  onRetry,
  isDark
}: {
  message: string;
  onRetry: () => void;
  isDark: boolean;
}) {
  return (
    <div
      className={`rounded-[22px] border p-6 text-center space-y-3 ${
        isDark
          ? 'bg-white/6 border-rose-400/25 text-pink-50'
          : 'bg-white/85 border-rose-200 text-slate-800 shadow-sm'
      }`}
    >
      <div className="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-500 mx-auto flex items-center justify-center">
        <AlertCircle className="w-5 h-5" />
      </div>
      <div className="space-y-1">
        <p className="text-xs font-semibold">加载遇到一点小波动</p>
        <p className={`text-[11px] ${isDark ? 'text-pink-200/65' : 'text-slate-500'}`}>{message}</p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="px-4 py-1.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 active:scale-95 transition-transform shadow-sm"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        点击重试
      </button>
    </div>
  );
}

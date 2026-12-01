import { useMemo } from 'react';
import { HardDrive } from 'lucide-react';
import type { R2UsageSummary } from '../../types';

interface R2StorageWidgetProps {
  r2Usage: R2UsageSummary;
  isDark: boolean;
  isDesktopLayout: boolean;
}

function formatByteLabel(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  const kb = bytes / 1024;
  return `${Math.round(kb)} KB`;
}

export function R2StorageWidget({
  r2Usage,
  isDark,
  isDesktopLayout
}: R2StorageWidgetProps) {
  const glassCard = isDark
    ? 'bg-[#2A1523]/72 border-pink-200/15 shadow-[0_12px_36px_-10px_rgba(0,0,0,0.55)] text-pink-50'
    : 'bg-white/72 border-white/85 shadow-[0_12px_34px_-10px_rgba(244,63,94,0.14)] text-slate-800';
  const mutedText = isDark ? 'text-pink-200/60' : 'text-slate-500';
  const strongText = isDark ? 'text-pink-50' : 'text-slate-900';

  const stats = useMemo(() => {
    const totalBytes = r2Usage.thumbBytes + r2Usage.originalPhotoBytes + r2Usage.videoBytes;
    const limitBytes = Math.max(1, r2Usage.limitGb) * 1024 * 1024 * 1024;
    const totalGB = (totalBytes / (1024 * 1024 * 1024)).toFixed(2);
    const thumbPct = Math.min(100, (r2Usage.thumbBytes / limitBytes) * 100);
    const origPct = Math.min(100 - thumbPct, (r2Usage.originalPhotoBytes / limitBytes) * 100);
    const videoPct = Math.min(100 - thumbPct - origPct, (r2Usage.videoBytes / limitBytes) * 100);
    return { totalBytes, totalGB, thumbPct, origPct, videoPct };
  }, [r2Usage]);

  return (
    <div
      className={`${isDesktopLayout ? 'col-span-5' : 'col-span-2'} ${glassCard} backdrop-blur-xl border rounded-[22px] p-4 flex flex-col justify-between`}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold flex items-center gap-1.5">
          <HardDrive className="w-3.5 h-3.5 text-rose-500" />
          Cloudflare R2 空间
        </span>
        <span className={`text-xs font-semibold tabular-nums ${strongText}`}>
          {stats.totalGB} GB{' '}
          <span className={`font-normal ${mutedText}`}>/ {r2Usage.limitGb.toFixed(1)} GB</span>
        </span>
      </div>

      <div
        className={`w-full h-3.5 rounded-full overflow-hidden flex gap-0.5 p-0.5 ${
          isDark ? 'bg-white/10' : 'bg-slate-200/75'
        }`}
      >
        {stats.totalBytes > 0 ? (
          <>
            {r2Usage.thumbBytes > 0 && (
              <div
                style={{ width: `${Math.max(4, stats.thumbPct)}%` }}
                className="h-full rounded-l-full bg-pink-400 transition-all duration-500"
                title="缩略图 WebP"
              />
            )}
            {r2Usage.originalPhotoBytes > 0 && (
              <div
                style={{ width: `${Math.max(6, stats.origPct)}%` }}
                className="h-full bg-rose-500 transition-all duration-500"
                title="无损原图"
              />
            )}
            {r2Usage.videoBytes > 0 && (
              <div
                style={{ width: `${Math.max(6, stats.videoPct)}%` }}
                className="h-full rounded-r-full bg-purple-400 transition-all duration-500"
                title="短视频"
              />
            )}
          </>
        ) : (
          <div className="h-full w-2 rounded-full bg-rose-300/60" />
        )}
      </div>

      <div className={`flex flex-wrap items-center justify-between gap-2 mt-3 text-[10px] ${mutedText}`}>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-pink-400" />
          缩略图 ({formatByteLabel(r2Usage.thumbBytes)})
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-rose-500" />
          无损原图 ({formatByteLabel(r2Usage.originalPhotoBytes)})
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-purple-400" />
          短视频 ({formatByteLabel(r2Usage.videoBytes)})
        </span>
      </div>
    </div>
  );
}

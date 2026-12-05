import { memo, useMemo } from 'react';
import { CheckCircle2, Cloud, Upload } from 'lucide-react';
import type { R2UsageSummary } from '../../types';

interface R2StorageWidgetProps {
  r2Usage: R2UsageSummary;
  isDark: boolean;
  isDesktopLayout: boolean;
  onOpenGallery?: () => void;
}

function formatByteLabel(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  const kb = bytes / 1024;
  return `${Math.round(kb)} KB`;
}

export const R2StorageWidget = memo(function R2StorageWidget({
  r2Usage,
  isDark,
  isDesktopLayout,
  onOpenGallery
}: R2StorageWidgetProps) {
  const glassCard = isDark ? 'journal-card-dark' : 'journal-card-light';
  const mutedText = isDark ? 'text-pink-200/65' : 'text-[#7D5C6B]';
  const strongText = isDark ? 'text-[#FFF1F6]' : 'text-[#3D2430]';

  const stats = useMemo(() => {
    const totalBytes = r2Usage.thumbBytes + r2Usage.originalPhotoBytes + r2Usage.videoBytes;
    const limitBytes = Math.max(1, r2Usage.limitGb) * 1024 * 1024 * 1024;
    const totalGB = (totalBytes / (1024 * 1024 * 1024)).toFixed(2);
    const remainingGb = Math.max(0, r2Usage.limitGb - totalBytes / (1024 * 1024 * 1024)).toFixed(2);
    const thumbPct = Math.min(100, (r2Usage.thumbBytes / limitBytes) * 100);
    const origPct = Math.min(100 - thumbPct, (r2Usage.originalPhotoBytes / limitBytes) * 100);
    const videoPct = Math.min(100 - thumbPct - origPct, (r2Usage.videoBytes / limitBytes) * 100);
    const usedPct = Math.min(100, (totalBytes / limitBytes) * 100);
    const usedPctLabel =
      totalBytes === 0
        ? '0%'
        : usedPct < 0.01
          ? '<0.01%'
          : usedPct < 1
            ? `${usedPct.toFixed(2)}%`
            : `${usedPct.toFixed(1)}%`;

    return { totalBytes, totalGB, remainingGb, thumbPct, origPct, videoPct, usedPctLabel };
  }, [r2Usage]);

  return (
    <div
      className={`${isDesktopLayout ? 'col-span-6' : 'col-span-2'} ${glassCard} md:backdrop-blur-sm border rounded-2xl p-4 flex flex-col justify-between relative overflow-visible`}
    >
      <span className="washi-tape washi-mint washi-gingham !left-auto !right-8 !translate-x-0 !rotate-1">
        R2 CLOUD VAULT
      </span>

      <div className="flex items-center justify-between gap-2 pt-1">
        <span
          className={`font-journal-display ${
            isDesktopLayout ? 'text-[15px]' : 'text-xs'
          } font-bold flex items-center gap-1.5 ${strongText}`}
        >
          <Cloud className="w-4 h-4 text-[#059669]" />
          Cloudflare R2 空间
        </span>

        {onOpenGallery && (
          <button
            type="button"
            onClick={onOpenGallery}
            className={`px-2.5 py-0.5 rounded-md border border-dashed text-[11px] font-bold inline-flex items-center gap-1 transition-colors active:scale-95 ${
              isDark
                ? 'bg-emerald-500/18 border-emerald-400/35 text-emerald-200 hover:bg-emerald-500/28'
                : 'bg-[#DCF2E4] border-[#86EFAC] text-[#166534] hover:bg-[#C9EBD4]'
            }`}
          >
            <Upload className="w-3 h-3" />
            <span>夹入新文件</span>
          </button>
        )}
      </div>

      {/* 容量读数 + 严格按实际占比的分段尺子进度条 + 3 张和纸图例小卡 */}
      <div className="my-2 flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-1.5 font-journal-display">
            <span className={`text-2xl font-black tabular-nums ${strongText}`}>
              {stats.totalGB}
            </span>
            <span className={`text-xs ${mutedText}`}>
              GB / {r2Usage.limitGb.toFixed(1)} GB (手账回忆库)
            </span>
          </div>
          <span
            className={`stamp-badge px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${
              isDark
                ? 'bg-emerald-500/15 text-emerald-200 border-emerald-400/50'
                : 'bg-[#EBF7EE] text-[#166534] border-[#86EFAC]'
            }`}
          >
            ♥ 已用 {stats.usedPctLabel}
          </span>
        </div>

        <div
          className={`w-full h-4 rounded-full p-0.5 flex items-center overflow-hidden border shadow-inner ${
            isDark ? 'bg-[#22101B]/80 border-pink-200/15' : 'bg-[#FAF3EC] border-[#E8D4C4]'
          }`}
        >
          {r2Usage.thumbBytes > 0 && (
            <div
              style={{ width: `${stats.thumbPct}%` }}
              className="h-full bg-[#DE2B54] rounded-l-full transition-all duration-500"
              title={`缩略图 WebP：${formatByteLabel(r2Usage.thumbBytes)} (${stats.thumbPct.toFixed(2)}%)`}
            />
          )}
          {r2Usage.originalPhotoBytes > 0 && (
            <div
              style={{ width: `${stats.origPct}%` }}
              className="h-full bg-[#FDBA74] transition-all duration-500"
              title={`无损原图：${formatByteLabel(r2Usage.originalPhotoBytes)} (${stats.origPct.toFixed(2)}%)`}
            />
          )}
          {r2Usage.videoBytes > 0 && (
            <div
              style={{ width: `${stats.videoPct}%` }}
              className="h-full bg-[#D4B39B] transition-all duration-500"
              title={`纪念短片：${formatByteLabel(r2Usage.videoBytes)} (${stats.videoPct.toFixed(2)}%)`}
            />
          )}
        </div>

        {/* 3 张和纸图例色样小卡 */}
        <div className="grid grid-cols-3 gap-2 pt-0.5">
          <div
            className={`p-1.5 rounded-lg border flex items-center gap-1.5 ${
              isDark ? 'bg-rose-500/12 border-pink-300/20' : 'bg-[#FFF2F6] border-[#FAD0DE]'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-[#DE2B54] shrink-0 ring-1 ring-white" />
            <div className="flex flex-col min-w-0">
              <span className={`text-[11px] font-bold truncate ${strongText}`}>缩略图</span>
              <span className={`text-[10px] tabular-nums truncate ${mutedText}`}>
                {formatByteLabel(r2Usage.thumbBytes)}
              </span>
            </div>
          </div>

          <div
            className={`p-1.5 rounded-lg border flex items-center gap-1.5 ${
              isDark ? 'bg-amber-500/12 border-amber-300/20' : 'bg-[#FFF7ED] border-[#FED7AA]'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-[#FDBA74] shrink-0 ring-1 ring-white" />
            <div className="flex flex-col min-w-0">
              <span className={`text-[11px] font-bold truncate ${strongText}`}>原图</span>
              <span className={`text-[10px] tabular-nums truncate ${mutedText}`}>
                {formatByteLabel(r2Usage.originalPhotoBytes)}
              </span>
            </div>
          </div>

          <div
            className={`p-1.5 rounded-lg border flex items-center gap-1.5 ${
              isDark ? 'bg-white/6 border-pink-200/15' : 'bg-[#FAF4ED] border-[#E9D5C4]'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-[#D4B39B] shrink-0 ring-1 ring-white" />
            <div className="flex flex-col min-w-0">
              <span className={`text-[11px] font-bold truncate ${strongText}`}>纪念短片</span>
              <span className={`text-[10px] tabular-nums truncate ${mutedText}`}>
                {formatByteLabel(r2Usage.videoBytes)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 底部虚线缝边 */}
      <div
        className={`pt-2 border-t border-dashed flex items-center justify-between text-[11px] ${
          isDark ? 'border-pink-200/15' : 'border-[#EDD3C4]'
        } ${mutedText}`}
      >
        <span className="flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
          <span>边缘节点已加密归档</span>
        </span>
        <span className="font-bold text-[#DE2B54] dark:text-pink-200 tabular-nums">
          {stats.remainingGb} GB 满满余量
        </span>
      </div>
    </div>
  );
});

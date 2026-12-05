import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Heart,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  Trash2,
  Upload,
  Users,
  X
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatPhotoDisplayTitle } from '../../lib/calendar';
import { uploadMediaToR2 } from '../../lib/mediaUpload';
import { lockBodyScroll, registerOverlayBack } from '../../lib/overlayBack';
import {
  buildOrderedPhotoCandidates,
  buildOrderedVideoCandidates,
  mediaUrlMemory
} from '../../../shared/galleryMedia';
import { ErrorRetryCard, GallerySkeleton } from '../Skeletons';
import type {
  GalleryItem,
  MediaVisibility,
  R2UsageSummary,
  UserId,
  UserProfile
} from '../../types';

type GalleryTab = 'all' | 'favorites' | 'videos';

interface UploadBatchState {
  scopeLabel: string;
  total: number;
  completed: number;
  succeeded: number;
  failed: number;
  currentFileName: string;
  currentFilePercent: number;
}

interface FailedUploadItem {
  file: File;
  visibility: MediaVisibility;
  reason: string;
}

interface GalleryAppProps {
  currentUser: UserId;
  users: Record<UserId, UserProfile>;
  isDark: boolean;
  onR2Update: (usage: R2UsageSummary) => void;
  onLightboxChange?: (open: boolean) => void;
  showToast: (msg: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatDuration(sec: number | null): string {
  if (!sec || sec <= 0) return '原画视频';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatFileKind(mimeType: string, mediaType: 'photo' | 'video'): string {
  const sub = mimeType.split('/')[1]?.toUpperCase();
  if (sub && sub.length <= 6 && sub !== 'OCTET-STREAM') {
    return sub === 'JPEG' ? 'JPG' : sub === 'QUICKTIME' ? 'MOV' : sub;
  }
  return mediaType === 'video' ? 'MP4' : '原图';
}

const MEDIA_STALL_FALLBACK_MS = 6_000;
const MEDIA_FINAL_TIMEOUT_MS = 10_000;

const GalleryThumbImage = memo(function GalleryThumbImage({
  item,
  alt,
  eager
}: {
  item: GalleryItem;
  alt: string;
  eager: boolean;
}) {
  const candidates = useMemo(
    () =>
      buildOrderedPhotoCandidates(item, {
        cachedUrl: mediaUrlMemory.getResolvedUrl(item.id),
        preferSameOrigin: mediaUrlMemory.shouldPreferSameOrigin(),
        includeOriginal: item.mediaType !== 'video' && !item.thumbUrl
      }),
    [item.id, item.thumbUrl, item.originalUrl, item.mediaType]
  );
  const [idx, setIdx] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setIdx(0);
    setLoaded(false);
    setFailed(false);
  }, [item.id, item.thumbUrl]);

  const src = candidates[idx];

  useEffect(() => {
    if (!src || failed) return;
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      mediaUrlMemory.markLoaded(item.id, src, window.location.origin);
      setLoaded(true);
    }
  }, [item.id, src, failed]);

  // 跨源 R2 缩略图长时间挂起时自动切换至同源兜底，避免列表空白
  useEffect(() => {
    if (!src || loaded || failed) return;
    if (idx + 1 >= candidates.length) return;
    const timer = window.setTimeout(() => {
      const img = imgRef.current;
      if (img && img.complete && img.naturalWidth > 0) {
        mediaUrlMemory.markLoaded(item.id, src, window.location.origin);
        setLoaded(true);
        return;
      }
      mediaUrlMemory.markFailed(item.id, src, Date.now(), window.location.origin);
      setIdx((prev) => (prev + 1 < candidates.length ? prev + 1 : prev));
    }, MEDIA_STALL_FALLBACK_MS);
    return () => window.clearTimeout(timer);
  }, [item.id, src, loaded, failed, idx, candidates.length]);

  if (!src || failed) {
    if (item.mediaType === 'video') {
      return (
        <div className="w-full h-full bg-gradient-to-br from-rose-400/80 via-pink-500/75 to-fuchsia-600/80 flex items-center justify-center text-white">
          <Film className="w-7 h-7 opacity-90" aria-hidden="true" />
        </div>
      );
    }
    return (
      <div className="w-full h-full bg-rose-100/70 dark:bg-white/8 flex flex-col items-center justify-center gap-1 text-[#9A6F80] dark:text-pink-200/70">
        <AlertCircle className="w-5 h-5 opacity-75" />
        <span className="text-[10px]">点开重试</span>
      </div>
    );
  }

  return (
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={eager ? 'high' : 'low'}
      onLoad={() => {
        mediaUrlMemory.markLoaded(item.id, src, window.location.origin);
        setLoaded(true);
      }}
      onError={() => {
        mediaUrlMemory.markFailed(item.id, src, Date.now(), window.location.origin);
        if (idx + 1 < candidates.length) {
          setIdx((prev) => prev + 1);
        } else {
          setFailed(true);
        }
      }}
      className="w-full h-full object-cover object-[50%_22%] sm:group-hover:scale-[1.03] sm:transition-transform sm:duration-300"
    />
  );
});

function LightboxMediaStage({ item, alt }: { item: GalleryItem; alt: string }) {
  const [photoIdx, setPhotoIdx] = useState(0);
  const [photoStatus, setPhotoStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [retryNonce, setRetryNonce] = useState(0);
  const [videoIdx, setVideoIdx] = useState(0);
  const [videoStatus, setVideoStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [videoRetryNonce, setVideoRetryNonce] = useState(0);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const photoCandidates = useMemo(
    () =>
      buildOrderedPhotoCandidates(item, {
        cachedUrl: retryNonce > 0 ? null : mediaUrlMemory.getResolvedUrl(item.id),
        preferSameOrigin: mediaUrlMemory.shouldPreferSameOrigin(),
        retryNonce,
        includeOriginal: true
      }),
    [item.id, item.thumbUrl, item.originalUrl, retryNonce]
  );

  const videoCandidates = useMemo(
    () =>
      buildOrderedVideoCandidates(item, {
        preferSameOrigin: mediaUrlMemory.shouldPreferSameOrigin(),
        retryNonce: videoRetryNonce
      }),
    [item.id, item.originalUrl, videoRetryNonce]
  );

  useEffect(() => {
    setPhotoIdx(0);
    setPhotoStatus('loading');
    setRetryNonce(0);
    setVideoIdx(0);
    setVideoStatus('loading');
    setVideoRetryNonce(0);
  }, [item.id]);

  // 卸载或切换视频时主动释放底层 MediaCodec 解码器，防止连续切视频拖死移动端 WebView
  useEffect(() => {
    if (item.mediaType !== 'video') return;
    return () => {
      const video = videoRef.current;
      if (!video) return;
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {
        // ignore cleanup errors
      }
    };
  }, [item.mediaType, item.id, videoIdx, videoRetryNonce]);

  const currentPhotoSrc = photoCandidates[photoIdx] || item.originalUrl;

  // 命中缓存时立即消除加载提示，避免 onLoad 提前完成导致骨架残留
  useEffect(() => {
    if (item.mediaType !== 'photo') return;
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      mediaUrlMemory.markLoaded(item.id, currentPhotoSrc, window.location.origin);
      setPhotoStatus('loaded');
    }
  }, [item.mediaType, item.id, currentPhotoSrc, photoIdx, retryNonce]);

  // 超时自动切下一候选源；末级候选超时则切错误态给出重试按钮，彻底杜绝无限转圈
  useEffect(() => {
    if (item.mediaType !== 'photo' || photoStatus !== 'loading') return;
    const hasNextCandidate = photoIdx + 1 < photoCandidates.length;
    const timeoutMs = hasNextCandidate ? MEDIA_STALL_FALLBACK_MS : MEDIA_FINAL_TIMEOUT_MS;
    const timer = window.setTimeout(() => {
      const img = imgRef.current;
      if (img && img.complete && img.naturalWidth > 0) {
        mediaUrlMemory.markLoaded(item.id, currentPhotoSrc, window.location.origin);
        setPhotoStatus('loaded');
        return;
      }
      mediaUrlMemory.markFailed(item.id, currentPhotoSrc, Date.now(), window.location.origin);
      if (hasNextCandidate) {
        setPhotoIdx((prev) => prev + 1);
      } else {
        setPhotoStatus('error');
      }
    }, timeoutMs);
    return () => window.clearTimeout(timer);
  }, [item.mediaType, item.id, photoStatus, photoIdx, photoCandidates.length, currentPhotoSrc]);

  if (item.mediaType === 'video') {
    const videoSrc = videoCandidates[videoIdx] || item.originalUrl;
    if (videoStatus === 'error') {
      return (
        <div className="flex flex-col items-center justify-center gap-3 px-6 text-center text-white/85">
          <AlertCircle className="w-7 h-7 text-rose-300" />
          <p className="text-xs leading-relaxed">视频暂时加载失败，请检查网络后重试</p>
          <button
            type="button"
            onClick={() => {
              mediaUrlMemory.clearForRetry(item.id);
              setVideoIdx(0);
              setVideoStatus('loading');
              setVideoRetryNonce((n) => n + 1);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold active:scale-95 transition-transform"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>重新加载</span>
          </button>
        </div>
      );
    }
    return (
      <video
        ref={videoRef}
        key={`${item.id}-${videoIdx}-${videoRetryNonce}`}
        src={videoSrc}
        poster={item.thumbUrl || undefined}
        preload="metadata"
        controls
        autoPlay
        playsInline
        onLoadedData={() => setVideoStatus('ready')}
        onCanPlay={() => setVideoStatus('ready')}
        onError={() => {
          mediaUrlMemory.markFailed(item.id, videoSrc, Date.now(), window.location.origin);
          if (videoIdx + 1 < videoCandidates.length) {
            setVideoIdx((prev) => prev + 1);
          } else {
            setVideoStatus('error');
          }
        }}
        className="w-full h-full max-h-full object-contain"
      />
    );
  }

  return (
    <>
      {photoStatus === 'loading' && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#120A10]/65 text-white/85">
          <Loader2 className="w-6 h-6 animate-spin text-rose-300" />
          <span className="text-xs">正在加载照片…</span>
        </div>
      )}

      {photoStatus === 'error' ? (
        <div className="flex flex-col items-center justify-center gap-3 px-6 text-center text-white/85">
          <AlertCircle className="w-7 h-7 text-rose-300" />
          <p className="text-xs leading-relaxed">照片暂时加载失败，可能是网络波动导致</p>
          <button
            type="button"
            onClick={() => {
              mediaUrlMemory.clearForRetry(item.id);
              setPhotoIdx(0);
              setPhotoStatus('loading');
              setRetryNonce((n) => n + 1);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold active:scale-95 transition-transform"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>重新加载</span>
          </button>
        </div>
      ) : (
        <img
          ref={imgRef}
          key={`${item.id}-${photoIdx}-${retryNonce}`}
          src={currentPhotoSrc}
          alt={alt}
          decoding="async"
          onLoad={() => {
            mediaUrlMemory.markLoaded(item.id, currentPhotoSrc, window.location.origin);
            setPhotoStatus('loaded');
          }}
          onError={() => {
            mediaUrlMemory.markFailed(item.id, currentPhotoSrc, Date.now(), window.location.origin);
            if (photoIdx + 1 < photoCandidates.length) {
              setPhotoIdx((prev) => prev + 1);
              setPhotoStatus('loading');
            } else {
              setPhotoStatus('error');
            }
          }}
          className="max-w-full max-h-full w-auto h-auto object-contain block select-none"
        />
      )}
    </>
  );
}

export interface GalleryLightboxProps {
  item: GalleryItem;
  items: GalleryItem[];
  currentUser: UserId;
  users: Record<UserId, UserProfile>;
  updatingVisibilityId?: string | null;
  deletingId?: string | null;
  onSelect: (item: GalleryItem) => void;
  onClose: () => void;
  onToggleFavorite: (id: string) => void | Promise<void>;
  onToggleVisibility: (item: GalleryItem) => void | Promise<void>;
  onDelete: (id: string) => void | Promise<void>;
}

export const GalleryLightbox = memo(function GalleryLightbox({
  item,
  items,
  currentUser,
  users,
  updatingVisibilityId = null,
  deletingId = null,
  onSelect,
  onClose,
  onToggleFavorite,
  onToggleVisibility,
  onDelete
}: GalleryLightboxProps) {
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const currentIndex = items.findIndex((it) => it.id === item.id);
  const hasMultiple = items.length > 1 && currentIndex >= 0;
  const hasPrev = hasMultiple && currentIndex > 0;
  const hasNext = hasMultiple && currentIndex < items.length - 1;

  const goPrev = useCallback(() => {
    if (hasPrev) onSelect(items[currentIndex - 1]);
  }, [hasPrev, items, currentIndex, onSelect]);

  const goNext = useCallback(() => {
    if (hasNext) onSelect(items[currentIndex + 1]);
  }, [hasNext, items, currentIndex, onSelect]);

  // 锁定底层页面滚动并接入 Android 系统返回键 / 浏览器后退关闭
  useEffect(() => {
    const releaseScroll = lockBodyScroll();
    const unregisterBack = registerOverlayBack(() => onCloseRef.current());
    return () => {
      unregisterBack();
      releaseScroll();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      } else if (e.key === 'ArrowLeft' && hasPrev) {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight' && hasNext) {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [hasPrev, hasNext, goPrev, goNext]);

  if (typeof document === 'undefined') return null;

  const displayTitle = formatPhotoDisplayTitle(item.title, {
    location: item.location,
    takenDate: item.takenDate,
    isVideo: item.mediaType === 'video'
  }).text;

  const uploaderName = users[item.author]?.name ?? item.author;
  const locationText =
    item.location && !(item.visibility === 'private' && item.location === '仅自己可见')
      ? item.location
      : '';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="相册大图预览"
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-[#120A10] flex flex-col items-center justify-between gap-2.5 sm:gap-3 pt-[calc(0.875rem+var(--safe-top))] pb-[calc(0.875rem+var(--safe-bottom))] px-3.5 sm:p-6 overscroll-none"
    >
      {/* 顶部详细信息栏（标题、可见范围、序号、日期、上传者与来源） */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl flex items-start justify-between gap-2.5 text-white shrink-0"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="text-sm sm:text-[15px] font-bold truncate max-w-full">{displayTitle}</h3>
            <span className="px-2 py-0.5 rounded-full bg-white/15 border border-white/15 text-[10px] font-medium inline-flex items-center gap-1 shrink-0">
              {item.visibility === 'private' ? (
                <>
                  <Lock className="w-2.5 h-2.5" />
                  <span>仅自己可见</span>
                </>
              ) : (
                <>
                  <Users className="w-2.5 h-2.5" />
                  <span>双方都可见</span>
                </>
              )}
            </span>
            {hasMultiple && (
              <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] text-white/80 tabular-nums shrink-0">
                {currentIndex + 1} / {items.length}
              </span>
            )}
          </div>
          <p className="text-[11px] text-white/75 mt-1 leading-snug break-words">
            <span className="tabular-nums">{item.takenDate}</span>
            <span> · 上传者：{uploaderName}</span>
            {locationText ? <span> · {locationText}</span> : null}
          </p>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          aria-label="关闭窗口"
          className="w-9 h-9 rounded-full bg-white/18 hover:bg-white/28 border border-white/15 flex items-center justify-center shrink-0 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 中央自适应媒体舞台（100% 不透明根底 + 无动画离屏层/无 backdrop-filter/无 transform，避免 Android WebView 合成器裁切） */}
      <div
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          if (item.mediaType !== 'photo' || !hasMultiple || e.touches.length !== 1) return;
          touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }}
        onTouchCancel={() => {
          touchStartRef.current = null;
        }}
        onTouchEnd={(e) => {
          const start = touchStartRef.current;
          touchStartRef.current = null;
          if (!start || e.changedTouches.length !== 1) return;
          const dx = e.changedTouches[0].clientX - start.x;
          const dy = e.changedTouches[0].clientY - start.y;
          if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            if (dx > 0) goPrev();
            else goNext();
          }
        }}
        className={`w-full max-w-3xl flex-1 min-h-0 rounded-[22px] sm:rounded-[24px] overflow-hidden shadow-2xl border border-white/15 relative bg-black flex items-center justify-center ${
          item.mediaType === 'photo' ? 'touch-none' : ''
        }`}
      >
        <div className="relative w-full h-full flex items-center justify-center">
          <LightboxMediaStage item={item} alt={displayTitle} />
        </div>

        {hasMultiple && (
          <div className="pointer-events-none absolute inset-y-0 inset-x-2.5 flex items-center justify-between z-20">
            <button
              type="button"
              disabled={!hasPrev}
              onClick={goPrev}
              aria-label="上一张"
              title="上一张"
              className="pointer-events-auto w-9 h-9 rounded-full bg-[#1A0D16]/75 hover:bg-[#1A0D16]/90 border border-white/20 text-white flex items-center justify-center transition-opacity disabled:opacity-25 disabled:pointer-events-none"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              disabled={!hasNext}
              onClick={goNext}
              aria-label="下一张"
              title="下一张"
              className="pointer-events-auto w-9 h-9 rounded-full bg-[#1A0D16]/75 hover:bg-[#1A0D16]/90 border border-white/20 text-white flex items-center justify-center transition-opacity disabled:opacity-25 disabled:pointer-events-none"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      {/* 底部元信息与操作栏 */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-[20px] sm:rounded-[22px] bg-[#241620]/96 border border-white/15 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 shrink-0"
      >
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/15 font-medium tabular-nums">
            {item.mediaType === 'video'
              ? item.durationSec
                ? `视频 · ${formatDuration(item.durationSec)}`
                : '原画视频'
              : `照片 · ${formatFileKind(item.mimeType, 'photo')}`}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-rose-500/28 border border-rose-300/30 tabular-nums">
            {item.mediaType === 'video'
              ? 'Range 分片流'
              : item.thumbSizeBytes > 0
                ? `预览 ${formatBytes(item.thumbSizeBytes)} WebP`
                : '原图直出'}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-white/85 tabular-nums">
            原件 {formatBytes(item.originalSizeBytes)} {formatFileKind(item.mimeType, item.mediaType)}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void onToggleFavorite(item.id)}
              aria-label={item.favorite ? '移出精选集' : '加入精选集'}
              title={item.favorite ? '移出精选集' : '加入精选集'}
              className="p-2 rounded-full bg-white/15 hover:bg-white/25 transition-colors"
            >
              <Heart
                className={`w-4 h-4 ${
                  item.favorite ? 'fill-rose-400 text-rose-400' : 'text-white'
                }`}
              />
            </button>
            {item.author === currentUser && (
              <button
                type="button"
                disabled={updatingVisibilityId === item.id}
                onClick={() => void onToggleVisibility(item)}
                className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-[11px] font-medium inline-flex items-center gap-1 transition-colors disabled:opacity-50"
              >
                {item.visibility === 'private' ? (
                  <>
                    <Users className="w-3.5 h-3.5" />
                    <span>改为双方可见</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>改为仅自己可见</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              disabled={deletingId === item.id}
              onClick={() => void onDelete(item.id)}
              aria-label="删除媒体"
              title="删除媒体"
              className="p-2 rounded-full bg-white/15 hover:bg-rose-500/80 transition-colors disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4 text-white" />
            </button>
          </div>
          <a
            href={item.downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            download
            className="px-3.5 py-1.5 rounded-full bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>保存原件</span>
          </a>
        </div>
      </div>
    </div>,
    document.body
  );
});

export const GalleryApp = memo(function GalleryApp({
  currentUser,
  users,
  isDark,
  onR2Update,
  onLightboxChange,
  showToast
}: GalleryAppProps) {
  const [scope, setScope] = useState<MediaVisibility>('shared');
  const [tab, setTab] = useState<GalleryTab>('all');
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedItem, setSelectedItem] = useState<GalleryItem | null>(null);
  const [uploadPanelOpen, setUploadPanelOpen] = useState(false);
  const [uploadVisibility, setUploadVisibility] = useState<MediaVisibility>('shared');
  const [uploadBatch, setUploadBatch] = useState<UploadBatchState | null>(null);
  const [failedUploads, setFailedUploads] = useState<FailedUploadItem[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [updatingVisibilityId, setUpdatingVisibilityId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const deletingIdRef = useRef<string | null>(null);
  const updatingVisibilityIdRef = useRef<string | null>(null);

  useEffect(() => {
    onLightboxChange?.(Boolean(selectedItem));
    return () => {
      onLightboxChange?.(false);
    };
  }, [selectedItem, onLightboxChange]);

  const handleCloseLightbox = useCallback(() => setSelectedItem(null), []);

  const muted = isDark ? 'text-pink-200/65' : 'text-[#7D5C6B]';
  const cardStyle = isDark ? 'journal-card-dark' : 'journal-card-light';

  const fetchGallery = useCallback(
    async (
      targetScope: MediaVisibility,
      targetTab: GalleryTab,
      offset = 0,
      append = false
    ) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setLoadError(null);
      }
      try {
        const res = await apiFetch<{
          items: GalleryItem[];
          total: number;
          hasMore: boolean;
        }>(`/api/gallery?scope=${targetScope}&tab=${targetTab}&limit=24&offset=${offset}`);
        setItems((prev) => (append ? [...prev, ...res.items] : res.items));
        setHasMore(res.hasMore);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '加载私密相册失败';
        if (!append) setLoadError(msg);
        showToast(msg);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    void fetchGallery(scope, tab, 0, false);
  }, [scope, tab, fetchGallery]);

  const handleToggleUploadPanel = () => {
    if (uploadBatch) return;
    setUploadPanelOpen((prev) => {
      const next = !prev;
      if (next) {
        setUploadVisibility(scope);
      }
      return next;
    });
  };

  const runUploadBatch = async (files: File[], targetVisibility: MediaVisibility) => {
    if (!files.length || uploadBatch) return;

    const scopeLabel = targetVisibility === 'private' ? '仅自己可见' : '双方都可见';
    setUploadPanelOpen(false);
    setFailedUploads([]);
    setUploadBatch({
      scopeLabel,
      total: files.length,
      completed: 0,
      succeeded: 0,
      failed: 0,
      currentFileName: files[0].name.slice(0, 20),
      currentFilePercent: 0
    });

    let notifiedPartner = false;
    let succeeded = 0;
    const failedList: FailedUploadItem[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const shortName = file.name.slice(0, 20) || `文件 ${i + 1}`;
        setUploadBatch((prev) =>
          prev
            ? {
                ...prev,
                currentFileName: shortName,
                currentFilePercent: 0
              }
            : prev
        );

        try {
          const res = await uploadMediaToR2(file, {
            location: targetVisibility === 'private' ? '仅自己可见' : '私密相册',
            showInGallery: true,
            visibility: targetVisibility,
            notifyPush: targetVisibility === 'shared' && !notifiedPartner,
            onProgress: (pct) => {
              setUploadBatch((prev) =>
                prev ? { ...prev, currentFilePercent: pct } : prev
              );
            }
          });
          succeeded += 1;
          if (targetVisibility === 'shared') {
            notifiedPartner = true;
          }
          onR2Update(res.r2Usage);
          if (
            targetVisibility === scope &&
            (tab === 'all' || (tab === 'videos' && res.media.mediaType === 'video'))
          ) {
            setItems((prev) =>
              prev.some((item) => item.id === res.media.id) ? prev : [res.media, ...prev]
            );
          }
        } catch (err) {
          const reason = err instanceof Error ? err.message : '上传失败';
          failedList.push({ file, visibility: targetVisibility, reason });
        }

        setUploadBatch((prev) =>
          prev
            ? {
                ...prev,
                completed: i + 1,
                succeeded,
                failed: failedList.length,
                currentFilePercent: 0
              }
            : prev
        );
      }

      if (targetVisibility !== scope && succeeded > 0) {
        setScope(targetVisibility);
      }

      if (failedList.length > 0) {
        setFailedUploads(failedList);
        showToast(`上传完成：成功 ${succeeded} 个，失败 ${failedList.length} 个（可一键重试）`);
      } else if (succeeded > 0) {
        showToast(`已全部上传 ${succeeded} 个回忆至「${scopeLabel}」`);
      }
    } finally {
      setUploadBatch(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleUploadMedia = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || uploadBatch) return;
    void runUploadBatch(files, uploadVisibility);
  };

  const handleRetryFailed = () => {
    if (!failedUploads.length || uploadBatch) return;
    const retryTarget = failedUploads[0].visibility;
    const filesToRetry = failedUploads
      .filter((item) => item.visibility === retryTarget)
      .map((item) => item.file);
    void runUploadBatch(filesToRetry, retryTarget);
  };

  const toggleFavorite = useCallback(
    async (id: string) => {
      try {
        const res = await apiFetch<{ id: string; favorite: boolean }>(
          `/api/gallery/${id}/favorite`,
          { method: 'PATCH' }
        );
        setItems((prev) => {
          const updated = prev.map((item) =>
            item.id === id ? { ...item, favorite: res.favorite } : item
          );
          return tab === 'favorites' ? updated.filter((item) => item.favorite) : updated;
        });
        setSelectedItem((prev) =>
          prev && prev.id === id ? { ...prev, favorite: res.favorite } : prev
        );
        showToast(res.favorite ? '已加入精选集 ♥' : '已移出精选集');
      } catch (err) {
        showToast(err instanceof Error ? err.message : '更新精选状态失败');
      }
    },
    [tab, showToast]
  );

  const handleToggleVisibility = useCallback(
    async (item: GalleryItem) => {
      if (updatingVisibilityIdRef.current) return;
      const nextVisibility: MediaVisibility = item.visibility === 'private' ? 'shared' : 'private';
      updatingVisibilityIdRef.current = item.id;
      setUpdatingVisibilityId(item.id);
      try {
        const res = await apiFetch<{ id: string; visibility: MediaVisibility }>(
          `/api/gallery/${item.id}/visibility`,
          {
            method: 'PATCH',
            body: JSON.stringify({ visibility: nextVisibility })
          }
        );
        setItems((prev) => prev.filter((it) => it.id !== item.id));
        setSelectedItem((prev) =>
          prev && prev.id === item.id ? { ...prev, visibility: res.visibility } : prev
        );
        showToast(
          res.visibility === 'private'
            ? '已移至「仅自己可见」分区'
            : '已移至「双方都可见」分区'
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : '切换分区失败');
      } finally {
        updatingVisibilityIdRef.current = null;
        setUpdatingVisibilityId(null);
      }
    },
    [showToast]
  );

  const handleDelete = useCallback(
    async (id: string) => {
      if (deletingIdRef.current) return;
      deletingIdRef.current = id;
      setDeletingId(id);
      try {
        const res = await apiFetch<{ ok: boolean; id: string; r2Usage: R2UsageSummary }>(
          `/api/gallery/${id}`,
          { method: 'DELETE' }
        );
        setItems((prev) => prev.filter((item) => item.id !== id));
        setSelectedItem((prev) => (prev?.id === id ? null : prev));
        onR2Update(res.r2Usage);
        showToast('已从相册和 R2 存储中删除');
      } catch (err) {
        showToast(err instanceof Error ? err.message : '删除失败');
      } finally {
        deletingIdRef.current = null;
        setDeletingId(null);
      }
    },
    [onR2Update, showToast]
  );

  const overallUploadPercent = uploadBatch
    ? Math.min(
        100,
        Math.round(
          ((uploadBatch.completed + uploadBatch.currentFilePercent / 100) /
            Math.max(1, uploadBatch.total)) *
            100
        )
      )
    : 0;

  const emptyMessage = (() => {
    if (scope === 'private') {
      if (tab === 'favorites') {
        return '「仅自己可见」的精选集还是空的，点开照片后轻点爱心即可收藏 ♥';
      }
      if (tab === 'videos') {
        return '「仅自己可见」分区还没有短视频，只有你能看到这里的回忆 🔒';
      }
      return '「仅自己可见」分区空空如也，上传只属于你自己的私密照片或短视频吧 🔒';
    }
    if (tab === 'favorites') {
      return '还没有加入精选集的回忆，点开照片后轻点爱心即可收藏 ♥';
    }
    if (tab === 'videos') {
      return '还没有上传短视频，支持 R2 HTTP Range 分片流畅拖动播放 🎬';
    }
    return '私密相册空空如也，点击右上角上传你们的第一张照片或短视频吧 📸';
  })();

  return (
    <div className="space-y-4">
      {/* 持久化挂载文件选择器，避免上传中途卸载导致移动端 WebView 撤销 content:// URI 授权 */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        disabled={Boolean(uploadBatch)}
        onChange={handleUploadMedia}
        className="hidden"
      />

      {/* 可见分区切换栏 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className={`inline-flex p-1 rounded-full text-xs font-medium ${
            isDark ? 'bg-white/10' : 'bg-rose-100/75'
          }`}
        >
          <button
            type="button"
            onClick={() => setScope('shared')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full transition-all ${
              scope === 'shared'
                ? isDark
                  ? 'bg-rose-500 text-white shadow-sm'
                  : 'bg-white text-rose-600 shadow-sm'
                : muted
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>双方都可见</span>
          </button>
          <button
            type="button"
            onClick={() => setScope('private')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full transition-all ${
              scope === 'private'
                ? isDark
                  ? 'bg-rose-500 text-white shadow-sm'
                  : 'bg-white text-rose-600 shadow-sm'
                : muted
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>仅自己可见</span>
          </button>
        </div>

        <span className={`text-[11px] ${muted}`}>
          {scope === 'shared'
            ? '双方共同可见的私密回忆'
            : `仅 ${users[currentUser].name} 本人可见，对方不可见`}
        </span>
      </div>

      {/* 子筛选栏与上传入口 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className={`inline-flex p-1 rounded-full text-xs font-medium ${
            isDark ? 'bg-white/10' : 'bg-rose-100/75'
          }`}
        >
          {(
            [
              { id: 'all', label: '全部' },
              { id: 'favorites', label: '精选集' },
              { id: 'videos', label: '视频' }
            ] as Array<{ id: GalleryTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1 rounded-full transition-all ${
                tab === t.id
                  ? isDark
                    ? 'bg-rose-500 text-white shadow-sm'
                    : 'bg-white text-rose-600 shadow-sm'
                  : muted
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={Boolean(uploadBatch)}
          onClick={handleToggleUploadPanel}
          className={`px-3.5 py-1.5 rounded-full bg-[#F43F5E] bg-gradient-to-r from-rose-500 to-pink-500 text-white text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-transform shadow-sm disabled:opacity-65 ${
            uploadPanelOpen ? 'ring-2 ring-rose-300/60' : ''
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          <span>传照片 / 短视频</span>
        </button>
      </div>

      {/* 上传分区选择面板 */}
      {uploadPanelOpen && !uploadBatch && (
        <div className={`rounded-[22px] border p-4 space-y-3 animate-fade-in ${cardStyle}`}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold">选择上传分区</h3>
              <p className={`text-[11px] mt-0.5 ${muted}`}>
                先选择照片或视频的可见范围，再挑选文件开始上传
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUploadPanelOpen(false)}
              className={`p-1 rounded-full hover:text-rose-500 transition ${muted}`}
              title="关闭"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setUploadVisibility('shared')}
              className={`rounded-2xl border p-3 text-left transition-all flex items-start gap-2.5 ${
                uploadVisibility === 'shared'
                  ? isDark
                    ? 'border-rose-400 bg-rose-500/15 text-pink-50'
                    : 'border-rose-400 bg-rose-50/80 text-slate-800 shadow-sm'
                  : isDark
                    ? 'border-pink-200/12 bg-white/4 hover:bg-white/8'
                    : 'border-rose-100 bg-white/70 hover:bg-rose-50/40'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  uploadVisibility === 'shared'
                    ? 'bg-rose-500 text-white'
                    : isDark
                      ? 'bg-white/10 text-pink-200'
                      : 'bg-rose-100 text-rose-500'
                }`}
              >
                <Users className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold">双方都可见</div>
                <div className={`text-[11px] mt-0.5 leading-snug ${muted}`}>
                  上传后双方均可在相册查看并通知 TA
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setUploadVisibility('private')}
              className={`rounded-2xl border p-3 text-left transition-all flex items-start gap-2.5 ${
                uploadVisibility === 'private'
                  ? isDark
                    ? 'border-rose-400 bg-rose-500/15 text-pink-50'
                    : 'border-rose-400 bg-rose-50/80 text-slate-800 shadow-sm'
                  : isDark
                    ? 'border-pink-200/12 bg-white/4 hover:bg-white/8'
                    : 'border-rose-100 bg-white/70 hover:bg-rose-50/40'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  uploadVisibility === 'private'
                    ? 'bg-rose-500 text-white'
                    : isDark
                      ? 'bg-white/10 text-pink-200'
                      : 'bg-rose-100 text-rose-500'
                }`}
              >
                <Lock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold">仅自己可见</div>
                <div className={`text-[11px] mt-0.5 leading-snug ${muted}`}>
                  仅自己可见，对方不可见且不发送通知
                </div>
              </div>
            </button>
          </div>

          <div className="flex items-center justify-end gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setUploadPanelOpen(false)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium ${
                isDark
                  ? 'bg-white/10 text-pink-100 hover:bg-white/15'
                  : 'bg-rose-50 text-slate-600 hover:bg-rose-100'
              }`}
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-1.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 active:scale-95 transition-transform shadow-sm"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>选择照片 / 短视频并上传</span>
            </button>
          </div>
        </div>
      )}

      {/* 上传进度条 */}
      {uploadBatch && (
        <div className={`rounded-[20px] border p-3.5 space-y-2 animate-fade-in ${cardStyle}`}>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-medium truncate">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-500 shrink-0" />
              <span className="truncate">
                正在上传至「{uploadBatch.scopeLabel}」(
                {Math.min(uploadBatch.completed + 1, uploadBatch.total)}/{uploadBatch.total}
                )：{uploadBatch.currentFileName}
              </span>
            </span>
            <span className="font-bold text-rose-500 tabular-nums shrink-0">
              {overallUploadPercent}%
            </span>
          </div>
          <div
            className={`w-full h-2 rounded-full overflow-hidden ${
              isDark ? 'bg-white/10' : 'bg-rose-100'
            }`}
          >
            <div
              style={{ width: `${overallUploadPercent}%` }}
              className="h-full rounded-full bg-gradient-to-r from-rose-500 to-pink-400 transition-all duration-200"
            />
          </div>
          <div className={`text-[11px] flex items-center justify-between gap-2 ${muted}`}>
            <span>
              成功 {uploadBatch.succeeded}
              {uploadBatch.failed > 0 ? ` · 失败 ${uploadBatch.failed}` : ''} ·
              上传期间请保持相册开启
            </span>
            <span className="tabular-nums shrink-0">
              当前文件 {uploadBatch.currentFilePercent}%
            </span>
          </div>
        </div>
      )}

      {/* 失败重试提示横幅 */}
      {!uploadBatch && failedUploads.length > 0 && (
        <div
          className={`rounded-[20px] border p-3.5 flex flex-wrap items-center justify-between gap-3 animate-fade-in ${
            isDark
              ? 'bg-rose-500/12 border-rose-400/30 text-pink-50'
              : 'bg-rose-50/90 border-rose-200 text-slate-800'
          }`}
        >
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-xs font-semibold">
                有 {failedUploads.length} 个文件上传失败
              </div>
              <div className={`text-[11px] mt-0.5 truncate ${muted}`}>
                原因：{failedUploads[0].reason}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRetryFailed}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-500 text-white text-xs font-semibold active:scale-95 transition-transform"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>重试失败的 {failedUploads.length} 项</span>
            </button>
            <button
              type="button"
              onClick={() => setFailedUploads([])}
              className={`px-2.5 py-1.5 rounded-full text-xs ${
                isDark ? 'bg-white/10 text-pink-100' : 'bg-white text-slate-600 border border-rose-200'
              }`}
            >
              忽略
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <GallerySkeleton isDark={isDark} />
      ) : loadError ? (
        <ErrorRetryCard
          message={loadError}
          onRetry={() => void fetchGallery(scope, tab, 0, false)}
          isDark={isDark}
        />
      ) : items.length === 0 ? (
        <div className={`rounded-[22px] border p-10 text-center space-y-2 ${cardStyle}`}>
          <p className={`text-xs ${muted}`}>{emptyMessage}</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-2.5 gap-y-1.5 sm:gap-x-3 sm:gap-y-2 pt-0.5">
            {items.map((item, idx) => {
              const caption = formatPhotoDisplayTitle(item.title, {
                location: item.location,
                takenDate: item.takenDate,
                isVideo: item.mediaType === 'video'
              });
              return (
                <div key={item.id} className="gallery-card-opt pt-1.5 pb-1 px-0.5">
                  <button
                    type="button"
                    onClick={() => setSelectedItem(item)}
                    aria-label={`查看${item.mediaType === 'video' ? '视频' : '照片'}：${caption.text}（${item.takenDate}）`}
                    className={`group relative rounded-[20px] border p-1.5 block w-full text-left cursor-pointer transition-transform duration-150 sm:hover:-translate-y-0.5 active:scale-[0.97] touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${
                      isDark ? 'journal-polaroid-dark' : 'journal-polaroid-light'
                    }`}
                  >
                    <span
                      className={`washi-tape ${
                        idx % 2 === 0 ? 'washi-sakura' : 'washi-peach'
                      } !w-9 !h-2 !px-0 !-top-1`}
                      aria-hidden="true"
                    />
                    <div className="relative aspect-square w-full rounded-[14px] overflow-hidden bg-rose-50/75 dark:bg-black/25">
                      {item.thumbUrl || item.mediaType === 'photo' ? (
                        <GalleryThumbImage item={item} alt={caption.text} eager={idx < 6} />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-rose-400/80 via-pink-500/75 to-fuchsia-600/80 flex items-center justify-center text-white">
                          <Film className="w-7 h-7 opacity-90" aria-hidden="true" />
                        </div>
                      )}

                      {item.mediaType === 'video' && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute bottom-2 right-2 w-7 h-7 rounded-full bg-[#1A0D16]/72 border border-white/25 text-white flex items-center justify-center shadow-sm"
                        >
                          <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                        </span>
                      )}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void fetchGallery(scope, tab, items.length, true)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  isDark
                    ? 'border-pink-200/20 text-pink-200 hover:bg-white/10'
                    : 'border-rose-200 text-rose-600 hover:bg-rose-50'
                }`}
              >
                {loadingMore ? '加载中…' : '加载更多回忆'}
              </button>
            </div>
          )}
        </>
      )}

      {/* 全屏大图 Lightbox（Portal 至 body，100% 不透明根底避免 Android WebView 合成器裁切） */}
      {selectedItem && (
        <GalleryLightbox
          item={selectedItem}
          items={items}
          currentUser={currentUser}
          users={users}
          updatingVisibilityId={updatingVisibilityId}
          deletingId={deletingId}
          onSelect={setSelectedItem}
          onClose={handleCloseLightbox}
          onToggleFavorite={toggleFavorite}
          onToggleVisibility={handleToggleVisibility}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
});

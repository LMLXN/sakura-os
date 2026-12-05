import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, Heart, Loader2, MapPin, RotateCcw, Send, Trash2, Upload, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatRelativeTime } from '../../lib/calendar';
import { uploadPhotoToR2 } from '../../lib/mediaUpload';
import { useMinuteClock } from '../../lib/useClock';
import { lockBodyScroll, registerOverlayBack } from '../../lib/overlayBack';
import { buildOrderedPhotoCandidates, mediaUrlMemory } from '../../../shared/galleryMedia';
import { computeReadWatermarkFromMoments } from '../../../shared/momentsUnread';
import { ErrorRetryCard, JournalSkeleton } from '../Skeletons';
import { UserAvatar } from '../UserAvatar';
import type {
  MediaAttachment,
  MomentItem,
  MomentsReadWatermark,
  R2UsageSummary,
  UserId,
  UserProfile
} from '../../types';

interface PendingPhoto {
  id: string;
  file: File;
  previewUrl: string;
}

interface JournalAppProps {
  currentUser: UserId;
  users: Record<UserId, UserProfile>;
  isDark: boolean;
  refreshSignal?: number;
  onR2Update: (usage: R2UsageSummary) => void;
  onMomentsCountChange: (count: number) => void;
  onMomentsViewed: (payload: { totalCount: number; readCursor: MomentsReadWatermark }) => void;
  onLightboxChange?: (open: boolean) => void;
  showToast: (msg: string) => void;
}

const JOURNAL_SILENT_POLL_MS = 30_000;
const JOURNAL_FOREGROUND_THROTTLE_MS = 10_000;

interface MomentCardProps {
  moment: MomentItem;
  index: number;
  currentUser: UserId;
  users: Record<UserId, UserProfile>;
  nowMs: number;
  isDark: boolean;
  cardStyle: string;
  muted: string;
  onToggleLike: (id: string) => Promise<void>;
  onAddComment: (momentId: string, content: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<void>;
  onOpenMedia: (media: MediaAttachment) => void;
}

const MomentCard = memo(function MomentCard({
  moment: m,
  index: idx,
  currentUser,
  users,
  nowMs,
  isDark,
  cardStyle,
  muted,
  onToggleLike,
  onAddComment,
  onDelete,
  onOpenMedia
}: MomentCardProps) {
  const [commentDraft, setCommentDraft] = useState('');
  const user = users[m.author];
  const liked = m.likes.includes(currentUser);
  const gridCols =
    m.media.length === 1
      ? 'grid-cols-1 max-w-md'
      : m.media.length === 2
        ? 'grid-cols-2'
        : 'grid-cols-3';

  const submitComment = async () => {
    const trimmed = commentDraft.trim();
    if (!trimmed) return;
    const ok = await onAddComment(m.id, trimmed);
    if (ok) {
      setCommentDraft('');
    }
  };

  return (
    <div className="journal-item-opt pt-2">
      <article
        className={`rounded-[22px] border p-4 space-y-2.5 relative overflow-visible ${cardStyle}`}
      >
        <span
          className={`washi-tape ${
            idx % 2 === 0 ? 'washi-sakura washi-dots' : 'washi-peach washi-gingham'
          } !w-12 !h-2.5 !px-0 !-top-1.5`}
          aria-hidden="true"
        />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <UserAvatar
              user={user}
              className="w-9 h-9"
              textClassName="text-white font-semibold text-sm"
            />
            <div>
              <div className="text-sm font-bold">{user.name}</div>
              <div className={`text-[11px] flex items-center gap-1.5 ${muted}`}>
                <span>{formatRelativeTime(m.createdAt, nowMs)}</span>
                {m.location && (
                  <>
                    <span>·</span>
                    <span className="flex items-center gap-0.5">
                      <MapPin className="w-3 h-3" />
                      {m.location}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
          {m.author === currentUser && (
            <button
              type="button"
              onClick={() => void onDelete(m.id)}
              aria-label="删除碎碎念"
              className={`p-1.5 rounded-full opacity-75 hover:opacity-100 hover:bg-rose-500/12 hover:text-rose-500 transition ${muted}`}
              title="删除碎碎念"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {m.content && (
          <p className="text-[13.5px] leading-relaxed whitespace-pre-wrap">{m.content}</p>
        )}

        {m.media.length > 0 && (
          <div className={`grid gap-2 ${gridCols}`}>
            {m.media.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onOpenMedia(p)}
                className={`p-1 pb-2 rounded-[18px] border overflow-hidden text-left transition-transform hover:-translate-y-0.5 ${
                  isDark ? 'journal-polaroid-dark' : 'journal-polaroid-light'
                }`}
              >
                <div
                  className={`w-full rounded-[13px] overflow-hidden ${
                    m.media.length === 1 ? 'aspect-[16/10]' : 'aspect-[4/3]'
                  }`}
                >
                  <img
                    src={p.thumbUrl}
                    alt={p.title || '碎碎念照片'}
                    loading="lazy"
                    decoding="async"
                    onLoad={(e) => {
                      const loadedSrc = e.currentTarget.currentSrc || e.currentTarget.src;
                      if (loadedSrc) {
                        mediaUrlMemory.markLoaded(p.id, loadedSrc, window.location.origin);
                      }
                    }}
                    onError={(e) => {
                      if (!e.currentTarget.dataset.fallbackApplied) {
                        e.currentTarget.dataset.fallbackApplied = '1';
                        mediaUrlMemory.markFailed(
                          p.id,
                          e.currentTarget.src,
                          Date.now(),
                          window.location.origin
                        );
                        e.currentTarget.src = `/api/gallery/${encodeURIComponent(p.id)}/media?variant=thumb`;
                      }
                    }}
                    className="w-full h-full object-cover object-[50%_22%] hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
              </button>
            ))}
          </div>
        )}

        <div
          className={`flex items-center justify-between pt-2 border-t border-dashed ${
            isDark ? 'border-pink-200/15' : 'border-[#EFC3D3]'
          }`}
        >
          <button
            type="button"
            onClick={() => void onToggleLike(m.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-all active:scale-90 ${
              liked
                ? 'bg-rose-500/15 text-rose-500'
                : isDark
                  ? 'bg-white/6 text-pink-200/70'
                  : 'bg-[#FFF2EC] text-[#7D5C6B]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
            <span className="tabular-nums">{m.likes.length || '喜欢'}</span>
          </button>
          <span className={`text-[11px] ${muted}`}>{m.comments.length} 条回复</span>
        </div>

        {m.comments.length > 0 && (
          <div
            className={`rounded-2xl p-3 space-y-2 border border-dashed ${
              isDark
                ? 'bg-[#22101B]/65 border-pink-200/15'
                : 'bg-[#FFF4EE]/75 border-[#F2C7D6]'
            }`}
          >
            {m.comments.map((c) => (
              <div key={c.id} className="text-xs flex items-baseline justify-between gap-2">
                <div>
                  <span className="font-semibold text-rose-500 mr-1.5">
                    {users[c.author].name}：
                  </span>
                  <span>{c.content}</span>
                </div>
                <span className={`text-[10px] shrink-0 ${muted}`}>
                  {formatRelativeTime(c.createdAt, nowMs)}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            value={commentDraft}
            onChange={(e) => setCommentDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void submitComment()}
            placeholder="回复一句…"
            className={`flex-1 text-xs px-3.5 py-2 rounded-full border outline-none ${
              isDark
                ? 'bg-black/20 border-pink-200/15 text-pink-50 placeholder:text-pink-200/35'
                : 'bg-white border-rose-100 text-slate-800'
            }`}
          />
          <button
            type="button"
            onClick={() => void submitComment()}
            aria-label="发送回复"
            className="p-2 rounded-full bg-rose-500 text-white active:scale-90 transition-transform"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </article>
    </div>
  );
});

export const JournalApp = memo(function JournalApp({
  currentUser,
  users,
  isDark,
  refreshSignal = 0,
  onR2Update,
  onMomentsCountChange,
  onMomentsViewed,
  onLightboxChange,
  showToast
}: JournalAppProps) {
  const nowMs = useMinuteClock(true);
  const [moments, setMoments] = useState<MomentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [text, setText] = useState('');
  const [location, setLocation] = useState('');
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([]);
  const [publishing, setPublishing] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [uploadPercent, setUploadPercent] = useState(0);
  const [lightboxMedia, setLightboxMedia] = useState<MediaAttachment | null>(null);
  const [lightboxSrcIdx, setLightboxSrcIdx] = useState(0);
  const [lightboxStatus, setLightboxStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [lightboxRetryNonce, setLightboxRetryNonce] = useState(0);
  const lightboxImgRef = useRef<HTMLImageElement | null>(null);
  const totalCountRef = useRef(0);
  const publishingRef = useRef(false);
  const lastSilentRefreshRef = useRef(0);
  const pendingPhotosRef = useRef<PendingPhoto[]>([]);
  const onMomentsViewedRef = useRef(onMomentsViewed);
  const showToastRef = useRef(showToast);

  useEffect(() => {
    publishingRef.current = publishing;
  }, [publishing]);

  useEffect(() => {
    onMomentsViewedRef.current = onMomentsViewed;
  }, [onMomentsViewed]);

  useEffect(() => {
    showToastRef.current = showToast;
  }, [showToast]);

  const cardStyle = isDark ? 'journal-card-dark' : 'journal-card-light';
  const muted = isDark ? 'text-pink-200/65' : 'text-[#7D5C6B]';

  const loadMoments = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = Boolean(opts?.silent);
      if (!silent) {
        setLoading(true);
        setLoadError(null);
      }
      try {
        const data = await apiFetch<{
          items: MomentItem[];
          totalCount?: number;
          readCursor?: MomentsReadWatermark;
        }>('/api/moments');
        const serialized = JSON.stringify(data.items);
        setMoments((prev) => (silent && JSON.stringify(prev) === serialized ? prev : data.items));
        const totalCount =
          typeof data.totalCount === 'number' ? data.totalCount : data.items.length;
        totalCountRef.current = totalCount;
        const readCursor =
          data.readCursor ?? computeReadWatermarkFromMoments(data.items, currentUser);
        lastSilentRefreshRef.current = Date.now();
        onMomentsViewedRef.current({ totalCount, readCursor });
      } catch (err) {
        if (!silent) {
          const msg = err instanceof Error ? err.message : '加载碎碎念失败';
          setLoadError(msg);
          showToastRef.current(msg);
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [currentUser]
  );

  useEffect(() => {
    void loadMoments();
  }, [loadMoments]);

  useEffect(() => {
    if (refreshSignal > 0) {
      void loadMoments({ silent: true });
    }
  }, [refreshSignal, loadMoments]);

  // 停留在碎碎念页面时定时/切回前台静默拉取，对方发新动态后同步推进已读水位
  useEffect(() => {
    const triggerSilentRefresh = () => {
      if (publishingRef.current || document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastSilentRefreshRef.current < JOURNAL_FOREGROUND_THROTTLE_MS) return;
      lastSilentRefreshRef.current = now;
      void loadMoments({ silent: true });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerSilentRefresh();
      }
    };

    const timer = window.setInterval(triggerSilentRefresh, JOURNAL_SILENT_POLL_MS);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', triggerSilentRefresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', triggerSilentRefresh);
    };
  }, [loadMoments]);

  useEffect(() => {
    pendingPhotosRef.current = pendingPhotos;
  }, [pendingPhotos]);

  const lightboxSources = useMemo(() => {
    if (!lightboxMedia) return [];
    return buildOrderedPhotoCandidates(lightboxMedia, {
      cachedUrl: lightboxRetryNonce > 0 ? null : mediaUrlMemory.getResolvedUrl(lightboxMedia.id),
      preferSameOrigin: mediaUrlMemory.shouldPreferSameOrigin(),
      retryNonce: lightboxRetryNonce,
      includeOriginal: true
    });
  }, [lightboxMedia, lightboxRetryNonce]);

  useEffect(() => {
    return () => {
      pendingPhotosRef.current.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
  }, []);

  useEffect(() => {
    onLightboxChange?.(Boolean(lightboxMedia));
    if (!lightboxMedia) return;
    setLightboxSrcIdx(0);
    setLightboxStatus('loading');
    setLightboxRetryNonce(0);
    const releaseScroll = lockBodyScroll();
    const unregisterBack = registerOverlayBack(() => setLightboxMedia(null));
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setLightboxMedia(null);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      unregisterBack();
      releaseScroll();
      onLightboxChange?.(false);
    };
  }, [lightboxMedia, onLightboxChange]);

  const currentLightboxSrc = lightboxMedia
    ? lightboxSources[lightboxSrcIdx] || lightboxMedia.originalUrl
    : '';

  useEffect(() => {
    if (!lightboxMedia || !currentLightboxSrc) return;
    const img = lightboxImgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      mediaUrlMemory.markLoaded(lightboxMedia.id, currentLightboxSrc, window.location.origin);
      setLightboxStatus('loaded');
    }
  }, [lightboxMedia, currentLightboxSrc, lightboxSrcIdx, lightboxRetryNonce]);

  useEffect(() => {
    if (!lightboxMedia || lightboxStatus !== 'loading') return;
    const hasNext = lightboxSrcIdx + 1 < lightboxSources.length;
    const timer = window.setTimeout(() => {
      const img = lightboxImgRef.current;
      if (img && img.complete && img.naturalWidth > 0) {
        mediaUrlMemory.markLoaded(lightboxMedia.id, currentLightboxSrc, window.location.origin);
        setLightboxStatus('loaded');
        return;
      }
      mediaUrlMemory.markFailed(lightboxMedia.id, currentLightboxSrc, Date.now(), window.location.origin);
      if (hasNext) {
        setLightboxSrcIdx((prev) => prev + 1);
      } else {
        setLightboxStatus('error');
      }
    }, hasNext ? 6_000 : 10_000);
    return () => window.clearTimeout(timer);
  }, [lightboxMedia, lightboxStatus, lightboxSrcIdx, lightboxSources.length, currentLightboxSrc]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const remain = Math.max(0, 9 - pendingPhotos.length);
    const chosen = files.slice(0, remain).map((file) => ({
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      file,
      previewUrl: URL.createObjectURL(file)
    }));
    setPendingPhotos((prev) => [...prev, ...chosen]);
    e.target.value = '';
  };

  const removePendingPhoto = (id: string) => {
    setPendingPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!text.trim() && pendingPhotos.length === 0) || publishing) return;

    setPublishing(true);
    try {
      const mediaIds: string[] = [];
      let latestR2Usage: R2UsageSummary | null = null;

      if (pendingPhotos.length > 0) {
        for (let i = 0; i < pendingPhotos.length; i++) {
          const item = pendingPhotos[i];
          setUploadPercent(0);
          setUploadStatus(`正在压缩并直传照片 (${i + 1}/${pendingPhotos.length})…`);
          const uploaded = await uploadPhotoToR2(item.file, {
            location: location.trim(),
            showInGallery: true,
            notifyPush: false,
            onProgress: (pct) => setUploadPercent(pct)
          });
          mediaIds.push(uploaded.media.id);
          latestR2Usage = uploaded.r2Usage;
        }
      }

      setUploadStatus('正在保存碎碎念…');
      const created = await apiFetch<MomentItem>('/api/moments', {
        method: 'POST',
        body: JSON.stringify({
          content: text.trim(),
          location: location.trim(),
          mediaIds
        })
      });

      setMoments((prev) => [created, ...prev]);
      totalCountRef.current += 1;
      onMomentsCountChange(totalCountRef.current);
      if (latestR2Usage) {
        onR2Update(latestR2Usage);
      }

      pendingPhotos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      setPendingPhotos([]);
      setText('');
      setLocation('');
      setComposerOpen(false);
      showToast(
        mediaIds.length > 0
          ? '碎碎念已保存，WebP 与原图已直传 R2'
          : '碎碎念已发布并同步推送给 TA'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '发布失败，请稍后重试');
    } finally {
      setPublishing(false);
      setUploadStatus('');
      setUploadPercent(0);
    }
  };

  const toggleLike = useCallback(async (id: string) => {
    try {
      const res = await apiFetch<{ id: string; likes: UserId[] }>(`/api/moments/${id}/like`, {
        method: 'POST'
      });
      setMoments((prev) => prev.map((m) => (m.id === id ? { ...m, likes: res.likes } : m)));
    } catch (err) {
      showToastRef.current(err instanceof Error ? err.message : '操作失败');
    }
  }, []);

  const handleAddComment = useCallback(async (momentId: string, draft: string): Promise<boolean> => {
    const trimmed = draft.trim();
    if (!trimmed) return false;
    try {
      const comment = await apiFetch<{
        id: string;
        author: UserId;
        content: string;
        createdAt: number;
      }>(`/api/moments/${momentId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: trimmed })
      });
      setMoments((prev) =>
        prev.map((m) => (m.id === momentId ? { ...m, comments: [...m.comments, comment] } : m))
      );
      return true;
    } catch (err) {
      showToastRef.current(err instanceof Error ? err.message : '回复失败');
      return false;
    }
  }, []);

  const handleDeleteMoment = useCallback(
    async (id: string) => {
      try {
        await apiFetch(`/api/moments/${id}`, { method: 'DELETE' });
        setMoments((prev) => prev.filter((m) => m.id !== id));
        totalCountRef.current = Math.max(0, totalCountRef.current - 1);
        onMomentsCountChange(totalCountRef.current);
        showToastRef.current('已删除这条碎碎念');
      } catch (err) {
        showToastRef.current(err instanceof Error ? err.message : '删除失败');
      }
    },
    [onMomentsCountChange]
  );

  return (
    <div className="space-y-4">
      <div className={`rounded-[22px] border p-4 ${cardStyle}`}>
        {!composerOpen ? (
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="w-full flex items-center justify-between text-left group"
          >
            <div className="flex items-center gap-3">
              <UserAvatar
                user={users[currentUser]}
                className="w-9 h-9"
                textClassName="text-white font-semibold text-sm"
              />
              <span className={`text-sm ${muted}`}>记下今天的小事、照片或心情…</span>
            </div>
            <span className="px-3.5 py-1.5 rounded-full bg-rose-500 text-white text-xs font-semibold group-active:scale-95 transition-transform">
              写一条
            </span>
          </button>
        ) : (
          <form onSubmit={handlePublish} className="space-y-3 animate-fade-in">
            <textarea
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="记录此刻的想法或今天发生的日常…"
              className={`w-full text-sm p-3 rounded-2xl border outline-none resize-none ${
                isDark
                  ? 'bg-black/25 border-pink-200/15 text-pink-50 placeholder:text-pink-200/40'
                  : 'bg-rose-50/45 border-rose-200/80 text-slate-800'
              }`}
            />

            {pendingPhotos.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {pendingPhotos.map((p) => (
                  <div key={p.id} className="relative aspect-square rounded-xl overflow-hidden">
                    <img src={p.previewUrl} alt="preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      disabled={publishing}
                      onClick={() => removePendingPhoto(p.id)}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {uploadStatus && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-rose-500 font-medium">
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{uploadStatus}</span>
                  </span>
                  {uploadPercent > 0 && <span className="tabular-nums font-bold">{uploadPercent}%</span>}
                </div>
                {uploadPercent > 0 && (
                  <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-white/10' : 'bg-rose-100'}`}>
                    <div
                      style={{ width: `${uploadPercent}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-rose-500 to-pink-400 transition-all duration-150"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label className="px-3 py-1.5 rounded-full bg-rose-500/12 text-rose-500 text-xs font-medium cursor-pointer flex items-center gap-1.5 hover:bg-rose-500/20">
                  <Upload className="w-3.5 h-3.5" />
                  添加本地照片
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={publishing}
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                <div className="relative">
                  <MapPin className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${muted}`} />
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="添加地点"
                    maxLength={80}
                    className={`pl-7 pr-3 py-1.5 w-32 text-xs rounded-full border outline-none ${
                      isDark
                        ? 'bg-black/20 border-pink-200/15 text-pink-50'
                        : 'bg-white border-rose-200 text-slate-700'
                    }`}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={publishing}
                  onClick={() => setComposerOpen(false)}
                  className={`px-3 py-1.5 rounded-full text-xs ${muted}`}
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={publishing || (!text.trim() && pendingPhotos.length === 0)}
                  className="px-4 py-1.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-white text-xs font-semibold active:scale-95 transition-transform disabled:opacity-60"
                >
                  {publishing ? '上传发布中…' : '发布动态'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {loading ? (
        <JournalSkeleton isDark={isDark} />
      ) : loadError ? (
        <ErrorRetryCard message={loadError} onRetry={() => void loadMoments()} isDark={isDark} />
      ) : moments.length === 0 ? (
        <div className={`rounded-[22px] border p-8 text-center text-xs ${cardStyle} ${muted}`}>
          这里还没有碎碎念，点击上方「写一条」记录你们的第一个日常吧 🌸
        </div>
      ) : (
        <div className="space-y-2.5">
          {moments.map((m, idx) => (
            <MomentCard
              key={m.id}
              moment={m}
              index={idx}
              currentUser={currentUser}
              users={users}
              nowMs={nowMs}
              isDark={isDark}
              cardStyle={cardStyle}
              muted={muted}
              onToggleLike={toggleLike}
              onAddComment={handleAddComment}
              onDelete={handleDeleteMoment}
              onOpenMedia={setLightboxMedia}
            />
          ))}
        </div>
      )}

      {/* 全屏大图预览（100% 不透明根底 + 无动画离屏层/无 backdrop-filter，避免 Android WebView 合成器裁切） */}
      {lightboxMedia &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="原图预览"
            onClick={() => setLightboxMedia(null)}
            className="fixed inset-0 z-[60] bg-[#120A10] flex items-center justify-center pt-[calc(1rem+var(--safe-top))] pb-[calc(1rem+var(--safe-bottom))] px-4 overscroll-none"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxMedia(null);
              }}
              aria-label="关闭窗口"
              className="absolute top-[calc(1rem+var(--safe-top))] right-4 z-20 w-9 h-9 rounded-full bg-white/18 hover:bg-white/28 border border-white/15 text-white flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
            {lightboxStatus === 'loading' && (
              <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#120A10]/65 text-white/85">
                <Loader2 className="w-6 h-6 animate-spin text-rose-300" />
                <span className="text-xs">正在加载照片…</span>
              </div>
            )}
            {lightboxStatus === 'error' ? (
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex flex-col items-center justify-center gap-3 px-6 text-center text-white/85"
              >
                <AlertCircle className="w-7 h-7 text-rose-300" />
                <p className="text-xs leading-relaxed">照片暂时加载失败，可能是网络波动导致</p>
                <button
                  type="button"
                  onClick={() => {
                    mediaUrlMemory.clearForRetry(lightboxMedia.id);
                    setLightboxSrcIdx(0);
                    setLightboxStatus('loading');
                    setLightboxRetryNonce((n) => n + 1);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold active:scale-95 transition-transform"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>重新加载</span>
                </button>
              </div>
            ) : (
              <img
                ref={lightboxImgRef}
                key={`${lightboxMedia.id}-${lightboxSrcIdx}-${lightboxRetryNonce}`}
                src={currentLightboxSrc}
                alt={lightboxMedia.title || '碎碎念照片'}
                decoding="async"
                onClick={(e) => e.stopPropagation()}
                onLoad={() => {
                  mediaUrlMemory.markLoaded(lightboxMedia.id, currentLightboxSrc, window.location.origin);
                  setLightboxStatus('loaded');
                }}
                onError={() => {
                  mediaUrlMemory.markFailed(
                    lightboxMedia.id,
                    currentLightboxSrc,
                    Date.now(),
                    window.location.origin
                  );
                  if (lightboxSrcIdx + 1 < lightboxSources.length) {
                    setLightboxSrcIdx((prev) => prev + 1);
                    setLightboxStatus('loading');
                  } else {
                    setLightboxStatus('error');
                  }
                }}
                className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl select-none"
              />
            )}
          </div>,
          document.body
        )}
    </div>
  );
});

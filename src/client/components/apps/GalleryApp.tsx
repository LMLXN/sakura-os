import { useCallback, useEffect, useState } from 'react';
import {
  Download,
  Film,
  Heart,
  Loader2,
  Lock,
  Play,
  Trash2,
  Upload,
  Users,
  X
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { uploadMediaToR2 } from '../../lib/mediaUpload';
import { ErrorRetryCard, GallerySkeleton } from '../Skeletons';
import type {
  GalleryItem,
  MediaVisibility,
  R2UsageSummary,
  UserId,
  UserProfile
} from '../../types';

type GalleryTab = 'all' | 'favorites' | 'videos';

interface GalleryAppProps {
  currentUser: UserId;
  users: Record<UserId, UserProfile>;
  isDark: boolean;
  onR2Update: (usage: R2UsageSummary) => void;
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

export function GalleryApp({
  currentUser,
  users,
  isDark,
  onR2Update,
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
  const [uploadingText, setUploadingText] = useState<string | null>(null);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [updatingVisibilityId, setUpdatingVisibilityId] = useState<string | null>(null);

  const muted = isDark ? 'text-pink-200/60' : 'text-slate-500';
  const cardStyle = isDark
    ? 'bg-white/6 border-pink-200/12 text-pink-50'
    : 'bg-white/85 border-rose-100 text-slate-800 shadow-sm';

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
    if (uploadingText) return;
    setUploadPanelOpen((prev) => {
      const next = !prev;
      if (next) {
        setUploadVisibility(scope);
      }
      return next;
    });
  };

  const handleUploadMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length || uploadingText) return;

    const targetVisibility = uploadVisibility;
    const scopeLabel = targetVisibility === 'private' ? '仅自己可见' : '双方都可见';
    setUploadPanelOpen(false);

    let uploadedCount = 0;
    let latestR2Usage: R2UsageSummary | null = null;
    const newItems: GalleryItem[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadPercent(0);
        setUploadingText(
          `正在上传至「${scopeLabel}」(${i + 1}/${files.length})：${file.name.slice(0, 18)}`
        );
        const res = await uploadMediaToR2(file, {
          location: targetVisibility === 'private' ? '仅自己可见' : '私密相册',
          showInGallery: true,
          visibility: targetVisibility,
          notifyPush: targetVisibility === 'shared' && i === files.length - 1,
          onProgress: (pct) => setUploadPercent(pct)
        });
        uploadedCount += 1;
        latestR2Usage = res.r2Usage;
        if (tab === 'all' || (tab === 'videos' && res.media.mediaType === 'video')) {
          newItems.push(res.media);
        }
      }

      if (latestR2Usage) {
        onR2Update(latestR2Usage);
      }
      if (targetVisibility !== scope) {
        setScope(targetVisibility);
      } else if (newItems.length > 0) {
        setItems((prev) => [...newItems.reverse(), ...prev]);
      }
      showToast(`已上传 ${uploadedCount} 个回忆至「${scopeLabel}」`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '上传失败，请稍后重试');
    } finally {
      setUploadingText(null);
      setUploadPercent(0);
    }
  };

  const toggleFavorite = async (id: string) => {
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
  };

  const handleToggleVisibility = async (item: GalleryItem) => {
    if (updatingVisibilityId) return;
    const nextVisibility: MediaVisibility = item.visibility === 'private' ? 'shared' : 'private';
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
      setUpdatingVisibilityId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (deletingId) return;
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
      setDeletingId(null);
    }
  };

  const emptyMessage = (() => {
    if (scope === 'private') {
      if (tab === 'favorites') {
        return '「仅自己可见」的精选集还是空的，点开照片右下角爱心即可收藏 ♥';
      }
      if (tab === 'videos') {
        return '「仅自己可见」分区还没有短视频，只有你能看到这里的回忆 🔒';
      }
      return '「仅自己可见」分区空空如也，上传只属于你自己的私密照片或短视频吧 🔒';
    }
    if (tab === 'favorites') {
      return '还没有加入精选集的回忆，点开照片右下角爱心即可收藏 ♥';
    }
    if (tab === 'videos') {
      return '还没有上传短视频，支持 R2 HTTP Range 分片流畅拖动播放 🎬';
    }
    return '私密相册空空如也，点击右上角上传你们的第一张照片或短视频吧 📸';
  })();

  return (
    <div className="space-y-4">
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
          disabled={Boolean(uploadingText)}
          onClick={handleToggleUploadPanel}
          className={`px-3.5 py-1.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-white text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-transform shadow-sm disabled:opacity-65 ${
            uploadPanelOpen ? 'ring-2 ring-rose-300/60' : ''
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          <span>传照片 / 短视频</span>
        </button>
      </div>

      {/* 上传分区选择面板 */}
      {uploadPanelOpen && !uploadingText && (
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
            <label className="px-4 py-1.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 active:scale-95 transition-transform shadow-sm">
              <Upload className="w-3.5 h-3.5" />
              <span>选择照片 / 短视频并上传</span>
              <input
                type="file"
                accept="image/*,video/*"
                multiple
                onChange={handleUploadMedia}
                className="hidden"
              />
            </label>
          </div>
        </div>
      )}

      {/* 上传进度条 */}
      {uploadingText && (
        <div className={`rounded-[20px] border p-3.5 space-y-2 animate-fade-in ${cardStyle}`}>
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium truncate">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-500 shrink-0" />
              <span className="truncate">{uploadingText}</span>
            </span>
            <span className="font-bold text-rose-500 tabular-nums shrink-0">{uploadPercent}%</span>
          </div>
          <div className={`w-full h-2 rounded-full overflow-hidden ${isDark ? 'bg-white/10' : 'bg-rose-100'}`}>
            <div
              style={{ width: `${uploadPercent}%` }}
              className="h-full rounded-full bg-gradient-to-r from-rose-500 to-pink-400 transition-all duration-200"
            />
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
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {items.map((item) => (
              <div
                key={item.id}
                onClick={() => setSelectedItem(item)}
                className={`group relative aspect-[4/3] rounded-[20px] overflow-hidden cursor-pointer border transition-all hover:scale-[1.02] active:scale-95 ${
                  isDark ? 'border-pink-200/15 bg-[#2B1524]' : 'border-white shadow-sm bg-rose-50'
                }`}
              >
                {item.thumbUrl ? (
                  <img
                    src={item.thumbUrl}
                    alt={item.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-rose-400/80 via-pink-500/75 to-fuchsia-600/80 flex flex-col items-center justify-center text-white gap-1.5">
                    <Film className="w-7 h-7 opacity-90" />
                    <span className="text-[10px] opacity-85">短视频原件</span>
                  </div>
                )}

                <div className="absolute top-2 inset-x-2 flex items-center justify-between gap-1">
                  {item.mediaType === 'video' ? (
                    <span className="px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-md text-white text-[10px] font-medium flex items-center gap-1 tabular-nums">
                      <Play className="w-2.5 h-2.5 fill-white" />
                      {formatDuration(item.durationSec)}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-black/35 backdrop-blur-md text-white/95 text-[9px] font-medium">
                      {item.thumbSizeBytes > 0 ? 'WebP + 原图' : '无损原图'}
                    </span>
                  )}

                  <div className="flex items-center gap-1">
                    {item.visibility === 'private' && (
                      <span className="px-1.5 py-0.5 rounded-full bg-black/50 backdrop-blur-md text-white text-[9px] font-medium inline-flex items-center gap-0.5">
                        <Lock className="w-2.5 h-2.5" />
                        <span>仅自己</span>
                      </span>
                    )}
                    {item.favorite && (
                      <span className="w-6 h-6 rounded-full bg-white/85 flex items-center justify-center shadow-sm">
                        <Heart className="w-3 h-3 fill-rose-500 text-rose-500" />
                      </span>
                    )}
                  </div>
                </div>

                <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/65 via-black/25 to-transparent text-white">
                  <div className="text-xs font-semibold truncate">{item.title || '未命名回忆'}</div>
                  <div className="text-[10px] opacity-80 tabular-nums">{item.takenDate}</div>
                </div>
              </div>
            ))}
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

      {/* 全屏毛玻璃 Lightbox */}
      {selectedItem && (
        <div
          onClick={() => setSelectedItem(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xl flex flex-col items-center justify-between p-4 sm:p-6 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl flex items-center justify-between text-white"
          >
            <div className="min-w-0 pr-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold truncate">{selectedItem.title || '未命名回忆'}</h3>
                <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-medium inline-flex items-center gap-1 shrink-0">
                  {selectedItem.visibility === 'private' ? (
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
              </div>
              <p className="text-[11px] text-white/70 truncate mt-0.5">
                {selectedItem.takenDate}
                {selectedItem.location ? ` · ${selectedItem.location}` : ''} · 上传者：
                {users[selectedItem.author].name}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedItem(null)}
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[65vh] aspect-[16/10] rounded-[24px] overflow-hidden shadow-2xl border border-white/15 relative bg-black flex items-center justify-center"
          >
            {selectedItem.mediaType === 'video' ? (
              <video
                key={selectedItem.id}
                src={selectedItem.originalUrl}
                poster={selectedItem.thumbUrl || undefined}
                controls
                autoPlay
                playsInline
                className="w-full h-full object-contain"
              />
            ) : (
              <img
                src={selectedItem.thumbUrl || selectedItem.originalUrl}
                alt={selectedItem.title}
                className="w-full h-full object-contain"
              />
            )}
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl px-4 py-3 rounded-[22px] bg-white/12 backdrop-blur-2xl border border-white/20 text-white flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="px-2.5 py-1 rounded-full bg-rose-500/30 border border-rose-300/30">
                {selectedItem.mediaType === 'video'
                  ? '极速展示：Range 分片流'
                  : selectedItem.thumbSizeBytes > 0
                    ? `极速展示：${formatBytes(selectedItem.thumbSizeBytes)} WebP`
                    : '原图直出'}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/10">
                R2 无损原件：{formatBytes(selectedItem.originalSizeBytes)}{' '}
                {formatFileKind(selectedItem.mimeType, selectedItem.mediaType)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedItem.author === currentUser && (
                <button
                  type="button"
                  disabled={updatingVisibilityId === selectedItem.id}
                  onClick={() => void handleToggleVisibility(selectedItem)}
                  className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-[11px] font-medium inline-flex items-center gap-1 active:scale-95 transition-all disabled:opacity-50"
                >
                  {selectedItem.visibility === 'private' ? (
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
                onClick={() => void toggleFavorite(selectedItem.id)}
                className="p-2 rounded-full bg-white/15 hover:bg-white/25 active:scale-90 transition-transform"
                title="加入精选集"
              >
                <Heart
                  className={`w-4 h-4 ${
                    selectedItem.favorite ? 'fill-rose-400 text-rose-400' : 'text-white'
                  }`}
                />
              </button>
              <button
                type="button"
                disabled={deletingId === selectedItem.id}
                onClick={() => void handleDelete(selectedItem.id)}
                className="p-2 rounded-full bg-white/15 hover:bg-rose-500/80 active:scale-90 transition-all disabled:opacity-50"
                title="删除媒体"
              >
                <Trash2 className="w-4 h-4 text-white" />
              </button>
              <a
                href={selectedItem.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                download
                className="px-4 py-2 rounded-full bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                查看 / 下载无损原件
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

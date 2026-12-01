import { apiFetch, getStoredDevUser } from './api';
import type { GalleryItem, R2UsageSummary } from '../types';

interface PresignResponse {
  mediaId: string;
  thumbKey: string | null;
  thumbUploadUrl: string | null;
  originalKey: string;
  originalUploadUrl: string;
  expiresIn: number;
}

export interface MediaUploadResult {
  media: GalleryItem;
  r2Usage: R2UsageSummary;
}

function getFileExtension(file: File): string {
  const fromName = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (fromName && fromName.length <= 10) return fromName;
  if (file.type === 'image/jpeg') return 'jpg';
  if (file.type === 'image/png') return 'png';
  if (file.type === 'image/webp') return 'webp';
  if (file.type === 'image/heic') return 'heic';
  if (file.type === 'video/mp4') return 'mp4';
  if (file.type === 'video/webm') return 'webm';
  if (file.type === 'video/quicktime') return 'mov';
  return 'bin';
}

/**
 * 使用浏览器原生 Canvas 将图片压缩为最大边长 1600px、质量 0.82 的 WebP 缩略图 (~150-250KB)
 */
export async function compressImageToWebP(
  file: File,
  maxDimension = 1600,
  quality = 0.82
): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file);
    try {
      const { width, height } = bitmap;
      const scale = Math.min(1, maxDimension / Math.max(width, height));
      const targetW = Math.max(1, Math.round(width * scale));
      const targetH = Math.max(1, Math.round(height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.drawImage(bitmap, 0, 0, targetW, targetH);
      return await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((blob) => resolve(blob), 'image/webp', quality)
      );
    } finally {
      bitmap.close();
    }
  } catch {
    // 浏览器不支持直接解码 HEIC/DNG 等特殊原图格式时，安全跳过前端缩略图生成
    return null;
  }
}

/**
 * 尝试用 <video> + <canvas> 截取第 0.5 秒作为 WebP 视频封面图并读取视频时长
 * 若解码失败或超时则安全降级返回 null，不影响视频本体直传 R2
 */
export async function extractVideoMetaAndCover(
  file: File,
  maxDimension = 1280,
  quality = 0.8
): Promise<{ thumbBlob: Blob | null; durationSec: number | null }> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';

    let settled = false;
    const finish = (result: { thumbBlob: Blob | null; durationSec: number | null }) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(objectUrl);
      resolve(result);
    };

    const timeoutId = window.setTimeout(() => {
      finish({ thumbBlob: null, durationSec: null });
    }, 6000);

    let durationSec: number | null = null;

    video.onloadedmetadata = () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        durationSec = Math.max(1, Math.round(video.duration));
      }
      const targetTime =
        Number.isFinite(video.duration) && video.duration > 0
          ? Math.min(0.5, video.duration / 2)
          : 0.5;
      try {
        video.currentTime = targetTime;
      } catch {
        finish({ thumbBlob: null, durationSec });
      }
    };

    video.onseeked = () => {
      try {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        if (!vw || !vh) {
          finish({ thumbBlob: null, durationSec });
          return;
        }
        const scale = Math.min(1, maxDimension / Math.max(vw, vh));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(vw * scale));
        canvas.height = Math.max(1, Math.round(vh * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish({ thumbBlob: null, durationSec });
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => finish({ thumbBlob: blob, durationSec }),
          'image/webp',
          quality
        );
      } catch {
        finish({ thumbBlob: null, durationSec });
      }
    };

    video.onerror = () => {
      finish({ thumbBlob: null, durationSec });
    };

    video.src = objectUrl;
  });
}

function putBinaryToUrl(
  url: string,
  data: Blob,
  contentType: string,
  onProgress?: (loaded: number, total: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url, true);
    xhr.setRequestHeader('Content-Type', contentType);
    // 仅当本地 dev 回退路由时附带 X-Dev-User
    if (url.startsWith('/api/')) {
      const devUser = getStoredDevUser();
      if (devUser) xhr.setRequestHeader('X-Dev-User', devUser);
    }

    if (onProgress) {
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) onProgress(ev.loaded, ev.total);
      };
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(new Error(`文件直传 R2 失败 (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('网络异常，直传 R2 失败'));
    xhr.send(data);
  });
}

/**
 * 统一媒体双轨直传（支持照片 WebP 压缩 + 原图，以及短视频 0.5s 封面截取 + 视频原件）
 */
export async function uploadMediaToR2(
  file: File,
  options: {
    title?: string;
    location?: string;
    showInGallery?: boolean;
    notifyPush?: boolean;
    onProgress?: (percent: number) => void;
  } = {}
): Promise<MediaUploadResult> {
  const isVideo = file.type.startsWith('video/');
  const mediaType: 'photo' | 'video' = isVideo ? 'video' : 'photo';

  let thumbBlob: Blob | null = null;
  let durationSec: number | null = null;

  if (isVideo) {
    const meta = await extractVideoMetaAndCover(file);
    thumbBlob = meta.thumbBlob;
    durationSec = meta.durationSec;
  } else {
    thumbBlob = await compressImageToWebP(file, 1600, 0.82);
  }

  const ext = getFileExtension(file);
  const mimeType = file.type || (isVideo ? 'video/mp4' : 'application/octet-stream');

  const presign = await apiFetch<PresignResponse>('/api/gallery/presign', {
    method: 'POST',
    body: JSON.stringify({
      mediaType,
      mimeType,
      ext,
      hasThumb: Boolean(thumbBlob)
    })
  });

  const totalBytes = file.size + (thumbBlob?.size ?? 0);
  let loadedOrig = 0;
  let loadedThumb = 0;
  const emitProgress = () => {
    if (!options.onProgress || totalBytes <= 0) return;
    options.onProgress(Math.min(99, Math.round(((loadedOrig + loadedThumb) / totalBytes) * 100)));
  };

  const uploadTasks: Promise<void>[] = [
    putBinaryToUrl(presign.originalUploadUrl, file, mimeType, (loaded) => {
      loadedOrig = loaded;
      emitProgress();
    })
  ];

  if (thumbBlob && presign.thumbUploadUrl) {
    uploadTasks.push(
      putBinaryToUrl(presign.thumbUploadUrl, thumbBlob, 'image/webp', (loaded) => {
        loadedThumb = loaded;
        emitProgress();
      })
    );
  }

  await Promise.all(uploadTasks);
  options.onProgress?.(100);

  return apiFetch<MediaUploadResult>('/api/gallery/confirm', {
    method: 'POST',
    body: JSON.stringify({
      id: presign.mediaId,
      mediaType,
      title:
        options.title ||
        file.name.replace(/\.[^.]+$/, '').slice(0, 60) ||
        (isVideo ? '新日常视频' : '新回忆照片'),
      location: options.location || '',
      takenDate: new Date().toISOString().slice(0, 10),
      thumbKey: thumbBlob ? presign.thumbKey : null,
      thumbSizeBytes: thumbBlob ? thumbBlob.size : 0,
      originalKey: presign.originalKey,
      originalSizeBytes: file.size,
      mimeType,
      durationSec,
      showInGallery: options.showInGallery ?? true,
      notifyPush: options.notifyPush ?? false
    })
  });
}

export function uploadPhotoToR2(
  file: File,
  options: {
    title?: string;
    location?: string;
    showInGallery?: boolean;
    notifyPush?: boolean;
    onProgress?: (percent: number) => void;
  } = {}
): Promise<MediaUploadResult> {
  return uploadMediaToR2(file, options);
}

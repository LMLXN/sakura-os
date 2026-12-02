import { ApiError, apiFetch } from './api';
import type { GalleryItem, MediaVisibility, R2UsageSummary, UserId } from '../types';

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

class UploadTransferError extends Error {
  retryable: boolean;

  constructor(message: string, retryable: boolean) {
    super(message);
    this.name = 'UploadTransferError';
    this.retryable = retryable;
  }
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/avif': 'avif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/x-matroska': 'mkv',
  'video/3gpp': '3gp'
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  heif: 'image/heif',
  avif: 'image/avif',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  mkv: 'video/x-matroska',
  '3gp': 'video/3gpp'
};

const VIDEO_EXT_RE = /^(mp4|mov|m4v|webm|mkv|3gp|avi)$/i;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function isRetryableError(err: unknown): boolean {
  if (err instanceof UploadTransferError) {
    return err.retryable;
  }
  if (err instanceof ApiError) {
    if (err.status === 401 || err.code === 'AUTH_REQUIRED') return false;
    if (err.status === 408 || err.status === 429 || err.status >= 500 || err.status === 0) {
      return true;
    }
    return false;
  }
  return err instanceof TypeError;
}

function extractNameExtension(fileName: string): string {
  if (!fileName.includes('.')) return '';
  const raw = fileName.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || '';
  if (!raw || raw.length > 8 || /^\d{7,}$/.test(raw)) {
    return '';
  }
  return raw;
}

function resolveMediaDescriptor(file: File): {
  ext: string;
  isVideo: boolean;
  mimeType: string;
} {
  const normalizedType = file.type.toLowerCase().split(';')[0]?.trim() || '';
  const nameExt = extractNameExtension(file.name);
  const mimeExt = MIME_TO_EXT[normalizedType] || '';
  const isVideo = normalizedType.startsWith('video/') || VIDEO_EXT_RE.test(nameExt);
  const ext = nameExt || mimeExt || (isVideo ? 'mp4' : 'jpg');
  const mimeType =
    normalizedType || EXT_TO_MIME[ext] || (isVideo ? 'video/mp4' : 'application/octet-stream');

  return { ext, isVideo, mimeType };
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
    let canvas: HTMLCanvasElement | null = null;
    try {
      const { width, height } = bitmap;
      const scale = Math.min(1, maxDimension / Math.max(width, height));
      const targetW = Math.max(1, Math.round(width * scale));
      const targetH = Math.max(1, Math.round(height * scale));

      canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        canvas.width = 0;
        canvas.height = 0;
        return null;
      }

      ctx.drawImage(bitmap, 0, 0, targetW, targetH);
      return await new Promise<Blob | null>((resolve) => {
        canvas!.toBlob(
          (blob) => {
            if (canvas) {
              canvas.width = 0;
              canvas.height = 0;
            }
            resolve(blob);
          },
          'image/webp',
          quality
        );
      });
    } finally {
      bitmap.close();
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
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
      let canvas: HTMLCanvasElement | null = null;
      try {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        if (!vw || !vh) {
          finish({ thumbBlob: null, durationSec });
          return;
        }
        const scale = Math.min(1, maxDimension / Math.max(vw, vh));
        canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(vw * scale));
        canvas.height = Math.max(1, Math.round(vh * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          canvas.width = 0;
          canvas.height = 0;
          finish({ thumbBlob: null, durationSec });
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            if (canvas) {
              canvas.width = 0;
              canvas.height = 0;
            }
            finish({ thumbBlob: blob, durationSec });
          },
          'image/webp',
          quality
        );
      } catch {
        if (canvas) {
          canvas.width = 0;
          canvas.height = 0;
        }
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
    xhr.timeout = 90_000;
    xhr.setRequestHeader('Content-Type', contentType);

    if (onProgress) {
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) onProgress(ev.loaded, ev.total);
      };
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        const retryable = xhr.status >= 500 || xhr.status === 429 || xhr.status === 408;
        reject(new UploadTransferError(`文件直传 R2 失败 (${xhr.status})`, retryable));
      }
    };
    xhr.ontimeout = () => reject(new UploadTransferError('上传超时，请检查网络', true));
    xhr.onerror = () => reject(new UploadTransferError('网络异常，直传 R2 失败', true));
    xhr.send(data);
  });
}

async function putBinaryWithRetry(
  url: string,
  data: Blob,
  contentType: string,
  onProgress?: (loaded: number, total: number) => void
): Promise<void> {
  const backoffs = [800, 2000];
  let attempt = 0;
  while (true) {
    try {
      await putBinaryToUrl(url, data, contentType, onProgress);
      return;
    } catch (err) {
      if (attempt >= backoffs.length || !isRetryableError(err)) {
        throw err;
      }
      onProgress?.(0, data.size);
      await sleep(backoffs[attempt]);
      attempt += 1;
    }
  }
}

async function withApiRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (!isRetryableError(err)) {
      throw err;
    }
    await sleep(800);
    return fn();
  }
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
    visibility?: MediaVisibility;
    notifyPush?: boolean;
    onProgress?: (percent: number) => void;
  } = {}
): Promise<MediaUploadResult> {
  const { ext, isVideo, mimeType } = resolveMediaDescriptor(file);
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

  const presign = await withApiRetry(() =>
    apiFetch<PresignResponse>('/api/gallery/presign', {
      method: 'POST',
      body: JSON.stringify({
        mediaType,
        mimeType,
        ext,
        hasThumb: Boolean(thumbBlob)
      })
    })
  );

  const totalBytes = file.size + (thumbBlob?.size ?? 0);
  let loadedOrig = 0;
  let loadedThumb = 0;
  const emitProgress = () => {
    if (!options.onProgress || totalBytes <= 0) return;
    options.onProgress(Math.min(99, Math.round(((loadedOrig + loadedThumb) / totalBytes) * 100)));
  };

  const uploadTasks: Promise<void>[] = [
    putBinaryWithRetry(presign.originalUploadUrl, file, mimeType, (loaded) => {
      loadedOrig = loaded;
      emitProgress();
    })
  ];

  if (thumbBlob && presign.thumbUploadUrl) {
    uploadTasks.push(
      putBinaryWithRetry(presign.thumbUploadUrl, thumbBlob, 'image/webp', (loaded) => {
        loadedThumb = loaded;
        emitProgress();
      })
    );
  }

  await Promise.all(uploadTasks);
  options.onProgress?.(100);

  return withApiRetry(() =>
    apiFetch<MediaUploadResult>('/api/gallery/confirm', {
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
        visibility: options.visibility ?? 'shared',
        notifyPush: options.notifyPush ?? false
      })
    })
  );
}

export function uploadPhotoToR2(
  file: File,
  options: {
    title?: string;
    location?: string;
    showInGallery?: boolean;
    visibility?: MediaVisibility;
    notifyPush?: boolean;
    onProgress?: (percent: number) => void;
  } = {}
): Promise<MediaUploadResult> {
  return uploadMediaToR2(file, options);
}

const AVATAR_FALLBACK_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif'
]);

/**
 * 将用户选择图片居中裁剪为 512x512 WebP（不支持 WebP 编码时回退 JPEG），用于头像上传
 */
export async function prepareSquareAvatarBlob(
  file: File,
  size = 512,
  quality = 0.88
): Promise<{ blob: Blob; ext: string; mimeType: string }> {
  try {
    const bitmap = await createImageBitmap(file);
    let canvas: HTMLCanvasElement | null = null;
    try {
      const side = Math.min(bitmap.width, bitmap.height);
      const sx = Math.max(0, Math.floor((bitmap.width - side) / 2));
      const sy = Math.max(0, Math.floor((bitmap.height - side) / 2));

      canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas 不可用');
      }

      ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);

      const webpBlob = await new Promise<Blob | null>((resolve) =>
        canvas!.toBlob((b) => resolve(b), 'image/webp', quality)
      );
      if (webpBlob && webpBlob.size > 0) {
        return { blob: webpBlob, ext: 'webp', mimeType: 'image/webp' };
      }

      const jpegBlob = await new Promise<Blob | null>((resolve) =>
        canvas!.toBlob((b) => resolve(b), 'image/jpeg', quality)
      );
      if (jpegBlob && jpegBlob.size > 0) {
        return { blob: jpegBlob, ext: 'jpg', mimeType: 'image/jpeg' };
      }
    } finally {
      bitmap.close();
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    }
  } catch {
    // 浏览器无法解码时若原图格式与体积满足条件，直接透传原图
  }

  const normalizedType = file.type.toLowerCase().split(';')[0]?.trim() || '';
  if (file.size > 0 && file.size <= 4 * 1024 * 1024 && AVATAR_FALLBACK_MIMES.has(normalizedType)) {
    const ext = MIME_TO_EXT[normalizedType] || 'jpg';
    const mimeType = normalizedType === 'image/jpg' ? 'image/jpeg' : normalizedType;
    return { blob: file, ext, mimeType };
  }

  throw new Error('暂不支持该图片格式，请选择 JPG / PNG / WebP 图片');
}

export async function uploadUserAvatar(
  userId: UserId,
  file: File
): Promise<{ userId: UserId; avatarUrl: string }> {
  const prepared = await prepareSquareAvatarBlob(file);
  const form = new FormData();
  form.append('file', prepared.blob, `avatar.${prepared.ext}`);

  return apiFetch<{ userId: UserId; avatarUrl: string }>(`/api/settings/avatar/${userId}`, {
    method: 'POST',
    body: form
  });
}

export async function resetUserAvatar(
  userId: UserId
): Promise<{ userId: UserId; avatarUrl: null }> {
  return apiFetch<{ userId: UserId; avatarUrl: null }>(`/api/settings/avatar/${userId}`, {
    method: 'DELETE'
  });
}

export interface GalleryMediaSource {
  id: string;
  thumbUrl: string | null;
  originalUrl: string;
  mediaType?: 'photo' | 'video';
}

export interface PhotoCandidateOptions {
  cachedUrl?: string | null;
  preferSameOrigin?: boolean;
  retryNonce?: number;
  includeOriginal?: boolean;
}

export interface VideoCandidateOptions {
  preferSameOrigin?: boolean;
  retryNonce?: number;
}

export function isCrossOriginMediaUrl(url: string, currentOrigin?: string): boolean {
  if (!url || url.startsWith('/')) return false;
  if (!/^https?:\/\//i.test(url)) return false;
  if (!currentOrigin) return true;
  try {
    return new URL(url).origin !== currentOrigin;
  } catch {
    return true;
  }
}

export function buildSameOriginMediaUrl(
  id: string,
  variant: 'thumb' | 'original',
  retryNonce = 0
): string {
  const base = `/api/gallery/${encodeURIComponent(id)}/media?variant=${variant}`;
  return retryNonce > 0 ? `${base}&r=${retryNonce}` : base;
}

function dedupeUrls(raw: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const url of raw) {
    if (!url || seen.has(url)) continue;
    seen.add(url);
    list.push(url);
  }
  return list;
}

export function buildOrderedPhotoCandidates(
  item: GalleryMediaSource,
  options: PhotoCandidateOptions = {}
): string[] {
  const {
    cachedUrl = null,
    preferSameOrigin = false,
    retryNonce = 0,
    includeOriginal = true
  } = options;
  const sameOriginThumb = buildSameOriginMediaUrl(item.id, 'thumb', retryNonce);
  const sameOriginOriginal = buildSameOriginMediaUrl(item.id, 'original', retryNonce);

  if (retryNonce > 0) {
    return dedupeUrls([
      sameOriginThumb,
      item.thumbUrl,
      ...(includeOriginal ? [sameOriginOriginal, item.originalUrl] : [])
    ]);
  }

  if (preferSameOrigin) {
    const cachedIsSameOrigin = cachedUrl && !isCrossOriginMediaUrl(cachedUrl);
    return dedupeUrls([
      cachedIsSameOrigin ? cachedUrl : null,
      sameOriginThumb,
      cachedUrl,
      item.thumbUrl,
      ...(includeOriginal ? [sameOriginOriginal, item.originalUrl] : [])
    ]);
  }

  return dedupeUrls([
    cachedUrl,
    item.thumbUrl,
    sameOriginThumb,
    ...(includeOriginal ? [item.originalUrl, sameOriginOriginal] : [])
  ]);
}

export function buildOrderedVideoCandidates(
  item: Pick<GalleryMediaSource, 'id' | 'originalUrl'>,
  options: VideoCandidateOptions = {}
): string[] {
  const { preferSameOrigin = false, retryNonce = 0 } = options;
  const sameOriginOriginal = buildSameOriginMediaUrl(item.id, 'original', retryNonce);
  if (retryNonce > 0 || preferSameOrigin) {
    return dedupeUrls([sameOriginOriginal, item.originalUrl]);
  }
  return dedupeUrls([item.originalUrl, sameOriginOriginal]);
}

const SAME_ORIGIN_COOLDOWN_MS = 120_000;

export function createMediaUrlMemory(maxEntries = 200) {
  const resolvedById = new Map<string, string>();
  let consecutiveCrossOriginFailures = 0;
  let preferSameOriginUntil = 0;

  return {
    getResolvedUrl(id: string): string | null {
      return resolvedById.get(id) ?? null;
    },

    shouldPreferSameOrigin(nowMs = Date.now()): boolean {
      return nowMs < preferSameOriginUntil;
    },

    markLoaded(id: string, url: string, currentOrigin?: string): void {
      if (!id || !url) return;
      if (resolvedById.has(id)) {
        resolvedById.delete(id);
      }
      resolvedById.set(id, url);
      if (resolvedById.size > maxEntries) {
        const oldestKey = resolvedById.keys().next().value;
        if (oldestKey !== undefined) {
          resolvedById.delete(oldestKey);
        }
      }
      if (isCrossOriginMediaUrl(url, currentOrigin)) {
        consecutiveCrossOriginFailures = 0;
        preferSameOriginUntil = 0;
      }
    },

    markFailed(id: string, url: string, nowMs = Date.now(), currentOrigin?: string): void {
      if (resolvedById.get(id) === url) {
        resolvedById.delete(id);
      }
      if (isCrossOriginMediaUrl(url, currentOrigin)) {
        consecutiveCrossOriginFailures += 1;
        if (consecutiveCrossOriginFailures >= 2) {
          preferSameOriginUntil = nowMs + SAME_ORIGIN_COOLDOWN_MS;
        }
      }
    },

    clearForRetry(id: string): void {
      resolvedById.delete(id);
    }
  };
}

export const mediaUrlMemory = createMediaUrlMemory();

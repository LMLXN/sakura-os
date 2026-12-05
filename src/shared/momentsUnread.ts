export type MomentsUserId = 'A' | 'B';

export interface MomentWatermarkSource {
  id: string;
  author: MomentsUserId;
  createdAt: number;
}

export interface MomentsReadWatermark {
  /** 已读到的对方碎碎念最大服务端 created_at（毫秒）；0 表示尚未记录或暂无对方动态 */
  lastSeenAt: number;
  /** created_at === lastSeenAt 时已读过的对方动态 ID 集合（防止同毫秒/同秒并发漏算） */
  seenIdsAtTimestamp: string[];
}

export const MAX_SEEN_IDS_AT_TIMESTAMP = 50;

export const EMPTY_MOMENTS_WATERMARK: MomentsReadWatermark = {
  lastSeenAt: 0,
  seenIdsAtTimestamp: []
};

export function normalizeMomentsWatermark(raw: unknown): MomentsReadWatermark {
  if (!raw || typeof raw !== 'object') {
    return { lastSeenAt: 0, seenIdsAtTimestamp: [] };
  }
  const obj = raw as { lastSeenAt?: unknown; seenIdsAtTimestamp?: unknown };
  const lastSeenAt =
    typeof obj.lastSeenAt === 'number' && Number.isFinite(obj.lastSeenAt) && obj.lastSeenAt > 0
      ? Math.floor(obj.lastSeenAt)
      : 0;

  const seenSet = new Set<string>();
  if (Array.isArray(obj.seenIdsAtTimestamp)) {
    for (const entry of obj.seenIdsAtTimestamp) {
      if (typeof entry !== 'string') continue;
      const trimmed = entry.trim();
      if (!trimmed || trimmed.length > 80) continue;
      seenSet.add(trimmed);
      if (seenSet.size >= MAX_SEEN_IDS_AT_TIMESTAMP) break;
    }
  }

  return {
    lastSeenAt,
    seenIdsAtTimestamp: Array.from(seenSet)
  };
}

export function computeReadWatermarkFromMoments(
  moments: readonly MomentWatermarkSource[],
  currentUser: MomentsUserId
): MomentsReadWatermark {
  let maxCreatedAt = 0;
  let hasPartnerMoment = false;

  for (const m of moments) {
    if (m.author === currentUser) continue;
    const ts = Number.isFinite(m.createdAt) ? Math.max(0, Math.floor(m.createdAt)) : 0;
    if (!hasPartnerMoment || ts > maxCreatedAt) {
      hasPartnerMoment = true;
      maxCreatedAt = ts;
    }
  }

  if (!hasPartnerMoment) {
    return { lastSeenAt: 0, seenIdsAtTimestamp: [] };
  }

  const ids = new Set<string>();
  for (const m of moments) {
    if (m.author === currentUser) continue;
    const ts = Number.isFinite(m.createdAt) ? Math.max(0, Math.floor(m.createdAt)) : 0;
    if (ts === maxCreatedAt && m.id.trim()) {
      ids.add(m.id.trim());
      if (ids.size >= MAX_SEEN_IDS_AT_TIMESTAMP) break;
    }
  }

  return {
    lastSeenAt: maxCreatedAt,
    seenIdsAtTimestamp: Array.from(ids)
  };
}

/**
 * 将客户端上报水位钳制到服务端真实最新对方动态水位，避免客户端时钟偏差或异常大时间戳吞掉未来未读。
 */
export function clampWatermarkToServerLatest(
  incoming: MomentsReadWatermark | null | undefined,
  serverLatest: MomentsReadWatermark
): MomentsReadWatermark {
  const latest = normalizeMomentsWatermark(serverLatest);
  if (!incoming) return latest;

  const inc = normalizeMomentsWatermark(incoming);
  if (inc.lastSeenAt > latest.lastSeenAt) {
    return latest;
  }
  if (inc.lastSeenAt === latest.lastSeenAt) {
    const validIds = new Set(latest.seenIdsAtTimestamp);
    return {
      lastSeenAt: latest.lastSeenAt,
      seenIdsAtTimestamp: inc.seenIdsAtTimestamp.filter((id) => validIds.has(id))
    };
  }
  return inc;
}

/**
 * 单调合并已读水位：只向前推进或补充同时间戳已读 ID，绝不因并发或旧设备请求回退。
 */
export function mergeMomentsWatermark(
  current: MomentsReadWatermark | null | undefined,
  incoming: MomentsReadWatermark | null | undefined
): MomentsReadWatermark {
  const a = normalizeMomentsWatermark(current);
  const b = normalizeMomentsWatermark(incoming);

  if (b.lastSeenAt < a.lastSeenAt) return a;
  if (b.lastSeenAt > a.lastSeenAt) return b;

  return {
    lastSeenAt: a.lastSeenAt,
    seenIdsAtTimestamp: Array.from(
      new Set([...a.seenIdsAtTimestamp, ...b.seenIdsAtTimestamp])
    ).slice(0, MAX_SEEN_IDS_AT_TIMESTAMP)
  };
}

export function isWatermarkAtLeast(
  current: MomentsReadWatermark | null | undefined,
  target: MomentsReadWatermark | null | undefined
): boolean {
  const a = normalizeMomentsWatermark(current);
  const b = normalizeMomentsWatermark(target);
  if (a.lastSeenAt > b.lastSeenAt) return true;
  if (a.lastSeenAt < b.lastSeenAt) return false;
  const currentSet = new Set(a.seenIdsAtTimestamp);
  return b.seenIdsAtTimestamp.every((id) => currentSet.has(id));
}

export function isMomentUnread(
  moment: MomentWatermarkSource,
  currentUser: MomentsUserId,
  watermark: MomentsReadWatermark | null | undefined
): boolean {
  if (moment.author === currentUser) return false;
  const w = normalizeMomentsWatermark(watermark);
  const ts = Number.isFinite(moment.createdAt) ? Math.max(0, Math.floor(moment.createdAt)) : 0;
  if (ts > w.lastSeenAt) return true;
  if (ts < w.lastSeenAt) return false;
  return !w.seenIdsAtTimestamp.includes(moment.id);
}

export function countUnreadMoments(
  moments: readonly MomentWatermarkSource[],
  currentUser: MomentsUserId,
  watermark: MomentsReadWatermark | null | undefined
): number {
  let count = 0;
  for (const m of moments) {
    if (isMomentUnread(m, currentUser, watermark)) {
      count += 1;
    }
  }
  return count;
}

export function formatUnreadBadge(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) return null;
  const safe = Math.floor(count);
  return safe > 99 ? '99+' : String(safe);
}

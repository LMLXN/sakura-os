export const DEFAULT_PRESIGN_BUCKET_SEC = 3600;
export const DEFAULT_PRESIGN_MIN_VALID_SEC = 7200;
const MAX_SIGV4_EXPIRES_SEC = 604_800;

export function formatAwsDatetimeUtc(timestampMs: number): string {
  const safeMs = Number.isFinite(timestampMs) ? timestampMs : Date.now();
  const d = new Date(safeMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(
    d.getUTCHours()
  )}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

/**
 * 将 R2 预签名 GET 的签发时间按整点时间桶（默认 1 小时）对齐，并自动补足一个桶长有效期，
 * 保证同一小时内对同一对象签发的 URL 逐字节一致（最大化浏览器 / WebView 磁盘与内存缓存命中率），
 * 同时在桶末尾依然满足不少于 minValidSec（默认 2 小时）的剩余有效期。
 */
export function computeBucketedPresignWindow(
  nowMs = Date.now(),
  minValidSec = DEFAULT_PRESIGN_MIN_VALID_SEC,
  bucketSec = DEFAULT_PRESIGN_BUCKET_SEC
): { datetime: string; expiresInSec: number } {
  const safeBucketSec = Math.max(60, Math.floor(bucketSec));
  const bucketMs = safeBucketSec * 1000;
  const flooredMs = Math.floor(nowMs / bucketMs) * bucketMs;
  const safeMinValidSec = Math.max(60, Math.floor(minValidSec));
  const expiresInSec = Math.min(MAX_SIGV4_EXPIRES_SEC, safeMinValidSec + safeBucketSec);

  return {
    datetime: formatAwsDatetimeUtc(flooredMs),
    expiresInSec
  };
}

export interface CalendarDuration {
  years: number;
  months: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function parseLocalDateTime(value: string): Date {
  if (!value) return new Date();
  const [datePart, timePart = '00:00:00'] = value.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh = 0, mm = 0, ss = 0] = timePart.split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh, mm, ss);
}

export function formatDateTimeLocal(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function createRelativeStartDateTime(offset: Partial<CalendarDuration>): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - (offset.years ?? 0));
  d.setMonth(d.getMonth() - (offset.months ?? 0));
  d.setDate(d.getDate() - (offset.days ?? 0));
  d.setHours(d.getHours() - (offset.hours ?? 0));
  d.setMinutes(d.getMinutes() - (offset.minutes ?? 0));
  d.setSeconds(d.getSeconds() - (offset.seconds ?? 0));
  return formatDateTimeLocal(d);
}

/**
 * 按自然历法逐级借位精确计算年/月/日/时/分/秒差值
 */
export function computeCalendarDuration(startDateTimeStr: string, now: Date): CalendarDuration {
  const start = parseLocalDateTime(startDateTimeStr);
  if (Number.isNaN(start.getTime()) || now <= start) {
    return { years: 0, months: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  let days = now.getDate() - start.getDate();
  let hours = now.getHours() - start.getHours();
  let minutes = now.getMinutes() - start.getMinutes();
  let seconds = now.getSeconds() - start.getSeconds();

  if (seconds < 0) {
    seconds += 60;
    minutes -= 1;
  }
  if (minutes < 0) {
    minutes += 60;
    hours -= 1;
  }
  if (hours < 0) {
    hours += 24;
    days -= 1;
  }
  if (days < 0) {
    const prevMonthDays = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    days += prevMonthDays;
    months -= 1;
    if (days < 0) {
      const twoMonthsAgoDays = new Date(now.getFullYear(), now.getMonth() - 1, 0).getDate();
      days += twoMonthsAgoDays;
      months -= 1;
    }
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }

  return {
    years: Math.max(0, years),
    months: Math.max(0, months),
    days: Math.max(0, days),
    hours: Math.max(0, hours),
    minutes: Math.max(0, minutes),
    seconds: Math.max(0, seconds)
  };
}

export interface ElapsedDuration {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

/**
 * 严格按起止时间差计算累计天数 + 剩余时分秒
 */
export function computeElapsedDuration(startDateTimeStr: string, now: Date): ElapsedDuration {
  const start = parseLocalDateTime(startDateTimeStr);
  if (Number.isNaN(start.getTime()) || now <= start) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const totalSec = Math.floor((now.getTime() - start.getTime()) / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds };
}

export function formatRelativeTime(timestampMs: number, nowMs = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 60) return '刚刚';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} 分钟前`;
  const d = new Date(timestampMs);
  const now = new Date(nowMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  const hhmm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;

  const isSameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (isSameDay) return `今天 ${hhmm}`;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate();
  if (isYesterday) return `昨天 ${hhmm}`;

  if (d.getFullYear() === now.getFullYear()) {
    return `${d.getMonth() + 1}月${d.getDate()}日 ${hhmm}`;
  }
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatSessionRemaining(expSec?: number): string {
  if (!expSec) return '永久有效';
  const diffSec = Math.max(0, expSec - Math.floor(Date.now() / 1000));
  if (diffSec <= 0) return '即将过期，请重新验证';
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  if (days > 0) return `${days} 天 ${hours} 小时`;
  const mins = Math.max(1, Math.floor((diffSec % 3600) / 60));
  return `${hours} 小时 ${mins} 分钟`;
}

export function computeMilestoneProgress(totalDays: number, daysLeft: number): number {
  const safeTotal = Math.max(1, Math.floor(totalDays));
  const safeLeft = Math.max(0, Math.floor(daysLeft));
  if (safeLeft === 0) return 1;
  return Math.min(1, Math.max(0.05, safeTotal / (safeTotal + safeLeft)));
}

const RAW_DEVICE_FILENAME_RE =
  /^(?:\d{5,}|(?:img|dsc|pxl|vid|mvimg|pano|dcim|save|camera|screenshot|screenrecording|mmexport|wx_camera|wechatimg|microMsg|photo|image|video)[_\-\s]*\d[\w\-]*|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|[0-9a-f]{12,})$/i;

export function isRawDeviceFilename(title: string | null | undefined): boolean {
  const trimmed = (title ?? '').trim();
  if (!trimmed) return true;
  const withoutExt = trimmed.replace(/\.(?:jpe?g|png|webp|heic|heif|gif|mp4|mov|m4v|webm)$/i, '').trim();
  if (!withoutExt) return true;
  return RAW_DEVICE_FILENAME_RE.test(withoutExt);
}

const GENERIC_GALLERY_LOCATIONS = new Set(['私密相册', '仅自己可见']);

export function formatPhotoDisplayTitle(
  title: string | null | undefined,
  options?: { location?: string; takenDate?: string; fallback?: string; isVideo?: boolean }
): { text: string; isFallback: boolean } {
  const trimmed = (title ?? '').trim();
  if (trimmed && !isRawDeviceFilename(trimmed)) {
    return { text: trimmed, isFallback: false };
  }
  const loc = (options?.location ?? '').trim();
  if (loc && !GENERIC_GALLERY_LOCATIONS.has(loc)) {
    return { text: loc, isFallback: true };
  }
  if (options?.fallback) {
    return { text: options.fallback, isFallback: true };
  }
  return {
    text: options?.isVideo ? '纪念小短片' : '拍立得记忆',
    isFallback: true
  };
}

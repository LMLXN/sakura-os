import { useEffect, useState } from 'react';

type MinuteListener = (nowMs: number) => void;

const minuteListeners = new Set<MinuteListener>();
let minuteTimerId: number | null = null;
let lastNotifiedMinute = Math.floor(Date.now() / 60_000);
let minuteVisibilityBound = false;

function notifyMinuteListeners(force = false) {
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
  const now = Date.now();
  const currentMinute = Math.floor(now / 60_000);
  if (!force && currentMinute === lastNotifiedMinute) return;
  lastNotifiedMinute = currentMinute;
  minuteListeners.forEach((listener) => listener(now));
}

function handleMinuteVisibilityChange() {
  if (document.visibilityState === 'visible') {
    notifyMinuteListeners(false);
  }
}

function subscribeMinuteClock(listener: MinuteListener): () => void {
  minuteListeners.add(listener);

  if (typeof window !== 'undefined' && minuteTimerId === null) {
    lastNotifiedMinute = Math.floor(Date.now() / 60_000);
    // 每 15 秒轻检一次分钟边界，仅在跨分钟时触发订阅更新
    minuteTimerId = window.setInterval(() => notifyMinuteListeners(false), 15_000);
    if (!minuteVisibilityBound && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleMinuteVisibilityChange);
      minuteVisibilityBound = true;
    }
  }

  return () => {
    minuteListeners.delete(listener);
    if (minuteListeners.size === 0 && minuteTimerId !== null) {
      window.clearInterval(minuteTimerId);
      minuteTimerId = null;
      if (minuteVisibilityBound && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleMinuteVisibilityChange);
        minuteVisibilityBound = false;
      }
    }
  };
}

/**
 * 共享分钟级时钟：用于顶栏 HH:mm 及「刚刚 / X 分钟前」相对时间，
 * 跨分钟才触发重渲染并在页面隐藏或无订阅者时自动停表。
 */
export function useMinuteClock(active = true): number {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!active) return;
    setNowMs(Date.now());
    return subscribeMinuteClock((ts) => setNowMs(ts));
  }, [active]);

  return nowMs;
}

/**
 * 局部秒级时钟：仅挂载于需要秒级滚动的恋爱时钟组件内部，
 * 避免每秒触发根组件 App 整树重渲染；页面隐藏或被弹窗遮挡时自动暂停。
 */
export function useSecondClock(active = true): Date {
  const [nowDate, setNowDate] = useState<Date>(() => new Date());

  useEffect(() => {
    if (!active) return;

    const syncNow = () => {
      if (document.visibilityState === 'hidden') return;
      setNowDate(new Date());
    };

    syncNow();
    const timer = window.setInterval(syncNow, 1000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncNow();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [active]);

  return nowDate;
}

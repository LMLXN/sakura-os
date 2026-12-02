import { useCallback, useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';

const HARMONY_SLOGANS = [
  '有事好好说，情绪来了先抱抱再讲道理',
  '多看彼此的好，少计较一时的对错',
  '遇事站在一边，共同面对问题而不是彼此',
  '好好说话，就是给彼此最温柔的偏爱',
  '倾听比急着反驳更接近一颗心',
  '小事不较真，大事共商量，日子才长久',
  '别让一时的气话，伤了最爱你的人',
  '相爱是并肩同行，也是给彼此留一点温柔',
  '多一句谢谢和夸奖，爱意就会悄悄发芽',
  '吵架不过夜，委屈当面说，拥抱最解气',
  '懂比爱更难得，愿我们始终愿意了解彼此',
  '慢一点发脾气，快一点牵起对方的手',
  '凡事有交代，件件有着落，事事有回应',
  '最好的相处，是久处不厌，闲谈不烦'
];

const HOLD_MS = 5500;
const TRANSITION_MS = 520;

interface CoupleSloganTickerProps {
  isDark: boolean;
  className?: string;
}

export function CoupleSloganTicker({ isDark, className = '' }: CoupleSloganTickerProps) {
  const [currIndex, setCurrIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState<number | null>(null);
  const [tickKey, setTickKey] = useState(0);
  const clearPrevTimerRef = useRef<number | null>(null);

  const advance = useCallback(() => {
    setCurrIndex((curr) => {
      setPrevIndex(curr);
      return (curr + 1) % HARMONY_SLOGANS.length;
    });
    setTickKey((k) => k + 1);
    if (clearPrevTimerRef.current !== null) {
      window.clearTimeout(clearPrevTimerRef.current);
    }
    clearPrevTimerRef.current = window.setTimeout(() => {
      setPrevIndex(null);
      clearPrevTimerRef.current = null;
    }, TRANSITION_MS);
  }, []);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let holdTimer: number | null = null;
    const startInterval = () => {
      if (holdTimer !== null) window.clearInterval(holdTimer);
      if (document.visibilityState === 'hidden') return;
      holdTimer = window.setInterval(advance, HOLD_MS);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (holdTimer !== null) {
          window.clearInterval(holdTimer);
          holdTimer = null;
        }
      } else {
        startInterval();
      }
    };

    startInterval();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (holdTimer !== null) window.clearInterval(holdTimer);
      if (clearPrevTimerRef.current !== null) {
        window.clearTimeout(clearPrevTimerRef.current);
      }
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [advance]);

  return (
    <button
      type="button"
      onClick={advance}
      title="点击切换下一句相处小语"
      className={`group flex-1 w-full flex items-center gap-1.5 text-left min-w-0 cursor-pointer select-none ${
        isDark ? 'text-pink-200/85 hover:text-pink-100' : 'text-[#C23B67] hover:text-rose-600'
      } transition-colors ${className}`}
    >
      <Sparkles className="w-3 h-3 shrink-0 opacity-85 group-hover:scale-110 transition-transform" />
      <span className="h-5 overflow-hidden relative flex-1 min-w-0 block">
        <span
          className="invisible block truncate font-medium text-xs leading-5"
          aria-hidden="true"
        >
          {HARMONY_SLOGANS[currIndex]}
        </span>
        {prevIndex !== null && (
          <span
            key={`prev-${tickKey}`}
            aria-hidden="true"
            className="absolute inset-0 flex items-center truncate font-medium text-xs leading-5 pointer-events-none animate-slogan-out"
          >
            {HARMONY_SLOGANS[prevIndex]}
          </span>
        )}
        <span
          key={`curr-${tickKey}`}
          className={`absolute inset-0 flex items-center truncate font-medium text-xs leading-5 ${
            tickKey > 0 ? 'animate-slogan-in' : ''
          }`}
        >
          {HARMONY_SLOGANS[currIndex]}
        </span>
      </span>
    </button>
  );
}

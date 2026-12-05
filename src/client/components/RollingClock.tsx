import { memo, useEffect, useState } from 'react';

interface RollingDigitProps {
  digit: number;
}

/**
 * 滚动式单数字里程表组件
 * 严格采用固定容器尺寸 + 绝对定位居中 + 单步滚入/滚出 Keyframe 动画，
 * 避免多格长条 translateY 偏移累积与基线错位。
 */
export const RollingDigit = memo(function RollingDigit({ digit }: RollingDigitProps) {
  const safeDigit = Number.isFinite(digit) ? Math.min(9, Math.max(0, digit)) : 0;
  const [display, setDisplay] = useState<{
    curr: number;
    prev: number | null;
    rollKey: number;
  }>({
    curr: safeDigit,
    prev: null,
    rollKey: 0
  });

  useEffect(() => {
    setDisplay((state) => {
      if (state.curr === safeDigit) return state;
      return {
        curr: safeDigit,
        prev: state.curr,
        rollKey: state.rollKey + 1
      };
    });
  }, [safeDigit]);

  useEffect(() => {
    if (display.prev === null) return;
    const currentKey = display.rollKey;
    const timer = setTimeout(() => {
      setDisplay((state) =>
        state.rollKey === currentKey ? { ...state, prev: null } : state
      );
    }, 380);
    return () => clearTimeout(timer);
  }, [display.rollKey, display.prev]);

  return (
    <span
      className="relative inline-flex items-center justify-center overflow-hidden tabular-nums select-none align-middle"
      style={{ width: '0.64em', height: '1.3em', lineHeight: 1 }}
    >
      {display.prev !== null && (
        <span
          key={`prev-${display.rollKey}`}
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center leading-none pointer-events-none animate-digit-out"
        >
          {display.prev}
        </span>
      )}
      <span
        key={`curr-${display.rollKey}`}
        className={`absolute inset-0 flex items-center justify-center leading-none ${
          display.rollKey > 0 ? 'animate-digit-in' : ''
        }`}
      >
        {display.curr}
      </span>
    </span>
  );
});

interface RollingTwoDigitProps {
  value: number;
  className?: string;
  padZero?: boolean;
}

/**
 * 滚动数字组合组件（默认两位补零，可选自然位数）
 */
export const RollingTwoDigit = memo(function RollingTwoDigit({
  value,
  className = '',
  padZero = true
}: RollingTwoDigitProps) {
  const raw = String(Math.max(0, Math.floor(value || 0)));
  const str = padZero ? raw.padStart(2, '0') : raw;
  return (
    <span className={`inline-flex items-center whitespace-nowrap ${className}`}>
      {str.split('').map((ch, idx) => (
        <RollingDigit key={str.length - 1 - idx} digit={Number(ch)} />
      ))}
    </span>
  );
});

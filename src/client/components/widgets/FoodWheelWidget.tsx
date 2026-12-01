import { useEffect, useRef, useState } from 'react';
import { RefreshCw, Utensils, X } from 'lucide-react';
import type { FoodItem } from '../../types';

interface FoodWheelWidgetProps {
  foods: FoodItem[];
  isDark: boolean;
  isDesktopLayout: boolean;
  onAddFood: (name: string) => Promise<void>;
  onRemoveFood: (id: string) => Promise<void>;
}

export function FoodWheelWidget({
  foods,
  isDark,
  isDesktopLayout,
  onAddFood,
  onRemoveFood
}: FoodWheelWidgetProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinHighlight, setSpinHighlight] = useState(false);
  const [editing, setEditing] = useState(false);
  const [newFoodInput, setNewFoodInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (selectedIdx >= foods.length && foods.length > 0) {
      setSelectedIdx(0);
    }
  }, [foods.length, selectedIdx]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const glassCard = isDark
    ? 'bg-[#2A1523]/72 border-pink-200/15 shadow-[0_12px_36px_-10px_rgba(0,0,0,0.55)] text-pink-50'
    : 'bg-white/72 border-white/85 shadow-[0_12px_34px_-10px_rgba(244,63,94,0.14)] text-slate-800';
  const glassSubtle = isDark
    ? 'bg-white/6 border-pink-200/10 text-pink-100'
    : 'bg-white/60 border-pink-100/85 text-slate-700';
  const mutedText = isDark ? 'text-pink-200/60' : 'text-slate-500';
  const strongText = isDark ? 'text-pink-50' : 'text-slate-900';

  const safeIdx = foods.length > 0 ? selectedIdx % foods.length : 0;
  const prevIdx = foods.length > 0 ? (safeIdx - 1 + foods.length) % foods.length : 0;
  const nextIdx = foods.length > 0 ? (safeIdx + 1) % foods.length : 0;

  const handleSpin = () => {
    if (isSpinning || foods.length === 0) return;
    setIsSpinning(true);
    setSpinHighlight(false);
    let ticks = 0;
    const totalTicks = 16 + Math.floor(Math.random() * 8);
    let current = safeIdx;

    const step = () => {
      ticks += 1;
      current = (current + 1) % foods.length;
      setSelectedIdx(current);
      if (ticks < totalTicks) {
        const delay = 55 + Math.pow(ticks / totalTicks, 2.4) * 210;
        timerRef.current = window.setTimeout(step, delay);
      } else {
        setIsSpinning(false);
        setSpinHighlight(true);
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          try {
            navigator.vibrate(20);
          } catch {
            // ignore vibration errors
          }
        }
        timerRef.current = window.setTimeout(() => setSpinHighlight(false), 1800);
      }
    };
    step();
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = newFoodInput.trim();
    if (!val || submitting) return;
    setSubmitting(true);
    try {
      await onAddFood(val);
      setNewFoodInput('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`${isDesktopLayout ? 'col-span-7' : 'col-span-2'} ${glassCard} backdrop-blur-xl border rounded-[22px] p-4 flex flex-col justify-between`}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold flex items-center gap-1.5 text-rose-500">
          <Utensils className="w-3.5 h-3.5" />
          今天吃什么
        </span>
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className={`text-[11px] px-2.5 py-0.5 rounded-full border transition-colors ${
            editing
              ? 'bg-rose-500 text-white border-rose-500'
              : isDark
                ? 'border-pink-200/20 text-pink-200 hover:bg-white/10'
                : 'border-rose-200 text-rose-600 hover:bg-rose-50'
          }`}
        >
          {editing ? '完成' : '+ 编辑菜单'}
        </button>
      </div>

      {editing ? (
        <div className="space-y-2.5">
          <form onSubmit={handleAdd} className="flex gap-2">
            <input
              value={newFoodInput}
              onChange={(e) => setNewFoodInput(e.target.value)}
              placeholder="输入想吃的店或菜名…"
              maxLength={40}
              className={`flex-1 text-xs px-3 py-2 rounded-full border outline-none ${
                isDark
                  ? 'bg-black/25 border-pink-200/15 text-pink-50 placeholder:text-pink-200/40'
                  : 'bg-white/80 border-rose-200 text-slate-800'
              }`}
            />
            <button
              type="submit"
              disabled={submitting || !newFoodInput.trim()}
              className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-rose-500 text-white active:scale-95 transition-transform disabled:opacity-60"
            >
              添加
            </button>
          </form>
          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto custom-scroll">
            {foods.map((item) => (
              <span
                key={item.id}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] border ${glassSubtle}`}
              >
                {item.name}
                <button
                  type="button"
                  onClick={() => void onRemoveFood(item.id)}
                  className="text-rose-400 hover:text-rose-600"
                  aria-label={`删除 ${item.name}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-4">
          <div
            className={`flex-1 relative h-24 rounded-2xl overflow-hidden flex flex-col items-center justify-center select-none border ${
              isDark ? 'bg-black/20 border-pink-200/10' : 'bg-rose-50/45 border-rose-100'
            }`}
          >
            <div
              className={`absolute inset-x-3 top-1/2 -translate-y-1/2 h-9 rounded-xl border transition-all duration-300 ${
                spinHighlight
                  ? 'bg-rose-500/15 border-rose-400 shadow-[0_0_16px_rgba(244,63,94,0.25)]'
                  : isDark
                    ? 'bg-white/8 border-pink-200/15'
                    : 'bg-white/85 border-rose-200/70'
              }`}
            />
            <div className={`relative z-10 text-xs opacity-40 scale-90 transition-all ${mutedText}`}>
              {foods[prevIdx]?.name ?? ''}
            </div>
            <div
              className={`relative z-10 my-1.5 text-sm font-bold tracking-tight transition-all ${
                spinHighlight ? 'text-rose-500 scale-105' : strongText
              }`}
            >
              {foods[safeIdx]?.name ?? '暂无候选美食'}
            </div>
            <div className={`relative z-10 text-xs opacity-40 scale-90 transition-all ${mutedText}`}>
              {foods[nextIdx]?.name ?? ''}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSpin}
            disabled={isSpinning || foods.length === 0}
            className="shrink-0 px-4 py-3 rounded-2xl bg-gradient-to-br from-rose-500 to-pink-500 text-white text-xs font-semibold shadow-md shadow-rose-500/25 active:scale-95 transition-all flex flex-col items-center gap-1 disabled:opacity-75"
          >
            <RefreshCw className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
            <span>{isSpinning ? '抽取中' : '随机转一下'}</span>
          </button>
        </div>
      )}
    </div>
  );
}

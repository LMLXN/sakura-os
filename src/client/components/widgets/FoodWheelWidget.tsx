import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Dices, Plus, Shuffle, Utensils, X } from 'lucide-react';
import type { FoodItem } from '../../types';

interface FoodWheelWidgetProps {
  foods: FoodItem[];
  isDark: boolean;
  isDesktopLayout: boolean;
  onAddFood: (name: string) => Promise<void>;
  onRemoveFood: (id: string) => Promise<void>;
}

const MAX_WHEEL_SLOTS = 8;

const SLICE_PALETTE = [
  { fill: '#FFE2EB', text: '#9E1B3E', chipBg: 'bg-[#FFE4EC] border-[#F9BDCE] text-[#DE2B54]' },
  { fill: '#FEE7D6', text: '#9A3412', chipBg: 'bg-[#FFEEDB] border-[#FBCFA8] text-[#9A3412]' },
  { fill: '#FFF1F5', text: '#831843', chipBg: 'bg-[#FFF2F6] border-[#F8BEDA] text-[#9D174D]' },
  { fill: '#FEF3C7', text: '#B45309', chipBg: 'bg-[#FEF9C3] border-[#FDE047] text-[#B45309]' },
  { fill: '#FCE7F3', text: '#9D174D', chipBg: 'bg-[#FCE7F3] border-[#F472B6] text-[#831843]' },
  { fill: '#FED7AA', text: '#C2410C', chipBg: 'bg-[#FFF4E5] border-[#FDBA74] text-[#C2410C]' },
  { fill: '#DCF2E4', text: '#166534', chipBg: 'bg-[#EAF7EE] border-[#86EFAC] text-[#166534]' },
  { fill: '#F3E8FF', text: '#7E22CE', chipBg: 'bg-[#F5EEFF] border-[#D8B4FE] text-[#7E22CE]' }
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad)
  };
}

function buildSectorPath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;
}

const CANTEEN_PREFIX_RE = /^(?:[一二三四五六七八九十\d]+食(?:堂)?|校外|外卖|夜宵|甜品|食堂)[·•:：—\-\s]+/;
const REGION_PREFIX_RE =
  /^(?:镇江|日式|泰式|川味|湘味|粤式|潮汕|顺德|海南|家常|精致|特色|实惠|手工|老字号|秘制|招牌|经典)/;

export function getWheelLabel(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '吃啥';

  // 先去“三食·”等食堂/地点前缀
  const afterDelimiter =
    trimmed
      .split(/[·•:：—-]+/)
      .map((part) => part.trim())
      .filter(Boolean)
      .pop() ?? trimmed;

  const noCanteen = afterDelimiter.replace(CANTEEN_PREFIX_RE, '').trim() || afterDelimiter;

  // 多菜品并列时优先取主菜名，并去除括号备注
  const primaryDish =
    noCanteen
      .split(/[/／、,，\s]+/)
      .map((part) => part.trim())
      .find(Boolean) ?? noCanteen;

  const clean = primaryDish.replace(/[（(][^）)]*[）)]/g, '').trim() || primaryDish;
  const chars = Array.from(clean);
  if (chars.length <= 4) return clean;

  const stripped = clean.replace(REGION_PREFIX_RE, '').trim();
  const strippedChars = Array.from(stripped);
  if (strippedChars.length >= 2 && strippedChars.length <= 4) {
    return stripped;
  }

  const baseChars = strippedChars.length >= 2 ? strippedChars : chars;
  return `${baseChars.slice(0, 3).join('')}…`;
}

export function pickWheelBatch(
  foods: FoodItem[],
  ensureFood?: FoodItem,
  maxSlots = MAX_WHEEL_SLOTS,
  rng: () => number = Math.random
): FoodItem[] {
  if (foods.length <= maxSlots) return [...foods];

  const pool = ensureFood ? foods.filter((item) => item.id !== ensureFood.id) : [...foods];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  if (!ensureFood) {
    return pool.slice(0, maxSlots);
  }

  const batch = pool.slice(0, maxSlots - 1);
  const insertAt = Math.floor(rng() * (batch.length + 1));
  batch.splice(insertAt, 0, ensureFood);
  return batch;
}

function getSliceFontSize(label: string, sliceCount: number): number {
  const len = Array.from(label).length;
  if (sliceCount <= 4) return len >= 4 ? 13 : 15;
  if (len <= 2) return 13.5;
  if (len === 3) return 11.8;
  return 10.4;
}

function getTopSliceIndex(wheelDeg: number, sliceCount: number): number {
  if (sliceCount <= 1) return 0;
  const sliceDeg = 360 / sliceCount;
  const currentMod = ((wheelDeg % 360) + 360) % 360;
  const pointerAngle = (360 - currentMod) % 360;
  return Math.floor(pointerAngle / sliceDeg) % sliceCount;
}

export const FoodWheelWidget = memo(function FoodWheelWidget({
  foods,
  isDark,
  isDesktopLayout,
  onAddFood,
  onRemoveFood
}: FoodWheelWidgetProps) {
  const [wheelIds, setWheelIds] = useState<string[]>(() =>
    foods.slice(0, MAX_WHEEL_SLOTS).map((f) => f.id)
  );
  const [selectedFoodId, setSelectedFoodId] = useState<string | null>(() => foods[0]?.id ?? null);
  const [wheelDeg, setWheelDeg] = useState<number>(() => {
    const initialCount = Math.min(MAX_WHEEL_SLOTS, foods.length);
    return initialCount >= 2 ? -(360 / initialCount / 2) : 0;
  });
  const [isSpinning, setIsSpinning] = useState(false);
  const [addingOpen, setAddingOpen] = useState(false);
  const [newFoodInput, setNewFoodInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const timerRef = useRef<number | null>(null);

  // 当候选菜单增删时，维持有效的 8 格轮盘列表
  useEffect(() => {
    const foodMap = new Map(foods.map((f) => [f.id, f]));
    setWheelIds((prev) => {
      const kept = prev.filter((id) => foodMap.has(id)).slice(0, MAX_WHEEL_SLOTS);
      const targetLen = Math.min(MAX_WHEEL_SLOTS, foods.length);
      if (kept.length === targetLen) return kept;
      const keptSet = new Set(kept);
      const next = [...kept];
      for (const item of foods) {
        if (next.length >= targetLen) break;
        if (!keptSet.has(item.id)) {
          next.push(item.id);
          keptSet.add(item.id);
        }
      }
      return next;
    });
  }, [foods]);

  const wheelFoods = useMemo(() => {
    const foodMap = new Map(foods.map((f) => [f.id, f]));
    const resolved = wheelIds
      .map((id) => foodMap.get(id))
      .filter((item): item is FoodItem => Boolean(item));
    return resolved.length > 0 ? resolved : foods.slice(0, MAX_WHEEL_SLOTS);
  }, [foods, wheelIds]);

  useEffect(() => {
    if (foods.length === 0) {
      setSelectedFoodId(null);
      return;
    }
    if (!selectedFoodId || !foods.some((f) => f.id === selectedFoodId)) {
      const topIdx = getTopSliceIndex(wheelDeg, wheelFoods.length);
      setSelectedFoodId(wheelFoods[topIdx]?.id ?? foods[0].id);
    }
  }, [foods, wheelFoods, selectedFoodId, wheelDeg]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const glassCard = isDark ? 'journal-card-dark' : 'journal-card-light';
  const mutedText = isDark ? 'text-pink-200/65' : 'text-[#7D5C6B]';
  const strongText = isDark ? 'text-[#FFF1F6]' : 'text-[#3D2430]';

  const handleShufflePool = () => {
    if (isSpinning || foods.length <= MAX_WHEEL_SLOTS) return;
    const nextBatch = pickWheelBatch(foods);
    setWheelIds(nextBatch.map((item) => item.id));
    const topIdx = getTopSliceIndex(wheelDeg, nextBatch.length);
    setSelectedFoodId(nextBatch[topIdx]?.id ?? nextBatch[0]?.id ?? null);
  };

  const handleSpin = () => {
    if (isSpinning || foods.length === 0) return;
    setIsSpinning(true);

    // 1. 严格从全部 foods 候选池中均匀随机抽取中签菜品
    const winner = foods[Math.floor(Math.random() * foods.length)];
    // 2. 若候选超过 8 项，转动时自动抽取包含中签项的 8 格轮盘，确保覆盖完整候选池且指针落点一致
    const nextBatch =
      foods.length > MAX_WHEEL_SLOTS
        ? pickWheelBatch(foods, winner, MAX_WHEEL_SLOTS)
        : wheelFoods;

    if (foods.length > MAX_WHEEL_SLOTS) {
      setWheelIds(nextBatch.map((item) => item.id));
    }

    const n = nextBatch.length;
    const chosenIdx = Math.max(
      0,
      nextBatch.findIndex((item) => item.id === winner.id)
    );
    const sliceDeg = 360 / n;
    const sliceCenter = chosenIdx * sliceDeg + sliceDeg / 2;
    const targetMod = (360 - sliceCenter + 360) % 360;
    const currentMod = ((wheelDeg % 360) + 360) % 360;
    const delta = (targetMod - currentMod + 360) % 360;
    const extraSpins = (5 + Math.floor(Math.random() * 2)) * 360;

    setWheelDeg((prev) => prev + extraSpins + delta);

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setSelectedFoodId(winner.id);
      setIsSpinning(false);
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try {
          navigator.vibrate(20);
        } catch {
          // ignore vibration errors
        }
      }
    }, 1850);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = newFoodInput.trim();
    if (!val || submitting) return;
    setSubmitting(true);
    try {
      await onAddFood(val);
      setNewFoodInput('');
      setAddingOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const safeFood = useMemo(() => {
    if (selectedFoodId) {
      const hit = foods.find((f) => f.id === selectedFoodId);
      if (hit) return hit;
    }
    return wheelFoods[0] ?? foods[0];
  }, [foods, wheelFoods, selectedFoodId]);

  const fadeBg = isDark
    ? 'from-[#2E1826] via-[#2E1826]/78 to-transparent'
    : 'from-[#FFFDF9] via-[#FFFDF9]/82 to-transparent';

  return (
    <div
      className={`${isDesktopLayout ? 'col-span-6' : 'col-span-2'} ${glassCard} md:backdrop-blur-sm border rounded-2xl p-4 flex flex-col justify-between relative overflow-visible`}
    >
      <span className="washi-tape washi-peach washi-dots !left-8 !translate-x-0 !-rotate-2">
        FOOD DECISION
      </span>

      <div className="flex items-center justify-between gap-2 pt-1">
        <span
          className={`font-journal-display ${
            isDesktopLayout ? 'text-[15px]' : 'text-xs'
          } font-bold flex items-center gap-1.5 ${strongText}`}
        >
          <Utensils className="w-4 h-4 text-[#EA580C]" />
          今天吃什么？
        </span>
        <span
          className={`stamp-badge px-2 py-0.5 rounded-md text-[11px] font-bold ${
            isDark
              ? 'bg-orange-500/15 text-amber-200 border-amber-400/50'
              : 'bg-[#FFF5EE] text-[#EA580C] border-[#FDBA74]'
          }`}
        >
          ♥ 免纠结和纸轮盘
        </span>
      </div>

      <div className="my-2 grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-center">
        {/* 左侧真实可交互和纸转盘 */}
        <div className="sm:col-span-5 flex flex-col items-center justify-center relative">
          {/* 顶部玫瑰指针 */}
          <div
            className="w-0 h-0 border-l-[6px] border-r-[6px] border-t-[10px] border-l-transparent border-r-transparent border-t-[#F43F5E] mb-0.5 drop-shadow-xs z-10"
            aria-hidden="true"
          />
          <div className="relative w-40 h-40 sm:w-[168px] sm:h-[168px] rounded-full shadow-[0_6px_16px_-4px_rgba(154,66,102,0.22)]">
            <svg
              viewBox="0 0 200 200"
              style={{
                transform: `rotate(${wheelDeg}deg)`,
                transition: 'transform 1.85s cubic-bezier(0.17, 0.67, 0.12, 0.99)',
                willChange: isSpinning ? 'transform' : undefined
              }}
              className="w-full h-full"
            >
              {wheelFoods.length === 0 ? (
                <circle cx="100" cy="100" r="92" fill="#FFE2EB" stroke="#FFFDF9" strokeWidth="2.2" />
              ) : wheelFoods.length === 1 ? (
                <g>
                  <circle cx="100" cy="100" r="92" fill="#FFE2EB" stroke="#FFFDF9" strokeWidth="2.2" />
                  <text
                    x="100"
                    y="52"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#9E1B3E"
                    fontSize="16"
                    fontWeight="800"
                  >
                    <title>{wheelFoods[0].name}</title>
                    {getWheelLabel(wheelFoods[0].name)}
                  </text>
                </g>
              ) : (
                wheelFoods.map((item, idx) => {
                  const n = wheelFoods.length;
                  const sliceDeg = 360 / n;
                  const startDeg = idx * sliceDeg;
                  const endDeg = (idx + 1) * sliceDeg;
                  const midDeg = startDeg + sliceDeg / 2;
                  const pal = SLICE_PALETTE[idx % SLICE_PALETTE.length];
                  const labelPt = polarToCartesian(100, 100, 66, midDeg);
                  const shortLabel = getWheelLabel(item.name);
                  // 按最终视觉角度判断下半圈并翻转 180°，保证静止阅读与中签位全部正向不倒立
                  const visualAngle = ((midDeg + wheelDeg) % 360 + 360) % 360;
                  const textRotation = visualAngle > 90 && visualAngle < 270 ? midDeg + 180 : midDeg;
                  const fontSize = getSliceFontSize(shortLabel, n);

                  return (
                    <g key={`${item.id}-${idx}`}>
                      <path
                        d={buildSectorPath(100, 100, 92, startDeg, endDeg)}
                        fill={pal.fill}
                        stroke="#FFFDF9"
                        strokeWidth="2"
                      />
                      <text
                        x={labelPt.x}
                        y={labelPt.y}
                        textAnchor="middle"
                        dominantBaseline="central"
                        transform={`rotate(${textRotation}, ${labelPt.x}, ${labelPt.y})`}
                        fill={pal.text}
                        fontSize={fontSize}
                        fontWeight="800"
                      >
                        <title>{item.name}</title>
                        {shortLabel}
                      </text>
                    </g>
                  );
                })
              )}
            </svg>

            {/* 中心图钉按钮 */}
            <button
              type="button"
              onClick={handleSpin}
              disabled={isSpinning || foods.length === 0}
              aria-label="点击中心图钉转动和纸轮盘"
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#FFFDF9] shadow-md flex items-center justify-center text-[#F43F5E] border-2 border-[#ECC8AF] hover:scale-105 active:scale-95 transition-transform disabled:opacity-60"
            >
              <span className="text-xs leading-none" aria-hidden="true">
                📌
              </span>
            </button>
          </div>

          <div className="mt-1.5 text-center font-journal-display text-xs font-bold text-[#DE2B54] dark:text-pink-200 max-w-full px-1">
            {isSpinning ? (
              <span className="animate-pulse">和纸轮盘飞速转动中… 💫</span>
            ) : safeFood ? (
              <span className="inline-flex items-baseline justify-center flex-wrap gap-x-0.5">
                <span>今晚吃：</span>
                <span className="underline decoration-wavy decoration-[#F43F5E] text-[13px]">
                  {safeFood.name}
                </span>
                <span>🍲</span>
              </span>
            ) : (
              '先在右侧贴一张美食便签吧'
            )}
          </div>
        </div>

        {/* 右侧美食候选贴纸签与操作 */}
        <div className="sm:col-span-7 flex flex-col justify-between gap-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className={`text-xs font-journal-display font-medium ${mutedText}`}>
                ✿ 手账美食候选签
                <span className="ml-1 opacity-80 tabular-nums">({foods.length})</span>
              </span>
              <button
                type="button"
                onClick={() => setAddingOpen((v) => !v)}
                className={`px-2 py-0.5 rounded-md border border-dashed text-[11px] font-medium inline-flex items-center gap-0.5 transition-colors shrink-0 ${
                  isDark
                    ? 'bg-white/8 border-pink-200/25 text-pink-200 hover:bg-white/15'
                    : 'bg-[#FAF2EB] hover:bg-[#F3E5D8] border-[#DEBAA6] text-[#3D2430]'
                }`}
              >
                <Plus className="w-3 h-3" />
                <span>{addingOpen ? '收起' : '写新便签'}</span>
              </button>
            </div>

            {addingOpen && (
              <form onSubmit={handleAdd} className="flex gap-1.5 animate-fade-in">
                <input
                  value={newFoodInput}
                  onChange={(e) => setNewFoodInput(e.target.value)}
                  placeholder="输入想吃的店或菜名…"
                  maxLength={40}
                  autoFocus
                  className={`flex-1 min-w-0 text-xs px-3 py-1.5 rounded-xl border outline-none ${
                    isDark
                      ? 'bg-[#22101B]/75 border-pink-200/18 text-pink-50 placeholder:text-pink-200/40'
                      : 'bg-[#FFF5F0] border-[#E9D5C4] text-[#3D2430]'
                  }`}
                />
                <button
                  type="submit"
                  disabled={submitting || !newFoodInput.trim()}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#F43F5E] to-[#EC4899] text-white active:scale-95 transition-transform disabled:opacity-60"
                >
                  贴上
                </button>
              </form>
            )}

            {/* 整数行友好容器（首屏完整展示 3 行无半截标签）+ 底部柔和纸面渐隐遮罩 */}
            <div className="relative">
              <div className="flex flex-wrap content-start gap-1.5 h-[90px] overflow-y-auto custom-scroll pr-1 pt-0.5 pb-5">
                {foods.map((item, idx) => {
                  const pal = SLICE_PALETTE[idx % SLICE_PALETTE.length];
                  const isSelected = !isSpinning && safeFood?.id === item.id;
                  return (
                    <span
                      key={item.id}
                      className={`inline-flex items-center gap-1 h-[24px] px-2.5 rounded-md border border-dashed text-xs font-medium shadow-2xs transition-shadow ${
                        isDark
                          ? 'bg-white/10 border-pink-200/20 text-pink-100'
                          : pal.chipBg
                      } ${isSelected ? 'ring-1.5 ring-[#F43F5E]' : ''}`}
                    >
                      <span className="leading-none">{item.name}</span>
                      <button
                        type="button"
                        onClick={() => void onRemoveFood(item.id)}
                        className="opacity-65 hover:opacity-100 transition-opacity leading-none"
                        aria-label={`移除 ${item.name}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
              {foods.length > 6 && (
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t ${fadeBg}`}
                />
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSpin}
            disabled={isSpinning || foods.length === 0}
            className="w-full py-2 px-3 rounded-full bg-gradient-to-r from-[#F43F5E] to-[#EC4899] hover:brightness-105 text-white text-xs font-journal-display font-bold shadow-[0_4px_14px_rgba(244,63,94,0.26)] active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-70"
          >
            <Dices className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
            <span>{isSpinning ? '正在旋转挑选…' : '✨ 转动和纸轮盘帮我们决定!'}</span>
          </button>
        </div>
      </div>

      {/* 底部虚线缝边 */}
      <div
        className={`pt-2 border-t border-dashed flex items-center justify-between gap-2 text-[11px] ${
          isDark ? 'border-pink-200/15' : 'border-[#EDD3C4]'
        } ${mutedText}`}
      >
        <span>
          全池 {foods.length} 项公平随机{foods.length > MAX_WHEEL_SLOTS ? ' · 上下滚动看全部' : ''}
        </span>
        {foods.length > MAX_WHEEL_SLOTS ? (
          <button
            type="button"
            disabled={isSpinning}
            onClick={handleShufflePool}
            className="inline-flex items-center gap-1 font-semibold text-[#F43F5E] dark:text-pink-200 hover:underline active:scale-95 transition-transform disabled:opacity-50 shrink-0"
          >
            <Shuffle className="w-3 h-3" />
            <span>换一批轮盘候选</span>
          </button>
        ) : (
          <span className="font-semibold text-[#DE2B54] dark:text-pink-200 shrink-0">
            轮盘展示全部 {foods.length} 格
          </span>
        )}
      </div>
    </div>
  );
});

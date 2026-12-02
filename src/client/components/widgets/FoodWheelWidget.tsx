import { useEffect, useMemo, useRef, useState } from 'react';
import { Dices, Plus, Utensils, X } from 'lucide-react';
import type { FoodItem } from '../../types';

interface FoodWheelWidgetProps {
  foods: FoodItem[];
  isDark: boolean;
  isDesktopLayout: boolean;
  onAddFood: (name: string) => Promise<void>;
  onRemoveFood: (id: string) => Promise<void>;
}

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

const WHEEL_CHAR_RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/螺蛳/, '螺'],
  [/砂锅/, '砂'],
  [/火锅/, '锅'],
  [/寿喜烧|寿司/, '寿'],
  [/烤肉|烧烤/, '烤'],
  [/麻辣|辣子/, '辣'],
  [/蘸水/, '蘸'],
  [/锅贴/, '贴'],
  [/烧麦/, '麦'],
  [/汤包|肉包|小笼包|三丁包|包子/, '包'],
  [/水饺|饺子|馄饨/, '饺'],
  [/掉渣饼|煎饼|烧饼|手抓饼|饼/, '饼'],
  [/滑蛋|炒蛋|蛋/, '蛋'],
  [/拉面|汤面|拌面|炒面|浇头面|锅盖面|大排面|米线|面/, '面'],
  [/粉丝|米粉|河粉|粉/, '粉'],
  [/酸菜鱼|纸包鱼|烤鱼|鱼/, '鱼'],
  [/牛腩|牛肉|牛排|牛/, '牛'],
  [/羊肉|羊/, '羊'],
  [/老鹅|鹅/, '鹅'],
  [/鸭血|酱香鸭|烤鸭|鸭/, '鸭'],
  [/黄焖鸡|海南鸡|三杯鸡|炸鸡|鸡/, '鸡'],
  [/醋排|排骨|大排/, '排'],
  [/肴肉|锅包肉|红烧肉|烧肉|里脊|肉/, '肉'],
  [/煲仔饭|石锅拌饭|拌饭|铁板饭|盖浇饭|炒饭|饭/, '饭'],
  [/粥/, '粥'],
  [/小炒|炒/, '炒'],
  [/冬阴功/, '泰'],
  [/奶茶|早茶|茶/, '茶'],
  [/菜/, '菜']
];

const REGION_PREFIX_RE =
  /^(?:镇江|日式|泰式|川味|湘味|粤式|潮汕|顺德|海南|家常|精致|特色|实惠|手工|老字号)/;

function getWheelChar(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '食';

  const afterOrigin =
    trimmed
      .split(/[·•:：—-]+/)
      .map((part) => part.trim())
      .filter(Boolean)
      .pop() ?? trimmed;

  const primaryDish =
    afterOrigin
      .split(/[\/、]+/)
      .map((part) => part.trim())
      .find(Boolean) ?? afterOrigin;

  for (const [pattern, char] of WHEEL_CHAR_RULES) {
    if (pattern.test(primaryDish)) return char;
  }

  const stripped = primaryDish.replace(REGION_PREFIX_RE, '').trim() || primaryDish;
  return Array.from(stripped)[0] ?? '食';
}

export function FoodWheelWidget({
  foods,
  isDark,
  isDesktopLayout,
  onAddFood,
  onRemoveFood
}: FoodWheelWidgetProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [wheelDeg, setWheelDeg] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [addingOpen, setAddingOpen] = useState(false);
  const [newFoodInput, setNewFoodInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const timerRef = useRef<number | null>(null);

  const wheelFoods = useMemo(() => foods.slice(0, 8), [foods]);

  useEffect(() => {
    if (selectedIdx >= wheelFoods.length && wheelFoods.length > 0) {
      setSelectedIdx(0);
    }
  }, [wheelFoods.length, selectedIdx]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const glassCard = isDark ? 'journal-card-dark' : 'journal-card-light';
  const mutedText = isDark ? 'text-pink-200/65' : 'text-[#7D5C6B]';
  const strongText = isDark ? 'text-[#FFF1F6]' : 'text-[#3D2430]';

  const handleSpin = () => {
    if (isSpinning || foods.length === 0) return;
    setIsSpinning(true);

    const n = wheelFoods.length;
    const chosenIdx = Math.floor(Math.random() * n);
    const sliceDeg = 360 / n;
    const sliceCenter = chosenIdx * sliceDeg + sliceDeg / 2;
    const targetMod = (360 - sliceCenter + 360) % 360;
    const currentMod = ((wheelDeg % 360) + 360) % 360;
    const delta = (targetMod - currentMod + 360) % 360;
    const extraSpins = (5 + Math.floor(Math.random() * 2)) * 360;

    setWheelDeg((prev) => prev + extraSpins + delta);

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      // 如果候选超过 8 个，展示池也可以随机命中完整清单中的某一项
      const finalIdx =
        foods.length > n && Math.random() > 0.5
          ? chosenIdx
          : chosenIdx;
      setSelectedIdx(finalIdx);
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

  const safeFood = wheelFoods[selectedIdx] ?? foods[0];

  return (
    <div
      className={`${isDesktopLayout ? 'col-span-6' : 'col-span-2'} ${glassCard} backdrop-blur-xl border rounded-2xl p-4 sm:p-5 flex flex-col justify-between relative overflow-visible`}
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

      <div className="my-3 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
        {/* 左侧真实可交互和纸转盘 */}
        <div className="sm:col-span-5 flex flex-col items-center justify-center relative">
          {/* 顶部玫瑰指针 */}
          <div
            className="w-0 h-0 border-l-[6px] border-r-[6px] border-t-[10px] border-l-transparent border-r-transparent border-t-[#DE2B54] mb-0.5 drop-shadow-xs z-10"
            aria-hidden="true"
          />
          <div className="relative w-36 h-36">
            <svg
              viewBox="0 0 160 160"
              style={{
                transform: `rotate(${wheelDeg}deg)`,
                transition: 'transform 1.85s cubic-bezier(0.17, 0.67, 0.12, 0.99)'
              }}
              className="w-full h-full drop-shadow-md"
            >
              {wheelFoods.length === 0 ? (
                <circle cx="80" cy="80" r="70" fill="#FFE2EB" stroke="#FFFDF9" strokeWidth="2" />
              ) : wheelFoods.length === 1 ? (
                <g>
                  <circle cx="80" cy="80" r="70" fill="#FFE2EB" stroke="#FFFDF9" strokeWidth="2" />
                  <text
                    x="80"
                    y="44"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#9E1B3E"
                    fontSize="20"
                    fontWeight="800"
                  >
                    <title>{wheelFoods[0].name}</title>
                    {getWheelChar(wheelFoods[0].name)}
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
                  const labelPt = polarToCartesian(80, 80, 47, midDeg);
                  const shortChar = getWheelChar(item.name);
                  return (
                    <g key={item.id}>
                      <path
                        d={buildSectorPath(80, 80, 70, startDeg, endDeg)}
                        fill={pal.fill}
                        stroke="#FFFDF9"
                        strokeWidth="1.8"
                      />
                      <text
                        x={labelPt.x}
                        y={labelPt.y}
                        textAnchor="middle"
                        dominantBaseline="central"
                        transform={`rotate(${midDeg}, ${labelPt.x}, ${labelPt.y})`}
                        fill={pal.text}
                        fontSize={n >= 8 ? '15.5' : '17'}
                        fontWeight="800"
                      >
                        <title>{item.name}</title>
                        {shortChar}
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
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#FFFDF9] shadow-md flex items-center justify-center text-[#DE2B54] border-2 border-[#ECC8AF] hover:scale-105 active:scale-95 transition-transform disabled:opacity-60"
            >
              <span className="text-xs leading-none" aria-hidden="true">
                📌
              </span>
            </button>
          </div>

          <div className="mt-2 text-center font-journal-display text-xs font-bold text-[#DE2B54] dark:text-pink-200">
            {isSpinning ? (
              <span className="animate-pulse">和纸轮盘飞速转动中… 💫</span>
            ) : safeFood ? (
              <>
                今晚吃：
                <span className="underline decoration-wavy decoration-[#F43F5E] text-sm">
                  {safeFood.name}
                </span>{' '}
                🍲
              </>
            ) : (
              '先在右侧贴一张美食便签吧'
            )}
          </div>
        </div>

        {/* 右侧美食候选贴纸签与操作 */}
        <div className="sm:col-span-7 flex flex-col justify-between gap-2.5">
          <div className="space-y-1.5">
            <span className={`text-xs font-journal-display font-medium ${mutedText}`}>
              ✿ 手账美食候选签：
            </span>

            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto custom-scroll py-0.5">
              {foods.map((item, idx) => {
                const pal = SLICE_PALETTE[idx % SLICE_PALETTE.length];
                return (
                  <span
                    key={item.id}
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border border-dashed text-xs font-medium shadow-2xs ${
                      isDark
                        ? 'bg-white/10 border-pink-200/20 text-pink-100'
                        : pal.chipBg
                    }`}
                  >
                    <span>{item.name}</span>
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

              <button
                type="button"
                onClick={() => setAddingOpen((v) => !v)}
                className={`px-2 py-0.5 rounded-md border border-dashed text-xs font-medium inline-flex items-center gap-0.5 transition-colors ${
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
              <form onSubmit={handleAdd} className="flex gap-1.5 pt-1 animate-fade-in">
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
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#DE2B54] text-white active:scale-95 transition-transform disabled:opacity-60"
                >
                  贴上
                </button>
              </form>
            )}
          </div>

          <button
            type="button"
            onClick={handleSpin}
            disabled={isSpinning || foods.length === 0}
            className="w-full py-2 px-3 rounded-full bg-gradient-to-r from-[#DE2B54] via-[#FB7185] to-[#F97316] text-white text-xs font-journal-display font-bold shadow-[0_4px_14px_rgba(222,43,84,0.22)] active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-70"
          >
            <Dices className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
            <span>{isSpinning ? '正在旋转挑选…' : '✨ 转动和纸轮盘帮我们决定!'}</span>
          </button>
        </div>
      </div>

      {/* 底部虚线缝边 */}
      <div
        className={`pt-2 border-t border-dashed flex items-center justify-between text-[11px] ${
          isDark ? 'border-pink-200/15' : 'border-[#EDD3C4]'
        } ${mutedText}`}
      >
        <span>共贴入 {foods.length} 个候选美食签</span>
        <span className="font-semibold text-[#DE2B54] dark:text-pink-200">
          轮盘最多同屏展示 8 格
        </span>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Heart } from 'lucide-react';
import { stitchCoupleAvatars, type AvatarStitchResult } from '../lib/avatarStitch';

interface SakuraSplashProps {
  isDark: boolean;
  userAName: string;
  userBName: string;
  avatarAUrl?: string | null;
  avatarBUrl?: string | null;
  onDone: () => void;
}

interface PetalSpec {
  id: number;
  left: string;
  size: number;
  duration: string;
  delay: string;
  sway: string;
  opacity: number;
  blur: boolean;
  tone: 'rose' | 'pink' | 'blush';
}

interface BokehSpec {
  id: number;
  top: string;
  left: string;
  size: number;
  duration: string;
  delay: string;
}

interface SparkleSpec {
  id: number;
  tx: string;
  ty: string;
  delay: string;
  kind: 'heart' | 'star';
  size: number;
}

const PETALS: PetalSpec[] = [
  { id: 1, left: '6%', size: 16, duration: '3.6s', delay: '-0.8s', sway: '26px', opacity: 0.85, blur: false, tone: 'pink' },
  { id: 2, left: '14%', size: 22, duration: '4.3s', delay: '-1.9s', sway: '-30px', opacity: 0.65, blur: true, tone: 'blush' },
  { id: 3, left: '22%', size: 14, duration: '3.4s', delay: '-0.3s', sway: '22px', opacity: 0.9, blur: false, tone: 'rose' },
  { id: 4, left: '31%', size: 19, duration: '4.1s', delay: '-2.2s', sway: '-24px', opacity: 0.75, blur: false, tone: 'pink' },
  { id: 5, left: '39%', size: 13, duration: '3.2s', delay: '-1.1s', sway: '18px', opacity: 0.82, blur: false, tone: 'blush' },
  { id: 6, left: '47%', size: 21, duration: '4.5s', delay: '-2.7s', sway: '-28px', opacity: 0.6, blur: true, tone: 'rose' },
  { id: 7, left: '55%', size: 15, duration: '3.5s', delay: '-0.5s', sway: '24px', opacity: 0.88, blur: false, tone: 'pink' },
  { id: 8, left: '63%', size: 18, duration: '4.0s', delay: '-1.6s', sway: '-22px', opacity: 0.78, blur: false, tone: 'blush' },
  { id: 9, left: '71%', size: 14, duration: '3.3s', delay: '-0.2s', sway: '26px', opacity: 0.9, blur: false, tone: 'rose' },
  { id: 10, left: '79%', size: 23, duration: '4.6s', delay: '-2.4s', sway: '-32px', opacity: 0.62, blur: true, tone: 'pink' },
  { id: 11, left: '86%', size: 16, duration: '3.7s', delay: '-1.3s', sway: '20px', opacity: 0.84, blur: false, tone: 'blush' },
  { id: 12, left: '93%', size: 15, duration: '3.9s', delay: '-2.0s', sway: '-24px', opacity: 0.8, blur: false, tone: 'rose' },
  { id: 13, left: '27%', size: 12, duration: '3.1s', delay: '-0.9s', sway: '16px', opacity: 0.76, blur: false, tone: 'pink' },
  { id: 14, left: '68%', size: 13, duration: '3.4s', delay: '-1.7s', sway: '-18px', opacity: 0.82, blur: false, tone: 'blush' }
];

const BOKEH_DOTS: BokehSpec[] = [
  { id: 1, top: '16%', left: '18%', size: 6, duration: '2.2s', delay: '0s' },
  { id: 2, top: '24%', left: '78%', size: 8, duration: '2.8s', delay: '0.4s' },
  { id: 3, top: '36%', left: '12%', size: 5, duration: '2.5s', delay: '0.2s' },
  { id: 4, top: '62%', left: '84%', size: 7, duration: '2.4s', delay: '0.5s' },
  { id: 5, top: '74%', left: '20%', size: 6, duration: '2.9s', delay: '0.1s' },
  { id: 6, top: '20%', left: '52%', size: 4, duration: '2.1s', delay: '0.3s' },
  { id: 7, top: '70%', left: '66%', size: 5, duration: '2.6s', delay: '0.6s' },
  { id: 8, top: '42%', left: '88%', size: 4, duration: '2.3s', delay: '0.25s' }
];

const BURST_SPARKLES: SparkleSpec[] = [
  { id: 1, tx: '-52px', ty: '-44px', delay: '0.58s', kind: 'heart', size: 12 },
  { id: 2, tx: '54px', ty: '-42px', delay: '0.62s', kind: 'star', size: 13 },
  { id: 3, tx: '-68px', ty: '6px', delay: '0.64s', kind: 'star', size: 10 },
  { id: 4, tx: '68px', ty: '8px', delay: '0.6s', kind: 'heart', size: 11 },
  { id: 5, tx: '-18px', ty: '-60px', delay: '0.66s', kind: 'star', size: 11 },
  { id: 6, tx: '22px', ty: '-58px', delay: '0.68s', kind: 'heart', size: 10 }
];

function getPetalColors(tone: PetalSpec['tone'], isDark: boolean): [string, string] {
  if (isDark) {
    if (tone === 'rose') return ['#FB7185', '#F43F5E'];
    if (tone === 'pink') return ['#F9A8D4', '#EC4899'];
    return ['#FBCFE8', '#F472B6'];
  }
  if (tone === 'rose') return ['#FDA4AF', '#FB7185'];
  if (tone === 'pink') return ['#FBCFE8', '#F472B6'];
  return ['#FFE4E6', '#F9A8D4'];
}

export function SakuraSplash({
  isDark,
  userAName,
  userBName,
  avatarAUrl,
  avatarBUrl,
  onDone
}: SakuraSplashProps) {
  const [exiting, setExiting] = useState(false);
  const [imgAFailed, setImgAFailed] = useState(false);
  const [imgBFailed, setImgBFailed] = useState(false);
  const [stitched, setStitched] = useState<AvatarStitchResult | null>(null);
  const [stitchFailed, setStitchFailed] = useState(false);

  const exitingRef = useRef(false);
  const holdTimerRef = useRef<number | null>(null);
  const exitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setImgAFailed(false);
  }, [avatarAUrl]);

  useEffect(() => {
    setImgBFailed(false);
  }, [avatarBUrl]);

  const canMergeBoth = Boolean(
    avatarAUrl && avatarBUrl && !imgAFailed && !imgBFailed && !stitchFailed
  );

  useEffect(() => {
    if (!avatarAUrl || !avatarBUrl || imgAFailed || imgBFailed) {
      setStitched(null);
      setStitchFailed(false);
      return;
    }

    let cancelled = false;
    setStitchFailed(false);
    void stitchCoupleAvatars(avatarAUrl, avatarBUrl).then((result) => {
      if (cancelled) return;
      if (result) {
        setStitched(result);
      } else {
        setStitchFailed(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [avatarAUrl, avatarBUrl, imgAFailed, imgBFailed]);

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const exitDurationMs = reducedMotion ? 300 : 450;
  const holdDurationMs = reducedMotion ? 900 : canMergeBoth ? 2250 : 1950;

  const triggerExit = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setExiting(true);
    exitTimerRef.current = window.setTimeout(() => {
      onDone();
    }, exitDurationMs);
  }, [exitDurationMs, onDone]);

  useEffect(() => {
    holdTimerRef.current = window.setTimeout(() => {
      triggerExit();
    }, holdDurationMs);

    return () => {
      if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
      if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
    };
  }, [holdDurationMs, triggerExit]);

  const mergeAspectRatio = Math.min(1.85, Math.max(1.45, stitched?.aspectRatio ?? 1.6466));
  const svgW = Number((mergeAspectRatio * 100).toFixed(2));
  const outerHaloClass = isDark
    ? 'bg-pink-200/45 shadow-lg shadow-rose-900/40'
    : 'bg-white/95 shadow-lg shadow-rose-400/25';

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="SakuraOS 启动开屏，轻点任意处跳过"
      onClick={triggerExit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
          e.preventDefault();
          triggerExit();
        }
      }}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden select-none cursor-pointer transition-all ease-out ${
        reducedMotion ? 'duration-300' : 'duration-[450ms]'
      } ${
        exiting ? 'opacity-0 scale-105 blur-[6px] pointer-events-none' : 'opacity-100 scale-100 blur-0'
      } ${
        isDark
          ? 'bg-gradient-to-br from-[#190A15] via-[#2C1024] to-[#1D0C19] text-pink-50'
          : 'bg-gradient-to-br from-[#FFF5F8] via-[#FCE7F3] to-[#FFE4E6] text-slate-800'
      }`}
    >
      {/* 梦幻柔和光晕球 */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {isDark ? (
          <>
            <div className="absolute -top-24 -left-20 w-[380px] h-[380px] rounded-full bg-rose-600/25 blur-[110px] animate-orb" />
            <div className="absolute top-1/4 -right-20 w-[340px] h-[340px] rounded-full bg-fuchsia-600/22 blur-[110px] animate-orb-delay" />
            <div className="absolute -bottom-24 left-1/3 w-[400px] h-[300px] rounded-full bg-pink-500/18 blur-[100px]" />
          </>
        ) : (
          <>
            <div className="absolute -top-20 -left-20 w-[380px] h-[380px] rounded-full bg-[#FBCFE8]/70 blur-[95px] animate-orb" />
            <div className="absolute top-1/3 -right-24 w-[360px] h-[360px] rounded-full bg-[#F5D0FE]/60 blur-[105px] animate-orb-delay" />
            <div className="absolute -bottom-24 left-1/4 w-[420px] h-[320px] rounded-full bg-[#FECDD3]/75 blur-[100px]" />
          </>
        )}

        {/* 星光 / 散景闪烁点 */}
        {BOKEH_DOTS.map((dot) => (
          <span
            key={dot.id}
            style={
              {
                top: dot.top,
                left: dot.left,
                width: `${dot.size}px`,
                height: `${dot.size}px`,
                '--twinkle-duration': dot.duration,
                '--twinkle-delay': dot.delay
              } as CSSProperties
            }
            className={`absolute rounded-full animate-splash-twinkle ${
              isDark
                ? 'bg-pink-200/80 shadow-[0_0_10px_rgba(244,114,182,0.8)]'
                : 'bg-white/90 shadow-[0_0_10px_rgba(244,63,94,0.3)]'
            }`}
          />
        ))}
      </div>

      {/* 樱花花瓣飘落层 */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {PETALS.map((petal) => {
          const [c1, c2] = getPetalColors(petal.tone, isDark);
          const gradId = `petal-grad-${petal.id}`;
          return (
            <div
              key={petal.id}
              style={
                {
                  left: petal.left,
                  width: `${petal.size}px`,
                  height: `${petal.size}px`,
                  '--petal-duration': petal.duration,
                  '--petal-delay': petal.delay,
                  '--sway': petal.sway,
                  '--petal-opacity': petal.opacity
                } as CSSProperties
              }
              className={`absolute top-0 animate-sakura-petal ${
                petal.blur ? 'blur-[1px]' : ''
              }`}
            >
              <svg viewBox="0 0 32 32" className="w-full h-full drop-shadow-sm">
                <defs>
                  <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={c1} />
                    <stop offset="100%" stopColor={c2} />
                  </linearGradient>
                </defs>
                <path
                  d="M16 3 C21 8, 27 14, 24 23 C22 28, 17 29, 16 25 C15 29, 10 28, 8 23 C5 14, 11 8, 16 3 Z"
                  fill={`url(#${gradId})`}
                />
              </svg>
            </div>
          );
        })}
      </div>

      {/* 主视觉中心：无中间白线的双圆自然融合 */}
      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <div className="relative flex items-center justify-center mb-6">
          {/* 同心粉色光晕 */}
          <div
            className={`absolute w-44 h-28 rounded-full blur-2xl ${
              isDark ? 'bg-rose-500/35' : 'bg-rose-300/45'
            }`}
          />
          <div
            className={`absolute w-32 h-32 rounded-full border-2 animate-splash-aura pointer-events-none ${
              isDark ? 'border-pink-300/60' : 'border-rose-400/65'
            }`}
          />

          {/* 飞溅小爱心与星芒 */}
          {BURST_SPARKLES.map((sp) => (
            <span
              key={sp.id}
              style={
                {
                  '--tx': sp.tx,
                  '--ty': sp.ty,
                  '--sparkle-delay': sp.delay
                } as CSSProperties
              }
              className="absolute animate-splash-sparkle pointer-events-none z-40"
            >
              {sp.kind === 'heart' ? (
                <Heart
                  style={{ width: sp.size, height: sp.size }}
                  className="text-rose-400 fill-rose-400 drop-shadow-sm"
                />
              ) : (
                <svg
                  style={{ width: sp.size, height: sp.size }}
                  viewBox="0 0 24 24"
                  className={isDark ? 'text-pink-200' : 'text-rose-400'}
                  fill="currentColor"
                >
                  <path d="M12 2L14.3 9.7L22 12L14.3 14.3L12 22L9.7 14.3L2 12L9.7 9.7L12 2Z" />
                </svg>
              )}
            </span>
          ))}

          {canMergeBoth ? (
            <div
              style={{ aspectRatio: String(mergeAspectRatio) }}
              className="relative h-[92px] sm:h-[106px]"
            >
              {/* Layer 1 (z-10)：外圈白边底衬，严格位于照片下层，彻底消除中间分割白线 */}
              <div
                className={`absolute -top-[3px] -left-[3px] h-[calc(100%+6px)] aspect-square rounded-full z-10 animate-splash-twin-left ${outerHaloClass}`}
              />
              <div
                className={`absolute -top-[3px] -right-[3px] h-[calc(100%+6px)] aspect-square rounded-full z-10 animate-splash-twin-right ${outerHaloClass}`}
              />

              {/* Layer 2 (z-20)：无边框双圆头像向中心靠拢，右图左缘柔光羽化 */}
              <div className="absolute left-0 top-0 h-full aspect-square rounded-full overflow-hidden z-20 animate-splash-twin-left">
                <img
                  src={avatarAUrl!}
                  alt={userAName}
                  onError={() => setImgAFailed(true)}
                  className="w-full h-full object-cover"
                />
              </div>

              <div
                style={{
                  WebkitMaskImage:
                    'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.65) 14%, black 30%, black 100%)',
                  maskImage:
                    'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.65) 14%, black 30%, black 100%)'
                }}
                className="absolute right-0 top-0 h-full aspect-square rounded-full overflow-hidden z-20 animate-splash-twin-right"
              >
                <img
                  src={avatarBUrl!}
                  alt={userBName}
                  onError={() => setImgBFailed(true)}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Layer 3 (z-30)：像素对齐后的无缝拼合图，精确裁剪在双圆并集内 */}
              {stitched?.dataUrl && (
                <svg
                  viewBox={`0 0 ${svgW} 100`}
                  className="absolute inset-0 w-full h-full z-30 pointer-events-none animate-splash-twin-merge"
                >
                  <defs>
                    <clipPath id="sakura-twin-union">
                      <circle cx="50" cy="50" r="50" />
                      <circle cx={svgW - 50} cy="50" r="50" />
                    </clipPath>
                  </defs>
                  <image
                    href={stitched.dataUrl}
                    x="0"
                    y="0"
                    width={svgW}
                    height="100"
                    preserveAspectRatio="xMidYMid slice"
                    clipPath="url(#sakura-twin-union)"
                  />
                </svg>
              )}

              {/* Layer 4 (z-40)：亲吻交汇处的柔和光晕与下缘跳动小爱心 */}
              <div
                className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full blur-xl z-40 animate-splash-kiss-glow"
                style={{
                  background: isDark
                    ? 'radial-gradient(circle, rgba(251,207,232,0.75) 0%, rgba(244,63,94,0) 72%)'
                    : 'radial-gradient(circle, rgba(255,255,255,0.85) 0%, rgba(251,113,133,0) 72%)'
                }}
              />

              <div
                className={`absolute -bottom-3 left-1/2 -translate-x-1/2 z-40 w-8 h-8 rounded-full flex items-center justify-center shadow-md border animate-splash-heart-pop ${
                  isDark
                    ? 'bg-[#2C1223] border-pink-300/45 shadow-rose-500/35'
                    : 'bg-white border-rose-100 shadow-rose-400/35'
                }`}
              >
                <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
              </div>
            </div>
          ) : (
            /* 未同时设置双方照片时，保留可爱的 🐰 & 🐶 贴贴徽章 */
            <div className="relative flex items-center justify-center">
              <div
                className={`w-[72px] h-[72px] sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-rose-400 to-pink-500 overflow-hidden flex items-center justify-center text-3xl sm:text-4xl shadow-lg shadow-rose-500/30 border-[3px] animate-splash-buddy-left -mr-3 ${
                  isDark ? 'border-pink-200/40' : 'border-white/95'
                }`}
              >
                {avatarAUrl && !imgAFailed ? (
                  <img
                    src={avatarAUrl}
                    alt={userAName}
                    onError={() => setImgAFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span aria-hidden="true">🐰</span>
                )}
              </div>

              <div
                className={`w-[72px] h-[72px] sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-fuchsia-400 to-rose-400 overflow-hidden flex items-center justify-center text-3xl sm:text-4xl shadow-lg shadow-pink-500/30 border-[3px] animate-splash-buddy-right -ml-3 ${
                  isDark ? 'border-pink-200/40' : 'border-white/95'
                }`}
              >
                {avatarBUrl && !imgBFailed ? (
                  <img
                    src={avatarBUrl}
                    alt={userBName}
                    onError={() => setImgBFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span aria-hidden="true">🐶</span>
                )}
              </div>

              <div
                className={`absolute -bottom-2.5 z-20 w-9 h-9 rounded-full flex items-center justify-center shadow-md border animate-splash-heart-pop ${
                  isDark
                    ? 'bg-[#2C1223] border-pink-300/40 shadow-rose-500/30'
                    : 'bg-white border-rose-100 shadow-rose-400/35'
                }`}
              >
                <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
              </div>
            </div>
          )}
        </div>

        {/* 品牌标题与双人专属文案 */}
        <h1
          style={{ '--rise-delay': '0.68s' } as CSSProperties}
          className={`text-3xl sm:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent animate-splash-text-rise ${
            isDark
              ? 'bg-gradient-to-r from-pink-100 via-rose-300 to-pink-200'
              : 'bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-500'
          }`}
        >
          SakuraOS
        </h1>

        <div
          style={{ '--rise-delay': '0.84s' } as CSSProperties}
          className={`mt-3 inline-flex items-center gap-2 px-4 py-1.5 rounded-full border backdrop-blur-md text-xs sm:text-sm font-semibold shadow-sm animate-splash-text-rise ${
            isDark
              ? 'bg-white/10 border-pink-200/20 text-pink-100'
              : 'bg-white/75 border-white/90 text-rose-600 shadow-rose-200/50'
          }`}
        >
          <span>{userAName}</span>
          <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500 animate-pulse" />
          <span>{userBName}</span>
        </div>

        <p
          style={{ '--rise-delay': '1.0s' } as CSSProperties}
          className={`mt-2.5 text-xs tracking-[0.2em] font-medium animate-splash-text-rise ${
            isDark ? 'text-pink-200/75' : 'text-rose-500/80'
          }`}
        >
          只属于我们俩的小世界
        </p>
      </div>

      {/* 底部跳过提示 */}
      <div
        style={{ '--rise-delay': '0.55s' } as CSSProperties}
        className={`fixed bottom-10 z-10 text-[11px] tracking-wider animate-splash-text-rise ${
          isDark ? 'text-pink-200/50' : 'text-rose-400/80'
        }`}
      >
        轻点任意处跳过
      </div>
    </div>
  );
}

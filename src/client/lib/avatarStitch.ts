export interface AvatarStitchResult {
  dataUrl: string;
  aspectRatio: number;
  matched: boolean;
  scaleB: number;
  dx: number;
  dy: number;
}

interface StitchParams {
  matched: boolean;
  scaleB: number;
  dx: number;
  dy: number;
}

interface CachedStitchRecord extends StitchParams {
  pairKey: string;
  dataUrl?: string;
  aspectRatio?: number;
}

const STITCH_CACHE_KEY = 'sakuraos_avatar_stitch_v2';
const VERIFIED_PRIOR: StitchParams = {
  matched: true,
  scaleB: 1.17,
  dx: 0.4766,
  dy: -0.0469
};

export function preloadImageDecoded(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(() => resolve(true));
      } else {
        resolve(true);
      }
    };
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

function loadSameOriginImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(() => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = () => reject(new Error('头像图片加载失败'));
    img.src = url;
  });
}

function readPixels(img: HTMLImageElement, size: number): Uint8ClampedArray | null {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.width = 0;
    canvas.height = 0;
    return null;
  }
  ctx.drawImage(img, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size).data;
  canvas.width = 0;
  canvas.height = 0;
  return data;
}

function evaluateAlignment(
  aData: Uint8ClampedArray,
  bData: Uint8ClampedArray,
  size: number,
  scaleB: number,
  dxRatio: number,
  dyRatio: number
): number {
  const dxPx = dxRatio * size;
  const dyPx = dyRatio * size;
  const startX = Math.max(0, Math.ceil(dxPx));
  const endX = Math.min(size, Math.floor(dxPx + size * scaleB));
  if (endX - startX < 6) return Number.POSITIVE_INFINITY;

  let sum = 0;
  let count = 0;

  for (let y = 0; y < size; y++) {
    const by = Math.round((y - dyPx) / scaleB);
    if (by < 0 || by >= size) continue;
    for (let x = startX; x < endX; x++) {
      const bx = Math.round((x - dxPx) / scaleB);
      if (bx < 0 || bx >= size) continue;
      const idxA = (y * size + x) * 4;
      const idxB = (by * size + bx) * 4;
      sum +=
        Math.abs(aData[idxA] - bData[idxB]) +
        Math.abs(aData[idxA + 1] - bData[idxB + 1]) +
        Math.abs(aData[idxA + 2] - bData[idxB + 2]);
      count += 3;
    }
  }

  return count >= 120 ? sum / count : Number.POSITIVE_INFINITY;
}

function computeStitchParams(imgA: HTMLImageElement, imgB: HTMLImageElement): StitchParams {
  const size = 64;
  const aData = readPixels(imgA, size);
  const bData = readPixels(imgB, size);
  if (!aData || !bData) {
    return { matched: false, scaleB: 1.0, dx: 0.84, dy: 0 };
  }

  // 优先测试已实测验证的高精度先验参数（毫秒级返回）
  const priorMae = evaluateAlignment(
    aData,
    bData,
    size,
    VERIFIED_PRIOR.scaleB,
    VERIFIED_PRIOR.dx,
    VERIFIED_PRIOR.dy
  );
  if (priorMae < 12) {
    return VERIFIED_PRIOR;
  }

  let bestMae = Number.POSITIVE_INFINITY;
  let bestScale = 1.0;
  let bestDx = 0.84;
  let bestDy = 0;

  for (let s = 0.8; s <= 1.305; s += 0.05) {
    for (let dx = 0.35; dx <= 0.905; dx += 0.04) {
      for (let dy = -0.12; dy <= 0.125; dy += 0.03) {
        const mae = evaluateAlignment(aData, bData, size, s, dx, dy);
        if (mae < bestMae) {
          bestMae = mae;
          bestScale = s;
          bestDx = dx;
          bestDy = dy;
        }
      }
    }
  }

  // 在最佳候选附近细化一轮
  const baseScale = bestScale;
  const baseDx = bestDx;
  const baseDy = bestDy;
  for (let s = baseScale - 0.04; s <= baseScale + 0.041; s += 0.02) {
    for (let dx = baseDx - 0.03; dx <= baseDx + 0.031; dx += 0.015) {
      for (let dy = baseDy - 0.025; dy <= baseDy + 0.026; dy += 0.0125) {
        const mae = evaluateAlignment(aData, bData, size, s, dx, dy);
        if (mae < bestMae) {
          bestMae = mae;
          bestScale = s;
          bestDx = dx;
          bestDy = dy;
        }
      }
    }
  }

  if (bestMae < 16) {
    return {
      matched: true,
      scaleB: Number(bestScale.toFixed(4)),
      dx: Number(bestDx.toFixed(4)),
      dy: Number(bestDy.toFixed(4))
    };
  }

  return { matched: false, scaleB: 1.0, dx: 0.84, dy: 0 };
}

function renderFeatheredComposite(
  imgA: HTMLImageElement,
  imgB: HTMLImageElement,
  params: StitchParams
): { dataUrl: string; aspectRatio: number } | null {
  const H = 256;
  const dxPx = Math.round(params.dx * H);
  const bw = Math.max(H / 2, Math.round(params.scaleB * H));
  const bh = bw;
  const dyPx = Math.round(params.dy * H);
  const W = Math.max(H, dxPx + bw);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = W;
  outCanvas.height = H;
  const outCtx = outCanvas.getContext('2d');

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = bw;
  tempCanvas.height = H;
  const tempCtx = tempCanvas.getContext('2d');

  if (!outCtx || !tempCtx) {
    outCanvas.width = 0;
    outCanvas.height = 0;
    tempCanvas.width = 0;
    tempCanvas.height = 0;
    return null;
  }

  // 左侧图 A（苇苇）
  outCtx.drawImage(imgA, 0, 0, H, H);

  // 右侧图 B（LM）先绘制到临时画布再按重叠区做平滑透明羽化遮罩
  tempCtx.drawImage(imgB, 0, dyPx, bw, bh);
  const overlap = Math.max(8, H - dxPx);
  const stop0 = Math.max(0, Math.min(1, (overlap * 0.18) / bw));
  const stop1 = Math.max(stop0 + 0.01, Math.min(1, (overlap * 0.82) / bw));

  tempCtx.globalCompositeOperation = 'destination-in';
  const grad = tempCtx.createLinearGradient(0, 0, bw, 0);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(stop0, 'rgba(0,0,0,0)');
  grad.addColorStop(stop1, 'rgba(0,0,0,1)');
  grad.addColorStop(1, 'rgba(0,0,0,1)');
  tempCtx.fillStyle = grad;
  tempCtx.fillRect(0, 0, bw, H);

  outCtx.drawImage(tempCanvas, dxPx, 0);

  let dataUrl = outCanvas.toDataURL('image/webp', 0.9);
  if (!dataUrl.startsWith('data:image/webp')) {
    dataUrl = outCanvas.toDataURL('image/jpeg', 0.9);
  }

  tempCanvas.width = 0;
  tempCanvas.height = 0;
  outCanvas.width = 0;
  outCanvas.height = 0;

  return {
    dataUrl,
    aspectRatio: W / H
  };
}

function readCachedRecord(pairKey: string): CachedStitchRecord | null {
  try {
    const raw = localStorage.getItem(STITCH_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedStitchRecord>;
    if (
      parsed.pairKey === pairKey &&
      typeof parsed.matched === 'boolean' &&
      typeof parsed.scaleB === 'number' &&
      typeof parsed.dx === 'number' &&
      typeof parsed.dy === 'number'
    ) {
      return {
        pairKey,
        matched: parsed.matched,
        scaleB: parsed.scaleB,
        dx: parsed.dx,
        dy: parsed.dy,
        dataUrl: typeof parsed.dataUrl === 'string' ? parsed.dataUrl : undefined,
        aspectRatio: typeof parsed.aspectRatio === 'number' ? parsed.aspectRatio : undefined
      };
    }
    return null;
  } catch {
    return null;
  }
}

function saveCachedRecord(record: CachedStitchRecord) {
  try {
    localStorage.setItem(STITCH_CACHE_KEY, JSON.stringify(record));
  } catch {
    // 若超出 localStorage 配额，退化为仅缓存对齐参数
    try {
      const { pairKey, matched, scaleB, dx, dy } = record;
      localStorage.setItem(
        STITCH_CACHE_KEY,
        JSON.stringify({ pairKey, matched, scaleB, dx, dy } satisfies CachedStitchRecord)
      );
    } catch {
      // ignore storage errors
    }
  }
}

export function readCachedAvatarStitch(
  avatarAUrl: string | null | undefined,
  avatarBUrl: string | null | undefined
): AvatarStitchResult | null {
  if (!avatarAUrl || !avatarBUrl) return null;
  const pairKey = `${avatarAUrl}|${avatarBUrl}`;
  const rec = readCachedRecord(pairKey);
  if (!rec || !rec.dataUrl || typeof rec.aspectRatio !== 'number') return null;
  return {
    dataUrl: rec.dataUrl,
    aspectRatio: rec.aspectRatio,
    matched: rec.matched,
    scaleB: rec.scaleB,
    dx: rec.dx,
    dy: rec.dy
  };
}

export async function stitchCoupleAvatars(
  avatarAUrl: string,
  avatarBUrl: string
): Promise<AvatarStitchResult | null> {
  try {
    const cached = readCachedAvatarStitch(avatarAUrl, avatarBUrl);
    if (cached) {
      return cached;
    }

    const [imgA, imgB] = await Promise.all([
      loadSameOriginImage(avatarAUrl),
      loadSameOriginImage(avatarBUrl)
    ]);

    const pairKey = `${avatarAUrl}|${avatarBUrl}`;
    const cachedRec = readCachedRecord(pairKey);
    const params: StitchParams = cachedRec
      ? {
          matched: cachedRec.matched,
          scaleB: cachedRec.scaleB,
          dx: cachedRec.dx,
          dy: cachedRec.dy
        }
      : computeStitchParams(imgA, imgB);

    const rendered = renderFeatheredComposite(imgA, imgB, params);
    if (!rendered) return null;

    saveCachedRecord({
      pairKey,
      ...params,
      dataUrl: rendered.dataUrl,
      aspectRatio: rendered.aspectRatio
    });

    return {
      dataUrl: rendered.dataUrl,
      aspectRatio: rendered.aspectRatio,
      ...params
    };
  } catch {
    return null;
  }
}

import { memo, useEffect, useRef, useState } from 'react';

interface LiquidSakuraBackgroundProps {
  isDark: boolean;
  paused?: boolean;
}

interface PearlPalette {
  c1: readonly [number, number, number];
  c2: readonly [number, number, number];
  c3: readonly [number, number, number];
  c4: readonly [number, number, number];
  hi: readonly [number, number, number];
  sheenMix: number;
  sparkGain: number;
  waveShadowMix: number;
  waveSpecGain: number;
}

// 默认浅色：樱粉暖砂珠光液态流沙画（基准配色）
const LIGHT_PALETTE: PearlPalette = {
  c1: [0.992, 0.945, 0.945],
  c2: [0.965, 0.784, 0.835],
  c3: [0.945, 0.737, 0.651],
  c4: [0.780, 0.478, 0.553],
  hi: [1.000, 0.976, 0.955],
  sheenMix: 0.48,
  sparkGain: 0.85,
  waveShadowMix: 0.20,
  waveSpecGain: 0.48
};

// 深色主题：深玫夜色香槟珠光（契合暗夜莓果卡片与粉金字体）
const DARK_PALETTE: PearlPalette = {
  c1: [0.090, 0.043, 0.075],
  c2: [0.255, 0.114, 0.192],
  c3: [0.435, 0.235, 0.245],
  c4: [0.155, 0.070, 0.128],
  hi: [0.985, 0.875, 0.865],
  sheenMix: 0.26,
  sparkGain: 0.62,
  waveShadowMix: 0.16,
  waveSpecGain: 0.56
};

const DESKTOP_MAX_DPR = 1.0;
const MOBILE_MAX_DPR = 0.75;
const DESKTOP_IDLE_FRAME_MS = 1000 / 30;
const MOBILE_IDLE_FRAME_MS = 1000 / 24;
const DESKTOP_ACTIVE_FRAME_MS = 1000 / 60;
const MOBILE_ACTIVE_FRAME_MS = 1000 / 45;
const INITIAL_TIME = 2.4;
const SIM_DT = 1 / 60;
const WAVE_C2 = 0.42;
const WAVE_DAMPING = 0.964;
const DESKTOP_WAVE_LONG_EDGE = 192;
const MOBILE_WAVE_LONG_EDGE = 144;
const SCROLL_PAUSE_MS = 140;

function isCompactDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return coarse || Math.min(window.innerWidth, window.innerHeight) < 768;
}

const VERTEX_SHADER = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 u_res;
uniform float u_dpr;
uniform float u_time;
uniform sampler2D u_waveTex;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;
uniform vec3 u_c4;
uniform vec3 u_hi;
uniform float u_sheenMix;
uniform float u_sparkGain;
uniform float u_waveShadowMix;
uniform float u_waveSpecGain;

// 无 sin 哈希：在全屏高分屏与移动端 GPU 上避免大坐标精度条纹
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// 3 层旋转 fBm 用于低频域扭曲向量，兼顾丝绸流体质感与移动端 GPU 功耗
float fbmWarp(vec2 p) {
  float v = 0.0;
  float a = 0.54;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

// 4 层旋转 fBm 用于终层珠光纹理细节
float fbmFinal(vec2 p) {
  float v = 0.0;
  float a = 0.515;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  float minDim = max(min(u_res.x, u_res.y), 1.0);
  vec2 uv = gl_FragCoord.xy / u_res;

  // 采样 2D 浅水波纹纹理（row 0 对应屏幕顶部，翻转 Y 对齐 WebGL 左下角原点）
  vec2 waveUv = vec2(uv.x, 1.0 - uv.y);
  vec3 waveSample = (texture2D(u_waveTex, waveUv).rgb * 255.0 - 128.0) / 127.0;
  vec2 waveGrad = waveSample.xy;
  float waveHeight = waveSample.z;
  float slopeMag = length(waveGrad);

  // 细腻水面折射偏移：透过微皱的液面看底层流动珠光粉砂
  vec2 p = (gl_FragCoord.xy - 0.5 * u_res) / minDim + waveGrad * 0.095;

  // 持续柔美可见的双层 Domain Warping 珠光液面流动
  float t = u_time * 0.52;
  vec2 q = vec2(
    fbmWarp(p * 1.9 + vec2(t * 0.68, t * 0.28)),
    fbmWarp(p * 1.9 + vec2(-t * 0.36, t * 0.58) + 3.1)
  );
  vec2 r = vec2(
    fbmWarp(p * 2.2 + 1.8 * q + vec2(1.7, 9.2) + t * 0.38),
    fbmWarp(p * 2.2 + 1.8 * q + vec2(8.3, 2.8) - t * 0.34)
  );
  float f = fbmFinal(p * 2.1 + 1.7 * r + vec2(t * 0.14, -t * 0.10));

  // 珠光折光丝绸褶皱（随时间轻缓流转，并随水波起伏微漾）
  float sheen = pow(sin(f * 8.5 + r.x * 4.2 + t * 0.85 + waveHeight * 0.75) * 0.5 + 0.5, 2.2);

  vec3 col = mix(u_c1, u_c2, smoothstep(0.15, 0.75, f));
  col = mix(col, u_c3, smoothstep(0.25, 0.85, r.x));
  col = mix(col, u_c4, smoothstep(0.55, 0.95, length(q)) * 0.42);

  // 柔和薄层干涉珠光
  vec3 irid = mix(u_hi, u_c2 * 0.55 + u_hi * 0.45, sin(r.y * 6.0 + t * 1.15) * 0.5 + 0.5);
  col = mix(col, irid, sheen * u_sheenMix);

  // 清透柔和的水波面侧顶光照：薄透珠光高光线 + 含蓄暖玫瑰浅影，避免厚重凝胶感
  vec3 wNorm = normalize(vec3(waveGrad * 1.40, 1.0));
  vec3 lightDir = normalize(vec3(-0.42, 0.68, 0.60));
  vec3 halfVec = normalize(lightDir + vec3(0.0, 0.0, 1.0));
  float waveDiff = dot(wNorm, lightDir) - lightDir.z;
  float waveActive = smoothstep(0.015, 0.18, slopeMag);
  float waveSpec = pow(max(dot(wNorm, halfVec), 0.0), 26.0) * waveActive;

  vec3 troughTint = mix(u_c3, u_c4, 0.58);
  col = mix(col, troughTint, clamp(-waveDiff * 0.46, 0.0, u_waveShadowMix));
  col = mix(col, u_hi, clamp(max(waveDiff, 0.0) * 0.48 + waveSpec * u_waveSpecGain, 0.0, 0.36));

  // 以 CSS 像素为基准计算微米星砂，保证 1x / 1.5x / 2x 屏与手机端颗粒尺寸一致
  vec2 cssCoord = gl_FragCoord.xy / max(u_dpr, 0.5);
  vec2 cell = floor(cssCoord * 0.65);
  float sp = hash(cell);
  float twinkle = sin(u_time * 3.4 + sp * 40.0 + f * 9.0 + waveHeight * 1.6) * 0.5 + 0.5;
  float waveGlint = waveActive * (0.24 + waveSpec * 0.85);
  float spark =
    smoothstep(0.965, 0.999, sp) *
    pow(twinkle, 3.0) *
    (0.35 + 0.85 * sheen + waveGlint);
  col += u_hi * spark * u_sparkGain;

  // 细微底层纸砂噪点消除渐变色带
  col += (hash(gl_FragCoord.xy) - 0.5) * 0.035;

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

interface GlResources {
  gl: WebGLRenderingContext;
  program: WebGLProgram;
  buffer: WebGLBuffer;
  waveTex: WebGLTexture;
  posLoc: number;
  resLoc: WebGLUniformLocation | null;
  dprLoc: WebGLUniformLocation | null;
  timeLoc: WebGLUniformLocation | null;
  waveTexLoc: WebGLUniformLocation | null;
  c1Loc: WebGLUniformLocation | null;
  c2Loc: WebGLUniformLocation | null;
  c3Loc: WebGLUniformLocation | null;
  c4Loc: WebGLUniformLocation | null;
  hiLoc: WebGLUniformLocation | null;
  sheenMixLoc: WebGLUniformLocation | null;
  sparkGainLoc: WebGLUniformLocation | null;
  waveShadowMixLoc: WebGLUniformLocation | null;
  waveSpecGainLoc: WebGLUniformLocation | null;
}

interface WaveSim {
  w: number;
  h: number;
  prev: Float32Array;
  curr: Float32Array;
  next: Float32Array;
  texData: Uint8Array;
  active: boolean;
  dirtyTex: boolean;
  texAllocated: boolean;
}

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function initGlResources(canvas: HTMLCanvasElement): GlResources | null {
  let gl: WebGLRenderingContext | null = null;
  try {
    gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power'
    });
  } catch {
    return null;
  }
  if (!gl || gl.isContextLost()) return null;

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const buffer = gl.createBuffer();
  if (!buffer) {
    gl.deleteProgram(program);
    return null;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );

  const waveTex = gl.createTexture();
  if (!waveTex) {
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    return null;
  }
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, waveTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const posLoc = gl.getAttribLocation(program, 'a_pos');
  if (posLoc < 0) {
    gl.deleteTexture(waveTex);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    return null;
  }

  gl.useProgram(program);
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
  const waveTexLoc = gl.getUniformLocation(program, 'u_waveTex');
  gl.uniform1i(waveTexLoc, 0);

  return {
    gl,
    program,
    buffer,
    waveTex,
    posLoc,
    resLoc: gl.getUniformLocation(program, 'u_res'),
    dprLoc: gl.getUniformLocation(program, 'u_dpr'),
    timeLoc: gl.getUniformLocation(program, 'u_time'),
    waveTexLoc,
    c1Loc: gl.getUniformLocation(program, 'u_c1'),
    c2Loc: gl.getUniformLocation(program, 'u_c2'),
    c3Loc: gl.getUniformLocation(program, 'u_c3'),
    c4Loc: gl.getUniformLocation(program, 'u_c4'),
    hiLoc: gl.getUniformLocation(program, 'u_hi'),
    sheenMixLoc: gl.getUniformLocation(program, 'u_sheenMix'),
    sparkGainLoc: gl.getUniformLocation(program, 'u_sparkGain'),
    waveShadowMixLoc: gl.getUniformLocation(program, 'u_waveShadowMix'),
    waveSpecGainLoc: gl.getUniformLocation(program, 'u_waveSpecGain')
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function lerpVec3(
  out: Float32Array,
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number
): void {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
}

function computeWaveGridSize(cssW: number, cssH: number, longEdge: number): [number, number] {
  const aspect = cssW / Math.max(cssH, 1);
  const minShortEdge = Math.min(72, longEdge);
  if (aspect >= 1) {
    const w = longEdge;
    const h = clamp(Math.round(longEdge / aspect), minShortEdge, longEdge);
    return [w, h];
  }
  const h = longEdge;
  const w = clamp(Math.round(longEdge * aspect), minShortEdge, longEdge);
  return [w, h];
}

function createWaveSim(w: number, h: number): WaveSim {
  const len = w * h;
  const texData = new Uint8Array(len * 4);
  for (let i = 0; i < len; i++) {
    const o = i * 4;
    texData[o] = 128;
    texData[o + 1] = 128;
    texData[o + 2] = 128;
    texData[o + 3] = 255;
  }
  return {
    w,
    h,
    prev: new Float32Array(len),
    curr: new Float32Array(len),
    next: new Float32Array(len),
    texData,
    active: false,
    dirtyTex: true,
    texAllocated: false
  };
}

function stampWaveImpulse(
  sim: WaveSim,
  gx: number,
  gy: number,
  radius: number,
  strength: number
): void {
  const { w, h, curr } = sim;
  const rCeil = Math.ceil(radius * 2.2);
  const inv2Sigma2 = 1 / (2 * radius * radius);
  const minX = Math.max(2, Math.floor(gx - rCeil));
  const maxX = Math.min(w - 3, Math.ceil(gx + rCeil));
  const minY = Math.max(2, Math.floor(gy - rCeil));
  const maxY = Math.min(h - 3, Math.ceil(gy + rCeil));

  for (let y = minY; y <= maxY; y++) {
    const dy = y - gy;
    const dy2 = dy * dy;
    const rowOffset = y * w;
    for (let x = minX; x <= maxX; x++) {
      const dx = x - gx;
      const d2 = dx * dx + dy2;
      const wgt = Math.exp(-d2 * inv2Sigma2);
      if (wgt > 0.01) {
        const idx = rowOffset + x;
        curr[idx] = clamp(curr[idx] + strength * wgt, -1.6, 1.6);
      }
    }
  }
  sim.active = true;
  sim.dirtyTex = true;
}

function stepWaveSim(sim: WaveSim): void {
  if (!sim.active) return;
  const { w, h, prev, curr, next } = sim;
  const sponge = 6;
  let maxAbs = 0;

  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    const rowUp = row - w;
    const rowDn = row + w;
    const edgeY = Math.min(y, h - 1 - y);

    for (let x = 1; x < w - 1; x++) {
      const i = row + x;
      const c = curr[i];
      // 各向同性 9 点拉普拉斯算子：保证扩散水波与 V 形尾波在任意角度都平滑圆润
      const lap =
        (curr[i - 1] + curr[i + 1] + curr[rowUp + x] + curr[rowDn + x]) * 0.2 +
        (curr[rowUp + x - 1] + curr[rowUp + x + 1] + curr[rowDn + x - 1] + curr[rowDn + x + 1]) * 0.05 -
        c;

      let damp = WAVE_DAMPING;
      const edgeDist = Math.min(edgeY, Math.min(x, w - 1 - x));
      if (edgeDist < sponge) {
        damp *= 0.90 + 0.10 * (edgeDist / sponge);
      }

      const val = (2 * c - prev[i] + WAVE_C2 * lap) * damp;
      next[i] = val;
      const absV = val < 0 ? -val : val;
      if (absV > maxAbs) maxAbs = absV;
    }
  }

  // 轮换双缓冲（零内存分配）
  sim.prev = curr;
  sim.curr = next;
  sim.next = prev;

  if (maxAbs < 0.00045) {
    sim.prev.fill(0);
    sim.curr.fill(0);
    sim.next.fill(0);
    sim.active = false;
  }
  sim.dirtyTex = true;
}

function encodeWaveTexture(sim: WaveSim): void {
  const { w, h, curr, texData } = sim;
  if (!sim.active) {
    const len = w * h;
    for (let i = 0; i < len; i++) {
      const o = i * 4;
      texData[o] = 128;
      texData[o + 1] = 128;
      texData[o + 2] = 128;
      texData[o + 3] = 255;
    }
    return;
  }

  const gradScale = 1.85;
  const heightScale = 1.10;

  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    const rowUp = row - w;
    const rowDn = row + w;
    for (let x = 1; x < w - 1; x++) {
      const i = row + x;
      // 屏幕坐标系 +x 向右、+y 向上：法线 nx = -dh/dx，ny = -dh/dy_up = curr[下] - curr[上]
      const nx = clamp((curr[i - 1] - curr[i + 1]) * gradScale, -1, 1);
      const ny = clamp((curr[rowDn + x] - curr[rowUp + x]) * gradScale, -1, 1);
      const hz = clamp(curr[i] * heightScale, -1, 1);
      const o = i * 4;
      texData[o] = Math.round(128 + nx * 127);
      texData[o + 1] = Math.round(128 + ny * 127);
      texData[o + 2] = Math.round(128 + hz * 127);
      texData[o + 3] = 255;
    }
  }
}

export const LiquidSakuraBackground = memo(function LiquidSakuraBackground({
  isDark,
  paused = false
}: LiquidSakuraBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const syncPlaybackRef = useRef<(() => void) | null>(null);
  const [canvasReady, setCanvasReady] = useState(false);

  useEffect(() => {
    syncPlaybackRef.current?.();
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    let rafId = 0;
    let res: GlResources | null = null;
    let contextLost = false;
    let isVisible = document.visibilityState !== 'hidden';
    let compact = isCompactDevice();

    let cssWidth = Math.max(canvas.clientWidth || window.innerWidth || 1, 1);
    let cssHeight = Math.max(canvas.clientHeight || window.innerHeight || 1, 1);
    let effectiveDpr = 1;
    let scrollPauseUntil = 0;

    const [initGridW, initGridH] = computeWaveGridSize(
      cssWidth,
      cssHeight,
      compact ? MOBILE_WAVE_LONG_EDGE : DESKTOP_WAVE_LONG_EDGE
    );
    let waveSim = createWaveSim(initGridW, initGridH);

    let elapsed = INITIAL_TIME;
    let lastDrawNow = performance.now();
    let simAccum = 0;
    let darkBlend = isDarkRef.current ? 1 : 0;

    // 连续划水插值跟踪（每个活跃指针独立记录上一帧网格坐标，避免多点跳跃）
    const activePointers = new Map<number, { gx: number; gy: number }>();

    const c1Buf = new Float32Array(3);
    const c2Buf = new Float32Array(3);
    const c3Buf = new Float32Array(3);
    const c4Buf = new Float32Array(3);
    const hiBuf = new Float32Array(3);

    const disposeGl = () => {
      if (!res) return;
      if (!res.gl.isContextLost()) {
        res.gl.deleteTexture(res.waveTex);
        res.gl.deleteBuffer(res.buffer);
        res.gl.deleteProgram(res.program);
      }
      res = null;
    };

    const uploadWaveTex = () => {
      if (!res || contextLost || !waveSim.dirtyTex) return;
      const { gl } = res;
      if (gl.isContextLost()) return;
      encodeWaveTexture(waveSim);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, res.waveTex);
      if (!waveSim.texAllocated) {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          waveSim.w,
          waveSim.h,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          waveSim.texData
        );
        waveSim.texAllocated = true;
      } else {
        gl.texSubImage2D(
          gl.TEXTURE_2D,
          0,
          0,
          0,
          waveSim.w,
          waveSim.h,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          waveSim.texData
        );
      }
      waveSim.dirtyTex = false;
    };

    const resize = () => {
      compact = isCompactDevice();
      const rect = canvas.getBoundingClientRect();
      cssWidth = Math.max(rect.width || window.innerWidth || 1, 1);
      cssHeight = Math.max(rect.height || window.innerHeight || 1, 1);
      const maxDpr = compact ? MOBILE_MAX_DPR : DESKTOP_MAX_DPR;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const w = Math.max(1, Math.floor(cssWidth * dpr));
      const h = Math.max(1, Math.floor(cssHeight * dpr));
      const sizeChanged = canvas.width !== w || canvas.height !== h;
      if (sizeChanged) {
        canvas.width = w;
        canvas.height = h;
      }
      effectiveDpr = w / cssWidth;

      const [nextGridW, nextGridH] = computeWaveGridSize(
        cssWidth,
        cssHeight,
        compact ? MOBILE_WAVE_LONG_EDGE : DESKTOP_WAVE_LONG_EDGE
      );
      if (nextGridW !== waveSim.w || nextGridH !== waveSim.h) {
        waveSim = createWaveSim(nextGridW, nextGridH);
        activePointers.clear();
      }
      if (res && !contextLost) {
        res.gl.viewport(0, 0, w, h);
        // 暂停态若发生窗口缩放，补绘单帧静态画面避免缩放清屏留白
        if (sizeChanged && pausedRef.current) {
          drawFrame();
        }
      }
    };

    const drawFrame = () => {
      if (!res || contextLost) return;
      const { gl } = res;
      if (gl.isContextLost()) return;

      uploadWaveTex();

      gl.useProgram(res.program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, res.waveTex);

      lerpVec3(c1Buf, LIGHT_PALETTE.c1, DARK_PALETTE.c1, darkBlend);
      lerpVec3(c2Buf, LIGHT_PALETTE.c2, DARK_PALETTE.c2, darkBlend);
      lerpVec3(c3Buf, LIGHT_PALETTE.c3, DARK_PALETTE.c3, darkBlend);
      lerpVec3(c4Buf, LIGHT_PALETTE.c4, DARK_PALETTE.c4, darkBlend);
      lerpVec3(hiBuf, LIGHT_PALETTE.hi, DARK_PALETTE.hi, darkBlend);

      const sheenMix =
        LIGHT_PALETTE.sheenMix + (DARK_PALETTE.sheenMix - LIGHT_PALETTE.sheenMix) * darkBlend;
      const sparkGain =
        LIGHT_PALETTE.sparkGain + (DARK_PALETTE.sparkGain - LIGHT_PALETTE.sparkGain) * darkBlend;
      const waveShadowMix =
        LIGHT_PALETTE.waveShadowMix +
        (DARK_PALETTE.waveShadowMix - LIGHT_PALETTE.waveShadowMix) * darkBlend;
      const waveSpecGain =
        LIGHT_PALETTE.waveSpecGain +
        (DARK_PALETTE.waveSpecGain - LIGHT_PALETTE.waveSpecGain) * darkBlend;

      gl.uniform2f(res.resLoc, canvas.width, canvas.height);
      gl.uniform1f(res.dprLoc, effectiveDpr);
      gl.uniform1f(res.timeLoc, elapsed);
      gl.uniform3fv(res.c1Loc, c1Buf);
      gl.uniform3fv(res.c2Loc, c2Buf);
      gl.uniform3fv(res.c3Loc, c3Buf);
      gl.uniform3fv(res.c4Loc, c4Buf);
      gl.uniform3fv(res.hiLoc, hiBuf);
      gl.uniform1f(res.sheenMixLoc, sheenMix);
      gl.uniform1f(res.sparkGainLoc, sparkGain);
      gl.uniform1f(res.waveShadowMixLoc, waveShadowMix);
      gl.uniform1f(res.waveSpecGainLoc, waveSpecGain);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const step = (now: number) => {
      rafId = 0;
      if (disposed || !isVisible || pausedRef.current || contextLost || !res) return;

      // 页面主动上下滑动期间短暂让出 GPU/主线程，避免与滚动合成争抢
      if (now < scrollPauseUntil) {
        lastDrawNow = now;
        rafId = requestAnimationFrame(step);
        return;
      }

      const targetDark = isDarkRef.current ? 1 : 0;
      const isInteractive = waveSim.active || Math.abs(targetDark - darkBlend) > 0.008;
      const targetFrameMs = isInteractive
        ? compact
          ? MOBILE_ACTIVE_FRAME_MS
          : DESKTOP_ACTIVE_FRAME_MS
        : compact
          ? MOBILE_IDLE_FRAME_MS
          : DESKTOP_IDLE_FRAME_MS;

      const deltaMs = now - lastDrawNow;
      if (deltaMs < targetFrameMs - 1.5) {
        rafId = requestAnimationFrame(step);
        return;
      }

      const dt = clamp(deltaMs / 1000, 0.001, 0.1);
      lastDrawNow = now;
      elapsed += dt;

      // 固定 60Hz 时间步长推进浅水波模拟，确保不同帧率与刷新率下波速与阻尼完全一致
      simAccum = Math.min(simAccum + dt, SIM_DT * 3);
      while (simAccum >= SIM_DT) {
        stepWaveSim(waveSim);
        simAccum -= SIM_DT;
      }

      darkBlend += (targetDark - darkBlend) * Math.min(1, dt * 6);

      drawFrame();
      rafId = requestAnimationFrame(step);
    };

    const startLoop = () => {
      if (disposed || !res || contextLost || !isVisible || pausedRef.current) return;
      stopLoop();
      lastDrawNow = performance.now();
      simAccum = 0;
      drawFrame();
      if (!pausedRef.current) {
        rafId = requestAnimationFrame(step);
      }
    };

    syncPlaybackRef.current = () => {
      if (disposed || !res || contextLost || !isVisible) return;
      if (pausedRef.current) {
        activePointers.clear();
        stopLoop();
      } else if (!rafId) {
        startLoop();
      }
    };

    const setup = () => {
      disposeGl();
      res = initGlResources(canvas);
      if (!res) {
        if (!disposed) setCanvasReady(false);
        return false;
      }
      waveSim.texAllocated = false;
      waveSim.dirtyTex = true;
      resize();
      if (pausedRef.current) {
        drawFrame();
      } else {
        startLoop();
      }
      if (!disposed) setCanvasReady(true);
      return true;
    };

    const toGridCoord = (clientX: number, clientY: number): [number, number] => {
      const u = clamp(clientX / Math.max(cssWidth, 1), 0, 1);
      const v = clamp(clientY / Math.max(cssHeight, 1), 0, 1);
      return [u * (waveSim.w - 1), v * (waveSim.h - 1)];
    };

    const handleWindowScroll = () => {
      scrollPauseUntil = performance.now() + SCROLL_PAUSE_MS;
      activePointers.clear();
    };

    const handlePointerMove = (ev: PointerEvent) => {
      if (pausedRef.current || !isVisible || performance.now() < scrollPauseUntil) return;
      const [gx, gy] = toGridCoord(ev.clientX, ev.clientY);
      const prev = activePointers.get(ev.pointerId);
      if (!prev) {
        activePointers.set(ev.pointerId, { gx, gy });
        return;
      }

      const dx = gx - prev.gx;
      const dy = gy - prev.gy;
      const dist = Math.hypot(dx, dy);
      const stepLen = 0.85;
      if (dist < stepLen) return;

      // 按固定弧长步距沿连续划水轨迹注入细窄高斯波槽，兼容高刷鼠标并形成自然 V 形尾波
      const totalSteps = Math.floor(dist / stepLen);
      const steps = Math.min(totalSteps, compact ? 20 : 32);
      const stepX = (dx / dist) * stepLen;
      const stepY = (dy / dist) * stepLen;
      const radius = ev.pointerType === 'touch' ? 1.55 : 1.45;
      const speedFactor = clamp(0.75 + dist * 0.04, 0.75, 1.25);
      const perStepStrength = -0.092 * speedFactor;

      let cx = prev.gx;
      let cy = prev.gy;
      for (let s = 0; s < steps; s++) {
        cx += stepX;
        cy += stepY;
        stampWaveImpulse(waveSim, cx, cy, radius, perStepStrength);
      }

      prev.gx = totalSteps > steps ? gx : cx;
      prev.gy = totalSteps > steps ? gy : cy;
    };

    const handlePointerDown = (ev: PointerEvent) => {
      if (pausedRef.current || !isVisible) return;
      const [gx, gy] = toGridCoord(ev.clientX, ev.clientY);
      activePointers.set(ev.pointerId, { gx, gy });
      // 轻点水面：注入一次轻柔细腻的点波，向外荡开清透涟漪
      const tapRadius = ev.pointerType === 'touch' ? 1.85 : 1.75;
      stampWaveImpulse(waveSim, gx, gy, tapRadius, -0.42);
    };

    const handlePointerClear = (ev: PointerEvent) => {
      activePointers.delete(ev.pointerId);
    };

    const handleAllPointersClear = () => {
      activePointers.clear();
    };

    const handleVisibilityChange = () => {
      isVisible = document.visibilityState !== 'hidden';
      if (isVisible) {
        startLoop();
      } else {
        stopLoop();
      }
    };

    const handlePageHide = () => {
      isVisible = false;
      stopLoop();
    };

    const handlePageShow = () => {
      isVisible = document.visibilityState !== 'hidden';
      if (isVisible) startLoop();
    };

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      contextLost = true;
      stopLoop();
      if (!disposed) setCanvasReady(false);
    };

    const handleContextRestored = () => {
      contextLost = false;
      setup();
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
    resizeObserver?.observe(canvas);

    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('scroll', handleWindowScroll, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerClear, { passive: true });
    window.addEventListener('pointercancel', handlePointerClear, { passive: true });
    window.addEventListener('blur', handleAllPointersClear);
    document.documentElement.addEventListener('pointerleave', handleAllPointersClear);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);

    setup();

    return () => {
      disposed = true;
      syncPlaybackRef.current = null;
      stopLoop();
      resizeObserver?.disconnect();
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', handleWindowScroll);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerClear);
      window.removeEventListener('pointercancel', handlePointerClear);
      window.removeEventListener('blur', handleAllPointersClear);
      document.documentElement.removeEventListener('pointerleave', handleAllPointersClear);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
      activePointers.clear();
      disposeGl();
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 pointer-events-none overflow-hidden select-none z-0 transition-opacity duration-500 ease-out ${
        canvasReady ? 'opacity-100' : 'opacity-0'
      }`}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
});

import { useEffect, useRef, useState } from 'react';

interface LiquidSakuraBackgroundProps {
  isDark: boolean;
}

interface TrailPoint {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  strength: number;
}

interface RippleWave {
  x: number;
  y: number;
  age: number;
  duration: number;
  strength: number;
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  size: number;
  phase: number;
  speed: number;
  isStar: boolean;
  toneIdx: number;
}

const MAX_TRAIL = 10;
const MAX_RIPPLES = 6;

const VERTEX_SHADER_SRC = `
attribute vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SRC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 uResolution;
uniform float uTime;
uniform float uDark;
uniform vec2 uFlowOffset;
uniform vec2 uTilt;
uniform vec2 uTrailPos[${MAX_TRAIL}];
uniform vec4 uTrailVel[${MAX_TRAIL}];
uniform vec4 uRipples[${MAX_RIPPLES}];

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    value += amp * noise(p);
    p = rot * p * 2.02 + vec2(1.7, 9.2);
    amp *= 0.5;
  }
  return value;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution.xy;
  float aspect = uResolution.x / max(1.0, uResolution.y);
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);

  vec2 interactUv = vec2(0.0);
  float rippleGlow = 0.0;
  float swirlSheen = 0.0;

  // 鼠标 / 手指搅动液态漩涡
  for (int i = 0; i < ${MAX_TRAIL}; i++) {
    vec4 tv = uTrailVel[i];
    if (tv.w > 0.001) {
      vec2 delta = vec2((uv.x - uTrailPos[i].x) * aspect, uv.y - uTrailPos[i].y);
      float d2 = dot(delta, delta);
      float radius = 0.022;
      float falloff = exp(-d2 / radius) * tv.w * exp(-tv.z * 1.45);
      vec2 tangent = vec2(-delta.y, delta.x);
      interactUv += (tv.xy * 0.42 + tangent * length(tv.xy) * 1.35) * falloff;
      swirlSheen += falloff * 0.35;
    }
  }

  // 点击 / 触摸淡淡水波折射与柔光波峰
  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    vec4 rp = uRipples[i];
    if (rp.w > 0.001) {
      vec2 delta = vec2((uv.x - rp.x) * aspect, uv.y - rp.y);
      float dist = length(delta) + 0.0001;
      float waveRadius = rp.z * 0.46;
      float band = dist - waveRadius;
      float env = exp(-band * band * 260.0) * (1.0 - smoothstep(0.0, 1.0, rp.z)) * rp.w;
      vec2 dir = delta / dist;
      float wave = sin(band * 48.0);
      interactUv += dir * wave * env * 0.022;
      rippleGlow += max(0.0, wave) * env * 0.65;
    }
  }

  vec2 baseCoord = p * 1.55 + uFlowOffset + interactUv * 1.65;

  // 双层域翘曲 FBM 营造丝绸柔粉流光质感
  vec2 q = vec2(
    fbm(baseCoord + vec2(0.0, 0.0) + uTime * 0.035),
    fbm(baseCoord + vec2(5.2, 1.3) - uTime * 0.028)
  );
  vec2 r = vec2(
    fbm(baseCoord + 1.85 * q + vec2(1.7, 9.2) + uTime * 0.042 + uTilt * 0.22),
    fbm(baseCoord + 1.85 * q + vec2(8.3, 2.8) - uTime * 0.036 - uTilt * 0.18)
  );
  float f = fbm(baseCoord + 1.55 * r);

  float silkMix = clamp(f * 1.15 + length(q) * 0.14, 0.0, 1.0);
  float fold = clamp(r.x * 0.65 + r.y * 0.35, 0.0, 1.0);

  // 浅色丝绸柔粉调色板
  vec3 lightCream = vec3(1.0, 0.969, 0.980);
  vec3 lightSakura = vec3(0.988, 0.812, 0.910);
  vec3 lightPeach = vec3(0.996, 0.804, 0.827);
  vec3 lightBlush = vec3(0.976, 0.659, 0.831);
  vec3 lightLilac = vec3(0.953, 0.910, 1.0);

  vec3 lightCol = mix(lightCream, lightSakura, smoothstep(0.18, 0.65, silkMix));
  lightCol = mix(lightCol, lightPeach, smoothstep(0.35, 0.82, fold) * 0.65);
  lightCol = mix(lightCol, lightBlush, smoothstep(0.58, 0.96, f) * 0.42);
  lightCol = mix(lightCol, lightLilac, smoothstep(0.2, 0.75, q.y) * 0.32);

  // 丝绸柔光高光带（受倾斜角与搅动微调）
  float highlightBand = smoothstep(0.55, 0.92, f * 0.65 + fold * 0.45 + dot(uTilt, p) * 0.12);
  lightCol += vec3(0.06, 0.04, 0.05) * highlightBand;
  lightCol += vec3(0.09, 0.05, 0.07) * min(0.6, swirlSheen + rippleGlow);

  // 深色夜樱星河液态调色板
  vec3 darkBase = vec3(0.086, 0.035, 0.071);
  vec3 darkPlum = vec3(0.180, 0.067, 0.149);
  vec3 darkVelvet = vec3(0.310, 0.094, 0.243);
  vec3 darkRose = vec3(0.533, 0.149, 0.357);
  vec3 darkSheen = vec3(0.847, 0.353, 0.557);

  vec3 darkCol = mix(darkBase, darkPlum, smoothstep(0.15, 0.62, silkMix));
  darkCol = mix(darkCol, darkVelvet, smoothstep(0.32, 0.84, fold) * 0.78);
  darkCol = mix(darkCol, darkRose, smoothstep(0.55, 0.95, f) * 0.52);
  darkCol = mix(darkCol, darkSheen, highlightBand * 0.24);
  darkCol += vec3(0.32, 0.14, 0.24) * min(0.7, swirlSheen + rippleGlow);

  vec3 finalCol = mix(lightCol, darkCol, uDark);
  gl_FragColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);
}
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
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

function createProgram(gl: WebGLRenderingContext): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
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
  return program;
}

function createSparkles(width: number, height: number): SparkleParticle[] {
  const particles: SparkleParticle[] = [];
  const total = 47; // 38 细碎微闪光点 + 9 四角星芒
  for (let i = 0; i < total; i++) {
    const isStar = i < 9;
    particles.push({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 8,
      vy: -4 - Math.random() * 8,
      z: 0.35 + Math.random() * 0.65,
      size: isStar ? 4.2 + Math.random() * 3.8 : 1.3 + Math.random() * 2.1,
      phase: Math.random() * Math.PI * 2,
      speed: 1.4 + Math.random() * 1.8,
      isStar,
      toneIdx: i % 3
    });
  }
  return particles;
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rotation: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.beginPath();
  const inner = radius * 0.24;
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? radius : inner;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function LiquidSakuraBackground({ isDark }: LiquidSakuraBackgroundProps) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDarkRef = useRef(isDark);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    isDarkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    const glCanvas = glCanvasRef.current;
    const fxCanvas = fxCanvasRef.current;
    if (!glCanvas || !fxCanvas) return;

    const fxCtx = fxCanvas.getContext('2d');
    if (!fxCtx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = Math.max(1, window.innerWidth);
    let height = Math.max(1, window.innerHeight);
    let qualityScale = 0.85;

    // WebGL 上下文初始化（不支持时安全降级到 CSS 渐变底图 + 2D 星尘水波）
    let gl: WebGLRenderingContext | null = null;
    let glProgram: WebGLProgram | null = null;
    let glBuffer: WebGLBuffer | null = null;

    let uResolutionLoc: WebGLUniformLocation | null = null;
    let uTimeLoc: WebGLUniformLocation | null = null;
    let uDarkLoc: WebGLUniformLocation | null = null;
    let uFlowOffsetLoc: WebGLUniformLocation | null = null;
    let uTiltLoc: WebGLUniformLocation | null = null;
    let uTrailPosLoc: WebGLUniformLocation | null = null;
    let uTrailVelLoc: WebGLUniformLocation | null = null;
    let uRipplesLoc: WebGLUniformLocation | null = null;

    try {
      gl =
        (glCanvas.getContext('webgl', {
          alpha: false,
          antialias: false,
          depth: false,
          stencil: false,
          powerPreference: 'low-power'
        }) as WebGLRenderingContext | null) ||
        (glCanvas.getContext('experimental-webgl') as WebGLRenderingContext | null);

      if (gl) {
        glProgram = createProgram(gl);
        if (glProgram) {
          gl.useProgram(glProgram);
          glBuffer = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, glBuffer);
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
            gl.STATIC_DRAW
          );
          const posLoc = gl.getAttribLocation(glProgram, 'aPosition');
          gl.enableVertexAttribArray(posLoc);
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

          uResolutionLoc = gl.getUniformLocation(glProgram, 'uResolution');
          uTimeLoc = gl.getUniformLocation(glProgram, 'uTime');
          uDarkLoc = gl.getUniformLocation(glProgram, 'uDark');
          uFlowOffsetLoc = gl.getUniformLocation(glProgram, 'uFlowOffset');
          uTiltLoc = gl.getUniformLocation(glProgram, 'uTilt');
          uTrailPosLoc = gl.getUniformLocation(glProgram, 'uTrailPos[0]');
          uTrailVelLoc = gl.getUniformLocation(glProgram, 'uTrailVel[0]');
          uRipplesLoc = gl.getUniformLocation(glProgram, 'uRipples[0]');
        } else {
          gl = null;
        }
      }
    } catch {
      gl = null;
    }

    if (!gl) {
      setWebglUnavailable(true);
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      gl = null;
      setWebglUnavailable(true);
    };
    glCanvas.addEventListener('webglcontextlost', handleContextLost);

    const resizeCanvases = () => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      const dpr = window.devicePixelRatio || 1;
      const fxDpr = Math.min(dpr, 2);

      fxCanvas.width = Math.round(width * fxDpr);
      fxCanvas.height = Math.round(height * fxDpr);
      fxCtx.setTransform(fxDpr, 0, 0, fxDpr, 0, 0);

      if (gl) {
        const glScale = Math.min(dpr, 1.25) * qualityScale;
        glCanvas.width = Math.max(1, Math.round(width * glScale));
        glCanvas.height = Math.max(1, Math.round(height * glScale));
        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      }
    };

    resizeCanvases();

    const sparkles = createSparkles(width, height);
    const trail: TrailPoint[] = [];
    const ripples: RippleWave[] = [];

    const trailPosArr = new Float32Array(MAX_TRAIL * 2);
    const trailVelArr = new Float32Array(MAX_TRAIL * 4);
    const ripplesArr = new Float32Array(MAX_RIPPLES * 4);

    // 陀螺仪倾斜状态（自动校准初始握持角）
    let baseBeta: number | null = null;
    let baseGamma: number | null = null;
    let targetTiltX = 0;
    let targetTiltY = 0;
    let smoothTiltX = 0;
    let smoothTiltY = 0;
    let flowX = 0;
    let flowY = 0;
    let smoothDark = isDarkRef.current ? 1 : 0;

    // 鼠标 / 触控移动追踪
    let lastPtrX = -1;
    let lastPtrY = -1;
    let lastPtrMs = 0;
    let lastRippleMs = 0;
    let sensorPermissionRequested = false;

    const handleDeviceOrientation = (ev: DeviceOrientationEvent) => {
      if (ev.beta === null || ev.gamma === null) return;
      if (baseBeta === null || baseGamma === null) {
        baseBeta = ev.beta;
        baseGamma = ev.gamma;
      }

      // 缓慢自适应长期握持角度，避免突然换姿势后一直偏移
      baseBeta += (ev.beta - baseBeta) * 0.004;
      baseGamma += (ev.gamma - baseGamma) * 0.004;

      let dx = (ev.gamma - baseGamma) / 28;
      let dy = (ev.beta - baseBeta) / 28;

      const angle = window.screen?.orientation?.angle ?? 0;
      if (angle === 90) {
        const t = dx;
        dx = -dy;
        dy = t;
      } else if (angle === -90 || angle === 270) {
        const t = dx;
        dx = dy;
        dy = -t;
      }

      targetTiltX = Math.max(-1, Math.min(1, dx));
      targetTiltY = Math.max(-1, Math.min(1, dy));
    };

    const requestSensorPermissionIfNeeded = () => {
      if (sensorPermissionRequested) return;
      sensorPermissionRequested = true;
      const devEvt = window.DeviceOrientationEvent as
        | (typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> })
        | undefined;
      if (devEvt && typeof devEvt.requestPermission === 'function') {
        void devEvt.requestPermission().catch(() => {
          // 忽略用户拒绝或非 iOS 环境异常
        });
      }
    };

    const handlePointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      if (lastPtrX < 0) {
        lastPtrX = ev.clientX;
        lastPtrY = ev.clientY;
        lastPtrMs = now;
        return;
      }

      const dtMs = Math.max(8, now - lastPtrMs);
      const dx = ev.clientX - lastPtrX;
      const dy = ev.clientY - lastPtrY;
      const dist = Math.hypot(dx, dy);
      if (dist < 4) return;

      lastPtrX = ev.clientX;
      lastPtrY = ev.clientY;
      lastPtrMs = now;

      const vx = Math.max(-1.6, Math.min(1.6, (dx / width) * (1000 / dtMs) * 0.45));
      const vy = Math.max(-1.6, Math.min(1.6, (dy / height) * (1000 / dtMs) * 0.45));
      const strength = Math.min(1.0, dist / 28);

      trail.unshift({
        x: ev.clientX / width,
        y: 1.0 - ev.clientY / height,
        vx,
        vy: -vy,
        age: 0,
        strength
      });
      if (trail.length > MAX_TRAIL) trail.pop();

      // 轻柔搅动附近星尘微粒
      const pixelVx = Math.max(-180, Math.min(180, (dx / dtMs) * 180));
      const pixelVy = Math.max(-180, Math.min(180, (dy / dtMs) * 180));
      for (const sp of sparkles) {
        const sdx = sp.x - ev.clientX;
        const sdy = sp.y - ev.clientY;
        const d2 = sdx * sdx + sdy * sdy;
        if (d2 < 16000) {
          const factor = (1 - Math.sqrt(d2) / 126) * 0.24 * sp.z;
          sp.vx += (pixelVx - sdy * 0.35) * factor;
          sp.vy += (pixelVy + sdx * 0.35) * factor;
        }
      }
    };

    const handlePointerDown = (ev: PointerEvent) => {
      requestSensorPermissionIfNeeded();
      const now = performance.now();
      if (now - lastRippleMs < 90) return;
      lastRippleMs = now;

      ripples.unshift({
        x: ev.clientX,
        y: ev.clientY,
        age: 0,
        duration: 1.25,
        strength: 0.9
      });
      if (ripples.length > MAX_RIPPLES) ripples.pop();
    };

    window.addEventListener('resize', resizeCanvases, { passive: true });
    window.addEventListener('deviceorientation', handleDeviceOrientation, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });

    let rafId = 0;
    let running = !document.hidden;
    let lastFrameMs = performance.now();
    let elapsedTime = 0;
    let slowAccumMs = 0;
    let avgFrameMs = 16.7;
    let downgraded = false;

    const tick = (now: number) => {
      if (!running) return;
      const rawDtMs = now - lastFrameMs;
      lastFrameMs = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDtMs / 1000));
      const motionScale = reducedMotion ? 0.25 : 1.0;

      // 低帧率自适应降阶保护移动端续航与流畅度
      if (!downgraded && gl && rawDtMs > 5 && rawDtMs < 200) {
        avgFrameMs = avgFrameMs * 0.92 + rawDtMs * 0.08;
        if (avgFrameMs > 38) {
          slowAccumMs += rawDtMs;
          if (slowAccumMs > 1500) {
            downgraded = true;
            qualityScale = 0.55;
            resizeCanvases();
          }
        } else {
          slowAccumMs = Math.max(0, slowAccumMs - rawDtMs * 0.5);
        }
      }

      elapsedTime += dt * motionScale;
      smoothTiltX += (targetTiltX - smoothTiltX) * Math.min(1, dt * 4.2);
      smoothTiltY += (targetTiltY - smoothTiltY) * Math.min(1, dt * 4.2);

      const targetDark = isDarkRef.current ? 1 : 0;
      smoothDark += (targetDark - smoothDark) * Math.min(1, dt * 5.0);

      // 累计流动偏移（自然轻缓飘流 + 手机翻转倾斜重力流动）
      flowX += (0.018 * motionScale + smoothTiltX * 0.28) * dt;
      flowY += (0.012 * motionScale - smoothTiltY * 0.28) * dt;

      // 更新鼠标搅动尾迹与点击水波生命周期
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].age += dt;
        if (trail[i].age > 1.3) {
          trail.splice(i, 1);
        }
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].age += dt;
        if (ripples[i].age >= ripples[i].duration) {
          ripples.splice(i, 1);
        }
      }

      // 1. 渲染 WebGL 丝绸液态背景
      if (gl && glProgram) {
        trailPosArr.fill(0);
        trailVelArr.fill(0);
        for (let i = 0; i < trail.length && i < MAX_TRAIL; i++) {
          const t = trail[i];
          trailPosArr[i * 2] = t.x;
          trailPosArr[i * 2 + 1] = t.y;
          trailVelArr[i * 4] = t.vx;
          trailVelArr[i * 4 + 1] = t.vy;
          trailVelArr[i * 4 + 2] = t.age;
          trailVelArr[i * 4 + 3] = t.strength;
        }

        ripplesArr.fill(0);
        for (let i = 0; i < ripples.length && i < MAX_RIPPLES; i++) {
          const r = ripples[i];
          ripplesArr[i * 4] = r.x / width;
          ripplesArr[i * 4 + 1] = 1.0 - r.y / height;
          ripplesArr[i * 4 + 2] = r.age / r.duration;
          ripplesArr[i * 4 + 3] = r.strength;
        }

        gl.uniform2f(uResolutionLoc, glCanvas.width, glCanvas.height);
        gl.uniform1f(uTimeLoc, elapsedTime);
        gl.uniform1f(uDarkLoc, smoothDark);
        gl.uniform2f(uFlowOffsetLoc, flowX, flowY);
        gl.uniform2f(uTiltLoc, smoothTiltX, smoothTiltY);
        gl.uniform2fv(uTrailPosLoc, trailPosArr);
        gl.uniform4fv(uTrailVelLoc, trailVelArr);
        gl.uniform4fv(uRipplesLoc, ripplesArr);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // 2. 渲染 2D 星尘闪点与淡淡水波涟漪
      fxCtx.clearRect(0, 0, width, height);
      const darkMode = isDarkRef.current;

      // 水波涟漪（主波纹 + 淡淡内圈回响波纹）
      for (const r of ripples) {
        const p = r.age / r.duration;
        const ease = 1 - Math.pow(1 - p, 2.4);
        const radius = 12 + ease * 138;
        const alpha = (1 - p) * (darkMode ? 0.34 : 0.42) * r.strength;

        fxCtx.save();
        fxCtx.beginPath();
        fxCtx.arc(r.x, r.y, radius, 0, Math.PI * 2);
        fxCtx.strokeStyle = darkMode
          ? `rgba(249, 168, 212, ${alpha})`
          : `rgba(255, 255, 255, ${alpha * 1.15})`;
        fxCtx.lineWidth = 2.0 * (1 - p * 0.45);
        fxCtx.stroke();

        if (p > 0.12) {
          const innerRadius = Math.max(4, radius - 18);
          const innerAlpha = alpha * 0.55;
          fxCtx.beginPath();
          fxCtx.arc(r.x, r.y, innerRadius, 0, Math.PI * 2);
          fxCtx.strokeStyle = darkMode
            ? `rgba(251, 113, 133, ${innerAlpha})`
            : `rgba(244, 114, 182, ${innerAlpha})`;
          fxCtx.lineWidth = 1.2;
          fxCtx.stroke();
        }
        fxCtx.restore();
      }

      // 星尘颗粒物理更新与呼吸闪烁绘制
      for (const sp of sparkles) {
        const tiltForceX = smoothTiltX * 95 * sp.z;
        const tiltForceY = smoothTiltY * 95 * sp.z;

        // 水波向外轻轻推开星尘
        for (const r of ripples) {
          const p = r.age / r.duration;
          const waveRadius = 12 + (1 - Math.pow(1 - p, 2.4)) * 138;
          const rdx = sp.x - r.x;
          const rdy = sp.y - r.y;
          const dist = Math.hypot(rdx, rdy);
          if (dist > 1 && Math.abs(dist - waveRadius) < 22) {
            const push = (1 - p) * 26 * sp.z * dt;
            sp.vx += (rdx / dist) * push;
            sp.vy += (rdy / dist) * push;
          }
        }

        sp.x += (sp.vx * motionScale + tiltForceX) * dt;
        sp.y += (sp.vy * motionScale + tiltForceY) * dt;

        // 阻尼回归基础缓慢漂浮速度
        sp.vx *= 1 - Math.min(0.4, dt * 1.8);
        sp.vy += (-5.5 * sp.z - sp.vy) * Math.min(0.4, dt * 1.2);

        if (sp.x < -14) sp.x = width + 14;
        else if (sp.x > width + 14) sp.x = -14;
        if (sp.y < -14) sp.y = height + 14;
        else if (sp.y > height + 14) sp.y = -14;

        const twinkle =
          0.32 + 0.68 * (0.5 + 0.5 * Math.sin(elapsedTime * sp.speed + sp.phase));
        const alpha = twinkle * (darkMode ? 0.88 : 0.82);

        if (darkMode) {
          fxCtx.fillStyle =
            sp.toneIdx === 0
              ? `rgba(255, 241, 242, ${alpha})`
              : sp.toneIdx === 1
                ? `rgba(251, 207, 232, ${alpha})`
                : `rgba(253, 230, 138, ${alpha * 0.85})`;
        } else {
          fxCtx.fillStyle =
            sp.toneIdx === 0
              ? `rgba(255, 255, 255, ${Math.min(1, alpha * 1.15)})`
              : sp.toneIdx === 1
                ? `rgba(244, 114, 182, ${alpha * 0.72})`
                : `rgba(251, 113, 133, ${alpha * 0.62})`;
        }

        if (sp.isStar) {
          fxCtx.save();
          fxCtx.shadowBlur = darkMode ? 8 : 6;
          fxCtx.shadowColor = darkMode
            ? 'rgba(249, 168, 212, 0.7)'
            : 'rgba(255, 255, 255, 0.9)';
          drawFourPointStar(
            fxCtx,
            sp.x,
            sp.y,
            sp.size * (0.75 + twinkle * 0.35),
            sp.phase + elapsedTime * 0.35
          );
          fxCtx.restore();
        } else {
          fxCtx.beginPath();
          fxCtx.arc(sp.x, sp.y, sp.size * (0.8 + twinkle * 0.3), 0, Math.PI * 2);
          fxCtx.fill();
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        running = false;
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!running) {
        running = true;
        lastFrameMs = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (running) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      running = false;
      if (rafId) window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('resize', resizeCanvases);
      window.removeEventListener('deviceorientation', handleDeviceOrientation);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      glCanvas.removeEventListener('webglcontextlost', handleContextLost);
      if (gl) {
        if (glBuffer) gl.deleteBuffer(glBuffer);
        if (glProgram) gl.deleteProgram(glProgram);
      }
    };
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      {webglUnavailable && (
        <div
          className={`absolute inset-0 transition-colors duration-500 ${
            isDark
              ? 'bg-gradient-to-br from-[#160912] via-[#2D1126] to-[#1D0C19]'
              : 'bg-gradient-to-br from-[#FFF7FA] via-[#FCE7F3] to-[#FFE4E6]'
          }`}
        />
      )}
      <canvas
        ref={glCanvasRef}
        className={`absolute inset-0 w-full h-full ${webglUnavailable ? 'hidden' : 'block'}`}
      />
      <canvas ref={fxCanvasRef} className="absolute inset-0 w-full h-full block" />
    </div>
  );
}

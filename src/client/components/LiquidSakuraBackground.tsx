import { useEffect, useRef } from 'react';

interface LiquidSakuraBackgroundProps {
  isDark: boolean;
}

interface Ripple {
  x: number;
  y: number;
  bornAt: number;
  maxRadius: number;
}

interface TrailPoint {
  x: number;
  y: number;
  bornAt: number;
  strength: number;
}

type ParticleKind = 'sand' | 'sequin' | 'star';

interface QuicksandParticle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  twinkleSpeed: number;
  flipPhase: number;
  flipSpeed: number;
  spinAngle: number;
  spinSpeed: number;
  depth: number;
  toneIndex: number;
  baseAlpha: number;
}

const MAX_TRAIL = 10;
const MAX_RIPPLES = 6;
const PARTICLE_TOTAL = 115;
const SAND_COUNT = 75;
const SEQUIN_COUNT = 28;

const VERTEX_SHADER = `
attribute vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform float uDark;
uniform vec2 uTilt;
uniform vec2 uFlowOffset;
uniform float uShake;
uniform float uTrailCount;
uniform vec3 uTrail[${MAX_TRAIL}];
uniform float uRippleCount;
uniform vec3 uRipples[${MAX_RIPPLES}];

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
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

float liquidField(vec2 coord, float t, float shakeAmt) {
  vec2 shakeSwirl = vec2(
    sin(coord.y * 4.5 + t * 4.2),
    cos(coord.x * 4.5 - t * 3.8)
  ) * shakeAmt * 0.22;

  vec2 q = vec2(
    fbm(coord + vec2(0.0, 0.0) + t * 0.14 + shakeSwirl),
    fbm(coord + vec2(5.2, 1.3) - t * 0.11 - shakeSwirl)
  );
  vec2 r = vec2(
    fbm(coord + 2.4 * q + vec2(1.7, 9.2) + t * 0.18),
    fbm(coord + 2.4 * q + vec2(8.3, 2.8) - t * 0.14)
  );
  return fbm(coord + 1.9 * r);
}

float micaGlint(vec2 uv, float scale, vec2 drift, float timeVal, float tiltMag, float shakeVal) {
  vec2 st = uv * scale + drift;
  vec2 id = floor(st);
  vec2 gv = fract(st) - 0.5;
  vec2 rnd = hash2(id);
  vec2 offset = (rnd - 0.5) * 0.58;
  float dist = length(gv - offset);

  float phase = rnd.x * 6.28318 + timeVal * (2.2 + rnd.y * 3.8) + dot(uTilt, rnd - 0.5) * 8.5 + shakeVal * 6.0;
  float sparkle = pow(max(0.0, sin(phase)), 12.0);
  float core = smoothstep(0.22, 0.015, dist);
  return core * sparkle * step(0.42, rnd.y);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution.xy;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

  vec2 interactUv = vec2(0.0);
  float rippleGlow = 0.0;

  for (int i = 0; i < ${MAX_TRAIL}; i++) {
    if (float(i) < uTrailCount) {
      vec3 tp = uTrail[i];
      vec2 tpNorm = (tp.xy - 0.5) * vec2(aspect, 1.0);
      vec2 diff = p - tpNorm;
      float d = length(diff);
      float influence = exp(-d * 4.8) * tp.z;
      vec2 swirl = vec2(-diff.y, diff.x) * 0.8 + diff * 0.35;
      interactUv += swirl * influence * 0.42;
    }
  }

  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    if (float(i) < uRippleCount) {
      vec3 rp = uRipples[i];
      vec2 rpNorm = (rp.xy - 0.5) * vec2(aspect, 1.0);
      vec2 diff = p - rpNorm;
      float d = length(diff);
      float progress = rp.z;
      float radius = progress * 0.72;
      float ring = exp(-pow((d - radius) * 28.0, 2.0)) * (1.0 - progress);
      float innerRing = exp(-pow((d - radius * 0.62) * 34.0, 2.0)) * (1.0 - progress) * 0.6;
      vec2 dir = diff / max(d, 0.001);
      interactUv += dir * (ring + innerRing) * 0.055;
      rippleGlow += (ring * 0.45 + innerRing * 0.25);
    }
  }

  float t = uTime * 0.48;
  float shakeAmt = clamp(uShake, 0.0, 1.6);
  vec2 baseCoord = p * 1.75 + uFlowOffset + uTilt * 0.36 + interactUv * 2.1;

  float f = liquidField(baseCoord, t, shakeAmt);
  float eps = 0.032;
  float fx = liquidField(baseCoord + vec2(eps, 0.0), t, shakeAmt);
  float fy = liquidField(baseCoord + vec2(0.0, eps), t, shakeAmt);
  vec2 waveGrad = vec2(fx - f, fy - f) / eps;

  // Fine pearlescent quicksand ripple striations flowing along wave gradient
  float sandFlow = fbm(baseCoord * 2.35 + waveGrad * 0.28 + uFlowOffset * 0.45 + t * 0.22);
  float waveBand = sin((f * 7.5 + sandFlow * 4.0) - t * 1.4) * 0.5 + 0.5;

  // Specular highlights along liquid crests driven by phone tilt
  vec2 lightDir = normalize(vec2(-0.55, 0.72) + uTilt * 0.65);
  float ridgeSpec = pow(max(0.0, dot(normalize(waveGrad + vec2(0.001)), lightDir)), 3.2);
  float silkCrest = smoothstep(0.55, 0.96, f) * 0.45 + ridgeSpec * (0.28 + shakeAmt * 0.16);

  // Light mode: pearlescent sakura quicksand & rose-gold champagne palette
  vec3 lightBase = vec3(0.996, 0.945, 0.968);
  vec3 lightRose = vec3(0.992, 0.835, 0.906);
  vec3 lightBlush = vec3(0.965, 0.695, 0.832);
  vec3 lightGold = vec3(0.998, 0.915, 0.865);

  vec3 lightCol = mix(lightBase, lightRose, smoothstep(0.18, 0.68, f));
  lightCol = mix(lightCol, lightBlush, smoothstep(0.46, 0.92, sandFlow) * 0.62);
  lightCol = mix(lightCol, lightGold, waveBand * 0.24 + silkCrest * 0.45);
  lightCol += vec3(1.0, 0.96, 0.98) * (silkCrest * 0.24 + rippleGlow * 0.22);

  // Dark mode: velvet plum quicksand with rose-gold & champagne shimmer
  vec3 darkBase = vec3(0.086, 0.043, 0.075);
  vec3 darkPlum = vec3(0.195, 0.078, 0.165);
  vec3 darkMagenta = vec3(0.355, 0.118, 0.255);
  vec3 darkChampagne = vec3(0.585, 0.295, 0.415);

  vec3 darkCol = mix(darkBase, darkPlum, smoothstep(0.20, 0.72, f));
  darkCol = mix(darkCol, darkMagenta, smoothstep(0.44, 0.90, sandFlow) * 0.66);
  darkCol = mix(darkCol, darkChampagne, waveBand * 0.20 + silkCrest * 0.48);
  darkCol += vec3(0.98, 0.72, 0.85) * (silkCrest * 0.20 + rippleGlow * 0.24);

  vec3 color = mix(lightCol, darkCol, uDark);

  // GPU micro-mica cellular sparkle glint inside the quicksand stream
  float tiltMag = length(uTilt);
  float mica1 = micaGlint(p, 26.0, uFlowOffset * 1.45 + waveGrad * 0.18, uTime, tiltMag, shakeAmt);
  float mica2 = micaGlint(p, 44.0, uFlowOffset * 1.95 - waveGrad * 0.12 + vec2(3.7, 1.9), uTime * 1.25, tiltMag, shakeAmt);
  float micaTotal = mica1 * 0.75 + mica2 * 0.55;
  vec3 micaColor = mix(vec3(1.0, 0.95, 0.90), vec3(1.0, 0.84, 0.94), uDark);
  color += micaColor * micaTotal * mix(0.26, 0.42, uDark) * (1.0 + tiltMag * 0.35 + shakeAmt * 0.45);

  // Subtle corner vignette / sheen
  float vignette = 1.0 - dot(p * 0.52, p * 0.52) * 0.18;
  color *= vignette;

  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;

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

function createProgram(gl: WebGLRenderingContext, vsSrc: string, fsSrc: string): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return null;
  const program = gl.createProgram();
  if (!program) return null;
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

function createParticles(width: number, height: number): QuicksandParticle[] {
  const particles: QuicksandParticle[] = [];
  for (let i = 0; i < PARTICLE_TOTAL; i++) {
    let kind: ParticleKind = 'sand';
    if (i >= SAND_COUNT + SEQUIN_COUNT) {
      kind = 'star';
    } else if (i >= SAND_COUNT) {
      kind = 'sequin';
    }

    const size =
      kind === 'sand'
        ? 0.9 + Math.random() * 1.45
        : kind === 'sequin'
          ? 2.6 + Math.random() * 2.4
          : 2.2 + Math.random() * 2.1;

    particles.push({
      kind,
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * (kind === 'sand' ? 14 : 10),
      vy: (Math.random() - 0.5) * (kind === 'sand' ? 14 : 10),
      size,
      phase: Math.random() * Math.PI * 2,
      twinkleSpeed: kind === 'sand' ? 1.8 + Math.random() * 3.0 : 1.3 + Math.random() * 2.2,
      flipPhase: Math.random() * Math.PI * 2,
      flipSpeed: 2.2 + Math.random() * 3.6,
      spinAngle: Math.random() * Math.PI * 2,
      spinSpeed: (Math.random() - 0.5) * 2.2,
      depth: kind === 'sand' ? 0.55 + Math.random() * 0.75 : kind === 'sequin' ? 0.95 + Math.random() * 0.85 : 0.7 + Math.random() * 0.6,
      toneIndex: Math.floor(Math.random() * 4),
      baseAlpha: kind === 'sand' ? 0.42 + Math.random() * 0.38 : kind === 'sequin' ? 0.55 + Math.random() * 0.38 : 0.45 + Math.random() * 0.4,
    });
  }
  return particles;
}

function drawFourPointStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.closePath();
  ctx.fill();
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function LiquidSakuraBackground({ isDark }: LiquidSakuraBackgroundProps) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  useEffect(() => {
    const glCanvas = glCanvasRef.current;
    const fxCanvas = fxCanvasRef.current;
    if (!glCanvas || !fxCanvas) return;

    const fxCtx = fxCanvas.getContext('2d');
    if (!fxCtx) return;

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    // Setup WebGL context with graceful fallback
    let gl: WebGLRenderingContext | null = null;
    let program: WebGLProgram | null = null;
    try {
      gl = glCanvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'low-power',
      });
      if (gl) {
        program = createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
        if (program) {
          gl.useProgram(program);
          const buffer = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
            gl.STATIC_DRAW
          );
          const posLoc = gl.getAttribLocation(program, 'aPosition');
          gl.enableVertexAttribArray(posLoc);
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
        }
      }
    } catch {
      gl = null;
      program = null;
    }

    const uResolutionLoc = gl && program ? gl.getUniformLocation(program, 'uResolution') : null;
    const uTimeLoc = gl && program ? gl.getUniformLocation(program, 'uTime') : null;
    const uDarkLoc = gl && program ? gl.getUniformLocation(program, 'uDark') : null;
    const uTiltLoc = gl && program ? gl.getUniformLocation(program, 'uTilt') : null;
    const uFlowOffsetLoc = gl && program ? gl.getUniformLocation(program, 'uFlowOffset') : null;
    const uShakeLoc = gl && program ? gl.getUniformLocation(program, 'uShake') : null;
    const uTrailCountLoc = gl && program ? gl.getUniformLocation(program, 'uTrailCount') : null;
    const uTrailLoc = gl && program ? gl.getUniformLocation(program, 'uTrail') : null;
    const uRippleCountLoc = gl && program ? gl.getUniformLocation(program, 'uRippleCount') : null;
    const uRipplesLoc = gl && program ? gl.getUniformLocation(program, 'uRipples') : null;

    let width = window.innerWidth || 1;
    let height = window.innerHeight || 1;
    let glDpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let fxDpr = Math.min(window.devicePixelRatio || 1, 2);
    let particles = createParticles(width, height);
    let downgraded = false;

    const resize = () => {
      const prevW = width;
      const prevH = height;
      width = window.innerWidth || 1;
      height = window.innerHeight || 1;

      const scaleGl = downgraded ? 0.65 : 1;
      glDpr = Math.min(window.devicePixelRatio || 1, 1.5) * scaleGl;
      fxDpr = Math.min(window.devicePixelRatio || 1, 2);

      glCanvas.width = Math.max(1, Math.floor(width * glDpr));
      glCanvas.height = Math.max(1, Math.floor(height * glDpr));
      glCanvas.style.width = `${width}px`;
      glCanvas.style.height = `${height}px`;
      if (gl) {
        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      }

      fxCanvas.width = Math.max(1, Math.floor(width * fxDpr));
      fxCanvas.height = Math.max(1, Math.floor(height * fxDpr));
      fxCanvas.style.width = `${width}px`;
      fxCanvas.style.height = `${height}px`;
      fxCtx.setTransform(fxDpr, 0, 0, fxDpr, 0, 0);

      for (const s of particles) {
        s.x = (s.x / Math.max(prevW, 1)) * width;
        s.y = (s.y / Math.max(prevH, 1)) * height;
      }
    };
    resize();

    // Physical tilt, flow & shake state
    let targetTiltX = 0;
    let targetTiltY = 0;
    let smoothTiltX = 0;
    let smoothTiltY = 0;
    let baseBeta: number | null = null;
    let lastOrientationTs = 0;
    let flowX = 0;
    let flowY = 0;
    let shakeEnergy = 0;
    let darkBlend = isDarkRef.current ? 1 : 0;

    // Last linear gravity fallback sample for shake detection when acceleration lacks data
    let lastGravityX = 0;
    let lastGravityY = 0;
    let lastGravityZ = 0;
    let hasGravitySample = false;

    const ripples: Ripple[] = [];
    const trails: TrailPoint[] = [];
    let lastPointerX = 0.5;
    let lastPointerY = 0.5;
    let hasPointer = false;
    let pointerStirX = 0;
    let pointerStirY = 0;

    let gyroRequested = false;
    const requestSensorPermissionsOnce = () => {
      if (gyroRequested) return;
      gyroRequested = true;

      const DeviceOrient = window.DeviceOrientationEvent as
        | (typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> })
        | undefined;
      if (DeviceOrient && typeof DeviceOrient.requestPermission === 'function') {
        DeviceOrient.requestPermission().catch(() => {});
      }

      const DeviceMot = window.DeviceMotionEvent as
        | (typeof DeviceMotionEvent & { requestPermission?: () => Promise<string> })
        | undefined;
      if (DeviceMot && typeof DeviceMot.requestPermission === 'function') {
        DeviceMot.requestPermission().catch(() => {});
      }
    };

    const handleDeviceOrientation = (ev: DeviceOrientationEvent) => {
      if (ev.beta === null || ev.gamma === null) return;
      lastOrientationTs = performance.now();

      if (baseBeta === null) {
        // Clamp neutral holding angle so flat/vertical starts both tilt naturally
        baseBeta = clamp(ev.beta, 20, 62);
      }

      // No baseGamma erosion: keep neutral roll fixed at 0° for true physical tilt
      const rawGamma = clamp(ev.gamma / 18, -1.35, 1.35);
      const rawBeta = clamp((ev.beta - (baseBeta ?? 42)) / 20, -1.35, 1.35);

      const angle = window.screen?.orientation?.angle ?? 0;
      let dx = rawGamma;
      let dy = rawBeta;
      if (angle === 90) {
        dx = rawBeta;
        dy = -rawGamma;
      } else if (angle === -90 || angle === 270) {
        dx = -rawBeta;
        dy = rawGamma;
      }

      targetTiltX = clamp(dx, -1.35, 1.35);
      targetTiltY = clamp(dy, -1.35, 1.35);
    };

    const handleDeviceMotion = (ev: DeviceMotionEvent) => {
      const now = performance.now();

      // Shake turbulence detection via linear acceleration (or high-pass delta on gravity)
      const acc = ev.acceleration;
      if (acc && acc.x !== null && acc.y !== null && acc.z !== null) {
        const mag = Math.hypot(acc.x, acc.y, acc.z);
        if (mag > 4.5) {
          shakeEnergy = Math.min(1.6, shakeEnergy + (mag - 4.5) * 0.085);
        }
      }

      // Gravity fallback if deviceorientation is unavailable or stale
      const grav = ev.accelerationIncludingGravity;
      if (grav && grav.x !== null && grav.y !== null && grav.z !== null) {
        if (hasGravitySample && (!acc || acc.x === null)) {
          const delta = Math.hypot(grav.x - lastGravityX, grav.y - lastGravityY, grav.z - lastGravityZ);
          if (delta > 4.5) {
            shakeEnergy = Math.min(1.6, shakeEnergy + (delta - 4.5) * 0.07);
          }
        }
        lastGravityX = grav.x;
        lastGravityY = grav.y;
        lastGravityZ = grav.z;
        hasGravitySample = true;

        if (now - lastOrientationTs > 350) {
          const gx = clamp(-grav.x / 5.5, -1.35, 1.35);
          const gy = clamp((grav.y - 4.5) / 5.5, -1.35, 1.35);
          const angle = window.screen?.orientation?.angle ?? 0;
          if (angle === 90) {
            targetTiltX = gy;
            targetTiltY = -gx;
          } else if (angle === -90 || angle === 270) {
            targetTiltX = -gy;
            targetTiltY = gx;
          } else {
            targetTiltX = gx;
            targetTiltY = gy;
          }
        }
      }
    };

    const handlePointerMove = (ev: PointerEvent) => {
      if (ev.pointerType !== 'mouse' && ev.pointerType !== 'pen') return;
      const nx = ev.clientX / Math.max(width, 1);
      const ny = 1 - ev.clientY / Math.max(height, 1);

      if (hasPointer) {
        const vx = nx - lastPointerX;
        const vy = ny - lastPointerY;
        const speed = Math.min(Math.hypot(vx, vy) * 24, 1.2);
        if (speed > 0.015) {
          trails.unshift({ x: nx, y: ny, bornAt: performance.now(), strength: speed });
          if (trails.length > MAX_TRAIL) trails.pop();
          pointerStirX += vx * 22;
          pointerStirY += -vy * 22;
        }
      }
      lastPointerX = nx;
      lastPointerY = ny;
      hasPointer = true;
    };

    const handlePointerDown = (ev: PointerEvent) => {
      requestSensorPermissionsOnce();

      const now = performance.now();
      ripples.unshift({
        x: ev.clientX / Math.max(width, 1),
        y: ev.clientY / Math.max(height, 1),
        bornAt: now,
        maxRadius: Math.min(width, height) * 0.24 + 90,
      });
      if (ripples.length > MAX_RIPPLES) ripples.pop();

      if (ev.pointerType === 'touch') {
        const nx = ev.clientX / Math.max(width, 1);
        const ny = 1 - ev.clientY / Math.max(height, 1);
        trails.unshift({ x: nx, y: ny, bornAt: now, strength: 0.75 });
        if (trails.length > MAX_TRAIL) trails.pop();
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('deviceorientation', handleDeviceOrientation, { passive: true });
    window.addEventListener('devicemotion', handleDeviceMotion, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });

    let rafId = 0;
    let isVisible = document.visibilityState !== 'hidden';
    let lastTime = performance.now();
    let elapsed = 0;
    let fpsFrames = 0;
    let fpsStart = performance.now();

    const trailVecArray = new Float32Array(MAX_TRAIL * 3);
    const rippleVecArray = new Float32Array(MAX_RIPPLES * 3);

    const drawFallbackGradient = () => {
      const dark = isDarkRef.current;
      const grad = fxCtx.createLinearGradient(0, 0, width, height);
      if (dark) {
        grad.addColorStop(0, '#160b13');
        grad.addColorStop(0.5, '#2b1224');
        grad.addColorStop(1, '#120810');
      } else {
        grad.addColorStop(0, '#fef1f6');
        grad.addColorStop(0.5, '#fce1ec');
        grad.addColorStop(1, '#fdf6f9');
      }
      fxCtx.fillStyle = grad;
      fxCtx.fillRect(0, 0, width, height);
    };

    const step = (now: number) => {
      if (!isVisible) return;

      const rawDt = (now - lastTime) / 1000;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      lastTime = now;

      const motionScale = prefersReducedMotion ? 0.2 : 1;
      elapsed += dt * motionScale;

      // Smoothly track phone tilt & mouse stir & shake decay
      const tiltLerp = Math.min(1, dt * 7.5);
      smoothTiltX += (targetTiltX - smoothTiltX) * tiltLerp;
      smoothTiltY += (targetTiltY - smoothTiltY) * tiltLerp;
      shakeEnergy *= Math.exp(-dt * 2.6);
      if (shakeEnergy < 0.005) shakeEnergy = 0;

      flowX += (0.045 * motionScale + smoothTiltX * 1.05) * dt;
      flowY += (0.032 * motionScale - smoothTiltY * 1.05) * dt;

      const targetDark = isDarkRef.current ? 1 : 0;
      darkBlend += (targetDark - darkBlend) * Math.min(1, dt * 5);

      pointerStirX *= Math.exp(-dt * 4);
      pointerStirY *= Math.exp(-dt * 4);

      // Update trails & ripples
      for (let i = trails.length - 1; i >= 0; i--) {
        const age = (now - trails[i].bornAt) / 1000;
        if (age > 1.2) {
          trails.splice(i, 1);
        }
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        const age = (now - ripples[i].bornAt) / 1000;
        if (age > 1.35) {
          ripples.splice(i, 1);
        }
      }

      // Render WebGL fluid + quicksand shimmer shader
      if (gl && program) {
        gl.uniform2f(uResolutionLoc, glCanvas.width, glCanvas.height);
        gl.uniform1f(uTimeLoc, elapsed);
        gl.uniform1f(uDarkLoc, darkBlend);
        gl.uniform2f(uTiltLoc, smoothTiltX, smoothTiltY);
        gl.uniform2f(uFlowOffsetLoc, flowX, flowY);
        gl.uniform1f(uShakeLoc, shakeEnergy);

        const tCount = Math.min(trails.length, MAX_TRAIL);
        for (let i = 0; i < tCount; i++) {
          const age = (now - trails[i].bornAt) / 1200;
          const decay = Math.max(0, 1 - age);
          trailVecArray[i * 3] = trails[i].x;
          trailVecArray[i * 3 + 1] = trails[i].y;
          trailVecArray[i * 3 + 2] = trails[i].strength * decay;
        }
        gl.uniform1f(uTrailCountLoc, tCount);
        if (uTrailLoc) gl.uniform3fv(uTrailLoc, trailVecArray);

        const rCount = Math.min(ripples.length, MAX_RIPPLES);
        for (let i = 0; i < rCount; i++) {
          const progress = clamp((now - ripples[i].bornAt) / 1350, 0, 1);
          rippleVecArray[i * 3] = ripples[i].x;
          rippleVecArray[i * 3 + 1] = 1 - ripples[i].y;
          rippleVecArray[i * 3 + 2] = progress;
        }
        gl.uniform1f(uRippleCountLoc, rCount);
        if (uRipplesLoc) gl.uniform3fv(uRipplesLoc, rippleVecArray);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // 2D Overlay: quicksand grains + 3D-tumbling sequins + 4-point stars + water ripples
      fxCtx.clearRect(0, 0, width, height);
      if (!gl || !program) {
        drawFallbackGradient();
      }

      const pointerScreenX = lastPointerX * width;
      const pointerScreenY = (1 - lastPointerY) * height;
      const dark = darkBlend > 0.5;
      const tiltStrength = Math.hypot(smoothTiltX, smoothTiltY);

      for (let i = 0; i < particles.length; i++) {
        // On adaptive low-FPS downgrade, reduce active particles by ~45%
        if (downgraded && i % 9 < 4) continue;

        const p = particles[i];
        p.phase += p.twinkleSpeed * dt * motionScale;
        p.flipPhase += (p.flipSpeed + tiltStrength * 2.4 + shakeEnergy * 3.8) * dt * motionScale;
        p.spinAngle += (p.spinSpeed + smoothTiltX * 1.4) * dt * motionScale;

        // Stronger physical gravity + shake swirl on quicksand & sequins
        const gravityX = smoothTiltX * 185 * p.depth;
        const gravityY = smoothTiltY * 185 * p.depth;
        const driftX = (Math.sin(elapsed * 0.55 + p.phase) * 7.5 + 4.5) * motionScale;
        const driftY = (Math.cos(elapsed * 0.45 + p.phase) * 6.5 - 3.5) * motionScale;

        if (shakeEnergy > 0.02) {
          const turbAngle = p.phase + elapsed * 3.2;
          p.vx += Math.cos(turbAngle) * shakeEnergy * 110 * p.depth * dt;
          p.vy += Math.sin(turbAngle) * shakeEnergy * 110 * p.depth * dt;
        }

        // Mouse stir interaction on particles
        if (hasPointer) {
          const dx = p.x - pointerScreenX;
          const dy = p.y - pointerScreenY;
          const distSq = dx * dx + dy * dy;
          if (distSq < 18000 && distSq > 4) {
            const factor = (1 - distSq / 18000) * 1.8;
            p.vx += pointerStirX * factor * dt * 20;
            p.vy += pointerStirY * factor * dt * 20;
          }
        }

        p.vx *= Math.exp(-dt * 2.4);
        p.vy *= Math.exp(-dt * 2.4);
        p.x += (p.vx + gravityX + driftX) * dt;
        p.y += (p.vy + gravityY + driftY) * dt;

        // Toroidal wrap around viewport
        if (p.x < -14) p.x = width + 14;
        if (p.x > width + 14) p.x = -14;
        if (p.y < -14) p.y = height + 14;
        if (p.y > height + 14) p.y = -14;

        if (p.kind === 'sand') {
          const shimmer = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(p.phase + tiltStrength * 2.0), 2);
          const alpha = clamp(p.baseAlpha * shimmer + shakeEnergy * 0.14, 0, 0.95);
          if (alpha <= 0.03) continue;

          if (dark) {
            fxCtx.fillStyle =
              p.toneIndex === 0
                ? `rgba(255, 224, 238, ${alpha.toFixed(3)})`
                : p.toneIndex === 1
                  ? `rgba(253, 210, 178, ${alpha.toFixed(3)})`
                  : `rgba(249, 168, 212, ${alpha.toFixed(3)})`;
          } else {
            fxCtx.fillStyle =
              p.toneIndex === 0
                ? `rgba(255, 255, 255, ${alpha.toFixed(3)})`
                : p.toneIndex === 1
                  ? `rgba(253, 218, 185, ${alpha.toFixed(3)})`
                  : `rgba(244, 143, 184, ${alpha.toFixed(3)})`;
          }

          fxCtx.beginPath();
          fxCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          fxCtx.fill();
        } else if (p.kind === 'sequin') {
          const flipCos = Math.abs(Math.cos(p.flipPhase));
          const flash = Math.pow(flipCos, 5);
          const scaleX = Math.max(0.14, flipCos);
          const alpha = clamp(0.16 + flash * 0.72 + shakeEnergy * 0.12, 0.12, 0.96);

          fxCtx.save();
          fxCtx.translate(p.x, p.y);
          fxCtx.rotate(p.spinAngle);
          fxCtx.scale(scaleX, 1);

          if (dark) {
            fxCtx.fillStyle =
              flash > 0.65
                ? `rgba(255, 248, 252, ${alpha.toFixed(3)})`
                : p.toneIndex % 2 === 0
                  ? `rgba(249, 178, 218, ${alpha.toFixed(3)})`
                  : `rgba(252, 216, 176, ${alpha.toFixed(3)})`;
          } else {
            fxCtx.fillStyle =
              flash > 0.65
                ? `rgba(255, 255, 255, ${alpha.toFixed(3)})`
                : p.toneIndex % 2 === 0
                  ? `rgba(251, 207, 232, ${alpha.toFixed(3)})`
                  : `rgba(253, 224, 186, ${alpha.toFixed(3)})`;
          }

          const r = p.size;
          if (p.toneIndex === 0) {
            // Circular metallic sequin
            fxCtx.beginPath();
            fxCtx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
            fxCtx.fill();
          } else if (p.toneIndex === 1) {
            // Hexagonal glitter flake
            fxCtx.beginPath();
            for (let k = 0; k < 6; k++) {
              const a = (k * Math.PI) / 3;
              const px = Math.cos(a) * r;
              const py = Math.sin(a) * r;
              if (k === 0) fxCtx.moveTo(px, py);
              else fxCtx.lineTo(px, py);
            }
            fxCtx.closePath();
            fxCtx.fill();
          } else {
            // Faceted diamond sequin
            fxCtx.beginPath();
            fxCtx.moveTo(0, -r * 1.15);
            fxCtx.lineTo(r * 0.82, 0);
            fxCtx.lineTo(0, r * 1.15);
            fxCtx.lineTo(-r * 0.82, 0);
            fxCtx.closePath();
            fxCtx.fill();
          }
          fxCtx.restore();
        } else {
          // Soft 4-point star sparkle (subtle glow only on these 12 particles)
          const twinkle = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(p.phase), 2);
          const alpha = clamp(p.baseAlpha * twinkle, 0, 0.92);
          if (alpha <= 0.03) continue;

          fxCtx.save();
          fxCtx.fillStyle = dark
            ? `rgba(255, 226, 240, ${alpha.toFixed(3)})`
            : `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
          fxCtx.shadowBlur = dark ? 10 : 7;
          fxCtx.shadowColor = dark
            ? `rgba(244, 114, 182, ${(alpha * 0.7).toFixed(3)})`
            : `rgba(255, 192, 222, ${(alpha * 0.85).toFixed(3)})`;
          drawFourPointStar(fxCtx, p.x, p.y, p.size * (0.9 + twinkle * 0.6));
          fxCtx.restore();
        }
      }

      // Crisp subtle concentric water ripples
      for (let i = 0; i < ripples.length; i++) {
        const rp = ripples[i];
        const progress = clamp((now - rp.bornAt) / 1350, 0, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const radius = eased * rp.maxRadius;
        const alpha = (1 - progress) * (dark ? 0.34 : 0.42);

        fxCtx.save();
        fxCtx.strokeStyle = dark
          ? `rgba(249, 168, 212, ${alpha.toFixed(3)})`
          : `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        fxCtx.lineWidth = 1.6 * (1 - progress * 0.5);
        fxCtx.beginPath();
        fxCtx.arc(rp.x * width, rp.y * height, radius, 0, Math.PI * 2);
        fxCtx.stroke();

        if (progress > 0.12) {
          const innerAlpha = alpha * 0.55;
          fxCtx.strokeStyle = dark
            ? `rgba(251, 207, 232, ${innerAlpha.toFixed(3)})`
            : `rgba(253, 224, 238, ${innerAlpha.toFixed(3)})`;
          fxCtx.lineWidth = 1.1;
          fxCtx.beginPath();
          fxCtx.arc(rp.x * width, rp.y * height, radius * 0.62, 0, Math.PI * 2);
          fxCtx.stroke();
        }
        fxCtx.restore();
      }

      // Adaptive performance check: downgrade once if sustained < 28fps
      fpsFrames += 1;
      if (now - fpsStart >= 1800) {
        const avgFps = (fpsFrames * 1000) / (now - fpsStart);
        if (avgFps < 28 && !downgraded) {
          downgraded = true;
          resize();
        }
        fpsFrames = 0;
        fpsStart = now;
      }

      rafId = requestAnimationFrame(step);
    };

    const resumeAnimation = () => {
      if (document.visibilityState === 'hidden') return;
      isVisible = true;
      lastTime = performance.now();
      fpsFrames = 0;
      fpsStart = lastTime;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(step);
    };

    const pauseAnimation = () => {
      isVisible = false;
      cancelAnimationFrame(rafId);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        pauseAnimation();
      } else {
        resumeAnimation();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', pauseAnimation);
    window.addEventListener('pageshow', resumeAnimation);

    if (isVisible) {
      rafId = requestAnimationFrame(step);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('deviceorientation', handleDeviceOrientation);
      window.removeEventListener('devicemotion', handleDeviceMotion);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', pauseAnimation);
      window.removeEventListener('pageshow', resumeAnimation);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden select-none z-0"
      aria-hidden="true"
    >
      <canvas ref={glCanvasRef} className="absolute inset-0 w-full h-full block" />
      <canvas ref={fxCanvasRef} className="absolute inset-0 w-full h-full block" />
    </div>
  );
}

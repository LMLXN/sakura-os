import { useEffect, useRef, useState } from 'react';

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

type ParticleKind = 'dust' | 'sequin';

interface ViscousParticle {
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
  shapeIndex: number;
  baseAlpha: number;
}

const MAX_TRAIL = 10;
const MAX_RIPPLES = 6;
const PARTICLE_TOTAL = 46;
const DUST_COUNT = 24;

const VERTEX_SHADER = `
attribute vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision mediump float;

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

float fbm3(vec2 p) {
  float value = 0.0;
  float amp = 0.52;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    value += amp * noise(p);
    p = rot * p * 2.02 + vec2(1.7, 9.2);
    amp *= 0.48;
  }
  return value;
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
      float influence = exp(-d * 4.5) * tp.z;
      vec2 swirl = vec2(-diff.y, diff.x) * 0.75 + diff * 0.3;
      interactUv += swirl * influence * 0.34;
    }
  }

  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    if (float(i) < uRippleCount) {
      vec3 rp = uRipples[i];
      vec2 rpNorm = (rp.xy - 0.5) * vec2(aspect, 1.0);
      vec2 diff = p - rpNorm;
      float d = length(diff);
      float progress = rp.z;
      float radius = progress * 0.68;
      float ring = exp(-pow((d - radius) * 28.0, 2.0)) * (1.0 - progress);
      float innerRing = exp(-pow((d - radius * 0.62) * 34.0, 2.0)) * (1.0 - progress) * 0.55;
      vec2 dir = diff / max(d, 0.001);
      interactUv += dir * (ring + innerRing) * 0.042;
      rippleGlow += (ring * 0.32 + innerRing * 0.18);
    }
  }

  float t = uTime * 0.24;
  float shakeAmt = clamp(uShake, 0.0, 0.8);
  vec2 shakeSwirl = vec2(
    sin(p.y * 3.4 + t * 2.6),
    cos(p.x * 3.4 - t * 2.3)
  ) * shakeAmt * 0.16;

  vec2 baseCoord = p * 1.32 + uFlowOffset + uTilt * 0.22 + interactUv * 1.5;
  vec2 q = vec2(
    fbm3(baseCoord + t * 0.08 + shakeSwirl),
    fbm3(baseCoord + vec2(4.6, 1.8) - t * 0.06 - shakeSwirl)
  );
  vec2 r = vec2(
    fbm3(baseCoord + 1.85 * q + vec2(1.7, 8.4) + t * 0.09),
    fbm3(baseCoord + 1.85 * q + vec2(7.8, 2.6) - t * 0.07)
  );
  float f = fbm3(baseCoord + 1.45 * r);

  // Analytical satin silk highlight across thick viscous folds
  vec2 flowVec = normalize(r - q + vec2(0.001));
  vec2 lightDir = normalize(vec2(-0.5, 0.7) + uTilt * 0.45);
  float directional = pow(max(0.0, dot(flowVec, lightDir)), 2.2);
  float foldSheen = smoothstep(0.45, 0.92, f) * 0.35 + directional * 0.42;

  // Light mode: darker muted dusty-rose / velvet sakura backdrop so frosted white UI pops cleanly
  vec3 lightDeep = vec3(0.755, 0.545, 0.655);
  vec3 lightMid = vec3(0.845, 0.655, 0.750);
  vec3 lightWarm = vec3(0.895, 0.735, 0.805);
  vec3 lightSheen = vec3(0.950, 0.845, 0.895);

  vec3 lightCol = mix(lightDeep, lightMid, smoothstep(0.18, 0.64, f));
  lightCol = mix(lightCol, lightWarm, smoothstep(0.32, 0.85, q.x) * 0.58);
  lightCol = mix(lightCol, lightSheen, clamp(foldSheen * 0.52, 0.0, 0.65));
  lightCol += vec3(0.96, 0.88, 0.92) * (rippleGlow * 0.14);

  // Dark mode: deep velvet plum / wine-rose syrup
  vec3 darkDeep = vec3(0.062, 0.025, 0.055);
  vec3 darkMid = vec3(0.145, 0.052, 0.122);
  vec3 darkWarm = vec3(0.245, 0.085, 0.190);
  vec3 darkSheen = vec3(0.415, 0.185, 0.300);

  vec3 darkCol = mix(darkDeep, darkMid, smoothstep(0.18, 0.66, f));
  darkCol = mix(darkCol, darkWarm, smoothstep(0.30, 0.86, q.x) * 0.62);
  darkCol = mix(darkCol, darkSheen, clamp(foldSheen * 0.56, 0.0, 0.68));
  darkCol += vec3(0.88, 0.52, 0.70) * (rippleGlow * 0.16);

  vec3 color = mix(lightCol, darkCol, uDark);

  // Soft depth vignette around screen edges
  float vignette = 1.0 - dot(p * 0.5, p * 0.5) * 0.22;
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

function createParticles(width: number, height: number): ViscousParticle[] {
  const particles: ViscousParticle[] = [];
  for (let i = 0; i < PARTICLE_TOTAL; i++) {
    const kind: ParticleKind = i < DUST_COUNT ? 'dust' : 'sequin';
    const size =
      kind === 'dust'
        ? 0.9 + Math.random() * 0.7
        : 2.4 + Math.random() * 1.8;

    particles.push({
      kind,
      x: Math.random() * width,
      y: Math.random() * height,
      vx: 0,
      vy: 0,
      size,
      phase: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.65 + Math.random() * 1.15,
      flipPhase: Math.random() * Math.PI * 2,
      flipSpeed: 0.45 + Math.random() * 0.6,
      spinAngle: Math.random() * Math.PI * 2,
      spinSpeed: (Math.random() - 0.5) * 0.75,
      depth: kind === 'dust' ? 0.45 + Math.random() * 0.55 : 0.75 + Math.random() * 0.75,
      toneIndex: Math.floor(Math.random() * 4),
      shapeIndex: Math.floor(Math.random() * 3),
      baseAlpha: kind === 'dust' ? 0.16 + Math.random() * 0.24 : 0.16 + Math.random() * 0.16
    });
  }
  return particles;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function LiquidSakuraBackground({ isDark }: LiquidSakuraBackgroundProps) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const glCanvas = glCanvasRef.current;
    const fxCanvas = fxCanvasRef.current;
    if (!glCanvas || !fxCanvas) return;

    const fxCtx = fxCanvas.getContext('2d');
    if (!fxCtx) return;

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    let gl: WebGLRenderingContext | null = null;
    let program: WebGLProgram | null = null;
    try {
      gl = glCanvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'low-power'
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
    let glDpr = 0.65;
    let fxDpr = 1;
    const particles = createParticles(width, height);
    let downgraded = false;

    const resize = () => {
      const prevW = width;
      const prevH = height;
      width = window.innerWidth || 1;
      height = window.innerHeight || 1;

      const dpr = window.devicePixelRatio || 1;
      const isMobile =
        width < 768 || (window.matchMedia?.('(pointer: coarse)').matches ?? false);

      glDpr = downgraded
        ? 0.48
        : isMobile
          ? Math.min(Math.min(dpr, 1.0) * 0.65, 0.72)
          : Math.min(dpr * 0.75, 0.9);
      fxDpr = Math.min(dpr, 1.5);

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

    // Viscous physical tilt, inertia & shake state
    let targetTiltX = 0;
    let targetTiltY = 0;
    let smoothTiltX = 0;
    let smoothTiltY = 0;
    let baseBeta: number | null = null;
    let lastOrientationTs = 0;
    let flowVelX = 0;
    let flowVelY = 0;
    let flowX = 0;
    let flowY = 0;
    let shakeEnergy = 0;
    let darkBlend = isDarkRef.current ? 1 : 0;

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
        baseBeta = clamp(ev.beta, 20, 62);
      }

      // True physical roll without self-zeroing erosion
      const rawGamma = clamp(ev.gamma / 24, -1.15, 1.15);
      const rawBeta = clamp((ev.beta - (baseBeta ?? 42)) / 26, -1.15, 1.15);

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

      targetTiltX = clamp(dx, -1.15, 1.15);
      targetTiltY = clamp(dy, -1.15, 1.15);
    };

    const handleDeviceMotion = (ev: DeviceMotionEvent) => {
      const now = performance.now();

      const acc = ev.acceleration;
      if (acc && acc.x !== null && acc.y !== null && acc.z !== null) {
        const mag = Math.hypot(acc.x, acc.y, acc.z);
        if (mag > 6.0) {
          shakeEnergy = Math.min(0.8, shakeEnergy + (mag - 6.0) * 0.045);
        }
      }

      const grav = ev.accelerationIncludingGravity;
      if (grav && grav.x !== null && grav.y !== null && grav.z !== null) {
        if (hasGravitySample && (!acc || acc.x === null)) {
          const delta = Math.hypot(
            grav.x - lastGravityX,
            grav.y - lastGravityY,
            grav.z - lastGravityZ
          );
          if (delta > 6.0) {
            shakeEnergy = Math.min(0.8, shakeEnergy + (delta - 6.0) * 0.04);
          }
        }
        lastGravityX = grav.x;
        lastGravityY = grav.y;
        lastGravityZ = grav.z;
        hasGravitySample = true;

        if (now - lastOrientationTs > 350) {
          const gx = clamp(-grav.x / 6.5, -1.15, 1.15);
          const gy = clamp((grav.y - 4.5) / 6.5, -1.15, 1.15);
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
        const speed = Math.min(Math.hypot(vx, vy) * 20, 1.0);
        if (speed > 0.015) {
          trails.unshift({ x: nx, y: ny, bornAt: performance.now(), strength: speed });
          if (trails.length > MAX_TRAIL) trails.pop();
          pointerStirX += vx * 16;
          pointerStirY += -vy * 16;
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
        maxRadius: Math.min(width, height) * 0.22 + 80
      });
      if (ripples.length > MAX_RIPPLES) ripples.pop();

      if (ev.pointerType === 'touch') {
        const nx = ev.clientX / Math.max(width, 1);
        const ny = 1 - ev.clientY / Math.max(height, 1);
        trails.unshift({ x: nx, y: ny, bornAt: now, strength: 0.65 });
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
        grad.addColorStop(0, '#120710');
        grad.addColorStop(0.5, '#1F0B1A');
        grad.addColorStop(1, '#140811');
      } else {
        grad.addColorStop(0, '#D9A9BF');
        grad.addColorStop(0.5, '#E4B8CC');
        grad.addColorStop(1, '#CFA0B7');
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

      // Viscous inertia: slow heavy syrup smoothing & momentum damping
      const tiltLerp = Math.min(1, dt * 2.4);
      smoothTiltX += (targetTiltX - smoothTiltX) * tiltLerp;
      smoothTiltY += (targetTiltY - smoothTiltY) * tiltLerp;

      shakeEnergy *= Math.exp(-dt * 1.4);
      if (shakeEnergy < 0.003) shakeEnergy = 0;

      flowVelX += smoothTiltX * 0.48 * dt;
      flowVelY += -smoothTiltY * 0.48 * dt;
      const drag = Math.exp(-dt * 2.1);
      flowVelX *= drag;
      flowVelY *= drag;

      const velMag = Math.hypot(flowVelX, flowVelY);
      if (velMag > 0.28) {
        const scale = 0.28 / velMag;
        flowVelX *= scale;
        flowVelY *= scale;
      }

      flowX += (0.012 * motionScale + flowVelX) * dt;
      flowY += (0.009 * motionScale + flowVelY) * dt;

      const targetDark = isDarkRef.current ? 1 : 0;
      darkBlend += (targetDark - darkBlend) * Math.min(1, dt * 5);

      pointerStirX *= Math.exp(-dt * 3.2);
      pointerStirY *= Math.exp(-dt * 3.2);

      for (let i = trails.length - 1; i >= 0; i--) {
        if ((now - trails[i].bornAt) / 1000 > 1.2) trails.splice(i, 1);
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        if ((now - ripples[i].bornAt) / 1000 > 1.4) ripples.splice(i, 1);
      }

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
          const progress = clamp((now - ripples[i].bornAt) / 1400, 0, 1);
          rippleVecArray[i * 3] = ripples[i].x;
          rippleVecArray[i * 3 + 1] = 1 - ripples[i].y;
          rippleVecArray[i * 3 + 2] = progress;
        }
        gl.uniform1f(uRippleCountLoc, rCount);
        if (uRipplesLoc) gl.uniform3fv(uRipplesLoc, rippleVecArray);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // 2D Overlay: calm viscous embedded dust flecks + slow tumbling sequins + water ripples (ZERO shadowBlur)
      fxCtx.clearRect(0, 0, width, height);
      if (!gl || !program) {
        drawFallbackGradient();
      }

      const pointerScreenX = lastPointerX * width;
      const pointerScreenY = (1 - lastPointerY) * height;
      const dark = darkBlend > 0.5;
      const flowSpeed = Math.hypot(flowVelX, flowVelY);

      for (let i = 0; i < particles.length; i++) {
        if (downgraded && i % 5 < 2) continue;

        const p = particles[i];
        p.phase += p.twinkleSpeed * dt * motionScale;
        p.flipPhase += (p.flipSpeed + flowSpeed * 1.6 + shakeEnergy * 1.4) * dt * motionScale;
        p.spinAngle += (p.spinSpeed + smoothTiltX * 0.45) * dt * motionScale;

        // Viscous suspended drift: heavy drag, smooth slow flow (~42 px/s max gravity drift)
        const fluidFlowX = (flowVelX * 140 + smoothTiltX * 36) * p.depth;
        const fluidFlowY = (-flowVelY * 140 + smoothTiltY * 36) * p.depth;
        const driftX = (Math.sin(elapsed * 0.28 + p.phase) * 3.5 + 2.0) * motionScale;
        const driftY = (Math.cos(elapsed * 0.24 + p.phase) * 3.0 - 1.5) * motionScale;

        if (shakeEnergy > 0.03) {
          const turbAngle = p.phase + elapsed * 1.8;
          p.vx += Math.cos(turbAngle) * shakeEnergy * 42 * p.depth * dt;
          p.vy += Math.sin(turbAngle) * shakeEnergy * 42 * p.depth * dt;
        }

        if (hasPointer) {
          const dx = p.x - pointerScreenX;
          const dy = p.y - pointerScreenY;
          const distSq = dx * dx + dy * dy;
          if (distSq < 18000 && distSq > 4) {
            const factor = (1 - distSq / 18000) * 1.3;
            p.vx += pointerStirX * factor * dt * 16;
            p.vy += pointerStirY * factor * dt * 16;
          }
        }

        const pDrag = Math.exp(-dt * 3.0);
        p.vx *= pDrag;
        p.vy *= pDrag;
        p.x += (p.vx + fluidFlowX + driftX) * dt;
        p.y += (p.vy + fluidFlowY + driftY) * dt;

        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;
        if (p.y < -12) p.y = height + 12;
        if (p.y > height + 12) p.y = -12;

        if (p.kind === 'dust') {
          const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(p.phase));
          const alpha = clamp(p.baseAlpha * pulse, 0.08, 0.44);

          if (dark) {
            fxCtx.fillStyle =
              p.toneIndex === 0
                ? `rgba(253, 224, 236, ${alpha.toFixed(3)})`
                : p.toneIndex === 1
                  ? `rgba(247, 206, 178, ${alpha.toFixed(3)})`
                  : `rgba(236, 168, 202, ${alpha.toFixed(3)})`;
          } else {
            fxCtx.fillStyle =
              p.toneIndex === 0
                ? `rgba(255, 240, 246, ${alpha.toFixed(3)})`
                : p.toneIndex === 1
                  ? `rgba(252, 220, 196, ${alpha.toFixed(3)})`
                  : `rgba(244, 178, 206, ${alpha.toFixed(3)})`;
          }

          fxCtx.beginPath();
          fxCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          fxCtx.fill();
        } else {
          // 3D tumbling sequin: calm base body + gentle metallic glint up to 0.66
          const flipCos = Math.abs(Math.cos(p.flipPhase));
          const glint = Math.pow(flipCos, 4);
          const scaleX = Math.max(0.18, flipCos);
          const alpha = clamp(p.baseAlpha + glint * 0.34, 0.16, 0.66);

          fxCtx.save();
          fxCtx.translate(p.x, p.y);
          fxCtx.rotate(p.spinAngle);
          fxCtx.scale(scaleX, 1);

          if (dark) {
            fxCtx.fillStyle =
              glint > 0.72
                ? `rgba(255, 232, 242, ${alpha.toFixed(3)})`
                : p.toneIndex % 2 === 0
                  ? `rgba(240, 165, 205, ${alpha.toFixed(3)})`
                  : `rgba(242, 202, 168, ${alpha.toFixed(3)})`;
          } else {
            fxCtx.fillStyle =
              glint > 0.72
                ? `rgba(255, 246, 250, ${alpha.toFixed(3)})`
                : p.toneIndex % 2 === 0
                  ? `rgba(248, 204, 226, ${alpha.toFixed(3)})`
                  : `rgba(250, 218, 186, ${alpha.toFixed(3)})`;
          }

          const r = p.size;
          if (p.shapeIndex === 0) {
            fxCtx.beginPath();
            fxCtx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
            fxCtx.fill();
          } else if (p.shapeIndex === 1) {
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
            fxCtx.beginPath();
            fxCtx.moveTo(0, -r * 1.12);
            fxCtx.lineTo(r * 0.8, 0);
            fxCtx.lineTo(0, r * 1.12);
            fxCtx.lineTo(-r * 0.8, 0);
            fxCtx.closePath();
            fxCtx.fill();
          }
          fxCtx.restore();
        }
      }

      // Subtle concentric water ripples on click/tap
      for (let i = 0; i < ripples.length; i++) {
        const rp = ripples[i];
        const progress = clamp((now - rp.bornAt) / 1400, 0, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const radius = eased * rp.maxRadius;
        const alpha = (1 - progress) * (dark ? 0.28 : 0.34);

        fxCtx.save();
        fxCtx.strokeStyle = dark
          ? `rgba(244, 168, 206, ${alpha.toFixed(3)})`
          : `rgba(255, 242, 248, ${alpha.toFixed(3)})`;
        fxCtx.lineWidth = 1.5 * (1 - progress * 0.5);
        fxCtx.beginPath();
        fxCtx.arc(rp.x * width, rp.y * height, radius, 0, Math.PI * 2);
        fxCtx.stroke();

        if (progress > 0.14) {
          const innerAlpha = alpha * 0.5;
          fxCtx.strokeStyle = dark
            ? `rgba(249, 200, 224, ${innerAlpha.toFixed(3)})`
            : `rgba(252, 220, 234, ${innerAlpha.toFixed(3)})`;
          fxCtx.lineWidth = 1.0;
          fxCtx.beginPath();
          fxCtx.arc(rp.x * width, rp.y * height, radius * 0.62, 0, Math.PI * 2);
          fxCtx.stroke();
        }
        fxCtx.restore();
      }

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
      className={`fixed inset-0 pointer-events-none overflow-hidden select-none z-0 transition-opacity duration-500 ease-out ${
        mounted ? 'opacity-100' : 'opacity-0'
      }`}
      aria-hidden="true"
    >
      <canvas ref={glCanvasRef} className="absolute inset-0 w-full h-full block" />
      <canvas ref={fxCanvasRef} className="absolute inset-0 w-full h-full block" />
    </div>
  );
}

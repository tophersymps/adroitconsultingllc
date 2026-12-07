/**
 * SeasonalEffects — lightweight full-viewport <canvas> overlay rendering
 * date-based ambient effects (Winter crystalline snow, Spring blossom petals,
 * Autumn falling leaves) with bottom accumulation, cursor wake, and scroll
 * parallax physics.
 */

"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useThemeContext } from "@/components/Theme/ThemeProvider";
import {
  calcMaskVisibility,
  collectSeasonalMaskZones,
  type SeasonalMaskZones,
} from "@/lib/seasonal-mask";
import { useFeatureEnabled } from "@/lib/hooks/useFeatureFlags";
import {
  getActiveSeasonSnapshot,
  getSeasonalIntensity,
  readReducedMotion,
  readSeasonalEnabled,
  subscribeActiveSeason,
  subscribeReducedMotion,
  subscribeSeasonalEnabled,
  type Season,
  type SeasonalIntensity,
} from "@/lib/seasonal";

const NO_SUBSCRIBE = () => () => {};
const SNOW_BIN_WIDTH = 10;
const CURSOR_RADIUS = 120;
const SETTLED_LIFETIME_SEC = 30;

const PARTICLE_PALETTES: Record<
  Season,
  { light: string[]; dark: string[] }
> = {
  winter: {
    light: ["78, 122, 174", "96, 140, 188", "114, 136, 162"],
    dark: ["248, 252, 255", "219, 234, 254", "226, 232, 240"],
  },
  spring: {
    light: ["225, 138, 160", "238, 165, 182", "244, 188, 198"],
    dark: ["249, 168, 190", "253, 200, 214", "244, 143, 177"],
  },
  autumn: {
    light: ["184, 74, 36", "202, 112, 34", "156, 56, 40", "186, 138, 38"],
    dark: ["234, 112, 68", "245, 158, 56", "220, 92, 66", "234, 179, 64"],
  },
};

interface Particle {
  x: number;
  y: number;
  depth: number;
  size: number;
  crystal: boolean;
  vx: number;
  vy: number;
  baseVx: number;
  baseVy: number;
  alpha: number;
  phase: number;
  swayAmp: number;
  swaySpeed: number;
  angle: number;
  spin: number;
  tumble: number;
  tumbleSpeed: number;
  paletteIndex: number;
}

interface SettledParticle {
  x: number;
  yOffset: number;
  size: number;
  angle: number;
  scaleY: number;
  alpha: number;
  age: number;
  paletteIndex: number;
}

interface PointerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  active: boolean;
}

function calcParticleCount(width: number, intensity: SeasonalIntensity): number {
  const full = Math.max(24, Math.min(54, Math.round(width / 30)));
  return intensity === "subtle" ? Math.max(10, Math.round(full * 0.45)) : full;
}

function createParticle(
  season: Season,
  width: number,
  height: number,
  paletteLen: number,
  randomY: boolean,
): Particle {
  const depth = 0.35 + Math.random() * 0.65;
  const paletteIndex = Math.floor(Math.random() * paletteLen);
  const startY = randomY ? Math.random() * height : -18 - Math.random() * 24;

  if (season === "winter") {
    const crystal = depth > 0.56 && Math.random() < 0.72;
    const baseVx = (Math.random() - 0.5) * 8;
    const baseVy = 20 + depth * 32;
    return {
      x: Math.random() * width,
      y: startY,
      depth,
      size: crystal ? 4.5 + depth * 4 : 1.6 + depth * 2.4,
      crystal,
      vx: baseVx,
      vy: baseVy,
      baseVx,
      baseVy,
      alpha: crystal ? 0.46 + depth * 0.38 : 0.3 + depth * 0.42,
      phase: Math.random() * Math.PI * 2,
      swayAmp: 12 + Math.random() * 18,
      swaySpeed: 0.55 + Math.random() * 0.65,
      angle: Math.random() * Math.PI * 2,
      spin: crystal ? (Math.random() - 0.5) * 0.55 : 0,
      tumble: 0,
      tumbleSpeed: 0,
      paletteIndex,
    };
  }

  if (season === "spring") {
    const baseVx = 8 + Math.random() * 14;
    const baseVy = 20 + depth * 24;
    return {
      x: Math.random() * width,
      y: startY,
      depth,
      size: 4 + depth * 3.8,
      crystal: false,
      vx: baseVx,
      vy: baseVy,
      baseVx,
      baseVy,
      alpha: 0.36 + depth * 0.38,
      phase: Math.random() * Math.PI * 2,
      swayAmp: 18 + Math.random() * 22,
      swaySpeed: 0.7 + Math.random() * 0.7,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.1,
      tumble: Math.random() * Math.PI * 2,
      tumbleSpeed: 1.1 + Math.random() * 1.2,
      paletteIndex,
    };
  }

  // autumn
  const baseVx = (Math.random() - 0.4) * 16;
  const baseVy = 24 + depth * 26;
  return {
    x: Math.random() * width,
    y: startY,
    depth,
    size: 5 + depth * 4.5,
    crystal: false,
    vx: baseVx,
    vy: baseVy,
    baseVx,
    baseVy,
    alpha: 0.38 + depth * 0.4,
    phase: Math.random() * Math.PI * 2,
    swayAmp: 22 + Math.random() * 24,
    swaySpeed: 0.75 + Math.random() * 0.65,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 1.4,
    tumble: Math.random() * Math.PI * 2,
    tumbleSpeed: 0.8 + Math.random() * 0.9,
    paletteIndex,
  };
}

function buildSnowBins(
  width: number,
  intensity: SeasonalIntensity,
  prevBins?: Float32Array,
): Float32Array {
  const count = Math.max(4, Math.ceil(width / SNOW_BIN_WIDTH) + 1);
  const bins = new Float32Array(count);
  if (prevBins && prevBins.length > 0) {
    for (let i = 0; i < count; i++) {
      const srcIdx = Math.min(
        prevBins.length - 1,
        Math.round((i / Math.max(1, count - 1)) * (prevBins.length - 1)),
      );
      bins[i] = prevBins[srcIdx];
    }
    return bins;
  }

  const baseScale = intensity === "subtle" ? 0.42 : 1;
  for (let i = 0; i < count; i++) {
    const wave =
      10.5 +
      Math.sin(i * 0.14) * 3.1 +
      Math.cos(i * 0.31 + 1.1) * 1.6;
    bins[i] = Math.max(3, wave * baseScale);
  }
  return bins;
}

function getDriftAt(bins: Float32Array, x: number, width: number): number {
  if (bins.length === 0 || width <= 0) return 0;
  const fIdx = Math.max(
    0,
    Math.min(bins.length - 1, (x / width) * (bins.length - 1)),
  );
  const i0 = Math.floor(fIdx);
  const i1 = Math.min(bins.length - 1, i0 + 1);
  const frac = fIdx - i0;
  return bins[i0] * (1 - frac) + bins[i1] * frac;
}

function depositSnow(
  bins: Float32Array,
  x: number,
  width: number,
  amount: number,
  maxDrift: number,
): void {
  if (bins.length === 0 || width <= 0) return;
  const idx = Math.max(
    0,
    Math.min(bins.length - 1, Math.round((x / width) * (bins.length - 1))),
  );
  const weights = [
    [-2, 0.1],
    [-1, 0.22],
    [0, 0.36],
    [1, 0.22],
    [2, 0.1],
  ] as const;
  for (const [offset, weight] of weights) {
    const target = idx + offset;
    if (target >= 0 && target < bins.length) {
      bins[target] = Math.min(maxDrift, bins[target] + amount * weight);
    }
  }
}

function smoothSnowBins(bins: Float32Array): void {
  if (bins.length < 3) return;
  for (let i = 1; i < bins.length - 1; i++) {
    bins[i] = bins[i - 1] * 0.08 + bins[i] * 0.84 + bins[i + 1] * 0.08;
  }
}

function drawCrystalFlake(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  color: string,
  alpha: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = `rgba(${color}, ${alpha})`;
  ctx.fillStyle = `rgba(${color}, ${alpha * 0.85})`;
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(0.85, size * 0.14);

  const branchMid = size * 0.58;
  const barbLen = size * 0.3;

  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const theta = (i * Math.PI) / 3;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    ctx.moveTo(0, 0);
    ctx.lineTo(cos * size, sin * size);

    const mx = cos * branchMid;
    const my = sin * branchMid;
    const a1 = theta - 0.58;
    const a2 = theta + 0.58;
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + Math.cos(a1) * barbLen, my + Math.sin(a1) * barbLen);
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + Math.cos(a2) * barbLen, my + Math.sin(a2) * barbLen);
  }
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.9, size * 0.15), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPetalOrLeaf(
  ctx: CanvasRenderingContext2D,
  season: "spring" | "autumn",
  x: number,
  y: number,
  size: number,
  angle: number,
  scaleY: number,
  color: string,
  alpha: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(1, scaleY);
  ctx.fillStyle = `rgba(${color}, ${alpha})`;

  if (season === "spring") {
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.bezierCurveTo(
      size * 0.9,
      -size * 0.6,
      size * 0.8,
      size * 0.6,
      0,
      size,
    );
    ctx.bezierCurveTo(
      -size * 0.8,
      size * 0.6,
      -size * 0.9,
      -size * 0.6,
      0,
      -size,
    );
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.bezierCurveTo(
      size * 0.85,
      -size * 0.35,
      size * 0.75,
      size * 0.55,
      0,
      size,
    );
    ctx.bezierCurveTo(
      -size * 0.75,
      size * 0.55,
      -size * 0.85,
      -size * 0.35,
      0,
      -size,
    );
    ctx.fill();

    ctx.strokeStyle = `rgba(${color}, ${Math.min(1, alpha * 1.2)})`;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.75);
    ctx.lineTo(0, size * 0.85);
    ctx.stroke();
  }

  ctx.restore();
}

function traceDriftPath(
  ctx: CanvasRenderingContext2D,
  bins: Float32Array,
  width: number,
  height: number,
  sampleHeight: (binValue: number, index: number) => number,
): void {
  const step = width / (bins.length - 1);
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, height - sampleHeight(bins[0], 0));

  for (let i = 0; i < bins.length - 1; i++) {
    const x0 = i * step;
    const y0 = height - sampleHeight(bins[i], i);
    const x1 = (i + 1) * step;
    const y1 = height - sampleHeight(bins[i + 1], i + 1);
    ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
  }

  const lastIdx = bins.length - 1;
  ctx.lineTo(width, height - sampleHeight(bins[lastIdx], lastIdx));
  ctx.lineTo(width, height);
  ctx.closePath();
}

function drawSnowdrift(
  ctx: CanvasRenderingContext2D,
  bins: Float32Array,
  width: number,
  height: number,
  resolvedDark: boolean,
  opacityScale: number,
): void {
  if (bins.length < 2) return;

  let peak = 0;
  for (let i = 0; i < bins.length; i++) {
    if (bins[i] > peak) peak = bins[i];
  }
  if (peak < 0.4) return;

  ctx.save();

  // Subtle back ridge for layered depth
  traceDriftPath(
    ctx,
    bins,
    width,
    height,
    (v, idx) => v * 0.72 + 2.5 + Math.sin(idx * 0.21 + 2.2) * 2.2,
  );
  ctx.fillStyle = resolvedDark
    ? `rgba(203, 224, 248, ${0.26 * opacityScale})`
    : `rgba(176, 204, 232, ${0.42 * opacityScale})`;
  ctx.fill();

  // Main frosty foreground drift with crisp crest highlight
  traceDriftPath(ctx, bins, width, height, (v) => v);
  if (!resolvedDark) {
    ctx.shadowColor = `rgba(71, 108, 152, ${0.24 * opacityScale})`;
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = -1;
  }

  const grad = ctx.createLinearGradient(0, height - peak - 3, 0, height);
  if (resolvedDark) {
    grad.addColorStop(0, `rgba(244, 249, 255, ${0.78 * opacityScale})`);
    grad.addColorStop(1, `rgba(203, 224, 248, ${0.56 * opacityScale})`);
  } else {
    grad.addColorStop(0, `rgba(236, 245, 254, ${0.92 * opacityScale})`);
    grad.addColorStop(1, `rgba(196, 218, 242, ${0.78 * opacityScale})`);
  }
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = resolvedDark
    ? `rgba(255, 255, 255, ${0.88 * opacityScale})`
    : `rgba(116, 152, 196, ${0.58 * opacityScale})`;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

export default function SeasonalEffects() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const zonesRef = useRef<SeasonalMaskZones>({ heroRects: [], maskRects: [] });
  const { resolvedDark } = useThemeContext();
  const seasonalFeatureEnabled = useFeatureEnabled("seasonal_effects");
  const pathname = usePathname() ?? "/";
  const intensity = getSeasonalIntensity(pathname);

  const hydrated = useSyncExternalStore(
    NO_SUBSCRIBE,
    () => true,
    () => false,
  );
  const enabled = useSyncExternalStore(
    subscribeSeasonalEnabled,
    readSeasonalEnabled,
    () => false,
  );
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    readReducedMotion,
    () => true,
  );
  const activeSeason = useSyncExternalStore(
    subscribeActiveSeason,
    getActiveSeasonSnapshot,
    () => null,
  );

  const shouldRender =
    hydrated &&
    seasonalFeatureEnabled &&
    enabled &&
    !prefersReducedMotion &&
    intensity !== "off" &&
    activeSeason !== null;

  useEffect(() => {
    if (!shouldRender) {
      zonesRef.current = { heroRects: [], maskRects: [] };
      return;
    }

    let measureRaf = 0;
    const measureZones = () => {
      zonesRef.current = collectSeasonalMaskZones(
        document,
        window.scrollX,
        window.scrollY,
      );
    };
    const scheduleMeasure = () => {
      if (measureRaf) return;
      measureRaf = window.requestAnimationFrame(() => {
        measureRaf = 0;
        measureZones();
      });
    };

    measureZones();
    scheduleMeasure();
    window.addEventListener("resize", scheduleMeasure, { passive: true });

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(scheduleMeasure);
      const target = document.querySelector("main") ?? document.body;
      if (target) observer.observe(target);
    }

    return () => {
      if (measureRaf) window.cancelAnimationFrame(measureRaf);
      window.removeEventListener("resize", scheduleMeasure);
      observer?.disconnect();
    };
  }, [shouldRender, pathname]);

  useEffect(() => {
    if (!shouldRender || !activeSeason) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const palette =
      PARTICLE_PALETTES[activeSeason][resolvedDark ? "dark" : "light"];
    const opacityScale = intensity === "subtle" ? 0.55 : 1;
    const maxDrift = intensity === "subtle" ? 14 : 38;
    const maxSettled = intensity === "subtle" ? 18 : 48;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const targetCount = calcParticleCount(width, intensity);
    const particles: Particle[] = Array.from({ length: targetCount }, () =>
      createParticle(activeSeason, width, height, palette.length, true),
    );

    let snowBins =
      activeSeason === "winter"
        ? buildSnowBins(width, intensity)
        : new Float32Array(0);

    const settled: SettledParticle[] = [];
    if (activeSeason !== "winter") {
      const seedCount = intensity === "subtle" ? 3 : 8;
      for (let i = 0; i < seedCount; i++) {
        settled.push({
          x: Math.random() * width,
          yOffset: 2 + Math.random() * 9,
          size: 4.5 + Math.random() * 3.5,
          angle: Math.random() * Math.PI * 2,
          scaleY: activeSeason === "spring" ? 0.68 : 0.9,
          alpha: 0.45 + Math.random() * 0.25,
          age: Math.random() * 8,
          paletteIndex: Math.floor(Math.random() * palette.length),
        });
      }
    }

    const pointer: PointerState = { x: 0, y: 0, vx: 0, vy: 0, active: false };
    let lastPointerTime = performance.now();
    let scrollVel = 0;
    let lastScrollY = window.scrollY;
    let lastScrollTime = performance.now();
    let elapsed = 0;
    let smoothCounter = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      const dtSec = Math.max(0.008, (now - lastPointerTime) / 1000);
      if (pointer.active) {
        const instantVx = Math.max(
          -650,
          Math.min(650, (e.clientX - pointer.x) / dtSec),
        );
        const instantVy = Math.max(
          -650,
          Math.min(650, (e.clientY - pointer.y) / dtSec),
        );
        pointer.vx = pointer.vx * 0.45 + instantVx * 0.55;
        pointer.vy = pointer.vy * 0.45 + instantVy * 0.55;
      }
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
      lastPointerTime = now;
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    const handleScroll = () => {
      const now = performance.now();
      const dy = window.scrollY - lastScrollY;
      const dtSec = Math.max(0.012, (now - lastScrollTime) / 1000);
      lastScrollY = window.scrollY;
      lastScrollTime = now;
      const instant = Math.max(-450, Math.min(450, dy / dtSec));
      scrollVel = Math.max(-450, Math.min(450, scrollVel * 0.4 + instant * 0.6));
    };

    const handleResize = () => {
      resize();
      const nextCount = calcParticleCount(width, intensity);
      while (particles.length < nextCount) {
        particles.push(
          createParticle(activeSeason, width, height, palette.length, true),
        );
      }
      if (particles.length > nextCount) {
        particles.length = nextCount;
      }
      if (activeSeason === "winter") {
        snowBins = buildSnowBins(width, intensity, snowBins);
      }
    };

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      if (document.visibilityState === "hidden") {
        rafId = 0;
        return;
      }
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      const windWave =
        Math.sin(elapsed * 0.28) * 14 + Math.sin(elapsed * 0.71) * 6;
      const pointerSpeed = Math.hypot(pointer.vx, pointer.vy);
      const pointerDecayed = Math.exp(-dt * 4);
      pointer.vx *= pointerDecayed;
      pointer.vy *= pointerDecayed;

      const scrollStep = scrollVel;
      scrollVel *= Math.exp(-dt * 5.5);
      const scrollX = window.scrollX;
      const scrollY = window.scrollY;
      const zones = zonesRef.current;

      ctx.clearRect(0, 0, width, height);

      // Update settled petals/leaves (age fade + cursor/scroll lift back into flight)
      if (activeSeason !== "winter") {
        for (let i = settled.length - 1; i >= 0; i--) {
          const item = settled[i];
          item.age += dt;
          if (item.age >= SETTLED_LIFETIME_SEC) {
            settled.splice(i, 1);
            continue;
          }

          const itemY = height - item.yOffset;
          const cursorNear =
            pointer.active &&
            Math.hypot(pointer.x - item.x, pointer.y - itemY) < 90 &&
            pointerSpeed > 24;
          const briskScrollLift =
            Math.abs(scrollStep) > 190 && Math.random() < dt * 3;

          if (cursorNear || briskScrollLift) {
            settled.splice(i, 1);
            if (particles.length < targetCount + 10) {
              const p = createParticle(
                activeSeason,
                width,
                height,
                palette.length,
                false,
              );
              p.x = item.x;
              p.y = itemY - 2;
              p.size = item.size;
              p.angle = item.angle;
              p.paletteIndex = item.paletteIndex;
              p.vx = cursorNear
                ? pointer.vx * 0.25 + (item.x - pointer.x) * 1.1
                : (Math.random() - 0.5) * 40;
              p.vy = -45 - Math.random() * 45;
              p.spin = (Math.random() - 0.5) * 3.2;
              particles.push(p);
            }
          }
        }
      } else if (pointer.active && pointer.y > height - maxDrift - 46 && pointerSpeed > 28) {
        // Cursor sweep along the bottom carves snow and kicks up light spray wisps
        const centerIdx = Math.round(
          (pointer.x / Math.max(1, width)) * (snowBins.length - 1),
        );
        for (let offset = -4; offset <= 4; offset++) {
          const idx = centerIdx + offset;
          if (idx >= 0 && idx < snowBins.length) {
            const falloff = 1 - Math.abs(offset) / 5;
            snowBins[idx] = Math.max(1, snowBins[idx] - 2.4 * falloff * dt * 10);
          }
        }

        const sprayCount = Math.min(2, targetCount + 12 - particles.length);
        for (let s = 0; s < sprayCount; s++) {
          const wisp = createParticle(
            "winter",
            width,
            height,
            palette.length,
            false,
          );
          wisp.x = pointer.x + (Math.random() - 0.5) * 32;
          wisp.y = height - getDriftAt(snowBins, wisp.x, width) - 3;
          wisp.vx = pointer.vx * 0.35 + (Math.random() - 0.5) * 55;
          wisp.vy = -55 - Math.random() * 55;
          particles.push(wisp);
        }
      }

      // Update & draw active particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.phase += p.swaySpeed * dt;
        p.tumble += p.tumbleSpeed * dt;

        // Relax transient cursor wake velocities back toward natural drift
        p.vx += (p.baseVx - p.vx) * Math.min(1, dt * 2.2);
        p.vy += (p.baseVy - p.vy) * Math.min(1, dt * 2.2);

        let spinRate = p.spin;

        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < CURSOR_RADIUS) {
            const strength = 1 - dist / CURSOR_RADIUS;
            const nx = dist > 1 ? dx / dist : 0;
            const ny = dist > 1 ? dy / dist : -1;
            const depthBoost = 0.45 + p.depth * 0.75;
            p.vx +=
              (nx * 145 + pointer.vx * 0.32) * strength * depthBoost * dt * 3;
            p.vy +=
              (ny * 95 + pointer.vy * 0.24) * strength * depthBoost * dt * 3;
            spinRate +=
              Math.sign(pointer.vx || nx || 1) * strength * 2.4;
          }
        }

        p.angle += spinRate * dt;
        p.x +=
          (p.vx + (windWave + Math.sin(p.phase) * p.swayAmp) * (0.6 + p.depth * 0.5)) *
          dt;
        p.y +=
          p.vy * dt -
          scrollStep * (0.14 + p.depth * 0.36) * dt;

        const pad = 28;
        if (p.x > width + pad) p.x = -pad;
        else if (p.x < -pad) p.x = width + pad;
        if (p.y < -height * 0.25) {
          p.y = height - 20;
        }

        const groundY =
          activeSeason === "winter"
            ? height - getDriftAt(snowBins, p.x, width)
            : height - 4;

        if (p.y >= groundY) {
          if (activeSeason === "winter") {
            depositSnow(
              snowBins,
              p.x,
              width,
              p.crystal ? 2.2 : 1.4,
              maxDrift,
            );
          } else if (particles.length <= targetCount) {
            if (settled.length >= maxSettled) {
              settled.shift();
            }
            settled.push({
              x: p.x,
              yOffset: 2 + Math.random() * 8,
              size: p.size,
              angle: p.angle,
              scaleY:
                activeSeason === "spring"
                  ? 0.55 + 0.35 * Math.abs(Math.cos(p.tumble))
                  : 0.85,
              alpha: p.alpha * 0.88,
              age: 0,
              paletteIndex: p.paletteIndex,
            });
          }

          if (particles.length > targetCount) {
            particles.splice(i, 1);
            continue;
          }
          const replacement = createParticle(
            activeSeason,
            width,
            height,
            palette.length,
            false,
          );
          particles[i] = replacement;
          continue;
        }

        const maskVisibility = calcMaskVisibility(
          p.x + scrollX,
          p.y + scrollY,
          zones,
        );
        if (maskVisibility <= 0.01) {
          continue;
        }

        const color = palette[p.paletteIndex % palette.length];
        const alpha = p.alpha * opacityScale * maskVisibility;

        if (activeSeason === "winter") {
          if (p.crystal) {
            drawCrystalFlake(ctx, p.x, p.y, p.size, p.angle, color, alpha);
          } else {
            const radius = p.size * 1.9;
            const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
            grad.addColorStop(0, `rgba(${color}, ${alpha})`);
            grad.addColorStop(0.55, `rgba(${color}, ${alpha * 0.45})`);
            grad.addColorStop(1, `rgba(${color}, 0)`);
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          const scaleY =
            activeSeason === "spring"
              ? 0.45 + 0.55 * Math.abs(Math.cos(p.tumble))
              : 1;
          drawPetalOrLeaf(
            ctx,
            activeSeason,
            p.x,
            p.y,
            p.size,
            p.angle,
            scaleY,
            color,
            alpha,
          );
        }
      }

      // Draw bottom accumulation
      if (activeSeason === "winter") {
        smoothCounter = (smoothCounter + 1) % 24;
        if (smoothCounter === 0) smoothSnowBins(snowBins);
        drawSnowdrift(ctx, snowBins, width, height, resolvedDark, opacityScale);
      } else {
        for (const item of settled) {
          const fade = Math.max(
            0,
            1 - Math.max(0, item.age - (SETTLED_LIFETIME_SEC - 6)) / 6,
          );
          if (fade <= 0) continue;
          const color = palette[item.paletteIndex % palette.length];
          drawPetalOrLeaf(
            ctx,
            activeSeason,
            item.x,
            height - item.yOffset,
            item.size,
            item.angle,
            item.scaleY,
            color,
            item.alpha * fade * opacityScale,
          );
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId || document.visibilityState === "hidden") return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        startLoop();
      }
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerleave", handlePointerLeave);
    window.addEventListener("scroll", handleScroll, { passive: true });
    document.addEventListener("visibilitychange", handleVisibility);
    startLoop();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [shouldRender, activeSeason, resolvedDark, intensity]);

  if (!shouldRender || !activeSeason) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-season={activeSeason}
      data-intensity={intensity}
      className="fixed inset-0 pointer-events-none z-30 print:hidden"
    />
  );
}

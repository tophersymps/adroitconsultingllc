/**
 * SeasonalEffects — lightweight full-viewport <canvas> overlay rendering
 * date-based ambient effects (Winter snow, Spring petals, Summer fireflies,
 * Autumn leaves) with light/dark theme adaptation and reading-route scaling.
 */

"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useThemeContext } from "@/components/Theme/ThemeProvider";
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

interface PaletteEntry {
  color: string;
  glow?: string;
}

const PARTICLE_PALETTES: Record<
  Season,
  { light: PaletteEntry[]; dark: PaletteEntry[] }
> = {
  winter: {
    light: [
      { color: "71, 115, 165" },
      { color: "92, 134, 180" },
      { color: "108, 128, 152" },
    ],
    dark: [
      { color: "248, 252, 255" },
      { color: "219, 234, 254" },
      { color: "226, 232, 240" },
    ],
  },
  spring: {
    light: [
      { color: "225, 138, 160" },
      { color: "238, 165, 182" },
      { color: "244, 188, 198" },
    ],
    dark: [
      { color: "249, 168, 190" },
      { color: "253, 200, 214" },
      { color: "244, 143, 177" },
    ],
  },
  summer: {
    light: [
      { color: "217, 158, 38", glow: "245, 196, 81" },
      { color: "186, 145, 42", glow: "234, 179, 8" },
      { color: "132, 165, 62", glow: "190, 218, 96" },
    ],
    dark: [
      { color: "253, 224, 71", glow: "250, 204, 21" },
      { color: "251, 191, 36", glow: "245, 158, 11" },
      { color: "190, 242, 100", glow: "163, 230, 53" },
    ],
  },
  autumn: {
    light: [
      { color: "184, 74, 36" },
      { color: "202, 112, 34" },
      { color: "156, 56, 40" },
      { color: "186, 138, 38" },
    ],
    dark: [
      { color: "234, 112, 68" },
      { color: "245, 158, 56" },
      { color: "220, 92, 66" },
      { color: "234, 179, 64" },
    ],
  },
};

interface Particle {
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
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

function calcParticleCount(width: number, intensity: SeasonalIntensity): number {
  const full = Math.max(22, Math.min(52, Math.round(width / 32)));
  return intensity === "subtle" ? Math.max(10, Math.round(full * 0.45)) : full;
}

function createParticle(
  season: Season,
  width: number,
  height: number,
  paletteLen: number,
  randomY: boolean,
): Particle {
  const depth = 0.35 + Math.random() * 0.65; // 0.35..1.0 parallax weight
  const paletteIndex = Math.floor(Math.random() * paletteLen);
  const startY = randomY
    ? Math.random() * height
    : season === "summer"
      ? height + 16
      : -16 - Math.random() * 24;

  if (season === "winter") {
    return {
      x: Math.random() * width,
      y: startY,
      size: 1.4 + depth * 2.4,
      vx: (Math.random() - 0.5) * 10,
      vy: 18 + depth * 30,
      alpha: 0.32 + depth * 0.45,
      phase: Math.random() * Math.PI * 2,
      swayAmp: 12 + Math.random() * 18,
      swaySpeed: 0.55 + Math.random() * 0.65,
      angle: 0,
      spin: 0,
      tumble: 0,
      tumbleSpeed: 0,
      paletteIndex,
    };
  }

  if (season === "spring") {
    return {
      x: Math.random() * width,
      y: startY,
      size: 4 + depth * 3.8,
      vx: 8 + Math.random() * 14,
      vy: 20 + depth * 24,
      alpha: 0.34 + depth * 0.38,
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

  if (season === "summer") {
    return {
      x: Math.random() * width,
      y: startY,
      size: 2.2 + depth * 2.8,
      vx: (Math.random() - 0.5) * 14,
      vy: -(6 + depth * 12),
      alpha: 0.38 + depth * 0.44,
      phase: Math.random() * Math.PI * 2,
      swayAmp: 14 + Math.random() * 20,
      swaySpeed: 0.45 + Math.random() * 0.6,
      angle: 0,
      spin: 0,
      tumble: Math.random() * Math.PI * 2,
      tumbleSpeed: 1.2 + Math.random() * 1.5,
      paletteIndex,
    };
  }

  // autumn
  return {
    x: Math.random() * width,
    y: startY,
    size: 5 + depth * 4.5,
    vx: (Math.random() - 0.4) * 16,
    vy: 24 + depth * 26,
    alpha: 0.36 + depth * 0.4,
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

function stepAndDrawParticle(
  ctx: CanvasRenderingContext2D,
  p: Particle,
  season: Season,
  palette: PaletteEntry[],
  opacityScale: number,
  dt: number,
  width: number,
  height: number,
): void {
  p.phase += p.swaySpeed * dt;
  p.angle += p.spin * dt;
  p.tumble += p.tumbleSpeed * dt;

  p.x += (p.vx + Math.sin(p.phase) * p.swayAmp) * dt;
  p.y += p.vy * dt;

  const pad = 28;
  if (p.x > width + pad) p.x = -pad;
  else if (p.x < -pad) p.x = width + pad;

  if (season === "summer") {
    if (p.y < -pad) {
      p.y = height + pad;
      p.x = Math.random() * width;
    }
  } else if (p.y > height + pad) {
    p.y = -pad;
    p.x = Math.random() * width;
  }

  const entry = palette[p.paletteIndex % palette.length];
  const alpha = p.alpha * opacityScale;

  if (season === "winter") {
    if (p.size > 2.6) {
      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 1.8);
      grad.addColorStop(0, `rgba(${entry.color}, ${alpha})`);
      grad.addColorStop(0.55, `rgba(${entry.color}, ${alpha * 0.5})`);
      grad.addColorStop(1, `rgba(${entry.color}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(${entry.color}, ${alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (season === "summer") {
    const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(p.tumble));
    const glowRgb = entry.glow ?? entry.color;
    const radius = p.size * 3.2;
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
    grad.addColorStop(0, `rgba(${entry.color}, ${alpha * pulse})`);
    grad.addColorStop(0.35, `rgba(${glowRgb}, ${alpha * 0.45 * pulse})`);
    grad.addColorStop(1, `rgba(${glowRgb}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  const scaleY = season === "spring" ? 0.45 + 0.55 * Math.abs(Math.cos(p.tumble)) : 1;
  ctx.scale(1, scaleY);
  ctx.fillStyle = `rgba(${entry.color}, ${alpha})`;

  if (season === "spring") {
    const s = p.size;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.9, -s * 0.6, s * 0.8, s * 0.6, 0, s);
    ctx.bezierCurveTo(-s * 0.8, s * 0.6, -s * 0.9, -s * 0.6, 0, -s);
    ctx.fill();
  } else {
    // autumn leaf + faint midrib
    const s = p.size;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.85, -s * 0.35, s * 0.75, s * 0.55, 0, s);
    ctx.bezierCurveTo(-s * 0.75, s * 0.55, -s * 0.85, -s * 0.35, 0, -s);
    ctx.fill();

    ctx.strokeStyle = `rgba(${entry.color}, ${Math.min(1, alpha * 1.2)})`;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.75);
    ctx.lineTo(0, s * 0.85);
    ctx.stroke();
  }

  ctx.restore();
}

export default function SeasonalEffects() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { resolvedDark } = useThemeContext();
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
    enabled &&
    !prefersReducedMotion &&
    intensity !== "off" &&
    activeSeason !== null;

  useEffect(() => {
    if (!shouldRender || !activeSeason) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const palette = PARTICLE_PALETTES[activeSeason][resolvedDark ? "dark" : "light"];
    const opacityScale = intensity === "subtle" ? 0.55 : 1;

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

      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        stepAndDrawParticle(
          ctx,
          p,
          activeSeason,
          palette,
          opacityScale,
          dt,
          width,
          height,
        );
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
    document.addEventListener("visibilitychange", handleVisibility);
    startLoop();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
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
      className="fixed inset-0 pointer-events-none z-40 print:hidden"
    />
  );
}

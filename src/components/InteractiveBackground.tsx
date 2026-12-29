import { useEffect, useRef } from "react";

export type SubjectThemeKey = "default" | "chemistry" | "iot" | "ddco" | "physics";

interface ThemePalette {
  primary: [number, number, number];
  secondary: [number, number, number];
  glow: string;
}

const THEME_PALETTES: Record<SubjectThemeKey, ThemePalette> = {
  default: {
    primary: [56, 189, 248],
    secondary: [129, 140, 248],
    glow: "rgba(56, 189, 248, 0.16)",
  },
  chemistry: {
    primary: [16, 185, 129],
    secondary: [45, 212, 191],
    glow: "rgba(16, 185, 129, 0.22)",
  },
  iot: {
    primary: [245, 158, 11],
    secondary: [251, 146, 60],
    glow: "rgba(245, 158, 11, 0.22)",
  },
  ddco: {
    primary: [56, 189, 248],
    secondary: [99, 102, 241],
    glow: "rgba(56, 189, 248, 0.24)",
  },
  physics: {
    primary: [168, 85, 247],
    secondary: [96, 165, 250],
    glow: "rgba(168, 85, 247, 0.22)",
  },
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  kind: "dot" | "ring" | "node";
  phase: number;
  useSecondary: boolean;
}

interface Ripple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

interface InteractiveBackgroundProps {
  activeTheme: SubjectThemeKey;
  interactiveEnabled?: boolean;
}

export function InteractiveBackground({
  activeTheme,
  interactiveEnabled = true,
}: InteractiveBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef<SubjectThemeKey>(activeTheme);
  const enabledRef = useRef<boolean>(interactiveEnabled);

  useEffect(() => {
    themeRef.current = activeTheme;
  }, [activeTheme]);

  useEffect(() => {
    enabledRef.current = interactiveEnabled;
  }, [interactiveEnabled]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const pointer = {
      x: width * 0.5,
      y: height * 0.38,
      active: false,
    };

    const currentPrimary: [number, number, number] = [
      ...THEME_PALETTES[themeRef.current].primary,
    ];
    const currentSecondary: [number, number, number] = [
      ...THEME_PALETTES[themeRef.current].secondary,
    ];

    const particles: Particle[] = [];
    const ripples: Ripple[] = [];

    const initParticles = () => {
      particles.length = 0;
      const area = width * height;
      const count = Math.max(42, Math.min(95, Math.floor(area / 16500)));
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.22 + Math.random() * 0.45;
        const roll = Math.random();
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: roll > 0.84 ? 3.2 : roll > 0.5 ? 2.1 : 1.4,
          kind: roll > 0.86 ? "ring" : roll > 0.65 ? "node" : "dot",
          phase: Math.random() * Math.PI * 2,
          useSecondary: Math.random() > 0.55,
        });
      }
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (particles.length === 0) {
        initParticles();
      }
    };

    resize();

    const handlePointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (!enabledRef.current || prefersReducedMotion) return;
      // Avoid ripple interference when clicking inside interactive controls, still allow subtle pulse
      ripples.push({
        x: e.clientX,
        y: e.clientY,
        radius: 6,
        maxRadius: 210,
        alpha: 0.65,
      });

      // Impart gentle outward impulse to nearby particles
      for (const p of particles) {
        const dx = p.x - e.clientX;
        const dy = p.y - e.clientY;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < 210) {
          const force = ((210 - dist) / 210) * 2.4;
          p.vx += (dx / dist) * force;
          p.vy += (dy / dist) * force;
        }
      }
    };

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerleave", handlePointerLeave);
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });

    let rafId = 0;
    let frame = 0;

    const lerpColor = (
      current: [number, number, number],
      target: [number, number, number],
      t: number
    ) => {
      current[0] += (target[0] - current[0]) * t;
      current[1] += (target[1] - current[1]) * t;
      current[2] += (target[2] - current[2]) * t;
    };

    const render = () => {
      frame += 1;
      const palette = THEME_PALETTES[themeRef.current];
      lerpColor(currentPrimary, palette.primary, 0.055);
      lerpColor(currentSecondary, palette.secondary, 0.055);

      const pr = Math.round(currentPrimary[0]);
      const pg = Math.round(currentPrimary[1]);
      const pb = Math.round(currentPrimary[2]);
      const sr = Math.round(currentSecondary[0]);
      const sg = Math.round(currentSecondary[1]);
      const sb = Math.round(currentSecondary[2]);

      ctx.clearRect(0, 0, width, height);

      // Ambient pointer spotlight glow
      const glowX = pointer.active ? pointer.x : width * 0.5 + Math.sin(frame * 0.008) * 120;
      const glowY = pointer.active ? pointer.y : height * 0.34 + Math.cos(frame * 0.006) * 60;
      const radial = ctx.createRadialGradient(glowX, glowY, 10, glowX, glowY, 380);
      radial.addColorStop(0, `rgba(${pr}, ${pg}, ${pb}, 0.16)`);
      radial.addColorStop(0.45, `rgba(${sr}, ${sg}, ${sb}, 0.06)`);
      radial.addColorStop(1, "rgba(11, 17, 32, 0)");
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, width, height);

      // Update particle motion
      if (enabledRef.current && !prefersReducedMotion) {
        for (const p of particles) {
          // Subtle pointer attraction/swirl field
          if (pointer.active) {
            const dx = pointer.x - p.x;
            const dy = pointer.y - p.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 28 && dist < 210) {
              const pull = ((210 - dist) / 210) * 0.032;
              p.vx += (dx / dist) * pull;
              p.vy += (dy / dist) * pull;
            } else if (dist > 0.1 && dist <= 28) {
              p.vx -= (dx / dist) * 0.08;
              p.vy -= (dy / dist) * 0.08;
            }
          }

          // Gentle damping back to cruise speed
          p.vx *= 0.992;
          p.vy *= 0.992;
          const speed = Math.hypot(p.vx, p.vy);
          if (speed < 0.22) {
            const boost = 0.24 / (speed || 1);
            p.vx *= boost;
            p.vy *= boost;
          } else if (speed > 2.2) {
            p.vx = (p.vx / speed) * 2.2;
            p.vy = (p.vy / speed) * 2.2;
          }

          p.x += p.vx;
          p.y += p.vy;

          if (p.x < -20) p.x = width + 20;
          if (p.x > width + 20) p.x = -20;
          if (p.y < -20) p.y = height + 20;
          if (p.y > height + 20) p.y = -20;
        }
      }

      // Draw connecting filaments between nearby particles
      const maxLinkDist = 148;
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < maxLinkDist * maxLinkDist) {
            const dist = Math.sqrt(distSq);
            const alpha = (1 - dist / maxLinkDist) * 0.28;
            ctx.strokeStyle = `rgba(${pr}, ${pg}, ${pb}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }

        // Link to cursor when nearby
        if (pointer.active) {
          const dx = a.x - pointer.x;
          const dy = a.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 185) {
            const alpha = (1 - dist / 185) * 0.45;
            ctx.strokeStyle = `rgba(${sr}, ${sg}, ${sb}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1.15;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }
      }

      // Draw particles
      for (const p of particles) {
        const pulse = 0.72 + Math.sin(frame * 0.03 + p.phase) * 0.28;
        const r = p.useSecondary ? sr : pr;
        const g = p.useSecondary ? sg : pg;
        const b = p.useSecondary ? sb : pb;

        if (p.kind === "ring") {
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(0.55 * pulse).toFixed(3)})`;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius + 2.2, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.85)`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === "node") {
          // Small glowing circuit/molecule node
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(0.22 * pulse).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * 3.1, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.9)`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(0.65 * pulse).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw expanding click ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rip = ripples[i];
        rip.radius += 4.2;
        rip.alpha *= 0.94;
        if (rip.radius >= rip.maxRadius || rip.alpha < 0.02) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(${pr}, ${pg}, ${pb}, ${rip.alpha.toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, rip.radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("pointerdown", handlePointerDown);
    };
  }, []);

  return (
    <div className={`hero-bg-layer theme-${activeTheme}`} aria-hidden="true">
      <div className="hero-bg-mesh" />
      <div className="hero-bg-grid" />
      <canvas ref={canvasRef} className="hero-bg-canvas" />
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Eye, EyeOff, Loader2, Moon, Sparkles, Sun } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { AuthLayout } from '../layouts/AuthLayout';

type AuthMode = 'signin' | 'signup';
type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'lifeos-theme';

const AUTH_STYLES = `
  @keyframes lifeos-enter {
    from {
      opacity: 0;
      transform: translateY(14px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @keyframes lifeos-shake {
    0%, 100% { transform: translateX(0); }
    20% { transform: translateX(-5px); }
    40% { transform: translateX(5px); }
    60% { transform: translateX(-3px); }
    80% { transform: translateX(3px); }
  }

  .lifeos-enter {
    animation: lifeos-enter 0.55s cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  .lifeos-enter-delay {
    animation: lifeos-enter 0.65s cubic-bezier(0.22, 1, 0.36, 1) 0.1s both;
  }

  .lifeos-shake {
    animation: lifeos-shake 0.36s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
  }

  @media (prefers-reduced-motion: reduce) {
    .lifeos-enter,
    .lifeos-enter-delay,
    .lifeos-shake {
      animation: none !important;
    }
  }
`;

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  tint: string;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

interface MoonSpec {
  orbitR: number;
  radius: number;
  speed: number;
  phase: number;
  color: string;
  inclination: number;
}

interface PlanetSpec {
  orbitRxFactor: number;
  orbitRxBase: number;
  orbitRyFactor: number;
  orbitRyBase: number;
  tilt: number;
  speed: number;
  phase: number;
  radiusBase: number;
  baseColor: string;
  rimColor: string;
  bandColor: string;
  ring?: { rx: number; ry: number; color: string };
  moons: MoonSpec[];
}

const PLANETS: PlanetSpec[] = [
  {
    orbitRxFactor: 155,
    orbitRxBase: 70,
    orbitRyFactor: 68,
    orbitRyBase: 28,
    tilt: -0.18,
    speed: 0.00055,
    phase: 0.4,
    radiusBase: 9,
    baseColor: '#38bdf8',
    rimColor: 'rgba(56, 189, 248, 0.45)',
    bandColor: 'rgba(12, 74, 110, 0.42)',
    moons: [
      { orbitR: 18, radius: 2.3, speed: 0.0042, phase: 0, color: '#e2e8f0', inclination: 0.45 },
    ],
  },
  {
    orbitRxFactor: 255,
    orbitRxBase: 110,
    orbitRyFactor: 112,
    orbitRyBase: 45,
    tilt: -0.18,
    speed: 0.00032,
    phase: 2.1,
    radiusBase: 15,
    baseColor: '#c084fc',
    rimColor: 'rgba(192, 132, 252, 0.45)',
    bandColor: 'rgba(88, 28, 135, 0.42)',
    ring: { rx: 28, ry: 9, color: 'rgba(233, 213, 255, 0.7)' },
    moons: [
      { orbitR: 34, radius: 2.6, speed: 0.0031, phase: 1.2, color: '#f5d0fe', inclination: 0.5 },
      { orbitR: 43, radius: 1.9, speed: -0.0021, phase: 3.8, color: '#cbd5e1', inclination: 0.65 },
    ],
  },
  {
    orbitRxFactor: 365,
    orbitRxBase: 150,
    orbitRyFactor: 158,
    orbitRyBase: 65,
    tilt: -0.18,
    speed: -0.00019,
    phase: 4.3,
    radiusBase: 11,
    baseColor: '#fb7185',
    rimColor: 'rgba(251, 113, 133, 0.42)',
    bandColor: 'rgba(136, 19, 55, 0.38)',
    moons: [
      { orbitR: 21, radius: 2.2, speed: 0.0036, phase: 0.7, color: '#fecdd3', inclination: 0.48 },
      { orbitR: 29, radius: 1.6, speed: 0.0024, phase: 2.9, color: '#e2e8f0', inclination: 0.6 },
    ],
  },
];

const FullscreenCosmos: React.FC<{ theme: ThemeMode }> = ({ theme }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef<ThemeMode>(theme);
  themeRef.current = theme;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;

    const tints = ['#e0e7ff', '#bae6fd', '#f5d0fe', '#fde68a', '#ffffff'];
    let stars: Star[] = [];
    let shootingStar: ShootingStar | null = null;
    let nextMeteorAt = performance.now() + 2600;

    const seedStars = () => {
      const count = Math.min(220, Math.max(90, Math.floor((width * height) / 7500)));
      stars = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.7 + 0.4,
        phase: Math.random() * Math.PI * 2,
        speed: 0.0012 + Math.random() * 0.0024,
        tint: tints[i % tints.length],
      }));
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedStars();
    };

    const drawGalaxyArm = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      tilt: number,
      colorA: string,
      colorB: string,
      angle: number,
      isDark: boolean
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);

      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, Math.max(rx, ry));
      grad.addColorStop(0, colorA);
      grad.addColorStop(0.55, colorB);
      grad.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.scale(1, ry / rx);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(angle * 0.12);
      ctx.strokeStyle = isDark
        ? 'rgba(165, 180, 252, 0.18)'
        : 'rgba(99, 102, 241, 0.22)';
      ctx.lineWidth = 1.2;
      for (let arm = 0; arm < 2; arm++) {
        ctx.save();
        ctx.rotate(arm * Math.PI);
        ctx.beginPath();
        for (let t = 0; t < 42; t++) {
          const frac = t / 42;
          const rad = frac * rx * 0.88;
          const theta = frac * 3.1;
          const px = Math.cos(theta) * rad;
          const py = Math.sin(theta) * rad;
          if (t === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    };

    const drawRotatingSun = (cx: number, cy: number, radius: number, t: number, isDark: boolean) => {
      // Outer corona
      const corona = ctx.createRadialGradient(cx, cy, radius * 0.3, cx, cy, radius * 8.5);
      corona.addColorStop(0, isDark ? 'rgba(253, 224, 71, 0.55)' : 'rgba(251, 191, 36, 0.45)');
      corona.addColorStop(0.35, isDark ? 'rgba(129, 140, 248, 0.22)' : 'rgba(129, 140, 248, 0.16)');
      corona.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 8.5, 0, Math.PI * 2);
      ctx.fill();

      // Rotating sun body + flares/bands
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.00045);

      // Subtle rotating rays
      ctx.strokeStyle = isDark ? 'rgba(253, 224, 71, 0.24)' : 'rgba(245, 158, 11, 0.28)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (radius * 1.15), Math.sin(a) * (radius * 1.15));
        ctx.lineTo(Math.cos(a) * (radius * 1.75), Math.sin(a) * (radius * 1.75));
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.clip();

      const body = ctx.createRadialGradient(-radius * 0.3, -radius * 0.3, radius * 0.1, 0, 0, radius);
      body.addColorStop(0, '#fffbeb');
      body.addColorStop(0.45, '#facc15');
      body.addColorStop(1, '#ea580c');
      ctx.fillStyle = body;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);

      // Rotating plasma bands
      ctx.fillStyle = 'rgba(194, 65, 12, 0.28)';
      for (let b = -2; b <= 2; b++) {
        ctx.fillRect(-radius, b * (radius * 0.32) - 2, radius * 2, 4);
      }

      ctx.restore();
    };

    const drawMoon = (
      px: number,
      py: number,
      moon: MoonSpec,
      t: number,
      scale: number,
      depth: 'back' | 'front'
    ) => {
      const orbitR = Math.max(12, moon.orbitR * Math.max(0.75, scale));
      const angle = t * moon.speed + moon.phase;
      const sinA = Math.sin(angle);
      if ((depth === 'back' && sinA >= 0) || (depth === 'front' && sinA < 0)) {
        return;
      }

      const mx = px + Math.cos(angle) * orbitR;
      const my = py + sinA * orbitR * moon.inclination;
      const mr = Math.max(1.4, moon.radius * Math.max(0.75, scale));

      ctx.save();
      ctx.fillStyle = moon.color;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawPlanetWithMoons = (
      cx: number,
      cy: number,
      planet: PlanetSpec,
      t: number,
      scale: number,
      isDark: boolean
    ) => {
      const orbitRx = planet.orbitRxFactor * scale + planet.orbitRxBase;
      const orbitRy = planet.orbitRyFactor * scale + planet.orbitRyBase;
      const angle = t * planet.speed + planet.phase;
      const radius = Math.max(5, planet.radiusBase * Math.max(0.7, scale));

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(planet.tilt);

      // Planet orbit track
      ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.22)' : 'rgba(71, 85, 105, 0.22)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.ellipse(0, 0, orbitRx, orbitRy, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const px = Math.cos(angle) * orbitRx;
      const py = Math.sin(angle) * orbitRy;

      // Faint moon orbit tracks
      for (const moon of planet.moons) {
        const orbitR = Math.max(12, moon.orbitR * Math.max(0.75, scale));
        ctx.strokeStyle = isDark ? 'rgba(203, 213, 225, 0.14)' : 'rgba(51, 65, 85, 0.16)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.ellipse(px, py, orbitR, orbitR * moon.inclination, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Back moons
      for (const moon of planet.moons) {
        drawMoon(px, py, moon, t, scale, 'back');
      }

      // Atmospheric glow
      const glow = ctx.createRadialGradient(px, py, radius * 0.4, px, py, radius * 3.2);
      glow.addColorStop(0, planet.rimColor);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, radius * 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Back half of ring
      if (planet.ring) {
        const rx = Math.max(15, planet.ring.rx * Math.max(0.75, scale));
        const ry = Math.max(5, planet.ring.ry * Math.max(0.75, scale));
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.35);
        ctx.strokeStyle = planet.ring.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Rotating planet sphere
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(t * 0.0009 + planet.phase);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.clip();

      const bodyGrad = ctx.createRadialGradient(
        -radius * 0.35,
        -radius * 0.35,
        radius * 0.15,
        0,
        0,
        radius
      );
      bodyGrad.addColorStop(0, '#ffffff');
      bodyGrad.addColorStop(0.28, planet.baseColor);
      bodyGrad.addColorStop(1, '#090d16');
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);

      // Rotating equatorial band
      ctx.fillStyle = planet.bandColor;
      ctx.fillRect(-radius, -radius * 0.18, radius * 2, radius * 0.36);
      ctx.restore();

      // Front half of ring
      if (planet.ring) {
        const rx = Math.max(15, planet.ring.rx * Math.max(0.75, scale));
        const ry = Math.max(5, planet.ring.ry * Math.max(0.75, scale));
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.35);
        ctx.strokeStyle = planet.ring.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI);
        ctx.stroke();
        ctx.restore();
      }

      // Front moons
      for (const moon of planet.moons) {
        drawMoon(px, py, moon, t, scale, 'front');
      }

      ctx.restore();
    };

    const render = (now: number) => {
      const t = reducedMotion ? 0 : now;
      const isDark = themeRef.current === 'dark';

      // Sky gradient (light mode default: bright airy celestial daylight; dark mode: deep cosmos)
      const bg = ctx.createLinearGradient(0, 0, width, height);
      if (isDark) {
        bg.addColorStop(0, '#040711');
        bg.addColorStop(0.5, '#0b1024');
        bg.addColorStop(1, '#120b24');
      } else {
        bg.addColorStop(0, '#f8fafc');
        bg.addColorStop(0.52, '#eef2ff');
        bg.addColorStop(1, '#f5f3ff');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Distant galaxies
      drawGalaxyArm(
        width * 0.18,
        height * 0.24,
        Math.min(width, height) * 0.34,
        Math.min(width, height) * 0.14,
        -0.32,
        isDark ? 'rgba(129, 140, 248, 0.28)' : 'rgba(99, 102, 241, 0.18)',
        isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(56, 189, 248, 0.06)',
        t * 0.0004,
        isDark
      );
      drawGalaxyArm(
        width * 0.84,
        height * 0.78,
        Math.min(width, height) * 0.38,
        Math.min(width, height) * 0.16,
        0.42,
        isDark ? 'rgba(192, 132, 252, 0.24)' : 'rgba(168, 85, 247, 0.16)',
        isDark ? 'rgba(99, 102, 241, 0.07)' : 'rgba(129, 140, 248, 0.06)',
        -t * 0.0003,
        isDark
      );

      // Starfield
      for (const s of stars) {
        const alpha = reducedMotion
          ? isDark
            ? 0.65
            : 0.35
          : (isDark ? 0.25 : 0.14) + (isDark ? 0.7 : 0.42) * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = isDark ? s.tint : '#475569';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Shooting star
      if (!reducedMotion) {
        if (!shootingStar && now > nextMeteorAt) {
          shootingStar = {
            x: width * (0.15 + Math.random() * 0.55),
            y: height * (0.05 + Math.random() * 0.25),
            vx: 7.5,
            vy: 3.2,
            life: 0,
            maxLife: 48,
          };
          nextMeteorAt = now + 5500 + Math.random() * 6000;
        }
        if (shootingStar) {
          shootingStar.x += shootingStar.vx;
          shootingStar.y += shootingStar.vy;
          shootingStar.life += 1;
          const fade = 1 - shootingStar.life / shootingStar.maxLife;
          const trail = ctx.createLinearGradient(
            shootingStar.x,
            shootingStar.y,
            shootingStar.x - shootingStar.vx * 11,
            shootingStar.y - shootingStar.vy * 11
          );
          trail.addColorStop(0, isDark ? `rgba(255,255,255,${fade})` : `rgba(79,70,229,${fade})`);
          trail.addColorStop(1, 'rgba(129, 140, 248, 0)');
          ctx.strokeStyle = trail;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(shootingStar.x, shootingStar.y);
          ctx.lineTo(shootingStar.x - shootingStar.vx * 11, shootingStar.y - shootingStar.vy * 11);
          ctx.stroke();

          if (shootingStar.life >= shootingStar.maxLife) {
            shootingStar = null;
          }
        }
      }

      const sysX = width * 0.42;
      const sysY = height * 0.52;
      const scale = Math.min(width, height) / 920;

      drawRotatingSun(sysX, sysY, Math.max(9, 18 * scale), t, isDark);

      for (const planet of PLANETS) {
        drawPlanetWithMoons(sysX, sysY, planet, t, scale, isDark);
      }

      // Soft vignette preserving contrast
      const vig = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        Math.min(width, height) * 0.25,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.78
      );
      if (isDark) {
        vig.addColorStop(0, 'rgba(4, 7, 17, 0.16)');
        vig.addColorStop(1, 'rgba(4, 7, 17, 0.66)');
      } else {
        vig.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
        vig.addColorStop(1, 'rgba(226, 232, 240, 0.52)');
      }
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);

      if (!reducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    resize();
    rafId = requestAnimationFrame(render);
    window.addEventListener('resize', resize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-screen w-screen"
    />
  );
};

export const LoginPage: React.FC = () => {
  const { signIn, signUp } = useAuth();
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [mode, setMode] = useState<AuthMode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [errorTick, setErrorTick] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const triggerError = (message: string) => {
    setError(message);
    setErrorTick((prev) => prev + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      triggerError('Please enter both your email and password.');
      return;
    }
    if (mode === 'signup' && password.length < 8) {
      triggerError('Password must be at least 8 characters long.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      if (mode === 'signup') {
        await signUp(email, password, name);
      } else {
        await signIn(email, password);
      }
    } catch (err) {
      triggerError(
        err instanceof Error
          ? err.message
          : 'Unable to authenticate. Please check your credentials and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (nextMode: AuthMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setError('');
  };

  return (
    <>
      <FullscreenCosmos theme={theme} />
      <AuthLayout>
        <style>{AUTH_STYLES}</style>

        {/* Light / Dark mode toggle (defaults to light mode) */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          className="fixed top-4 right-4 z-20 inline-flex items-center gap-2 rounded-full border border-slate-300/80 dark:border-white/15 bg-white/85 dark:bg-slate-950/75 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 shadow-sm backdrop-blur-md transition-colors hover:bg-white dark:hover:bg-slate-900"
        >
          {theme === 'light' ? (
            <>
              <Moon className="h-3.5 w-3.5 text-indigo-600" />
              <span>Dark mode</span>
            </>
          ) : (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-400" />
              <span>Light mode</span>
            </>
          )}
        </button>

        <div className="relative z-10 w-full max-w-5xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Editorial Left Column */}
            <div className="lifeos-enter lg:col-span-6 space-y-5 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-300/70 dark:border-indigo-400/35 bg-white/80 dark:bg-slate-950/65 px-3 py-1 text-[11px] font-medium text-indigo-700 dark:text-indigo-200 backdrop-blur-md">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-500 dark:bg-cyan-400 animate-pulse" />
                LifeOS Constellation · 2 Systems Online
              </div>

              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white text-balance leading-[1.08]">
                A Digital Operating System for Improved Life Quality.
              </h1>

              <h2 className="font-mono text-xs sm:text-sm font-medium uppercase tracking-[0.2em] text-indigo-700 dark:text-cyan-300/90">
                Learn, Grow, Adapt.
              </h2>

              <blockquote className="border-l-2 border-indigo-500/70 dark:border-indigo-400/70 pl-4 text-sm sm:text-base text-slate-700 dark:text-slate-200/90 leading-relaxed max-w-md mx-auto lg:mx-0 italic text-left">
                Whatever your hand finds to do, do it with all your might, for there is no work in the Grave, where you are going —{' '}
                <span className="not-italic font-semibold text-slate-900 dark:text-white">
                  Ecclesiastes 9:10
                </span>
              </blockquote>

              <div className="hidden lg:grid grid-cols-2 gap-4 pt-3 border-t border-slate-900/10 dark:border-white/15">
                <div className="group rounded-xl border border-slate-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 p-3.5 backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-500/60">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                    <span className="h-2 w-2 rounded-full bg-sky-500 dark:bg-sky-400" />
                    <BookOpen className="h-3.5 w-3.5 text-indigo-600 dark:text-cyan-300 transition-transform duration-200 group-hover:scale-110" />
                    Berean Study Log
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300/80 mt-1.5 leading-relaxed">
                    Study the Bible, reflect and track your spiritual growth.
                  </p>
                </div>

                <div className="group rounded-xl border border-slate-900/10 dark:border-white/15 bg-white/80 dark:bg-slate-950/60 p-3.5 backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-purple-500/60">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                    <span className="h-2 w-2 rounded-full bg-purple-500 dark:bg-purple-400" />
                    <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-purple-300 transition-transform duration-200 group-hover:scale-110" />
                    AI Assistant
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300/80 mt-1.5 leading-relaxed">
                    Agents to do your work and make life easier, faster.
                  </p>
                </div>
              </div>
            </div>

            {/* Auth Card Column */}
            <div className="lifeos-enter-delay lg:col-span-6">
              <div className="relative overflow-hidden rounded-2xl bg-white/90 dark:bg-slate-950/85 border border-slate-900/10 dark:border-white/15 p-6 sm:p-8 shadow-2xl shadow-slate-900/10 dark:shadow-black/60 backdrop-blur-xl">
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-400 via-indigo-500 to-fuchsia-500"
                />

                {/* Segmented mode switcher */}
                <div
                  role="tablist"
                  aria-label="Authentication mode"
                  className="relative mb-6 grid grid-cols-2 rounded-xl bg-slate-200/80 dark:bg-white/10 p-1"
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-1 bottom-1 w-[calc(50%-0.25rem)] rounded-lg bg-indigo-600 shadow-sm transition-transform duration-300 ease-out ${
                      mode === 'signup' ? 'translate-x-[calc(100%+0.25rem)]' : 'translate-x-0'
                    }`}
                  />
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signin'}
                    disabled={submitting}
                    onClick={() => switchMode('signin')}
                    className={`relative z-10 rounded-lg py-2 text-xs font-semibold transition-colors ${
                      mode === 'signin'
                        ? 'text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signup'}
                    disabled={submitting}
                    onClick={() => switchMode('signup')}
                    className={`relative z-10 rounded-lg py-2 text-xs font-semibold transition-colors ${
                      mode === 'signup'
                        ? 'text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                <div className="mb-6">
                  <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                    {mode === 'signin' ? 'Sign in to your orbit' : 'Launch your account'}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300/80 mt-1">
                    {mode === 'signin'
                      ? 'Enter your credentials to access your workspace.'
                      : 'Register to initialize your personal universe.'}
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  {error && (
                    <div
                      key={errorTick}
                      role="alert"
                      className="lifeos-shake rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/70 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-200"
                    >
                      {error}
                    </div>
                  )}

                  <div
                    className={`grid transition-all duration-300 ease-out ${
                      mode === 'signup'
                        ? 'grid-rows-[1fr] opacity-100'
                        : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="pb-0.5">
                        <label
                          htmlFor="login-name"
                          className="block text-xs font-medium text-slate-800 dark:text-slate-200 mb-1.5"
                        >
                          Display name
                        </label>
                        <input
                          id="login-name"
                          type="text"
                          autoComplete="name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Your name"
                          disabled={submitting || mode !== 'signup'}
                          tabIndex={mode === 'signup' ? 0 : -1}
                          className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-900/90 px-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 disabled:opacity-60"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="login-email"
                      className="block text-xs font-medium text-slate-800 dark:text-slate-200 mb-1.5"
                    >
                      Email address
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      disabled={submitting}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-900/90 px-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-medium text-slate-800 dark:text-slate-200 mb-1.5"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={mode === 'signin' ? 'Enter your password' : 'At least 8 characters'}
                        disabled={submitting}
                        className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-900/90 pl-3.5 pr-11 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 disabled:opacity-60"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 transition-colors hover:bg-slate-200/70 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="group w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-fuchsia-600 hover:from-indigo-500 hover:to-fuchsia-500 text-white text-sm font-medium inline-flex items-center justify-center gap-2 shadow-lg shadow-indigo-900/20 dark:shadow-indigo-950/60 transition-all duration-200 active:scale-[0.99] disabled:opacity-60 disabled:active:scale-100"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <span>{mode === 'signin' ? 'Sign In' : 'Create Account'}</span>
                        <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-4 text-center">
                  <button
                    type="button"
                    onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
                    disabled={submitting}
                    className="text-xs font-medium text-indigo-700 dark:text-cyan-300 hover:underline disabled:opacity-60"
                  >
                    {mode === 'signin'
                      ? 'Need an account? Create one'
                      : 'Already have an account? Sign in'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </AuthLayout>
    </>
  );
};
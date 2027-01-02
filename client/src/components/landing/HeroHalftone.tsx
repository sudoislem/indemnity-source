import { useEffect, useRef } from 'react';

const SPACING = 20;
const MAX_RADIUS = 2.1;
const FRAME_MS = 48;

function paletteForTheme() {
  const dark = document.documentElement.dataset.theme === 'dark';
  return dark
    ? { rgb: '255, 106, 51', alpha: 0.3 }
    : { rgb: '255, 90, 31', alpha: 0.42 };
}

function dotField(nx: number, ny: number, drift: number): number {
  const wave = Math.sin(nx * 5.1 + ny * 2.2 + drift) * 0.5 + 0.5;
  const ripple = Math.cos(ny * 6.2 - nx * 1.7 - drift * 0.7) * 0.5 + 0.5;
  const sweep = Math.sin((nx + ny) * 3.5 + drift * 0.45) * 0.5 + 0.5;
  const calm = Math.exp(-(((nx - 0.3) / 0.28) ** 2) - (((ny - 0.55) / 0.38) ** 2));
  const base = 0.16 + wave * 0.34 + ripple * 0.28 + sweep * 0.22;
  return Math.max(0.08, base * (1 - calm * 0.42));
}

export default function HeroHalftone({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return undefined;
    }
    const context = canvas.getContext('2d');
    if (!context) {
      return undefined;
    }

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduceMotion = motionQuery.matches;
    let disposed = false;
    let visible = true;
    let frame = 0;
    let lastDraw = 0;
    let time = 0;
    let lastFrameTime = performance.now();
    let width = 0;
    let height = 0;
    let palette = paletteForTheme();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const nextWidth = Math.max(1, Math.round(rect.width * ratio));
      const nextHeight = Math.max(1, Math.round(rect.height * ratio));
      if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
        canvas.width = nextWidth;
        canvas.height = nextHeight;
      }
      width = rect.width;
      height = rect.height;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const draw = (elapsed: number) => {
      if (width < 1 || height < 1) {
        return;
      }
      context.clearRect(0, 0, width, height);
      const cols = Math.ceil(width / SPACING) + 1;
      const rows = Math.ceil(height / SPACING) + 1;
      const drift = elapsed * 0.11;
      context.fillStyle = `rgb(${palette.rgb})`;
      for (let row = 0; row < rows; row += 1) {
        const py = row * SPACING + SPACING / 2;
        const ny = height > SPACING ? py / height : 0.5;
        for (let col = 0; col < cols; col += 1) {
          const px = col * SPACING + SPACING / 2;
          const nx = width > SPACING ? px / width : 0.5;
          const strength = dotField(nx, ny, drift);
          const radius = MAX_RADIUS * (0.3 + strength * 0.7);
          const alpha = palette.alpha * (0.22 + strength * 0.78);
          context.globalAlpha = Math.max(0.02, Math.min(1, alpha));
          context.beginPath();
          context.arc(px, py, radius, 0, Math.PI * 2);
          context.fill();
        }
      }
      context.globalAlpha = 1;
    };

    const tick = (now: number) => {
      if (disposed) {
        return;
      }
      frame = window.requestAnimationFrame(tick);
      const delta = Math.min(0.08, (now - lastFrameTime) / 1000);
      lastFrameTime = now;
      if (!visible || document.hidden || reduceMotion) {
        return;
      }
      time += delta;
      if (now - lastDraw < FRAME_MS) {
        return;
      }
      lastDraw = now;
      draw(time);
    };

    const startLoop = () => {
      if (frame || reduceMotion) {
        return;
      }
      lastFrameTime = performance.now();
      frame = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
    };

    const onMotionChange = () => {
      reduceMotion = motionQuery.matches;
      if (reduceMotion) {
        stopLoop();
        draw(0);
        return;
      }
      startLoop();
    };

    const themeObserver = new MutationObserver(() => {
      palette = paletteForTheme();
      draw(time);
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const resizeObserver = new ResizeObserver(() => {
      resize();
      draw(time);
    });
    resizeObserver.observe(canvas);

    const intersectionObserver = new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
    }, { threshold: 0.01 });
    intersectionObserver.observe(canvas);

    motionQuery.addEventListener('change', onMotionChange);

    resize();
    draw(0);
    startLoop();

    return () => {
      disposed = true;
      stopLoop();
      motionQuery.removeEventListener('change', onMotionChange);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      themeObserver.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className={`hero-halftone ${className}`.trim()} aria-hidden="true" />;
}

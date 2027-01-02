import { useLayoutEffect, useRef, useState } from 'react';

interface SketchBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

const FALLBACK_BOX: SketchBox = { left: 90, top: 60, width: 820, height: 220 };

function round(value: number): string {
  return (Math.round(value * 10) / 10).toString();
}

function wobble(index: number, seed: number, amplitude: number): number {
  return (Math.sin(index * 1.57 + seed) * 0.65 + Math.sin(index * 3.11 + seed * 2.2) * 0.35) * amplitude;
}

function smoothClosedPath(points: Array<[number, number]>): string {
  const count = points.length;
  const parts = [`M ${round(points[0][0])} ${round(points[0][1])}`];
  for (let index = 0; index < count; index += 1) {
    const previous = points[(index - 1 + count) % count];
    const current = points[index];
    const next = points[(index + 1) % count];
    const after = points[(index + 2) % count];
    const c1x = current[0] + (next[0] - previous[0]) / 6;
    const c1y = current[1] + (next[1] - previous[1]) / 6;
    const c2x = next[0] - (after[0] - current[0]) / 6;
    const c2y = next[1] - (after[1] - current[1]) / 6;
    parts.push(`C ${round(c1x)} ${round(c1y)} ${round(c2x)} ${round(c2y)} ${round(next[0])} ${round(next[1])}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

export function buildSketchPath(box: SketchBox): string {
  const width = Math.max(box.width, 72);
  const height = Math.max(box.height, 60);
  const left = box.left;
  const top = box.top;
  const right = left + width;
  const bottom = top + height;
  const radius = Math.max(14, Math.min(34, Math.min(width, height) * 0.24));
  const points: Array<[number, number]> = [];
  const steps = 4;

  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps;
    points.push([
      left + radius + (width - radius * 2) * t,
      top + wobble(index, 0.9, 2.4) * Math.sin(Math.PI * t)
    ]);
  }
  const corner = (cx: number, cy: number, start: number, end: number, seed: number) => {
    for (let index = 1; index < 4; index += 1) {
      const angle = ((start + ((end - start) * index) / 4) * Math.PI) / 180;
      const length = radius + wobble(index, seed, 1.4);
      points.push([cx + Math.cos(angle) * length, cy + Math.sin(angle) * length]);
    }
  };
  corner(right - radius, top + radius, -90, 0, 2.1);
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps;
    points.push([
      right + wobble(index, 3.4, 2.4) * Math.sin(Math.PI * t),
      top + radius + (height - radius * 2) * t
    ]);
  }
  corner(right - radius, bottom - radius, 0, 90, 4.3);
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps;
    points.push([
      right - radius - (width - radius * 2) * t,
      bottom + wobble(index, 5.6, 2.4) * Math.sin(Math.PI * t)
    ]);
  }
  corner(left + radius, bottom - radius, 90, 180, 6.8);
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps;
    points.push([
      left + wobble(index, 7.9, 2.4) * Math.sin(Math.PI * t),
      bottom - radius - (height - radius * 2) * t
    ]);
  }
  corner(left + radius, top + radius, 180, 270, 9.2);
  return smoothClosedPath(points);
}

export default function StatementSketch() {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [frame, setFrame] = useState<{ width: number; height: number; box: SketchBox }>({
    width: 1000,
    height: 420,
    box: FALLBACK_BOX
  });

  useLayoutEffect(() => {
    const svg = svgRef.current;
    const parent = svg?.parentElement;
    if (!parent) {
      return undefined;
    }
    const textElement = parent.querySelector('.statement');
    const measure = () => {
      const parentRect = parent.getBoundingClientRect();
      const textRect = (textElement || parent).getBoundingClientRect();
      const width = Math.round(parentRect.width);
      const height = Math.round(parentRect.height);
      if (width < 1 || height < 1) {
        return;
      }
      const padX = Math.max(10, Math.min(16, width * 0.014));
      const padY = Math.max(8, Math.min(13, textRect.height * 0.08));
      const left = Math.max(2, textRect.left - parentRect.left - padX);
      const top = Math.max(2, textRect.top - parentRect.top - padY);
      const right = Math.min(width - 2, textRect.right - parentRect.left + padX);
      const bottom = Math.min(height - 2, textRect.bottom - parentRect.top + padY);
      const box = { left, top, width: Math.max(72, right - left), height: Math.max(60, bottom - top) };
      setFrame((current) => (
        current.width === width
        && current.height === height
        && Math.abs(current.box.left - box.left) < 0.5
        && Math.abs(current.box.top - box.top) < 0.5
        && Math.abs(current.box.width - box.width) < 0.5
        && Math.abs(current.box.height - box.height) < 0.5
          ? current
          : { width, height, box }
      ));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    if (textElement) {
      observer.observe(textElement);
    }
    let active = true;
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (active) {
          measure();
        }
      }).catch(() => {});
    }
    window.addEventListener('orientationchange', measure);
    window.addEventListener('resize', measure);
    return () => {
      active = false;
      observer.disconnect();
      window.removeEventListener('orientationchange', measure);
      window.removeEventListener('resize', measure);
    };
  }, []);

  const path = buildSketchPath(frame.box);

  return (
    <svg
      ref={svgRef}
      className="statement-draw"
      viewBox={`0 0 ${frame.width} ${frame.height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path className="statement-draw-line" pathLength="1" d={path} />
    </svg>
  );
}

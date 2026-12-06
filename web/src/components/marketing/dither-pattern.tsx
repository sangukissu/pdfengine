"use client";

import { useEffect, useRef } from "react";

interface DitherPatternProps {
  color?: "teal" | "green" | "blue" | "indigo" | "slate" | string;
  direction?: "up" | "down" | "left" | "right";
  cell?: number;
  opacity?: number;
  className?: string;
}

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
].map((row) => row.map((v) => (v + 0.5) / 16));

const PALETTE: Record<string, [number, number, number]> = {
  teal: [14, 154, 173],
  cyan: [0, 184, 217],
  green: [40, 186, 98],
  blue: [56, 128, 245],
  indigo: [115, 110, 235],
  magenta: [212, 72, 158],
  slate: [100, 116, 139],
};

function resolveRgb(color: string): [number, number, number] {
  if (color.startsWith("#") && color.length === 7) {
    return [
      parseInt(color.slice(1, 3), 16),
      parseInt(color.slice(3, 5), 16),
      parseInt(color.slice(5, 7), 16),
    ];
  }
  return PALETTE[color] ?? PALETTE.teal;
}

/**
 * Crisp pixelated Bayer 4x4 ordered-dither pattern — zero blur, matches the hero's Bayer field.
 */
export function DitherPattern({
  color = "teal",
  direction = "up",
  cell = 3,
  opacity = 0.85,
  className = "",
}: DitherPatternProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;

    const draw = () => {
      const rect = host.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const cols = Math.min(720, Math.max(4, Math.round(rect.width / cell)));
      const rows = Math.min(480, Math.max(4, Math.round(rect.height / cell)));
      canvas.width = cols;
      canvas.height = rows;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, cols, rows);

      const [r, g, b] = resolveRgb(color);
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const progress =
            1 -
            (direction === "up"
              ? 1 - (y + 0.5) / rows
              : direction === "down"
                ? (y + 0.5) / rows
                : direction === "left"
                  ? 1 - (x + 0.5) / cols
                  : (x + 0.5) / cols);
          const threshold = BAYER_4X4[y & 3][x & 3];
          const active = progress > threshold;
          const alpha = (active ? 0.34 + 0.62 * progress : 0.08 * progress) * opacity;
          if (alpha <= 0.006) continue;
          ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    };

    draw();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(draw);
      ro.observe(host);
      return () => ro.disconnect();
    }
  }, [color, direction, cell, opacity]);

  return (
    <div ref={hostRef} aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
        style={{ imageRendering: "pixelated" }}
      />
    </div>
  );
}

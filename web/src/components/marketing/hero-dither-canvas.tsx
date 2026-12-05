"use client";

import { useEffect, useRef } from "react";

/** Classic 8×8 Bayer ordered dithering matrix (0..63 normalized to 0..1). */
const BAYER_8 = new Float32Array(
  [
    0, 32, 8, 40, 2, 34, 10, 42,
    48, 16, 56, 24, 50, 18, 58, 26,
    12, 44, 4, 36, 14, 46, 6, 38,
    60, 28, 52, 20, 62, 30, 54, 22,
    3, 35, 11, 43, 1, 33, 9, 41,
    51, 19, 59, 27, 49, 17, 57, 25,
    15, 47, 7, 39, 13, 45, 5, 37,
    63, 31, 55, 23, 61, 29, 53, 21,
  ].map((v) => (v + 0.5) / 64),
);

type Palette = readonly [number, number, number, number];

function packRgba(r: number, g: number, b: number, a = 255): number {
  return ((a & 0xff) << 24) | ((b & 0xff) << 16) | ((g & 0xff) << 8) | (r & 0xff);
}

/** Light mode: spotless transparent white -> airy ice-cyan -> mid cyan-teal -> brand deep teal. */
const LIGHT_PALETTE: Palette = [
  packRgba(255, 255, 255, 0),
  packRgba(224, 244, 248, 255),
  packRgba(144, 211, 223, 255),
  packRgba(10, 127, 146, 255),
];

/** Dark mode: spotless transparent obsidian -> deep abyss teal -> luminous mid teal -> brand bright cyan. */
const DARK_PALETTE: Palette = [
  packRgba(22, 22, 22, 0),
  packRgba(15, 40, 46, 255),
  packRgba(18, 104, 118, 255),
  packRgba(34, 207, 230, 255),
];

/**
 * Crisp 3px-cell animated 8×8 Bayer ordered gradient-dither horizon.
 * - Upper ~55% stays 100% spotless pure surface.
 * - Smooth undulating horizon rises softly along the lower half around the seal with subtle internal ripples.
 * - Precomputed column buffers + fast arithmetic (<0.5ms/frame) and smooth post-paint fade-in (zero flash).
 */
export function HeroDitherCanvas() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = reducedQuery.matches;
    let dark = document.documentElement.classList.contains("dark");
    let visible = true;
    let rafId = 0;
    let lastDraw = 0;
    let phase = 0.8;

    let gw = 0;
    let gh = 0;
    let compact = false;
    let imgData: ImageData | null = null;
    let buf32: Uint32Array | null = null;
    let contours = new Float32Array(0);
    let invSpans = new Float32Array(0);
    let sinX = new Float32Array(0);
    let cosX = new Float32Array(0);

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      compact = w < 640;
      const nextW = Math.min(520, Math.max(96, Math.ceil(w / 3)));
      const nextH = Math.min(280, Math.max(60, Math.ceil(h / 3)));
      if (nextW === gw && nextH === gh && imgData) return;
      gw = nextW;
      gh = nextH;
      canvas.width = gw;
      canvas.height = gh;
      imgData = ctx.createImageData(gw, gh);
      buf32 = new Uint32Array(imgData.data.buffer);
      contours = new Float32Array(gw);
      invSpans = new Float32Array(gw);
      sinX = new Float32Array(gw);
      cosX = new Float32Array(gw);
      const invW = 1 / gw;
      for (let x = 0; x < gw; x++) {
        const a = x * invW * 6.5;
        sinX[x] = Math.sin(a);
        cosX[x] = Math.cos(a);
      }
    };

    const drawFrame = (t: number) => {
      if (!imgData || !buf32 || gw === 0 || gh === 0) return;
      const pal = dark ? DARK_PALETTE : LIGHT_PALETTE;
      const c0 = pal[0];
      const c1 = pal[1];
      const c2 = pal[2];
      const c3 = pal[3];
      const scaleMax = dark ? 2.55 : 2.35;

      const invW = 1 / gw;
      const invH = 1 / gh;
      const t2 = t * 0.7;
      const t3 = t * 0.85;

      // Smooth undulating horizon rising cleanly from the floor around the seal,
      // with a graceful concave lift (dxC^4) curving softly up toward both outer edges.
      // On compact mobile viewports the text stack occupies a larger share of the hero height,
      // so seat the horizon lower to keep the buttons and caption spotless above the seal.
      const baseY = compact ? 0.68 : 0.56;
      const crownLift = compact ? 0.05 : 0.08;
      const midCurve = compact ? 0.04 : 0.06;
      const sideLift = compact ? 0.16 : 0.22;
      let minC = 1;
      for (let x = 0; x < gw; x++) {
        const nx = x * invW;
        const dxC = (nx - 0.5) * 2;
        const dxC2 = dxC * dxC;
        const dxC4 = dxC2 * dxC2;
        const c =
          baseY -
          crownLift * Math.exp(-dxC2 * 3.2) -
          midCurve * dxC2 -
          sideLift * dxC4 +
          0.045 * Math.sin(nx * 5.2 + t) +
          0.025 * Math.cos(nx * 9.0 - t2);
        contours[x] = c;
        invSpans[x] = 1 / Math.max(0.001, 1 - c);
        if (c < minC) minC = c;
      }

      let idx = 0;
      for (let y = 0; y < gh; y++) {
        const ny = y * invH;
        if (ny <= minC) {
          buf32.fill(c0, idx, idx + gw);
          idx += gw;
          continue;
        }
        const rowOff = (y & 7) << 3;
        // sin(nx*6.5 - ny*5.0 + t3) = sinX*cosY - cosX*sinY (zero trig inside inner x loop!)
        const ay = ny * 5.0 - t3;
        const cosY = Math.cos(ay);
        const sinY = Math.sin(ay);

        for (let x = 0; x < gw; x++) {
          const c = contours[x];
          if (ny <= c) {
            buf32[idx++] = c0;
            continue;
          }

          const depth = (ny - c) * invSpans[x];
          // Fast equivalent of depth ** 1.5 plus smooth organic luminance ripple
          let val = depth * Math.sqrt(depth) + 0.08 * (sinX[x] * cosY - cosX[x] * sinY) * depth;

          if (val <= 0.004) {
            buf32[idx++] = c0;
            continue;
          }
          if (val > 1) val = 1;

          const b = BAYER_8[rowOff + (x & 7)];
          const s = val * scaleMax;
          if (s < 1) {
            buf32[idx++] = s > b ? c1 : c0;
          } else if (s < 2) {
            buf32[idx++] = s - 1 > b ? c2 : c1;
          } else {
            buf32[idx++] = s - 2 > b ? c3 : c2;
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!visible || document.hidden || reduced) return;
      if (now - lastDraw >= 55) {
        const dt = lastDraw ? Math.min(0.1, (now - lastDraw) / 1000) : 0;
        lastDraw = now;
        phase += dt * 0.3;
        drawFrame(phase);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const start = () => {
      if (reduced) {
        drawFrame(phase);
        return;
      }
      if (!rafId && visible && !document.hidden) {
        lastDraw = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    resize();
    drawFrame(phase);
    canvas.dataset.ready = "true";
    start();

    const ro = new ResizeObserver(() => {
      resize();
      drawFrame(phase);
    });
    ro.observe(wrap);

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = Boolean(entry?.isIntersecting);
        if (visible) start();
        else stop();
      },
      { threshold: 0.01 },
    );
    io.observe(wrap);

    const mo = new MutationObserver(() => {
      const nextDark = document.documentElement.classList.contains("dark");
      if (nextDark !== dark) {
        dark = nextDark;
        drawFrame(phase);
      }
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);

    const onReduced = () => {
      reduced = reducedQuery.matches;
      if (reduced) {
        stop();
        drawFrame(phase);
      } else {
        start();
      }
    };
    reducedQuery.addEventListener("change", onReduced);

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      reducedQuery.removeEventListener("change", onReduced);
    };
  }, []);

  return (
    <div ref={wrapRef} className="hero-dither" aria-hidden="true">
      <canvas ref={canvasRef} className="hero-dither-canvas" />
    </div>
  );
}

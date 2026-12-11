/**
 * The town, written in its own documents.
 *
 * A painting of a small valley town is sampled at text resolution: every cell of the grid becomes one letter,
 * coloured by the paint under it, on a tile of that paint. Each building is written in the document it
 * publishes (the town hall in its council agenda, the college in a syllabus, the clinic in a care guide,
 * the houses in public notices). The sky is left empty for the page's words.
 *
 * It opens as broken grey text and fixes word by word into clean colour: the product's before and after.
 *
 * Cost: the picture is composed once, with one drawImage per letter from a glyph atlas and two scaled copies
 * of a cols×rows colour grid for the tiles and the ink, in slices that never hold the main thread for more
 * than ~8ms. The animation only copies finished words over broken ones.
 */

export type Rect = { x: number; y: number; w: number; h: number };
/** Where the painting sits in a canvas of W×H css px, for a painting of aspect `ar` (width / height). */
export type Place = (W: number, H: number, ar: number) => Rect;

export type PaintOptions = {
  src: string;
  dark: boolean;
  /** Cell width in css px; a cell is 1.5× as tall. */
  cell: number;
  place: Place;
  /** Where the fixing starts, as fractions of the canvas. */
  origin: readonly [number, number];
  animate: boolean;
  signal: AbortSignal;
  /** Called once the first (broken or finished) frame is on the canvas. */
  onShown?: () => void;
};

/** Building outlines in the painting, as [x0, x1, y0, y1] fractions (both paintings share the layout). */
const REGIONS: Record<Exclude<Doc, "land">, readonly (readonly [number, number, number, number])[]> = {
  hall: [[0.45, 0.6, 0.42, 0.73]],
  school: [[0.67, 0.93, 0.48, 0.71]],
  clinic: [[0.24, 0.38, 0.6, 0.74]],
  notice: [
    [0.08, 0.19, 0.59, 0.74],
    [0.24, 0.29, 0.53, 0.6],
    [0.33, 0.42, 0.56, 0.63],
    [0.645, 0.73, 0.63, 0.72],
  ],
};

type Doc = "hall" | "school" | "clinic" | "notice" | "land";

const DOCS: Record<Doc, string> = {
  hall: "REGULAR MEETING OF THE TOWN COUNCIL AGENDA Tuesday 7:00 PM Council Chambers 1. Call to order 2. Roll call 3. Approval of the minutes 4. Public comment, three minutes per speaker 5. Public hearing on the water rate schedule 6. Resolution 2027-14 road resurfacing on Mill Street 7. Consent agenda 8. Reports of officers 9. Adjournment ",
  school:
    "COURSE SYLLABUS Introduction to Biology Office hours Monday and Wednesday 2:00 to 4:00 Required reading chapters 1 to 6 Week 1 The cell Week 2 Energy and metabolism Week 3 Genetics Lab safety form due before the first lab Grading 40% exams 30% labs 20% quizzes 10% participation ",
  clinic:
    "PATIENT CARE GUIDE Before your visit bring a list of your medicines Arrive fifteen minutes early Some blood tests need fasting After your procedure rest for 24 hours Call us if your fever is above 100.4 F Open Monday to Friday 8 AM to 6 PM ",
  notice:
    "PUBLIC NOTICE Planning Commission hearing on the zoning amendment Written comments to the Town Clerk Fee schedule Building permit $75 Dog license $15 Parking permit $40 Bulk trash pickup Thursday ",
  land: "Budget summary fiscal year 2027 General fund Parks and recreation Water and sewer Streets and sidewalks Public safety Library services Capital improvement plan Notice of public hearing Annual report Minutes of the regular meeting Fee schedule Election notice Polling places Snow removal routes Recycling calendar ",
};

/** What a PDF's text looks like when its encoding is broken. */
const BROKEN = "Ã©â€™Â¿½ï□#%&@*+=/|~ÐÅ¸g27g31";

const images = new Map<string, Promise<HTMLImageElement>>();
function loadImage(src: string) {
  let p = images.get(src);
  if (!p) {
    p = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      // Decode off the main thread, so the first draw doesn't stall on it.
      img.onload = () => img.decode().then(() => resolve(img), () => resolve(img));
      img.onerror = reject;
      img.src = src;
    });
    images.set(src, p);
  }
  return p;
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

const rng = (seed: number) => {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
};

const yieldToMain = () => new Promise<void>((r) => setTimeout(r, 0));

function regionAt(nx: number, ny: number): Doc {
  for (const name of Object.keys(REGIONS) as (keyof typeof REGIONS)[]) {
    for (const [x0, x1, y0, y1] of REGIONS[name]) if (nx >= x0 && nx <= x1 && ny >= y0 && ny <= y1) return name;
  }
  return "land";
}

/** The sky's colour down the painting, read from a column of open sky beside the town hall's tower. */
const SKY_COLUMN = 0.56;
const SKY_BOTTOM = 0.47;
const SKY_STEPS = 64;
function skyProfile(img: HTMLImageElement) {
  const c = canvas(1, SKY_STEPS);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, img.naturalWidth * SKY_COLUMN, 0, 1, img.naturalHeight * SKY_BOTTOM, 0, 0, 1, SKY_STEPS);
  return g.getImageData(0, 0, 1, SKY_STEPS).data;
}

/**
 * Cells that belong to the sky: off the painting, or the colour of the sky at their height (so a gradient sky
 * goes and the mountains stay), plus anything not joined to the ground (clouds, the sun, the moon).
 */
function skyMask(px: Uint8ClampedArray, cols: number, rows: number, profile: Uint8ClampedArray, nyOf: (y: number) => number) {
  const n = cols * rows;
  const sky = new Uint8Array(n);
  for (let y = 0; y < rows; y++) {
    const ny = nyOf(y);
    const step = ny < SKY_BOTTOM ? Math.max(0, Math.floor((ny / SKY_BOTTOM) * SKY_STEPS)) : -1;
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      if (px[i * 4 + 3] < 200 || ny < 0) {
        sky[i] = 1;
        continue;
      }
      if (step < 0) continue;
      const d =
        Math.abs(px[i * 4] - profile[step * 4]) +
        Math.abs(px[i * 4 + 1] - profile[step * 4 + 1]) +
        Math.abs(px[i * 4 + 2] - profile[step * 4 + 2]);
      if (d < 40) sky[i] = 1;
    }
  }
  // Keep only what stands on the ground.
  const ground = new Uint8Array(n);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;
  // Seed from the bottom rows (the last one can be a sliver past the painting's edge).
  for (let y = Math.max(0, rows - 3); y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      if (!sky[i]) {
        ground[i] = 1;
        queue[tail++] = i;
      }
    }
  }
  while (head < tail) {
    const i = queue[head++];
    const x = i % cols;
    const y = (i - x) / cols;
    const next = [x > 0 ? i - 1 : -1, x < cols - 1 ? i + 1 : -1, y > 0 ? i - cols : -1, y < rows - 1 ? i + cols : -1];
    for (const j of next) {
      if (j < 0 || sky[j] || ground[j]) continue;
      ground[j] = 1;
      queue[tail++] = j;
    }
  }
  for (let i = 0; i < n; i++) if (!ground[i]) sky[i] = 1;
  return sky;
}

type Word = { x: number; y: number; w: number; at: number };

export async function paintTown(target: HTMLCanvasElement, o: PaintOptions) {
  const [img] = await Promise.all([loadImage(o.src), document.fonts.ready]);
  if (o.signal.aborted) return;

  const family = getComputedStyle(target).fontFamily || "sans-serif";
  const DPR = Math.min(2, window.devicePixelRatio || 1);
  const W = target.clientWidth;
  const H = target.clientHeight;
  if (!W || !H) return;
  const CW = o.cell;
  const CH = o.cell * 1.5;
  const cols = Math.ceil(W / CW);
  const rows = Math.ceil(H / CH);
  const cw = CW * DPR;
  const chh = CH * DPR;

  // 1. The painting at one pixel per cell.
  const p = o.place(W, H, img.naturalWidth / img.naturalHeight);
  const grid = canvas(cols, rows);
  const gg = grid.getContext("2d", { willReadFrequently: true })!;
  gg.imageSmoothingEnabled = true;
  gg.imageSmoothingQuality = "high";
  gg.drawImage(img, p.x / CW, p.y / CH, p.w / CW, p.h / CH);
  const px = gg.getImageData(0, 0, cols, rows).data;
  const sky = skyMask(px, cols, rows, skyProfile(img), (y) => (y * CH + CH / 2 - p.y) / p.h);

  await yieldToMain();
  if (o.signal.aborted) return;
  // 2. Letters, tiles and ink per cell.
  const tiles = gg.createImageData(cols, rows);
  const inks = gg.createImageData(cols, rows);
  const letters = new Int16Array(cols * rows).fill(-1);
  const charset: string[] = [];
  const index = new Map<string, number>();
  const glyph = (ch: string) => {
    let k = index.get(ch);
    if (k === undefined) {
      k = charset.length;
      charset.push(ch);
      index.set(ch, k);
    }
    return k;
  };
  const brokenGlyphs = [...BROKEN].map(glyph);
  const cursor: Record<Doc, number> = { hall: 0, school: 0, clinic: 0, notice: 0, land: 0 };
  const R = rng(11);
  const words: Word[] = [];
  const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);
  for (let y = 0; y < rows; y++) {
    let word: Word | null = null;
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      if (sky[i]) {
        word = null;
        continue;
      }
      const r = px[i * 4];
      const g = px[i * 4 + 1];
      const b = px[i * 4 + 2];
      const nx = (x * CW - p.x) / p.w;
      const ny = (y * CH - p.y) / p.h;
      const region = regionAt(nx, ny);
      const doc = DOCS[region];
      const ch = doc[cursor[region]++ % doc.length];
      // A touch more colour than the painting, so the letters don't grey it out.
      const avg = (r + g + b) / 3;
      const k = o.dark ? 1.06 : 1;
      const tr = clamp((avg + (r - avg) * 1.18) * k);
      const tg = clamp((avg + (g - avg) * 1.18) * k);
      const tb = clamp((avg + (b - avg) * 1.18) * k);
      tiles.data.set([tr, tg, tb, 255], i * 4);
      // Ink: the same colour, deeper by day and lighter at dusk, so each letter reads on its own tile.
      const lum = (0.299 * tr + 0.587 * tg + 0.114 * tb) / 255;
      if (o.dark) {
        const m = 0.16 + (1 - lum) * 0.1 - Math.max(0, Math.min(0.08, (5.4 - o.cell) * 0.05));
        inks.data.set([tr + (255 - tr) * m, tg + (255 - tg) * m, tb + (255 - tb) * m, 255], i * 4);
      } else {
        // Small cells get softer ink, or the letters drown the picture.
        const soft = Math.max(0, Math.min(0.2, (5.4 - o.cell) * 0.13));
        const d = (lum > 0.75 ? 0.62 : 0.55) + soft;
        inks.data.set([tr * d, tg * d, tb * d, 255], i * 4);
      }
      if (ch === " ") {
        if (word) word.w += 1; // the gap's tile arrives with the word before it
        word = null;
        continue;
      }
      letters[i] = glyph(ch);
      if (!word) {
        word = { x, y, w: 0, at: 0 };
        words.push(word);
      }
      word.w = x - word.x + 1;
    }
  }

  await yieldToMain();
  if (o.signal.aborted) return;
  // 3. One atlas of every letter, white, each in a slot two cells wide so wide letters aren't clipped.
  const slotW = Math.ceil(cw * 2);
  const slotH = Math.ceil(chh);
  const atlas = canvas(slotW * charset.length, slotH);
  const ac = atlas.getContext("2d")!;
  ac.fillStyle = "#fff";
  ac.textAlign = "center";
  ac.textBaseline = "middle";
  ac.font = `${o.dark ? 500 : 600} ${CH * 0.92 * DPR}px ${family}`;
  charset.forEach((ch, k) => ac.fillText(ch, k * slotW + slotW / 2, slotH * 0.54));

  const stamp = (c: CanvasRenderingContext2D, k: number, x: number, y: number) =>
    c.drawImage(atlas, k * slotW, 0, slotW, slotH, x * cw + cw / 2 - slotW / 2, y * chh, slotW, slotH);

  await yieldToMain();
  if (o.signal.aborted) return;
  // 4. The finished town, composed off screen in slices.
  const fixed = canvas(W * DPR, H * DPR);
  const fc = fixed.getContext("2d")!;
  fc.imageSmoothingEnabled = false;
  const tileGrid = canvas(cols, rows);
  tileGrid.getContext("2d")!.putImageData(tiles, 0, 0);
  fc.drawImage(tileGrid, 0, 0, cols * cw, rows * chh);

  const text = canvas(W * DPR, H * DPR);
  const tc = text.getContext("2d")!;
  const broken = canvas(W * DPR, H * DPR);
  const bc = broken.getContext("2d")!;
  let t0 = performance.now();
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const k = letters[y * cols + x];
      if (k < 0) continue;
      stamp(tc, k, x, y);
      if (o.animate) stamp(bc, brokenGlyphs[(R() * brokenGlyphs.length) | 0], x, y);
    }
    if (performance.now() - t0 > 8) {
      await yieldToMain();
      if (o.signal.aborted) return;
      t0 = performance.now();
    }
  }
  const inkGrid = canvas(cols, rows);
  inkGrid.getContext("2d")!.putImageData(inks, 0, 0);
  tc.globalCompositeOperation = "source-in";
  tc.imageSmoothingEnabled = false;
  tc.drawImage(inkGrid, 0, 0, cols * cw, rows * chh);
  fc.drawImage(text, 0, 0);
  if (o.signal.aborted) return;

  target.width = Math.ceil(W * DPR);
  target.height = Math.ceil(H * DPR);
  const ctx = target.getContext("2d")!;

  if (!o.animate) {
    ctx.drawImage(fixed, 0, 0);
    o.onShown?.();
    return;
  }

  // 5. Broken first, then fixed word by word, spreading out from the origin with some scatter.
  bc.globalCompositeOperation = "source-in";
  bc.fillStyle = o.dark ? "#3d3d3d" : "#c2c2c2";
  bc.fillRect(0, 0, broken.width, broken.height);
  ctx.drawImage(broken, 0, 0);
  o.onShown?.();

  const [ox, oy] = o.origin;
  for (const w of words) {
    const d = Math.hypot((w.x * CW) / W - ox, (w.y * CH) / H - oy);
    w.at = Math.min(1, d * 1.1 + R() * 0.26);
  }
  words.sort((a, b) => a.at - b.at);
  let shown = 0;
  let start = 0;
  await new Promise<void>((done) => {
    const frame = (now: number) => {
      if (o.signal.aborted) return done();
      if (!start) start = now;
      const progress = Math.min(1, Math.max(0, (now - start - 450) / 3200));
      while (shown < words.length && words[shown].at <= progress) {
        const w = words[shown++];
        const sx = Math.floor(w.x * cw) - 1;
        const sy = Math.floor(w.y * chh);
        const sw = Math.ceil(w.w * cw) + 2;
        const sh = Math.ceil(chh);
        ctx.clearRect(sx, sy, sw, sh);
        ctx.drawImage(fixed, sx, sy, sw, sh, sx, sy, sw, sh);
      }
      if (progress < 1) requestAnimationFrame(frame);
      else {
        // Settle on the clean picture (covers sub-pixel seams between words).
        ctx.clearRect(0, 0, target.width, target.height);
        ctx.drawImage(fixed, 0, 0);
        done();
      }
    };
    requestAnimationFrame(frame);
  });
}

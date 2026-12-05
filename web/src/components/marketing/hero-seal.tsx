import type { CSSProperties } from "react";
import examples from "@/data/examples.json";
import { SealPause } from "@/components/marketing/seal-pause";

/**
 * The home hero's picture: the seal on a certificate of conformance, engraved.
 *
 * The page behind the claim is one engraved plate: fine guilloche rings, the security line-work of
 * certificates and diplomas, spread out from a seal that rises over the hero's floor. The seal's
 * rings carry a real result (the archives-memo example's certificate), and its centre counts the
 * file's failed checks down to zero.
 *
 * Geometry is computed here, on the server, so the client never recomputes a path (floating-point
 * sin can differ between engines, and a one-digit difference would be a hydration mismatch).
 * Every band is one wavy circle repeated with <use> at a small rotation: for r = r0 + a·sin(kθ),
 * rotating by a fraction of a lobe is the same as shifting its phase, which is what weaves the band.
 */

const memo = examples.find((e) => e.slug === "archives-memo")!;
const n = (v: number) => v.toLocaleString("en-US");

type Term = [amplitude: number, lobes: number, phase: number];

/** A closed wavy circle as a compact relative path, rounded to 0.1 without drifting. */
function wavyCircle(r0: number, terms: Term[], steps: number) {
  let d = "";
  let px = 0;
  let py = 0;
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    let r = r0;
    for (const [a, k, p] of terms) r += a * Math.sin(k * t + p);
    const x = r * Math.cos(t);
    const y = r * Math.sin(t);
    if (i === 0) {
      px = Math.round(x * 10) / 10;
      py = Math.round(y * 10) / 10;
      d = `M${px} ${py}`;
    } else {
      const dx = Math.round((x - px) * 10) / 10;
      const dy = Math.round((y - py) * 10) / 10;
      px = Math.round((px + dx) * 10) / 10;
      py = Math.round((py + dy) * 10) / 10;
      d += `l${dx} ${dy}`;
    }
  }
  return `${d}Z`;
}

/** A sine-like rope from parabolic half-waves: Q once, then T carries the alternation along. */
function rope(from: number, to: number, wavelength: number, amplitude: number) {
  const half = wavelength / 2;
  let d = `M${from} 0Q${from + half / 2} ${amplitude * 2} ${from + half} 0`;
  for (let x = from + wavelength; x <= to; x += half) d += `T${x} 0`;
  return d;
}

// Seal geometry, in a -500…500 box.
// Pure sines woven at fractions of a lobe make the open diamond lattice of real guilloche
// (a second harmonic loops the line back on itself and the band reads as a coiled spring).
const BAND_A = { d: wavyCircle(375, [[32, 20, 0]], 720), copies: 12, step: 360 / 20 / 12 };
const BAND_B = { d: wavyCircle(270, [[32, 13, 0]], 600), copies: 10, step: 360 / 13 / 10 };
// The plate: rings from just outside the seal to well past the hero, each turned a little more.
const FIELD_RING = wavyCircle(1000, [[4.5, 64, 0]], 900);
const FIELD = Array.from({ length: 110 }, (_, i) => ({ r: 528 + i * 13, turn: i * 1.35 }));
const ROPE = rope(-1500, 1500, 56, 7);

/** The ring's text: one line per width, so it always fits the upper half of the seal. */
const RING_LONG = [
  "Certificate of conformance · ISO 14289-1 (PDF/UA-1) · ",
  `${n(memo.after.passedChecks)} checks passed · `,
  `${memo.after.failedChecks} failed`,
  ` · ${memo.fidelity.wordsMatched} of ${memo.fidelity.wordsTotal} words · ${memo.fidelity.numbersMatched} of ${memo.fidelity.numbersTotal} numbers`,
];
const RING_MID = [
  "ISO 14289-1 (PDF/UA-1) · ",
  `${n(memo.after.passedChecks)} checks passed · `,
  `${memo.after.failedChecks} failed`,
  ` · ${memo.fidelity.wordsMatched} of ${memo.fidelity.wordsTotal} words`,
];
const RING_SHORT = ["PDF/UA-1 · ", `${n(memo.after.passedChecks)} checks · `, `${memo.after.failedChecks} failed`, ""];

function RingText({ parts, className }: { parts: string[]; className: string }) {
  return (
    <text className={`seal-text ${className}`}>
      <textPath href="#seal-arc" startOffset="50%" textAnchor="middle">
        {parts[0]}
        {parts[1]}
        <tspan className="seal-hl">{parts[2]}</tspan>
        {parts[3]}
      </textPath>
    </text>
  );
}

function Band({ band, className }: { band: typeof BAND_A; className: string }) {
  const id = `seal-${className}`;
  return (
    <svg viewBox="-500 -500 1000 1000" className="seal-svg">
      <defs>
        <path id={id} d={band.d} vectorEffect="non-scaling-stroke" />
      </defs>
      <g className="seal-line">
        {Array.from({ length: band.copies }, (_, i) => (
          <use key={i} href={`#${id}`} transform={`rotate(${(i * band.step).toFixed(2)})`} />
        ))}
      </g>
    </svg>
  );
}

export function HeroSeal() {
  return (
    <div className="seal-room">
      <p className="sr-only">
        An example certificate from a fixed file: ISO 14289-1 (PDF/UA-1), {n(memo.after.passedChecks)} checks
        passed and {memo.after.failedChecks} failed, down from {n(memo.before.failedChecks)}.{" "}
        {memo.fidelity.wordsMatched} of {memo.fidelity.wordsTotal} words and {memo.fidelity.numbersMatched} of{" "}
        {memo.fidelity.numbersTotal} numbers match the original.
      </p>

      <SealPause className="seal-origin">
        {/* The plate's engraving, spreading out from the seal behind the whole hero */}
        <svg viewBox="-1960 -1960 3920 1960" className="seal-field" aria-hidden="true">
          <defs>
            <path id="seal-field-ring" d={FIELD_RING} vectorEffect="non-scaling-stroke" />
          </defs>
          <g className="seal-field-lines">
            {FIELD.map(({ r, turn }) => (
              <use
                key={r}
                href="#seal-field-ring"
                transform={`rotate(${turn.toFixed(2)}) scale(${(r / 1000).toFixed(3)})`}
              />
            ))}
          </g>
        </svg>

        <div className="seal" aria-hidden="true">
          {/* Rules, the beaded ring and the engraved result */}
          <svg viewBox="-500 -500 1000 1000" className="seal-svg seal-fixed">
            <defs>
              <path id="seal-arc" d="M-458 0A458 458 0 0 1 458 0" />
            </defs>
            <g className="seal-rule">
              <circle r="497" vectorEffect="non-scaling-stroke" />
              <circle r="489" vectorEffect="non-scaling-stroke" />
              <circle r="429" vectorEffect="non-scaling-stroke" />
              <circle r="423" vectorEffect="non-scaling-stroke" />
              <circle r="226" vectorEffect="non-scaling-stroke" />
            </g>
            <circle r="318" className="seal-beads" />
            <RingText parts={RING_LONG} className="seal-text-long" />
            <RingText parts={RING_MID} className="seal-text-mid" />
            <RingText parts={RING_SHORT} className="seal-text-short" />
          </svg>

          {/* The two woven bands turn, very slowly, in opposite directions */}
          <div className="seal-in seal-in-a">
            <div className="seal-spin seal-spin-a">
              <Band band={BAND_A} className="a" />
            </div>
          </div>
          <div className="seal-in seal-in-b">
            <div className="seal-spin seal-spin-b">
              <Band band={BAND_B} className="b" />
            </div>
          </div>

          {/* The centre: this file's failed checks, counted down to zero */}
          <div className="seal-core">
            <p className="seal-count" style={{ "--seal-from": memo.before.failedChecks } as CSSProperties} />
            <p className="seal-label">failed veraPDF checks</p>
          </div>
        </div>

        {/* The floor the seal rises over: a guilloche rope between two rules */}
        <div className="seal-floor" aria-hidden="true">
          <svg viewBox="-1500 -14 3000 28" preserveAspectRatio="none" className="seal-rope">
            <defs>
              <path id="seal-rope" d={ROPE} vectorEffect="non-scaling-stroke" />
            </defs>
            <g className="seal-rope-lines">
              {Array.from({ length: 6 }, (_, i) => (
                <use key={i} href="#seal-rope" transform={`translate(${((i * 56) / 6).toFixed(2)} 0)`} />
              ))}
            </g>
          </svg>
        </div>
      </SealPause>
    </div>
  );
}

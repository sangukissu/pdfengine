import { SealPause } from "@/components/marketing/seal-pause";

/**
 * The home hero's picture: the seal on a certificate of conformance, engraved.
 *
 * The page behind the claim is one engraved plate: fine guilloche rings, the security line-work of
 * certificates and diplomas, spread out from a seal that rises over the hero's floor. The seal's
 * outer ring carries the technical standards, global regulations and verification scope; its centre
 * carries a soft tonal verification medallion matching the site's rounded plates and fine hairlines.
 *
 * Geometry is computed here, on the server, so the client never recomputes a path (floating-point
 * sin can differ between engines, and a one-digit difference would be a hydration mismatch).
 * Every band is one wavy circle repeated with <use> at a small rotation: for r = r0 + a·sin(kθ),
 * rotating by a fraction of a lobe is the same as shifting its phase, which is what weaves the band.
 */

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
// Center medallion: smooth 12-lobe scalloped proof rosette born from the same sine-wave math (viewBox -68..68).
const ROSETTE_OUTER = wavyCircle(53, [[2.7, 12, 0]], 240);
const ROSETTE_INNER = wavyCircle(46, [[1.4, 12, 0]], 240);
// Custom sculpted variable-width soft-rounded checkmark (organic curvature matching Inrond).
const SCULPTED_CHECK =
  "M -19.2 1.8 C -21.2 -0.2 -21.0 -3.4 -18.8 -5.0 C -16.8 -6.5 -14.0 -6.1 -12.3 -4.2 " +
  "L -4.6 4.4 C -3.8 5.3 -2.4 5.3 -1.6 4.3 L 13.6 -14.4 C 15.1 -16.2 17.8 -16.4 19.5 -14.8 " +
  "C 21.1 -13.3 21.2 -10.8 19.7 -9.1 L 1.2 13.2 C -1.0 15.8 -5.0 15.9 -7.3 13.4 Z";
const ROPE = rope(-1500, 1500, 56, 7);

/** The ring's text: one line per width, sized to match the upper semicircle arc cleanly. */
const RING_LONG = [
  "ISO 14289-1 (PDF/UA-1) · WCAG 2.1 AA · ",
  "",
  "ADA Title II · Section 508 · AODA · EAA",
  " · Verified structure · Studio review",
];
const RING_MID = [
  "PDF/UA-1 · WCAG 2.1 AA · ",
  "",
  "ADA · Section 508 · AODA · EAA",
  " · Verified output",
];
const RING_SHORT = ["PDF/UA-1 · ", "", "WCAG 2.1 AA", " · ADA · 508"];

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

/** Center verification coin: 12-lobe scalloped proof rosette, porcelain face, sculpted teal rounded checkmark. */
function VerificationMark() {
  return (
    <svg viewBox="-68 -68 136 136" className="seal-check" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="seal-coin-grad" x1="0" y1="-52" x2="0" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" className="seal-coin-top" />
          <stop offset="100%" stopColor="#f2f6f7" className="seal-coin-bot" />
        </linearGradient>
        <linearGradient id="seal-check-grad" x1="-18" y1="-16" x2="18" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#18a6bc" className="seal-check-top" />
          <stop offset="100%" stopColor="#044e5b" className="seal-check-bot" />
        </linearGradient>
        <clipPath id="seal-check-reveal">
          <rect x="-24" y="-20" width="48" height="40" className="seal-check-clip-rect" />
        </clipPath>
      </defs>

      {/* Subtle outer precision halo */}
      <circle r="63" fill="none" stroke="rgb(var(--edge-rgb) / 0.18)" strokeWidth="0.75" className="seal-check-outer" />

      {/* Smooth 12-lobe scalloped rosette echoing the surrounding sine-wave guilloche */}
      <g className="seal-rosette-in">
        <path
          d={ROSETTE_OUTER}
          fill="url(#seal-coin-grad)"
          stroke="var(--primary)"
          strokeOpacity="0.5"
          strokeWidth="1.35"
        />
        <path
          d={ROSETTE_INNER}
          fill="none"
          stroke="var(--primary)"
          strokeOpacity="0.4"
          strokeWidth="0.7"
        />
      </g>

      {/* Machined inner dial circle + sculpted rounded teal checkmark */}
      <g className="seal-jewel">
        <circle r="39" fill="none" stroke="rgb(var(--edge-rgb) / 0.16)" strokeWidth="0.75" />
        <g clipPath="url(#seal-check-reveal)">
          <path d={SCULPTED_CHECK} fill="url(#seal-check-grad)" />
        </g>
      </g>
    </svg>
  );
}

export function HeroSeal() {
  return (
    <div className="seal-room">
      <p className="sr-only">
        Automated ISO 14289-1 (PDF/UA-1) and WCAG 2.1 AA verification with 0 failed structural checks, supporting ADA
        Title II, Section 508, AODA, and EAA workflows with human review in the Studio before publishing.
      </p>

      <SealPause className="seal-origin">
        <div className="seal" aria-hidden="true">
          {/* Rules, the beaded ring and the engraved result */}
          <svg viewBox="-500 -500 1000 1000" className="seal-svg seal-fixed">
            <defs>
              <path id="seal-arc" d="M-458 0A458 458 0 0 1 458 0" />
            </defs>
            {/* Clean surface backing keeps the curved standards ring spotless over the lower dither horizon */}
            <circle r="497" fill="var(--surface)" fillOpacity="0.94" />
            <g className="seal-rule">
              <circle r="497" vectorEffect="non-scaling-stroke" />
              <circle r="489" vectorEffect="non-scaling-stroke" />
              <circle r="429" vectorEffect="non-scaling-stroke" />
              <circle r="423" vectorEffect="non-scaling-stroke" />
              <circle r="226" fill="var(--surface)" vectorEffect="non-scaling-stroke" />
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

          {/* The centre: verification medallion over the zero-error delivery gate */}
          <div className="seal-core">
            <VerificationMark />
            <p className="seal-label">0 PDF/UA errors on delivery</p>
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

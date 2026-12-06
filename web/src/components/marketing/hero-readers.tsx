import styles from "./hero-readers.module.css";

/**
 * The hero's picture: the people a fixed PDF reaches, each reading the same document their own way, standing in the
 * light of a halftone sun. It sells the outcome, not the process: no numbers, nothing to hover. The drawing is one
 * image (white figures, ink outlines; inverted for dark mode). The sun and the light it spills on the ground are two
 * dot masks cut from one screen, coloured with --primary, so they meet without a seam and the ground dissolves into the
 * page instead of ending on a rule. The sun rises once in CSS, the light spreads, then nothing moves.
 */
export function HeroReaders() {
  return (
    <div
      className={styles.scene}
      role="img"
      aria-label="Six people reading the same document their own way: listening with earbuds and a cane, on a braille display, on a phone, on a tablet, on a laptop, and a parent reading with a child."
    >
      <div className={styles.stage}>
        <div className={styles.art}>
          <div className={styles.sky}>
            <div className={styles.sun} />
          </div>
          <picture>
            <source media="(max-width: 639px)" srcSet="/hero/readers-phone.webp" />
            <img
              className={styles.people}
              src="/hero/readers-1200.webp"
              srcSet="/hero/readers-1200.webp 1200w, /hero/readers-2400.webp 2400w"
              sizes="min(1360px, 100vw)"
              width={3840}
              height={1360}
              alt=""
              decoding="async"
              fetchPriority="high"
            />
          </picture>
        </div>
        <div className={styles.ground} />
      </div>
    </div>
  );
}

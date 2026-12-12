/**
 * The reading ring: one outline that walks a document to show what a screen reader is reading.
 * Every part of a report carries data-el (mast, title, section, body, chart, table); the ring is drawn around the
 * ones named, so a run that a bad PDF reads as one blur gets one ring around all of it.
 */
export function placeRing(side: HTMLElement, names: string[]) {
  const ring = side.querySelector<HTMLElement>("[data-ring]");
  if (!ring) return;
  const els = names.map((n) => side.querySelector<HTMLElement>(`[data-el="${n}"]`)).filter((e): e is HTMLElement => !!e);
  if (!els.length) {
    ring.style.opacity = "0";
    return;
  }
  const pad = parseFloat(getComputedStyle(side).fontSize) * 0.55;
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (const el of els) {
    l = Math.min(l, el.offsetLeft);
    t = Math.min(t, el.offsetTop);
    r = Math.max(r, el.offsetLeft + el.offsetWidth);
    b = Math.max(b, el.offsetTop + el.offsetHeight);
  }
  ring.style.opacity = "1";
  ring.style.transform = `translate(${l - pad}px, ${t - pad}px)`;
  ring.style.width = `${r - l + pad * 2}px`;
  ring.style.height = `${b - t + pad * 2}px`;
}

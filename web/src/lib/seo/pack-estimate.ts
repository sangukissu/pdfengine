import { PACKS, formatUsd } from "../../data/plans";

// Minimum one-time cost for at least the requested credits. A mix of packs
// can be cheaper than the next single pack. All input pages are in the quote.
export function estimatePacks(pages: number) {
  if (!Number.isInteger(pages) || pages < 1 || pages > 30000) throw new RangeError("Unsupported page count");
  const costs = new Float64Array(pages + 1);
  const choices = new Uint8Array(pages + 1);
  const size = new Uint16Array(pages + 1);
  for (let need = 1; need <= pages; need++) {
    costs[need] = Infinity;
    for (let i = 0; i < PACKS.length; i++) {
      const pack = PACKS[i]!;
      const rest = Math.max(0, need - pack.pages);
      const price = costs[rest]! + pack.priceUsd;
      const count = size[rest]! + 1;
      if (price < costs[need]! || (price === costs[need] && count < size[need]!)) {
        costs[need] = price;
        choices[need] = i;
        size[need] = count;
      }
    }
  }

  const counts = PACKS.map(() => 0);
  let remaining = pages;
  while (remaining > 0) {
    const i = choices[remaining]!;
    counts[i] = counts[i]! + 1;
    remaining -= PACKS[i]!.pages;
  }
  const cost = costs[pages]!;
  const single = size[pages] === 1 ? PACKS[choices[pages]!] : undefined;
  return {
    cost,
    label: single
      ? `${single.name} — ${single.pages.toLocaleString("en-US")}-page pack (${formatUsd(single.perPageUsd)}/page)`
      : PACKS.flatMap((pack, i) => counts[i] ? [`${counts[i]} × ${pack.name} (${pack.pages} pages each)`] : []).join(" + "),
    leftoverPages: Math.abs(remaining),
    underPcard: cost < 1000,
    ctaHref: single ? `/credits?pack=${single.code}` : "/pricing",
    effectivePerPage: cost / pages,
    isMonthly: false,
  };
}

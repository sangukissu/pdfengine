// Pasted checker labels vary in punctuation, spacing and capitalization.
export function searchWords(value: string) {
  return value.toLowerCase()
    .replace(/[^a-z0-9.]+/g, " ")
    .replace(/\.(?!\d)/g, " ")
    .trim().split(/\s+/).filter(Boolean);
}

export function matchesMessage(query: string, labels: readonly string[]) {
  const words = searchWords(query);
  if (!words.length) return true;
  const text = searchWords(labels.join(" ")).join(" ");
  const tokens = new Set(text.split(" "));
  return words.every(word => /\d/.test(word) ? tokens.has(word) : text.includes(word));
}

// Match the profile and rule together. PDF/A can reuse the same numbers.
export function reportCodes(input: string): string[] {
  const found = new Set<string>();
  for (const line of input.split(/\r?\n/)) {
    if (/19005|pdf[\s/-]*a\b|14289[-_]2|ua[-_ ]?2\b/i.test(line)) continue;
    const normalized = line.replace(
      /\bclause["'\s:=]+(\d+(?:\.\d+){0,4})["',;\s]+test\s*(?:number|no\.?|#)["'\s:=]+(\d+)/gi,
      "$1-$2"
    );
    for (const match of normalized.matchAll(/(?:^|[^\d.])([567](?:\.\d+){0,4})[-–](\d{1,3})(?!\d)/g)) {
      found.add(match[1] + "-" + match[2]);
    }
  }
  return [...found];
}

export function matchesCheckerLabel(query: string, labels: readonly string[]) {
  // PAC appends a PDF/UA group name to some check labels.
  const label = query.split(/\s+pdf\s*\/\s*ua\b/i)[0]!;
  return matchesMessage(query, labels) ||
    (label !== query && searchWords(label).length > 1 && matchesMessage(label, labels));
}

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
  return words.every(word => text.includes(word));
}
